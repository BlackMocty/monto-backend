const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');
const { sendSMS, smsTemplates } = require('../services/sms');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d'
  });
};

// POST /api/auth/register
const register = async (req, res) => {
  const { full_name, phone, email, password, country, city, is_driver } = req.body;

  if (!full_name || !phone || !password) {
    return res.status(400).json({ error: 'Nom, téléphone et mot de passe requis.' });
  }

  try {
    const existing = await db.query('SELECT id FROM users WHERE phone = $1', [phone]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Ce numéro de téléphone est déjà utilisé.' });
    }

    const hash = await bcrypt.hash(password, 12);

    const result = await db.query(
      `INSERT INTO users (full_name, phone, email, password_hash, country, city, is_driver)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, full_name, phone, email, country, is_driver`,
      [full_name, phone, email || null, hash, country || 'Sénégal', city || null, is_driver || false]
    );

    const user = result.rows[0];
    const token = generateToken(user.id);

    await sendSMS(phone, `🌍 MONTO - Bienvenue ${full_name} ! Votre compte est créé avec succès.`);

    res.status(201).json({
      message: 'Compte créé avec succès !',
      token,
      user
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la création du compte.' });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  const { phone, password } = req.body;

  if (!phone || !password) {
    return res.status(400).json({ error: 'Téléphone et mot de passe requis.' });
  }

  try {
    const result = await db.query(
      'SELECT * FROM users WHERE phone = $1',
      [phone]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Numéro de téléphone ou mot de passe incorrect.' });
    }

    const user = result.rows[0];

    if (user.is_suspended) {
      return res.status(403).json({ error: 'Compte suspendu. Contactez le support Monto.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Numéro de téléphone ou mot de passe incorrect.' });
    }

    const token = generateToken(user.id);

    res.json({
      message: 'Connexion réussie !',
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
        email: user.email,
        country: user.country,
        is_driver: user.is_driver,
        is_verified: user.is_verified,
        rating: user.rating,
        avatar_url: user.avatar_url
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la connexion.' });
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, full_name, phone, email, country, city, avatar_url, rating, rating_count, is_driver, is_verified, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

module.exports = { register, login, getMe };
