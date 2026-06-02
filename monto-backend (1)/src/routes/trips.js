const express = require('express');
const router = express.Router();
const { searchTrips, createTrip, getTripById, getMyTrips, cancelTrip } = require('../controllers/tripController');
const { auth } = require('../middleware/auth');

router.get('/search', searchTrips);
router.get('/my/trips', auth, getMyTrips);
router.get('/:id', getTripById);
router.post('/', auth, createTrip);
router.patch('/:id/cancel', auth, cancelTrip);

module.exports = router;
