const express = require('express');
const router = express.Router();
const systemController = require('../controllers/system.controller');
const { verifyToken } = require('../middlewares/auth.middleware');

router.use(verifyToken);

router.get('/health', systemController.getHealth);

module.exports = router;
