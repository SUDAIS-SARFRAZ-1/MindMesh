const express = require('express');
const router = express.Router();
const meetingController = require('../controllers/meeting.controller');
const { verifyToken } = require('../middlewares/auth.middleware');
const { requireProjectMember, requireRole } = require('../middlewares/project.middleware');
const upload = require('../config/multer');
const uploadDoc = require('../config/multer-doc');

router.use(verifyToken);

// Draft routes — must be before /:id routes so "draft" isn't matched as a project id
router.get('/draft/:draftId',         meetingController.getDraft);
router.put('/draft/:draftId',         meetingController.updateDraft);
router.delete('/draft/:draftId',      meetingController.deleteDraft);
router.post('/draft/:draftId/approve', meetingController.approveDraft);

// Project-scoped routes
router.get('/:id',               requireProjectMember, meetingController.listMeetings);
router.get('/:id/status/:jobId', requireProjectMember, meetingController.getMeetingStatus);

// Audio upload — PM only
router.post('/:id/upload',
    requireProjectMember,
    requireRole('PM'),
    (req, res, next) => {
        upload.single('audio')(req, res, (err) => {
            if (!err) return next();
            const msg = err.code === 'LIMIT_FILE_SIZE'
                ? 'File too large. Maximum size is 100 MB.'
                : err.message;
            res.status(400).json({ success: false, message: msg });
        });
    },
    meetingController.uploadMeeting
);

// Text notes — PM only
router.post('/:id/upload-text', requireProjectMember, requireRole('PM'), meetingController.uploadText);

// Requirements document — PM only (.txt/.md/.docx/.pdf)
router.post('/:id/upload-document',
    requireProjectMember,
    requireRole('PM'),
    (req, res, next) => {
        uploadDoc.single('document')(req, res, (err) => {
            if (!err) return next();
            const msg = err.code === 'LIMIT_FILE_SIZE'
                ? 'File too large. Maximum size is 15 MB.'
                : err.message;
            res.status(400).json({ success: false, message: msg });
        });
    },
    meetingController.uploadDocument
);

module.exports = router;
