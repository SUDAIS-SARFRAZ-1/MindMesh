const express = require('express');
const router = express.Router();
const projectController = require('../controllers/project.controller');
const sprintController = require('../controllers/sprint.controller');
const epicController = require('../controllers/epic.controller');
const { verifyToken } = require('../middlewares/auth.middleware');
const { requireProjectMember } = require('../middlewares/project.middleware');

router.use(verifyToken);

router.post('/',            projectController.createProject);
router.get('/',             projectController.getMyProjects);

// Join via 6-character code — body { code }. No requireProjectMember (not a member yet).
router.post('/join',        projectController.joinProject);

router.get('/:id',                      requireProjectMember, projectController.getProjectDetail);
router.put('/:id',                      requireProjectMember, projectController.updateProject);
router.delete('/:id',                   requireProjectMember, projectController.deleteProject);

router.get('/:id/members',              requireProjectMember, projectController.getMembers);
router.post('/:id/members',             requireProjectMember, projectController.addMember);
router.patch('/:id/members/:memberId',  requireProjectMember, projectController.updateMemberRole);
router.patch('/:id/members/:memberId/skills', requireProjectMember, projectController.updateMemberSkills);

router.post('/:id/invite',              requireProjectMember, projectController.inviteMember);

router.get('/:id/activities',           requireProjectMember, projectController.getActivities);
router.get('/:id/metrics',              requireProjectMember, projectController.getMetrics);
router.get('/:id/wbs',                  requireProjectMember, projectController.getWBS);
router.get('/:id/roadmap',              requireProjectMember, projectController.getRoadmap);
router.get('/:id/export/jira',          requireProjectMember, projectController.exportJira);
router.post('/:id/generate-plan',       requireProjectMember, projectController.generatePlan);

router.get('/:id/epics',                requireProjectMember, epicController.getEpics);
router.post('/:id/epics',               requireProjectMember, epicController.createEpic);

router.post('/:id/sprints',             requireProjectMember, sprintController.createSprint);

module.exports = router;
