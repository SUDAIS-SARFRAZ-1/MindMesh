const express = require('express');
const router = express.Router();
const taskController = require('../controllers/task.controller');
const { verifyToken } = require('../middlewares/auth.middleware');
const { requireTaskMember, requireRole } = require('../middlewares/project.middleware');

router.use(verifyToken);

router.get('/:taskId',          requireTaskMember, taskController.getTask);
router.patch('/:taskId',        requireTaskMember, taskController.patchTask);
router.delete('/:taskId',       requireTaskMember, requireRole('PM'), taskController.deleteTask);
router.put('/:taskId/assign',   requireTaskMember, requireRole('PM'), taskController.assignTask);
router.put('/:taskId/status',   requireTaskMember, requireRole('developer'), taskController.updateStatus);
router.post('/:taskId/comments',requireTaskMember, taskController.addComment);
router.get('/:taskId/comments', requireTaskMember, taskController.getComments);

module.exports = router;
