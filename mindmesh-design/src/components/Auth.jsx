import React, { useState, useEffect } from 'react';
import { Share2, ArrowRight, Github, Mail, Lock, User, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TYPO_DOMAINS = {
  'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com', 'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com', 'gmail.cm': 'gmail.com', 'gamil.com': 'gmail.com',
  'hotmail.con': 'hotmail.com', 'outlook.con': 'outlook.com', 'yahoo.con': 'yahoo.com',
};

// Client-side first-pass: format + obvious typos. The server does the real
// MX/domain check on submit.
const checkEmail = (email) => {
  const e = email.trim().toLowerCase();
  if (!e) return '';
  if (!EMAIL_RE.test(e)) return 'Enter a valid email address.';
  const domain = e.split('@')[1];
  if (TYPO_DOMAINS[domain]) return `Did you mean @${TYPO_DOMAINS[domain]}?`;
  return '';
};

const Auth = ({ initialMode = 'login', onBack }) => {
  const [mode, setMode] = useState(initialMode);
  const isLogin = mode === 'login';

  const [fullName, setFullName] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [error, setError]       = useState('');
  const [busy, setBusy]         = useState(false);

  const { login, register, consumeOAuthToken } = useAuth();

  // After Google/GitHub OAuth, backend sets a short-lived 'oauth_token' cookie
  // and redirects back to /login. Pick it up here and complete sign-in.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    if (params.get('error') === 'oauth_failed') {
      setError('OAuth sign-in failed. Please try again.');
      return;
    }

    const match = document.cookie.match(/(?:^|;\s*)oauth_token=([^;]+)/);
    if (match) {
      const token = decodeURIComponent(match[1]);
      document.cookie = 'oauth_token=; Max-Age=0; path=/'; // consume immediately
      setBusy(true);
      consumeOAuthToken(token)
        .catch(() => setError('OAuth sign-in failed. Please try again.'))
        .finally(() => setBusy(false));
    }
  }, [consumeOAuthToken]);

  // Redirect to backend — Passport.js owns the full OAuth flow.
  // Backend needs: GET /api/auth/google  +  GET /api/auth/google/callback
  //                GET /api/auth/github  +  GET /api/auth/github/callback
  const handleGoogleClick = () => { window.location.href = '/api/auth/google'; };
  const handleGithubClick = () => { window.location.href = '/api/auth/github'; };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Block obviously-invalid emails before hitting the server
    const emErr = checkEmail(email);
    if (emErr) { setEmailError(emErr); return; }
    setEmailError('');

    setBusy(true);
    try {
      if (isLogin) {
        await login({ email: email.trim(), password });
      } else {
        await register({ fullName, email: email.trim(), password });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex">

      {/* LEFT: Form */}
      <div className="w-full lg:w-1/2 p-8 sm:p-12 lg:p-24 flex flex-col justify-center relative">
        <button
          onClick={onBack}
          className="absolute top-8 left-8 text-sm text-neutral-500 hover:text-brand-blue font-medium"
        >
          ← Back to Website
        </button>

        <div className="max-w-md w-full mx-auto">
          {/* Header */}
          <div className="mb-10">
            <div className="flex items-center gap-2 mb-6">
              <div className="p-1.5 bg-brand-purple rounded-md">
                <Share2 size={20} className="text-white -rotate-90" />
              </div>
              <span className="text-xl font-bold tracking-tight">MindMesh</span>
            </div>
            <h1 className="text-3xl font-bold text-neutral-900 mb-2">
              {isLogin ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="text-neutral-500">
              {isLogin
                ? 'Enter your details to access your workspace.'
                : 'Start managing projects on autopilot today.'}
            </p>
          </div>

          {/* Error banner */}
          {error && (
            <div className="flex items-center gap-2 mb-6 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              <AlertCircle size={16} className="shrink-0" />
              {error}
            </div>
          )}

          {/* OAuth buttons */}
          <div className="space-y-3 mb-8">
            <button
              type="button"
              onClick={handleGoogleClick}
              disabled={busy}
              className="w-full flex items-center justify-center gap-3 py-2.5 border border-neutral-200 rounded-lg font-medium text-neutral-700 hover:bg-neutral-50 transition-colors disabled:opacity-50"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </button>

            <button
              type="button"
              onClick={handleGithubClick}
              disabled={busy}
              className="w-full flex items-center justify-center gap-3 py-2.5 border border-neutral-200 rounded-lg font-medium text-neutral-700 hover:bg-neutral-50 transition-colors disabled:opacity-50"
            >
              <Github size={20} />
              Continue with GitHub
            </button>
          </div>

          <div className="relative mb-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-neutral-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-neutral-500">Or continue with email</span>
            </div>
          </div>

          {/* Email/password form */}
          <form className="space-y-4" onSubmit={handleSubmit}>
            {!isLogin && (
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Full Name</label>
                <div className="relative">
                  <User size={18} className="absolute left-3 top-2.5 text-neutral-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-neutral-300 rounded-lg focus:border-brand-blue focus:ring-1 focus:ring-brand-blue outline-none"
                    placeholder="John Doe"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail size={18} className={`absolute left-3 top-2.5 ${emailError ? 'text-red-400' : 'text-neutral-400'}`} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); if (emailError) setEmailError(''); }}
                  onBlur={() => setEmailError(checkEmail(email))}
                  className={`w-full pl-10 pr-4 py-2 border rounded-lg outline-none focus:ring-1 ${
                    emailError
                      ? 'border-red-300 focus:border-red-400 focus:ring-red-400'
                      : 'border-neutral-300 focus:border-brand-blue focus:ring-brand-blue'}`}
                  placeholder="name@gmail.com"
                />
              </div>
              {emailError && <p className="mt-1 text-xs text-red-500 flex items-center gap-1"><AlertCircle size={12} /> {emailError}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">Password</label>
              <div className="relative">
                <Lock size={18} className="absolute left-3 top-2.5 text-neutral-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-neutral-300 rounded-lg focus:border-brand-blue focus:ring-1 focus:ring-brand-blue outline-none"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-brand-blue hover:bg-brand-darkBlue text-white font-bold rounded-lg shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy ? 'Please wait…' : isLogin ? 'Sign In' : 'Create Account'}
              {!busy && <ArrowRight size={18} />}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-neutral-600">
            {isLogin ? "Don't have an account? " : 'Already have an account? '}
            <button
              onClick={() => { setMode(isLogin ? 'signup' : 'login'); setError(''); }}
              className="font-bold text-brand-blue hover:underline"
            >
              {isLogin ? 'Sign up' : 'Log in'}
            </button>
          </p>
        </div>
      </div>

      {/* RIGHT: Visual */}
      <div className="hidden lg:flex w-1/2 bg-neutral-900 relative overflow-hidden items-center justify-center p-12">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-brand-blue/20 rounded-full blur-[100px]" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-brand-purple/20 rounded-full blur-[100px]" />
        <div className="relative z-10 text-center max-w-lg">
          <div className="mb-8 flex justify-center">
            <div className="w-16 h-16 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center text-white border border-white/20">
              <Share2 size={32} className="-rotate-90" />
            </div>
          </div>
          <h2 className="text-4xl font-bold text-white mb-6">
            Automate your sprint planning with AI.
          </h2>
          <p className="text-lg text-neutral-400 leading-relaxed">
            "MindMesh reduced our administrative overhead by 80% in the first week. It's like having a project manager who never sleeps."
          </p>
          <div className="mt-8 flex items-center justify-center gap-4">
            <div className="flex -space-x-2">
              <div className="w-8 h-8 rounded-full bg-blue-600 border-2 border-neutral-900 flex items-center justify-center text-[10px] font-bold text-white">JD</div>
              <div className="w-8 h-8 rounded-full bg-purple-600 border-2 border-neutral-900 flex items-center justify-center text-[10px] font-bold text-white">SM</div>
              <div className="w-8 h-8 rounded-full bg-orange-600 border-2 border-neutral-900 flex items-center justify-center text-[10px] font-bold text-white">TR</div>
              <div className="w-8 h-8 rounded-full bg-neutral-700 border-2 border-neutral-900 flex items-center justify-center text-[10px] font-bold text-white">+</div>
            </div>
            <span className="text-sm text-neutral-400">Join 2,000+ developers</span>
          </div>
        </div>
      </div>

    </div>
  );
};

export default Auth;
