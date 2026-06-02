const express = require('express');
const db = require('../config/db');
const { auth } = require('../middleware/auth');

// ========================
// REVIEWS
// ========================
const reviewsRouter = express.Router();

reviewsRouter.post('/', auth, async (req, res) => {
  const { reviewed_id, trip_id, rating, comment } = req.body;
  if (!reviewed_id || !trip_id || !rating) return res.status(400).json({ error: 'Champs requis manquants.' });
  if (rating < 1 || rating > 5) return res.status(400).json({ error: 'La note doit être entre 1 et 5.' });

  try {
    await db.query(
      'INSERT INTO reviews (reviewer_id, reviewed_id, trip_id, rating, comment) VALUES ($1,$2,$3,$4,$5)',
      [req.user.id, reviewed_id, trip_id, rating, comment || null]
    );
    const stats = await db.query(
      'SELECT AVG(rating)::DECIMAL(2,1) AS avg, COUNT(*) AS count FROM reviews WHERE reviewed_id=$1',
      [reviewed_id]
    );
    await db.query('UPDATE users SET rating=$1, rating_count=$2 WHERE id=$3', [stats.rows[0].avg, stats.rows[0].count, reviewed_id]);
    res.status(201).json({ message: 'Avis publié !' });
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'Vous avez déjà laissé un avis pour ce trajet.' });
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

reviewsRouter.get('/user/:userId', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT r.*, u.full_name AS reviewer_name, u.avatar_url AS reviewer_avatar
       FROM reviews r JOIN users u ON r.reviewer_id = u.id
       WHERE r.reviewed_id=$1 ORDER BY r.created_at DESC LIMIT 20`,
      [req.params.userId]
    );
    res.json({ reviews: result.rows });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

// ========================
// PAYMENTS
// ========================
const paymentsRouter = express.Router();

paymentsRouter.get('/my', auth, async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM payments WHERE user_id=$1 ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ payments: result.rows });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

module.exports = { reviewsRouter, paymentsRouter };
