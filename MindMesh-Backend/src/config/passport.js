const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const userModel = require('../models/user.model');

passport.use(new GoogleStrategy(
    {
        clientID:     process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL:  process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback',
    },
    async (accessToken, refreshToken, profile, done) => {
        try {
            const email = profile.emails?.[0]?.value;
            if (!email) return done(new Error('No email returned from Google'), null);
            const name = profile.displayName || email;
            let user = await userModel.getUserByEmail(email);
            if (!user) user = await userModel.createUser(name, email, null);
            done(null, user);
        } catch (error) {
            done(error, null);
        }
    }
));

passport.use(new GitHubStrategy(
    {
        clientID:     process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET,
        callbackURL:  process.env.GITHUB_CALLBACK_URL || 'http://localhost:5000/api/auth/github/callback',
        scope:        ['user:email'],
    },
    async (accessToken, refreshToken, profile, done) => {
        try {
            let email = profile.emails?.[0]?.value;
            if (!email) email = `${profile.username}@github-user.com`;
            const name = profile.displayName || profile.username;
            let user = await userModel.getUserByEmail(email);
            if (!user) user = await userModel.createUser(name, email, null);
            done(null, user);
        } catch (error) {
            done(error, null);
        }
    }
));

module.exports = passport;
