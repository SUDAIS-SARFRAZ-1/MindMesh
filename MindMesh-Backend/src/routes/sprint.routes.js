const express = require('express');
const router = express.Router();
const sprintController = require('../controllers/sprint.controller');
const { verifyToken } = require('../middlewares/auth.middleware');
const { requireSprintMember } = require('../middlewares/project.middleware');

router.use(verifyToken);

router.get('/:id/tasks', requireSprintMember, sprintController.getSprintTasks);
router.put('/:id',       requireSprintMember, sprintController.updateSprint);
router.delete('/:id',    requireSprintMember, sprintController.deleteSprint);

module.exports = router;
