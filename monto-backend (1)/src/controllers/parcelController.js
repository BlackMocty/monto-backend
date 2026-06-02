const db = require('../config/db');
const { sendSMS, smsTemplates } = require('../services/sms');

const generateDeliveryCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'MNT-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
};

// POST /api/parcels
const createParcel = async (req, res) => {
  const {
    trip_id, recipient_name, recipient_phone,
    size, content_type, instructions,
    pickup_city, delivery_city, payment_method
  } = req.body;

  if (!trip_id || !recipient_name || !recipient_phone || !size || !pickup_city || !delivery_city) {
    return res.status(400).json({ error: 'Champs obligatoires manquants.' });
  }

  try {
    const tripResult = await db.query(
      'SELECT * FROM trips WHERE id = $1 AND accepts_parcel = TRUE AND status = $2',
      [trip_id, 'actif']
    );

    if (tripResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ce trajet n\'accepte pas de colis ou est indisponible.' });
    }

    const trip = tripResult.rows[0];

    const sizeOrder = { 'petit': 1, 'moyen': 2, 'grand': 3 };
    if (sizeOrder[size] > sizeOrder[trip.max_parcel_size]) {
      return res.status(400).json({
        error: `Ce conducteur accepte seulement les colis de taille "${trip.max_parcel_size}" maximum.`
      });
    }

    let deliveryCode;
    let codeExists = true;
    while (codeExists) {
      deliveryCode = generateDeliveryCode();
      const check = await db.query('SELECT id FROM parcels WHERE delivery_code = $1', [deliveryCode]);
      codeExists = check.rows.length > 0;
    }

    const result = await db.query(
      `INSERT INTO parcels
        (trip_id, sender_id, recipient_name, recipient_phone, size, content_type,
         instructions, pickup_city, delivery_city, delivery_code, price, payment_method)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        trip_id, req.user.id, recipient_name, recipient_phone,
        size, content_type || 'documents', instructions || null,
        pickup_city, delivery_city, deliveryCode, trip.parcel_price,
        payment_method || 'wave'
      ]
    );

    const parcel = result.rows[0];

    const driverResult = await db.query('SELECT full_name FROM users WHERE id = $1', [trip.driver_id]);
    const driverName = driverResult.rows[0].full_name;

    await sendSMS(
      req.user.phone,
      smsTemplates.parcelRegistered(deliveryCode, pickup_city, delivery_city, driverName)
    );

    await sendSMS(
      recipient_phone,
      smsTemplates.parcelDeliveryCode(recipient_name, deliveryCode, req.user.full_name)
    );

    res.status(201).json({
      message: 'Colis enregistré !',
      parcel,
      delivery_code: deliveryCode,
      info: 'Le code a été envoyé par SMS au destinataire.'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de l\'enregistrement du colis.' });
  }
};

// PATCH /api/parcels/:code/deliver
const confirmDelivery = async (req, res) => {
  const { code } = req.params;

  try {
    const result = await db.query(
      `SELECT p.*, t.driver_id FROM parcels p
       JOIN trips t ON p.trip_id = t.id
       WHERE p.delivery_code = $1`,
      [code]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Code de remise invalide.' });
    }

    const parcel = result.rows[0];

    if (parcel.driver_id !== req.user.id) {
      return res.status(403).json({ error: 'Seul le conducteur peut confirmer la livraison.' });
    }

    if (parcel.status === 'livré') {
      return res.status(400).json({ error: 'Ce colis a déjà été livré.' });
    }

    await db.query(
      'UPDATE parcels SET status = $1 WHERE delivery_code = $2',
      ['livré', code]
    );

    await db.query(
      `UPDATE payments SET status = 'payé', paid_at = NOW()
       WHERE ref_type = 'parcel' AND ref_id = $1`,
      [parcel.id]
    );

    await sendSMS(
      parcel.recipient_phone,
      `🌍 MONTO - Livraison confirmée !\nVotre colis (${code}) a bien été remis. Merci d'utiliser Monto !`
    );

    res.json({ message: 'Livraison confirmée ! Merci.' });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// GET /api/parcels/my
const getMyParcels = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT p.*, t.city_from, t.city_to, t.depart_at,
        u.full_name AS driver_name
       FROM parcels p
       JOIN trips t ON p.trip_id = t.id
       JOIN users u ON t.driver_id = u.id
       WHERE p.sender_id = $1
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json({ parcels: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

module.exports = { createParcel, confirmDelivery, getMyParcels };
