const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const axios = require('axios');
const userModel = require('../models/user.model');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const SALT_ROUNDS = 12;

// Access token is kept in browser memory only (never localStorage), so a longer
// TTL is safe — and it must outlast long operations like a 40-min transcription
// so the session never has to refresh mid-wait. Override via ACCESS_TOKEN_TTL.
const ACCESS_TOKEN_TTL  = process.env.ACCESS_TOKEN_TTL  || '2h';
const REFRESH_TOKEN_TTL = process.env.REFRESH_TOKEN_TTL || '7d';

const generateTokens = (user) => {
    const accessToken = jwt.sign(
        { userId: user.user_id, name: user.full_name },
        process.env.JWT_SECRET,
        { expiresIn: ACCESS_TOKEN_TTL }
    );
    const refreshToken = jwt.sign(
        { userId: user.user_id },
        process.env.JWT_SECRET,
        { expiresIn: REFRESH_TOKEN_TTL }
    );
    return { accessToken, refreshToken };
};

const register = async (fullName, email, password) => {
    const existing = await userModel.getUserByEmail(email);
    if (existing) throw new Error('User with this email already exists');

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const newUser = await userModel.createUser(fullName, email, passwordHash);

    const tokens = generateTokens(newUser);
    return { ...tokens, user: newUser };
};

const login = async (email, password) => {
    const user = await userModel.getUserByEmail(email);
    if (!user) throw new Error('Invalid email or password');

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) throw new Error('Invalid email or password');

    const tokens = generateTokens(user);
    delete user.password_hash;
    return { ...tokens, user };
};

const refresh = async (refreshToken) => {
    let decoded;
    try {
        decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
    } catch {
        throw new Error('Invalid or expired refresh token');
    }

    const user = await userModel.getUserById(decoded.userId);
    if (!user) throw new Error('User not found');

    const accessToken = jwt.sign(
        { userId: user.user_id, name: user.full_name },
        process.env.JWT_SECRET,
        { expiresIn: ACCESS_TOKEN_TTL }
    );
    return { accessToken };
};

const googleLogin = async (idToken) => {
    const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
    });

    const { email, name } = ticket.getPayload();

    let user = await userModel.getUserByEmail(email);
    if (!user) user = await userModel.createUser(name, email, null);

    const tokens = generateTokens(user);
    delete user.password_hash;
    return { ...tokens, user };
};

const githubLogin = async (code) => {
    const tokenResponse = await axios.post(
        'https://github.com/login/oauth/access_token',
        {
            client_id: process.env.GITHUB_CLIENT_ID,
            client_secret: process.env.GITHUB_CLIENT_SECRET,
            code,
        },
        { headers: { Accept: 'application/json' } }
    );

    const accessToken = tokenResponse.data.access_token;
    if (!accessToken) throw new Error('Failed to get GitHub access token');

    const userResponse = await axios.get('https://api.github.com/user', {
        headers: { Authorization: `Bearer ${accessToken}` },
    });

    let { name, email, login } = userResponse.data;

    if (!email) {
        const emailResponse = await axios.get('https://api.github.com/user/emails', {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        const primary = emailResponse.data.find(e => e.primary === true);
        email = primary ? primary.email : `${login}@github-user.com`;
    }

    const fullName = name || login;

    let user = await userModel.getUserByEmail(email);
    if (!user) user = await userModel.createUser(fullName, email, null);

    const tokens = generateTokens(user);
    delete user.password_hash;
    return { ...tokens, user };
};

// Used by OAuth callback handlers that receive a pre-authenticated user from Passport
const issueTokens = (user) => generateTokens(user);

const changePassword = async (userId, currentPassword, newPassword) => {
    const user = await userModel.getAuthById(userId);
    if (!user) throw new Error('User not found');
    if (!user.password_hash) {
        throw new Error('Your account uses social login (Google/GitHub) and has no password to change.');
    }
    const ok = await bcrypt.compare(currentPassword, user.password_hash);
    if (!ok) throw new Error('Current password is incorrect');
    if (!newPassword || newPassword.length < 8) {
        throw new Error('New password must be at least 8 characters');
    }
    const hash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await userModel.updatePassword(userId, hash);
};

const deleteAccount = async (userId) => {
    await userModel.deleteUser(userId);
};

module.exports = {
    register, login, refresh, googleLogin, githubLogin, issueTokens,
    changePassword, deleteAccount,
};
