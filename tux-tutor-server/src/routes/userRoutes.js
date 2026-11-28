const express = require('express');
const {
  updateUserName,
  getUserSettings,
  updateUserPreferences,
  changePassword,
  deleteAccount,
  getMyActivity,
} = require('../controllers/userController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/activity', requireAuth, getMyActivity);
router.patch('/name', requireAuth, updateUserName);
router.get('/settings', requireAuth, getUserSettings);
router.patch('/settings', requireAuth, updateUserPreferences);
router.patch('/password', requireAuth, changePassword);
router.delete('/account', requireAuth, deleteAccount);

module.exports = router;

