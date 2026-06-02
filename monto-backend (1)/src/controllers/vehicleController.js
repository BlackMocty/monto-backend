const db = require('../config/db');

// POST /api/vehicles
const createVehicle = async (req, res) => {
  const { brand, model, year, color, vehicle_type, seats, plate_number, air_conditioning } = req.body;

  if (!brand || !model || !year || !seats) {
    return res.status(400).json({ error: 'Marque, modèle, année et nombre de places requis.' });
  }

  try {
    const result = await db.query(
      `INSERT INTO vehicles (user_id, brand, model, year, color, vehicle_type, seats, plate_number, air_conditioning)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [req.user.id, brand, model, year, color || null, vehicle_type || 'Berline', seats, plate_number || null, air_conditioning || false]
    );

    await db.query('UPDATE users SET is_driver = TRUE WHERE id = $1', [req.user.id]);

    res.status(201).json({ message: 'Véhicule ajouté !', vehicle: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Erreur lors de l\'ajout du véhicule.' });
  }
};

// GET /api/vehicles/my
const getMyVehicles = async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM vehicles WHERE user_id = $1 AND is_active = TRUE ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ vehicles: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// PUT /api/vehicles/:id
const updateVehicle = async (req, res) => {
  const { brand, model, year, color, vehicle_type, seats, plate_number, air_conditioning } = req.body;
  try {
    const result = await db.query(
      `UPDATE vehicles SET brand=$1, model=$2, year=$3, color=$4, vehicle_type=$5,
       seats=$6, plate_number=$7, air_conditioning=$8
       WHERE id=$9 AND user_id=$10 RETURNING *`,
      [brand, model, year, color, vehicle_type, seats, plate_number, air_conditioning, req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Véhicule introuvable.' });
    res.json({ vehicle: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// DELETE /api/vehicles/:id
const deleteVehicle = async (req, res) => {
  try {
    await db.query('UPDATE vehicles SET is_active = FALSE WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json({ message: 'Véhicule supprimé.' });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

module.exports = { createVehicle, getMyVehicles, updateVehicle, deleteVehicle };
