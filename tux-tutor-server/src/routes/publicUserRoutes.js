const express = require('express');
const { getPublicProfile, getPublicActivity } = require('../controllers/publicProfileController');

const router = express.Router();

router.get('/:username/public', getPublicProfile);
router.get('/:username/activity', getPublicActivity);

module.exports = router;
