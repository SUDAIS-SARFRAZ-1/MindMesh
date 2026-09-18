const express = require('express');
const router = express.Router();
const passport = require('../config/passport');
const authController = require('../controllers/auth.controller');
const { verifyToken } = require('../middlewares/auth.middleware');

// Public
router.post('/register', authController.registerUser);
router.post('/login',    authController.loginUser);
router.post('/refresh',  authController.refreshAccessToken);

// Google OAuth — redirect flow
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'], session: false }));
router.get('/google/callback',
    passport.authenticate('google', {
        session: false,
        failureRedirect: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/login?error=oauth_failed`,
    }),
    authController.googleCallback
);

// GitHub OAuth — redirect flow
router.get('/github', passport.authenticate('github', { scope: ['user:email'], session: false }));
router.get('/github/callback',
    passport.authenticate('github', {
        session: false,
        failureRedirect: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/login?error=oauth_failed`,
    }),
    authController.githubCallback
);

// POST kept for API / mobile clients
router.post('/google', authController.googleLogin);
router.post('/github', authController.githubLogin);

// Protected
router.post('/logout',    verifyToken, authController.logoutUser);
router.get('/me',         verifyToken, authController.getMe);
router.put('/profile',    verifyToken, authController.updateProfile);
router.put('/password',   verifyToken, authController.changePassword);
router.delete('/me',      verifyToken, authController.deleteAccount);

module.exports = router;
