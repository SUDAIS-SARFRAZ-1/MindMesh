const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analytics.controller');
const { verifyToken } = require('../middlewares/auth.middleware');
const { requireProjectMember } = require('../middlewares/project.middleware');

router.use(verifyToken);

// :projectId maps to req.params.id via requireProjectMember (reads req.params.id)
router.get('/:id/dashboard', requireProjectMember, (req, res) => {
    req.params.projectId = req.params.id;
    return analyticsController.getDashboard(req, res);
});

module.exports = router;
