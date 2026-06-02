const express = require('express');
const db = require('../config/db');
const { auth } = require('../middleware/auth');
const router = express.Router();

const isAdmin = async (req, res, next) => {
  await auth(req, res, async () => {
    const result = await db.query('SELECT is_admin FROM users WHERE id=$1', [req.user.id]);
    if (!result.rows[0]?.is_admin) return res.status(403).json({ error: 'Accès admin requis.' });
    next();
  });
};

// GET /api/admin/stats
router.get('/stats', isAdmin, async (req, res) => {
  try {
    const [users, trips, parcels, payments, disputes] = await Promise.all([
      db.query('SELECT COUNT(*) FROM users'),
      db.query("SELECT COUNT(*) FROM trips WHERE status='actif'"),
      db.query('SELECT COUNT(*) FROM parcels'),
      db.query("SELECT COALESCE(SUM(amount),0) AS total FROM payments WHERE status='payé'"),
      db.query("SELECT COUNT(*) FROM payments WHERE status='litige'")
    ]);
    res.json({
      total_users: parseInt(users.rows[0].count),
      active_trips: parseInt(trips.rows[0].count),
      total_parcels: parseInt(parcels.rows[0].count),
      total_revenue: parseInt(payments.rows[0].total),
      open_disputes: parseInt(disputes.rows[0].count)
    });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

// GET /api/admin/users?status=pending
router.get('/users', isAdmin, async (req, res) => {
  const { status, search } = req.query;
  let query = 'SELECT id, full_name, phone, email, country, is_driver, is_verified, is_suspended, rating, created_at FROM users WHERE 1=1';
  const params = [];
  if (status === 'pending') { query += ` AND is_driver=TRUE AND is_verified=FALSE`; }
  if (status === 'suspended') { query += ` AND is_suspended=TRUE`; }
  if (search) { params.push(`%${search}%`); query += ` AND (full_name ILIKE $${params.length} OR phone ILIKE $${params.length})`; }
  query += ' ORDER BY created_at DESC LIMIT 50';
  try {
    const result = await db.query(query, params);
    res.json({ users: result.rows });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

// PATCH /api/admin/users/:id/verify
router.patch('/users/:id/verify', isAdmin, async (req, res) => {
  const { sendSMS, smsTemplates } = require('../services/sms');
  try {
    await db.query('UPDATE users SET is_verified=TRUE WHERE id=$1', [req.params.id]);
    const user = await db.query('SELECT full_name, phone FROM users WHERE id=$1', [req.params.id]);
    if (user.rows.length) {
      await sendSMS(user.rows[0].phone, smsTemplates.accountVerified(user.rows[0].full_name));
    }
    res.json({ message: 'Conducteur validé et notifié par SMS.' });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

// PATCH /api/admin/users/:id/suspend
router.patch('/users/:id/suspend', isAdmin, async (req, res) => {
  try {
    await db.query('UPDATE users SET is_suspended=$1 WHERE id=$2', [req.body.suspend !== false, req.params.id]);
    res.json({ message: req.body.suspend !== false ? 'Compte suspendu.' : 'Compte réactivé.' });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

// GET /api/admin/trips
router.get('/trips', isAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT t.*, u.full_name AS driver_name,
        COUNT(b.id) AS bookings, COUNT(p.id) AS parcels
       FROM trips t
       JOIN users u ON t.driver_id = u.id
       LEFT JOIN bookings b ON t.id = b.trip_id
       LEFT JOIN parcels p ON t.id = p.trip_id
       GROUP BY t.id, u.full_name
       ORDER BY t.created_at DESC LIMIT 50`
    );
    res.json({ trips: result.rows });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

module.exports = router;
