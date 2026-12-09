import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppPage } from '../components/Navbar';

interface AuthPageProps {
  onSuccess: (page: AppPage) => void;
}

type AuthMode = 'login' | 'register' | 'forgot' | 'claim-admin';

export function AuthPage({ onSuccess }: AuthPageProps) {
  const { adminClaimed, requiresBootstrapSecret, setUser, refreshAuth } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bootstrapSecret, setBootstrapSecret] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfoMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const loggedIn = await api.login({ email, password });
        setUser(loggedIn);
        await refreshAuth();
        onSuccess(
          loggedIn.role === 'ADMIN'
            ? 'admin'
            : loggedIn.role === 'REVIEWER'
            ? 'reviewer'
            : 'browse'
        );
      } else if (mode === 'register') {
        const created = await api.register({ fullName, email, password });
        setUser(created);
        await refreshAuth();
        onSuccess('browse');
      } else if (mode === 'claim-admin') {
        const admin = await api.claimAdmin({
          fullName,
          email,
          password,
          bootstrapSecret: requiresBootstrapSecret ? bootstrapSecret : undefined,
        });
        setUser(admin);
        await refreshAuth();
        onSuccess('admin');
      } else if (mode === 'forgot') {
        const res = await api.forgotPassword(email);
        setInfoMessage(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          {mode === 'login' && 'Sign in to SemStack'}
          {mode === 'register' && 'Create a student account'}
          {mode === 'forgot' && 'Reset your password'}
          {mode === 'claim-admin' && 'Claim initial administrator'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {mode === 'login' && 'Access your saved notes, uploads, and downloads.'}
          {mode === 'register' &&
            'All public registrations start with Student access. Reviewer and Admin roles are assigned by an Administrator.'}
          {mode === 'forgot' &&
            'Submit your registered email to request password recovery from your administrator.'}
          {mode === 'claim-admin' &&
            'One-time setup to initialize the first Administrator account for this SemStack workspace.'}
        </p>

        {/* Mode Switcher */}
        <div className="mt-5 flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign Up
          </button>
          {!adminClaimed && (
            <button
              type="button"
              onClick={() => switchMode('claim-admin')}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'claim-admin'
                  ? 'bg-white text-violet-800 shadow-sm'
                  : 'text-violet-700 hover:text-violet-900'
              }`}
            >
              Admin Setup
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {(mode === 'register' || mode === 'claim-admin') && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-slate-900">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Priya Sharma"
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-slate-900">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@university.edu"
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-slate-900"
                >
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-medium text-violet-700 hover:text-violet-900"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20"
              />
            </div>
          )}

          {mode === 'claim-admin' && requiresBootstrapSecret && (
            <div>
              <label
                htmlFor="auth-bootstrap"
                className="block text-sm font-medium text-slate-900"
              >
                Admin Bootstrap Passcode
              </label>
              <input
                id="auth-bootstrap"
                type="password"
                required
                value={bootstrapSecret}
                onChange={(e) => setBootstrapSecret(e.target.value)}
                placeholder="Enter ADMIN_BOOTSTRAP_SECRET"
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
              />
            </div>
          )}

          {error && (
            <p className="text-sm text-red-600 font-medium" role="alert">
              {error}
            </p>
          )}

          {infoMessage && (
            <div className="flex items-start gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{infoMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Student Account'
              : mode === 'claim-admin'
              ? 'Initialize Administrator Account'
              : 'Send Recovery Request'}
          </button>

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Back to Sign In
            </button>
          )}
        </form>

        {!adminClaimed && mode !== 'claim-admin' && (
          <div className="mt-6 pt-5 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-violet-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              First-time workspace setup: use the{' '}
              <button
                type="button"
                onClick={() => switchMode('claim-admin')}
                className="font-semibold text-violet-700 underline"
              >
                Admin Setup
              </button>{' '}
              tab to claim the initial Administrator account.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
