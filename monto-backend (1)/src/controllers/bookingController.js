const db = require('../config/db');
const { sendSMS, smsTemplates } = require('../services/sms');

// POST /api/bookings
const createBooking = async (req, res) => {
  const { trip_id, seats_booked = 1, pickup_point, payment_method } = req.body;

  if (!trip_id || !payment_method) {
    return res.status(400).json({ error: 'trip_id et méthode de paiement requis.' });
  }

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    const tripResult = await client.query(
      'SELECT * FROM trips WHERE id = $1 AND status = $2 FOR UPDATE',
      [trip_id, 'actif']
    );

    if (tripResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Trajet introuvable ou indisponible.' });
    }

    const trip = tripResult.rows[0];

    if (trip.driver_id === req.user.id) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Vous ne pouvez pas réserver votre propre trajet.' });
    }

    if (trip.seats_left < seats_booked) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `Seulement ${trip.seats_left} place(s) disponible(s).` });
    }

    const amount = trip.price_per_seat * seats_booked;
    const commission = Math.round(amount * (process.env.COMMISSION_RATE || 10) / 100);

    const bookingResult = await client.query(
      `INSERT INTO bookings (trip_id, passenger_id, seats_booked, pickup_point, payment_method, amount_paid)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [trip_id, req.user.id, seats_booked, pickup_point || trip.pickup_point, payment_method, amount]
    );

    await client.query(
      'UPDATE trips SET seats_left = seats_left - $1 WHERE id = $2',
      [seats_booked, trip_id]
    );

    await client.query(
      `INSERT INTO payments (user_id, ref_type, ref_id, amount, commission, method)
       VALUES ($1, 'booking', $2, $3, $4, $5)`,
      [req.user.id, bookingResult.rows[0].id, amount, commission, payment_method]
    );

    await client.query('COMMIT');

    const driverResult = await db.query('SELECT phone, full_name FROM users WHERE id = $1', [trip.driver_id]);
    const driver = driverResult.rows[0];
    const departStr = new Date(trip.depart_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

    await sendSMS(
      req.user.phone,
      smsTemplates.bookingConfirmed(driver.full_name, trip.city_from, trip.city_to, departStr, trip.pickup_point || 'À confirmer')
    );

    await sendSMS(
      driver.phone,
      smsTemplates.newBookingDriver(req.user.full_name, seats_booked, trip.city_from, trip.city_to)
    );

    res.status(201).json({
      message: 'Réservation confirmée !',
      booking: bookingResult.rows[0],
      amount_paid: amount
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la réservation.' });
  } finally {
    client.release();
  }
};

// GET /api/bookings/my
const getMyBookings = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT b.*, t.city_from, t.city_to, t.depart_at, t.pickup_point,
        u.full_name AS driver_name, u.phone AS driver_phone, u.rating AS driver_rating
       FROM bookings b
       JOIN trips t ON b.trip_id = t.id
       JOIN users u ON t.driver_id = u.id
       WHERE b.passenger_id = $1
       ORDER BY t.depart_at DESC`,
      [req.user.id]
    );
    res.json({ bookings: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// PATCH /api/bookings/:id/cancel
const cancelBooking = async (req, res) => {
  try {
    const result = await db.query(
      'SELECT b.*, t.seats_left FROM bookings b JOIN trips t ON b.trip_id = t.id WHERE b.id = $1 AND b.passenger_id = $2',
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Réservation introuvable.' });
    }

    const booking = result.rows[0];

    await db.query('UPDATE bookings SET status = $1 WHERE id = $2', ['annulé', req.params.id]);
    await db.query('UPDATE trips SET seats_left = seats_left + $1 WHERE id = $2', [booking.seats_booked, booking.trip_id]);

    res.json({ message: 'Réservation annulée.' });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

module.exports = { createBooking, getMyBookings, cancelBooking };
