const express = require('express');
const db = require('../config/db');
const { auth } = require('../middleware/auth');
const router = express.Router();

router.post('/', auth, async (req, res) => {
  const { receiver_id, trip_id, content } = req.body;
  if (!receiver_id || !content) return res.status(400).json({ error: 'receiver_id et contenu requis.' });
  try {
    const result = await db.query(
      'INSERT INTO messages (sender_id, receiver_id, trip_id, content) VALUES ($1,$2,$3,$4) RETURNING *',
      [req.user.id, receiver_id, trip_id || null, content]
    );
    res.status(201).json({ message: result.rows[0] });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

router.get('/conversation/:userId', auth, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT m.*, u.full_name AS sender_name FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE (m.sender_id=$1 AND m.receiver_id=$2) OR (m.sender_id=$2 AND m.receiver_id=$1)
       ORDER BY m.created_at ASC`,
      [req.user.id, req.params.userId]
    );
    await db.query('UPDATE messages SET is_read=TRUE WHERE receiver_id=$1 AND sender_id=$2', [req.user.id, req.params.userId]);
    res.json({ messages: result.rows });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

router.get('/inbox', auth, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT DISTINCT ON (LEAST(m.sender_id, m.receiver_id), GREATEST(m.sender_id, m.receiver_id))
        m.*, u.full_name AS other_name, u.avatar_url AS other_avatar
       FROM messages m
       JOIN users u ON u.id = CASE WHEN m.sender_id=$1 THEN m.receiver_id ELSE m.sender_id END
       WHERE m.sender_id=$1 OR m.receiver_id=$1
       ORDER BY LEAST(m.sender_id, m.receiver_id), GREATEST(m.sender_id, m.receiver_id), m.created_at DESC`,
      [req.user.id]
    );
    res.json({ conversations: result.rows });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

module.exports = router;
