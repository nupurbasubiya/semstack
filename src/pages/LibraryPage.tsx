import { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Lock,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { api, formatBytes, formatDate, LibraryResponse } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { NoteCard } from '../components/NoteCard';
import { AppPage } from '../components/Navbar';

interface LibraryPageProps {
  onOpenNote: (noteId: string) => void;
  onNavigate: (page: AppPage) => void;
}

type LibraryTab = 'bookmarks' | 'uploads' | 'downloads';

export function LibraryPage({ onOpenNote, onNavigate }: LibraryPageProps) {
  const { user, authReady } = useAuth();
  const [tab, setTab] = useState<LibraryTab>('bookmarks');
  const [data, setData] = useState<LibraryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLibrary = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLibrary();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your library.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady && user) {
      void loadLibrary();
    } else if (authReady) {
      setLoading(false);
    }
  }, [authReady, user, loadLibrary]);

  const handleRemoveBookmark = async (noteId: string) => {
    try {
      await api.toggleBookmark(noteId);
      setData((prev) =>
        prev
          ? { ...prev, bookmarks: prev.bookmarks.filter((n) => n.id !== noteId) }
          : prev
      );
    } catch {
      // Ignore transient errors
    }
  };

  const handleDeleteUpload = async (noteId: string) => {
    try {
      await api.deleteNote(noteId);
      setData((prev) =>
        prev
          ? { ...prev, uploads: prev.uploads.filter((n) => n.id !== noteId) }
          : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete submission.');
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <Lock className="w-8 h-8 text-violet-700 mx-auto" aria-hidden="true" />
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Sign in to access My Library
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage your bookmarked study notes, check approval status on uploaded PDFs, and
            revisit your download history.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="mt-6 px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
            My Library
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Your saved bookmarks, uploaded PDF approval status, and download history.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors self-start whitespace-nowrap"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          Upload Note
        </button>
      </div>

      {/* Section Switcher */}
      <div className="mt-6 inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setTab('bookmarks')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
            tab === 'bookmarks'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Bookmarked Notes ({data?.bookmarks.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab('uploads')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
            tab === 'uploads'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          My Uploads & Status ({data?.uploads.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab('downloads')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
            tab === 'downloads'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Download History ({data?.downloads.length ?? 0})
        </button>
      </div>

      {error && (
        <div className="mt-6 bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-44 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="mt-6">
          {/* Bookmarked Notes */}
          {tab === 'bookmarks' && (
            <>
              {!data || data.bookmarks.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                  <Bookmark className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
                  <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
                    No bookmarked notes yet
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Bookmark study guides while browsing to keep them one click away.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('browse')}
                    className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                  >
                    Browse Notes
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {data.bookmarks.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      isBookmarked={true}
                      onOpen={onOpenNote}
                      onToggleBookmark={handleRemoveBookmark}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {/* My Uploads & Approval Status */}
          {tab === 'uploads' && (
            <>
              {!data || data.uploads.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                  <Upload className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
                  <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
                    You have not uploaded any notes yet
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Share your lecture PDFs with peers and track reviewer feedback here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('upload')}
                    className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                  >
                    Upload Your First PDF
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {data.uploads.map((note) => (
                    <div
                      key={note.id}
                      className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5 text-xs">
                          {note.status === 'APPROVED' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Approved
                            </span>
                          )}
                          {note.status === 'PENDING' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              Pending Review
                            </span>
                          )}
                          {note.status === 'REJECTED' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              Rejected
                            </span>
                          )}
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-slate-500">
                            {note.course} · {note.semester} · {note.subject} · {note.unit}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenNote(note.id)}
                          className="mt-1.5 text-left font-display text-base font-semibold text-slate-900 hover:text-violet-700 transition-colors"
                        >
                          {note.title}
                        </button>

                        <p className="mt-1 text-xs text-slate-500 tabular-nums">
                          Uploaded {formatDate(note.createdAt)} · {formatBytes(note.fileSizeBytes)} ·{' '}
                          {note.downloadCount} downloads
                        </p>

                        {note.status === 'REJECTED' && note.rejectionReason && (
                          <p className="mt-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                            <strong>Reviewer feedback:</strong> {note.rejectionReason}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenNote(note.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          Preview
                        </button>
                        {note.status !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUpload(note.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Download History */}
          {tab === 'downloads' && (
            <>
              {!data || data.downloads.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                  <Download className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
                  <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
                    No downloads recorded yet
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Notes you download while signed in appear here for quick access.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('browse')}
                    className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                  >
                    Explore Notes
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                          <th className="py-3 px-4">Note Title</th>
                          <th className="py-3 px-4">Subject & Unit</th>
                          <th className="py-3 px-4">Course</th>
                          <th className="py-3 px-4 text-right">Downloaded</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {data.downloads.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-medium text-slate-900">
                              {item.note.title}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              {item.note.subject} · {item.note.unit}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              {item.note.course}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-500 text-right tabular-nums whitespace-nowrap">
                              {formatDate(item.downloadedAt)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => onOpenNote(item.noteId)}
                                className="text-xs font-semibold text-violet-700 hover:text-violet-900 whitespace-nowrap"
                              >
                                Open PDF
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
