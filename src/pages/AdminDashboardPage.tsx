import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { AdminOverviewResponse, api, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { AppPage } from '../components/Navbar';

interface AdminDashboardPageProps {
  onNavigate: (page: AppPage) => void;
  onOpenNote: (noteId: string) => void;
}

type AdminTab = 'users' | 'notes' | 'reports' | 'activity';

export function AdminDashboardPage({ onNavigate, onOpenNote }: AdminDashboardPageProps) {
  const { user, authReady } = useAuth();
  const [tab, setTab] = useState<AdminTab>('users');
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [noteStatusFilter, setNoteStatusFilter] = useState('ALL');

  const [resetTargetUid, setResetTargetUid] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState('');

  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  const isAdmin = user?.role === 'ADMIN';

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load administrator console.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAdminData();
    } else if (authReady) {
      setLoading(false);
    }
  }, [authReady, isAdmin, loadAdminData]);

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <ShieldAlert className="w-8 h-8 text-red-600 mx-auto" aria-hidden="true" />
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Administrator access required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This dashboard is restricted to authorized SemStack Administrators.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('browse')}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            Return to Browse Notes
          </button>
        </div>
      </div>
    );
  }

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleRoleChange = async (uid: string, role: UserRole) => {
    setError(null);
    try {
      await api.updateUserRole(uid, role);
      showNotice(`Updated role to ${role}.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user role.');
    }
  };

  const handleAdminPasswordReset = async (uid: string) => {
    if (tempPassword.length < 8) {
      setError('Temporary password must be at least 8 characters.');
      return;
    }
    setError(null);
    try {
      await api.adminResetUserPassword(uid, tempPassword);
      setResetTargetUid(null);
      setTempPassword('');
      showNotice('User password reset completed.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    setError(null);
    try {
      await api.deleteNote(noteId);
      showNotice('Note and PDF deleted.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete note.');
    }
  };

  const handleResolveReport = async (
    reportId: string,
    status: 'RESOLVED' | 'DISMISSED',
    removeNote: boolean
  ) => {
    setError(null);
    try {
      await api.resolveReport(reportId, {
        status,
        resolutionNote: resolutionNotes[reportId] || undefined,
        removeNote,
      });
      showNotice(
        removeNote
          ? 'Report resolved and note unpublished.'
          : `Report marked as ${status}.`
      );
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update report.');
    }
  };

  const filteredUsers =
    data?.users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.role.toLowerCase().includes(userSearch.toLowerCase())
    ) || [];

  const filteredNotes =
    data?.notes.filter((n) =>
      noteStatusFilter === 'ALL' ? true : n.status === noteStatusFilter
    ) || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
            Admin Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Manage users and reviewer permissions, oversee notes, resolve community reports, and monitor activity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('reviewer')}
          className="px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 self-start whitespace-nowrap"
        >
          Open Review Queue ({data?.stats.pendingNotes ?? 0})
        </button>
      </div>

      {/* Overview KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Registered Users</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {data?.stats.totalUsers ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Reviewers</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {data?.stats.reviewers ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Approved Notes</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {data?.stats.approvedNotes ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Pending Queue</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {data?.stats.pendingNotes ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Open Reports</p>
          <p className="mt-1 font-display text-2xl font-bold text-red-700 tabular-nums">
            {data?.stats.openReports ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Downloads</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {data?.stats.totalDownloads.toLocaleString() ?? '—'}
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          {notice}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors tabular-nums ${
            tab === 'users'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Users & Reviewers ({data?.users.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab('notes')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors tabular-nums ${
            tab === 'notes'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          All Notes ({data?.notes.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab('reports')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors tabular-nums ${
            tab === 'reports'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Reported Notes ({data?.reports.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab('activity')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors ${
            tab === 'activity'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Platform Activity
        </button>
      </div>

      {loading ? (
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : (
        <>
          {/* USERS & REVIEWERS */}
          {tab === 'users' && data && (
            <div className="space-y-6">
              {data.passwordResets.some((r) => r.status === 'PENDING') && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <p className="text-xs font-semibold text-amber-900">
                    Pending Password Recovery Requests
                  </p>
                  <div className="mt-2 space-y-2">
                    {data.passwordResets
                      .filter((r) => r.status === 'PENDING')
                      .map((reqItem) => (
                        <div
                          key={reqItem.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 bg-white border border-amber-200 rounded-lg px-3 py-2"
                        >
                          <span>
                            {reqItem.fullName} ({reqItem.email}) requested reset on{' '}
                            {formatDate(reqItem.createdAt)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTargetUid(reqItem.userId);
                              setTempPassword('');
                            }}
                            className="font-semibold text-violet-700 hover:text-violet-900"
                          >
                            Set Temporary Password
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative w-full sm:max-w-xs">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Filter users by name, email, or role..."
                      className="w-full pl-9 pr-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-violet-600"
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    Assign Reviewer or Administrator roles below.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4">Joined</th>
                        <th className="py-3 px-4 text-right">Recovery</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredUsers.map((u) => (
                        <tr key={u.uid} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900">{u.fullName}</td>
                          <td className="py-3 px-4 text-xs text-slate-600">{u.email}</td>
                          <td className="py-3 px-4">
                            <select
                              aria-label={`Role for ${u.fullName}`}
                              value={u.role}
                              onChange={(e) =>
                                handleRoleChange(u.uid, e.target.value as UserRole)
                              }
                              className="px-2.5 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-violet-600"
                            >
                              <option value="STUDENT">STUDENT</option>
                              <option value="REVIEWER">REVIEWER</option>
                              <option value="ADMIN">ADMIN</option>
                            </select>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {formatDate(u.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {resetTargetUid === u.uid ? (
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="password"
                                  placeholder="New password (8+)"
                                  value={tempPassword}
                                  onChange={(e) => setTempPassword(e.target.value)}
                                  className="px-2 py-1 text-xs border border-slate-300 rounded w-36"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAdminPasswordReset(u.uid)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setResetTargetUid(null)}
                                  className="px-2 py-1 text-xs text-slate-500"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setResetTargetUid(u.uid);
                                  setTempPassword('');
                                }}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-violet-700"
                              >
                                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                                Reset Password
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ALL NOTES */}
          {tab === 'notes' && data && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['ALL', 'APPROVED', 'PENDING', 'REJECTED'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setNoteStatusFilter(st)}
                      className={`px-3 py-1 text-xs font-medium rounded-md ${
                        noteStatusFilter === st
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-500 tabular-nums">
                  {filteredNotes.length} notes
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">Title</th>
                      <th className="py-3 px-4">Subject / Course</th>
                      <th className="py-3 px-4">Contributor</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Downloads</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredNotes.map((n) => (
                      <tr key={n.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-medium text-slate-900 max-w-xs truncate">
                          {n.title}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {n.subject} · {n.semester}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{n.uploaderName}</td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          <span
                            className={
                              n.status === 'APPROVED'
                                ? 'text-emerald-700'
                                : n.status === 'REJECTED'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }
                          >
                            {n.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 text-right tabular-nums">
                          {n.downloadCount}
                        </td>
                        <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenNote(n.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 hover:text-violet-900"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(n.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REPORTED NOTES */}
          {tab === 'reports' && data && (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {data.reports.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-600">
                  No reports have been submitted.
                </div>
              ) : (
                data.reports.map((rep) => (
                  <div key={rep.id} className="p-5 sm:p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          rep.status === 'OPEN'
                            ? 'text-red-700'
                            : rep.status === 'RESOLVED'
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {rep.status}
                      </span>
                      <span className="text-slate-500 tabular-nums">
                        Reported by {rep.reporterName} on {formatDate(rep.createdAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        {rep.noteTitle || rep.noteId}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onOpenNote(rep.noteId)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 hover:text-violet-900"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        Inspect Note
                      </button>
                    </div>

                    <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                      {rep.reason}
                    </p>

                    {rep.status === 'OPEN' ? (
                      <div className="pt-2 space-y-2.5">
                        <input
                          type="text"
                          value={resolutionNotes[rep.id] || ''}
                          onChange={(e) =>
                            setResolutionNotes((prev) => ({
                              ...prev,
                              [rep.id]: e.target.value,
                            }))
                          }
                          placeholder="Optional resolution note (or reason for unpublishing)..."
                          className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleResolveReport(rep.id, 'RESOLVED', true)}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700"
                          >
                            Resolve & Unpublish Note
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveReport(rep.id, 'RESOLVED', false)}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                          >
                            Mark Resolved (Keep Note)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveReport(rep.id, 'DISMISSED', false)}
                            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                          >
                            Dismiss Report
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Handled by {rep.resolvedBy || 'Admin'}
                        {rep.resolutionNote ? ` — ${rep.resolutionNote}` : ''}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* PLATFORM ACTIVITY */}
          {tab === 'activity' && data && (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {data.activityLogs.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No activity logged yet.
                </div>
              ) : (
                data.activityLogs.map((log) => (
                  <div
                    key={log.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono text-slate-500 mr-2">{log.action}</span>
                      <span className="text-slate-800">{log.summary}</span>
                    </div>
                    <span className="text-slate-400 tabular-nums shrink-0">
                      {formatDate(log.createdAt)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
