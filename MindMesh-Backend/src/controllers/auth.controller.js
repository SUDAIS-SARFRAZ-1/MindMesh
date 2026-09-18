const authService = require('../services/auth.service');
const userModel = require('../models/user.model');
const { successResponse, errorResponse } = require('../utils/responseHelper');
const { validateEmail, isValidFormat } = require('../utils/emailValidator');

// Refresh token lives in a cookie; access token is returned in the response body
// and stored in frontend memory (never localStorage)
const refreshCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

const setRefreshCookie = (res, token) => {
    res.cookie('refreshToken', token, refreshCookieOptions);
};

const registerUser = async (req, res) => {
    try {
        const { fullName, email, password } = req.body;
        if (!fullName || !email || !password) {
            return errorResponse(res, 400, 'All fields are required');
        }

        // Validate format + confirm the email domain can actually receive mail
        const check = await validateEmail(email);
        if (!check.valid) return errorResponse(res, 400, check.reason);

        const { accessToken, refreshToken, user } = await authService.register(fullName, email.trim(), password);
        setRefreshCookie(res, refreshToken);
        return successResponse(res, 201, 'Registration successful', { accessToken, user });
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return errorResponse(res, 400, 'Email and password are required');
        }
        if (!isValidFormat(email)) {
            return errorResponse(res, 400, 'Please enter a valid email address.');
        }

        const { accessToken, refreshToken, user } = await authService.login(email.trim(), password);
        setRefreshCookie(res, refreshToken);
        return successResponse(res, 200, 'Login successful', { accessToken, user });
    } catch (error) {
        return errorResponse(res, 401, error.message);
    }
};

const refreshAccessToken = async (req, res) => {
    try {
        const token = req.cookies.refreshToken;
        if (!token) return errorResponse(res, 401, 'No refresh token provided');

        const { accessToken } = await authService.refresh(token);
        return successResponse(res, 200, 'Token refreshed', { accessToken });
    } catch (error) {
        return errorResponse(res, 403, error.message);
    }
};

const logoutUser = async (req, res) => {
    try {
        res.clearCookie('refreshToken', refreshCookieOptions);
        return successResponse(res, 200, 'Logged out successfully');
    } catch {
        return errorResponse(res, 500, 'Logout failed');
    }
};

const getMe = async (req, res) => {
    try {
        const user = await userModel.getUserById(req.user.userId);
        if (!user) return errorResponse(res, 404, 'User not found');
        return successResponse(res, 200, 'User profile', user);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const googleLogin = async (req, res) => {
    try {
        const { idToken } = req.body;
        if (!idToken) return errorResponse(res, 400, 'Google ID token is required');

        const { accessToken, refreshToken, user } = await authService.googleLogin(idToken);
        setRefreshCookie(res, refreshToken);
        return successResponse(res, 200, 'Google login successful', { accessToken, user });
    } catch {
        return errorResponse(res, 401, 'Invalid Google token or login failed');
    }
};

const githubLogin = async (req, res) => {
    try {
        const { code } = req.body;
        if (!code) return errorResponse(res, 400, 'GitHub authorization code is required');

        const { accessToken, refreshToken, user } = await authService.githubLogin(code);
        setRefreshCookie(res, refreshToken);
        return successResponse(res, 200, 'GitHub login successful', { accessToken, user });
    } catch (error) {
        console.error(error);
        return errorResponse(res, 401, 'GitHub login failed');
    }
};

// Called by Passport after a successful OAuth redirect.
// Puts the access token in a short-lived readable cookie so the frontend JS
// can pick it up on /auth/callback without it ever appearing in the URL.
const oauthCallback = (req, res) => {
    try {
        const { accessToken, refreshToken } = authService.issueTokens(req.user);

        setRefreshCookie(res, refreshToken);

        // Readable by JS (httpOnly: false) but expires in 60 s — frontend must consume immediately
        res.cookie('oauth_token', accessToken, {
            httpOnly: false,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 1000,
        });

        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
        res.redirect(`${frontendUrl}/login`);
    } catch {
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
        res.redirect(`${frontendUrl}/login?error=oauth_failed`);
    }
};

const updateProfile = async (req, res) => {
    try {
        const { fullName, email } = req.body;
        const fields = {};
        if (fullName) fields.full_name = fullName;
        if (email) {
            const check = await validateEmail(email);
            if (!check.valid) return errorResponse(res, 400, check.reason);
            fields.email = email.trim();
        }
        if (!Object.keys(fields).length) return errorResponse(res, 400, 'Provide fullName or email to update');

        const user = await userModel.updateUser(req.user.userId, fields);
        return successResponse(res, 200, 'Profile updated', user);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return errorResponse(res, 400, 'Current and new password are required');
        }
        await authService.changePassword(req.user.userId, currentPassword, newPassword);
        return successResponse(res, 200, 'Password updated successfully');
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const deleteAccount = async (req, res) => {
    try {
        await authService.deleteAccount(req.user.userId);
        res.clearCookie('refreshToken', refreshCookieOptions);
        return successResponse(res, 200, 'Account deleted');
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

module.exports = {
    registerUser, loginUser, refreshAccessToken, logoutUser, getMe, updateProfile,
    changePassword, deleteAccount,
    googleLogin, githubLogin,
    googleCallback: oauthCallback,
    githubCallback: oauthCallback,
};
