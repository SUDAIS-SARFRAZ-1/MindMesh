const express = require('express');
const router = express.Router();
const taskController = require('../controllers/task.controller');
const sprintController = require('../controllers/sprint.controller');
const { verifyToken } = require('../middlewares/auth.middleware');
const { requireProjectMember } = require('../middlewares/project.middleware');

router.use(verifyToken);

// GET /:id/tasks/my must be before /:id/tasks to avoid route shadowing
router.get('/:id/tasks/my',  requireProjectMember, taskController.getMyTasks);
router.get('/:id/tasks',     requireProjectMember, taskController.getTasks);
router.post('/:id/tasks',    requireProjectMember, taskController.createTask);
router.get('/:id/sprints',   requireProjectMember, sprintController.getSprints);
router.get('/:id/analytics', requireProjectMember, taskController.getAnalytics);

module.exports = router;
