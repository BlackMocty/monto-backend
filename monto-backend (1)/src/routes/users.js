// ========================
// users.js
// ========================
const express = require('express');
const db = require('../config/db');
const { auth } = require('../middleware/auth');
const usersRouter = express.Router();

usersRouter.put('/profile', auth, async (req, res) => {
  const { full_name, city, country } = req.body;
  try {
    const result = await db.query(
      'UPDATE users SET full_name=$1, city=$2, country=$3, updated_at=NOW() WHERE id=$4 RETURNING id, full_name, city, country',
      [full_name, city, country, req.user.id]
    );
    res.json({ user: result.rows[0] });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

usersRouter.get('/:id/profile', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, full_name, country, city, rating, rating_count, is_driver, is_verified, avatar_url, created_at FROM users WHERE id=$1',
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Utilisateur introuvable.' });
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

module.exports = usersRouter;
