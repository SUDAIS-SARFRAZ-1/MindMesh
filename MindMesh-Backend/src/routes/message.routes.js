const express = require('express');
const router = express.Router();
const messageController = require('../controllers/message.controller');
const { verifyToken } = require('../middlewares/auth.middleware');
const { requireProjectMember } = require('../middlewares/project.middleware');

router.use(verifyToken);

router.get('/:id',  requireProjectMember, messageController.getMessages);
router.post('/:id', requireProjectMember, messageController.sendMessage);

module.exports = router;
