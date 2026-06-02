const db = require('../config/db');
const { sendSMS, smsTemplates } = require('../services/sms');

// GET /api/trips?from=Dakar&to=Saint-Louis&date=2026-06-05&seats=1
const searchTrips = async (req, res) => {
  const { from, to, date, seats = 1 } = req.query;

  if (!from || !to) {
    return res.status(400).json({ error: 'Ville de départ et d\'arrivée requis.' });
  }

  try {
    let query = `
      SELECT t.*,
        u.full_name AS driver_name, u.rating AS driver_rating,
        u.avatar_url AS driver_avatar, u.is_verified AS driver_verified,
        v.brand, v.model, v.year, v.color, v.vehicle_type,
        v.air_conditioning, v.seats AS vehicle_seats
      FROM trips t
      JOIN users u ON t.driver_id = u.id
      LEFT JOIN vehicles v ON t.vehicle_id = v.id
      WHERE LOWER(t.city_from) LIKE LOWER($1)
        AND LOWER(t.city_to) LIKE LOWER($2)
        AND t.seats_left >= $3
        AND t.status = 'actif'
    `;
    const params = [`%${from}%`, `%${to}%`, seats];

    if (date) {
      query += ` AND DATE(t.depart_at) = $${params.length + 1}`;
      params.push(date);
    } else {
      query += ` AND t.depart_at > NOW()`;
    }

    query += ` ORDER BY t.depart_at ASC LIMIT 20`;

    const result = await db.query(query, params);
    res.json({ trips: result.rows, count: result.rows.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la recherche.' });
  }
};

// POST /api/trips
const createTrip = async (req, res) => {
  const {
    vehicle_id, city_from, city_to, country, depart_at,
    seats_total, price_per_seat, pickup_point, notes,
    accepts_parcel, max_parcel_size, parcel_price
  } = req.body;

  if (!city_from || !city_to || !depart_at || !seats_total || !price_per_seat) {
    return res.status(400).json({ error: 'Champs obligatoires manquants.' });
  }

  if (!req.user.is_driver) {
    return res.status(403).json({ error: 'Vous devez être conducteur pour publier un trajet.' });
  }

  try {
    const result = await db.query(
      `INSERT INTO trips
        (driver_id, vehicle_id, city_from, city_to, country, depart_at,
         seats_total, seats_left, price_per_seat, pickup_point, notes,
         accepts_parcel, max_parcel_size, parcel_price)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,$9,$10,$11,$12,$13)
       RETURNING *`,
      [
        req.user.id, vehicle_id || null,
        city_from, city_to, country || 'Sénégal', depart_at,
        seats_total, price_per_seat,
        pickup_point || null, notes || null,
        accepts_parcel || false,
        max_parcel_size || 'petit',
        parcel_price || 0
      ]
    );

    res.status(201).json({ message: 'Trajet publié !', trip: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la publication du trajet.' });
  }
};

// GET /api/trips/:id
const getTripById = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT t.*,
        u.full_name AS driver_name, u.rating AS driver_rating,
        u.phone AS driver_phone, u.avatar_url,
        u.is_verified AS driver_verified,
        v.brand, v.model, v.year, v.color,
        v.vehicle_type, v.air_conditioning
       FROM trips t
       JOIN users u ON t.driver_id = u.id
       LEFT JOIN vehicles v ON t.vehicle_id = v.id
       WHERE t.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Trajet introuvable.' });
    }

    const bookings = await db.query(
      `SELECT b.seats_booked, u.full_name, u.avatar_url, u.rating
       FROM bookings b JOIN users u ON b.passenger_id = u.id
       WHERE b.trip_id = $1 AND b.status != 'annulé'`,
      [req.params.id]
    );

    res.json({ trip: result.rows[0], passengers: bookings.rows });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// GET /api/trips/my/trips
const getMyTrips = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT t.*,
        v.brand, v.model, v.air_conditioning,
        COUNT(b.id) AS booking_count,
        COALESCE(SUM(b.amount_paid), 0) AS total_earned
       FROM trips t
       LEFT JOIN vehicles v ON t.vehicle_id = v.id
       LEFT JOIN bookings b ON t.id = b.trip_id AND b.status != 'annulé'
       WHERE t.driver_id = $1
       GROUP BY t.id, v.brand, v.model, v.air_conditioning
       ORDER BY t.depart_at DESC`,
      [req.user.id]
    );
    res.json({ trips: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// PATCH /api/trips/:id/cancel
const cancelTrip = async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM trips WHERE id = $1 AND driver_id = $2',
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Trajet introuvable ou non autorisé.' });
    }

    await db.query(
      'UPDATE trips SET status = $1 WHERE id = $2',
      ['annulé', req.params.id]
    );

    const bookings = await db.query(
      'SELECT u.phone FROM bookings b JOIN users u ON b.passenger_id = u.id WHERE b.trip_id = $1',
      [req.params.id]
    );

    const trip = result.rows[0];
    const departStr = new Date(trip.depart_at).toLocaleString('fr-FR');
    for (const b of bookings.rows) {
      await sendSMS(b.phone, smsTemplates.tripCancelled(trip.city_from, trip.city_to, departStr));
    }

    res.json({ message: 'Trajet annulé. Les passagers ont été notifiés.' });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

module.exports = { searchTrips, createTrip, getTripById, getMyTrips, cancelTrip };
