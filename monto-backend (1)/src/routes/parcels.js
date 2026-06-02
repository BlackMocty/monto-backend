const express = require('express');
const router = express.Router();
const { createParcel, confirmDelivery, getMyParcels } = require('../controllers/parcelController');
const { auth } = require('../middleware/auth');
router.post('/', auth, createParcel);
router.get('/my', auth, getMyParcels);
router.patch('/:code/deliver', auth, confirmDelivery);
module.exports = router;
