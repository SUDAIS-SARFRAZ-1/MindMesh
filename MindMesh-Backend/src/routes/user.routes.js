const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { verifyToken } = require('../middlewares/auth.middleware');

router.use(verifyToken);

// Search registered users by email/name — used by the invite-by-email flow
router.get('/search', userController.searchUsers);

module.exports = router;
