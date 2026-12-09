import React, { useState } from 'react';
import { CheckCircle2, LogOut, Shield } from 'lucide-react';
import { api, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppPage } from '../components/Navbar';

interface ProfilePageProps {
  onNavigate: (page: AppPage) => void;
}

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, authReady, setUser, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  if (!authReady) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">Not signed in</h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in to view and manage your SemStack account profile.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="mt-6 px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    try {
      const res = await api.updateProfile(fullName);
      setUser(res.user);
      setProfileMsg('Profile updated.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to update profile.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    setPwdErr(null);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      setPwdMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : 'Unable to change password.');
    }
  };

  const handleLogout = async () => {
    await logout();
    onNavigate('home');
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
            Account Profile
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Role: <strong className="text-slate-900">{user.role}</strong> · Member since{' '}
            <span className="tabular-nums">{formatDate(user.createdAt)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 self-start"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          Sign Out
        </button>
      </div>

      {(user.role === 'REVIEWER' || user.role === 'ADMIN') && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-slate-800">
            <Shield className="w-4 h-4 text-violet-700" aria-hidden="true" />
            <span>
              Elevated workspace access enabled for <strong>{user.role}</strong>.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('reviewer')}
              className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200"
            >
              Open Reviewer Dashboard
            </button>
            {user.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                Open Admin Dashboard
              </button>
            )}
          </div>
        </div>
      )}

      {/* Profile Details Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-semibold text-slate-900">Personal Information</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
            />
          </div>
          <div>
            <label htmlFor="prof-email" className="block text-sm font-medium text-slate-700">
              Email Address
            </label>
            <input
              id="prof-email"
              type="email"
              disabled
              value={user.email}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-lg cursor-not-allowed"
            />
          </div>
        </div>

        {profileErr && <p className="text-xs text-red-600">{profileErr}</p>}
        {profileMsg && (
          <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            {profileMsg}
          </p>
        )}

        <div>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            Save Changes
          </button>
        </div>
      </form>

      {/* Security / Change Password */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-semibold text-slate-900">Change Password</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cur-pwd" className="block text-sm font-medium text-slate-700">
              Current Password
            </label>
            <input
              id="cur-pwd"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
            />
          </div>
          <div>
            <label htmlFor="new-pwd" className="block text-sm font-medium text-slate-700">
              New Password (min 8 chars)
            </label>
            <input
              id="new-pwd"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
            />
          </div>
        </div>

        {pwdErr && <p className="text-xs text-red-600">{pwdErr}</p>}
        {pwdMsg && (
          <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            {pwdMsg}
          </p>
        )}

        <div>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200"
          >
            Update Password
          </button>
        </div>
      </form>
    </div>
  );
}
