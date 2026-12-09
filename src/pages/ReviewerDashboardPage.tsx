import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, ShieldAlert, XCircle } from 'lucide-react';
import { api, formatBytes, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { NoteRecord } from '../types';
import { AppPage } from '../components/Navbar';
import { PdfPreviewFrame } from '../components/PdfPreviewFrame';

interface ReviewerDashboardPageProps {
  onNavigate: (page: AppPage) => void;
}

export function ReviewerDashboardPage({ onNavigate }: ReviewerDashboardPageProps) {
  const { user, authReady } = useAuth();
  const [tab, setTab] = useState<'pending' | 'reviewed'>('pending');
  const [pending, setPending] = useState<NoteRecord[]>([]);
  const [reviewed, setReviewed] = useState<NoteRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const isAuthorized = user && (user.role === 'REVIEWER' || user.role === 'ADMIN');

  const loadQueue = useCallback(async () => {
    if (!isAuthorized) return;
    setLoading(true);
    try {
      const res = await api.getReviewQueue();
      setPending(res.pending);
      setReviewed(res.reviewed);
      setSelectedId((prev) => {
        const list = tab === 'pending' ? res.pending : res.reviewed;
        if (prev && list.some((n) => n.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load review queue.');
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, tab]);

  useEffect(() => {
    if (authReady && isAuthorized) {
      void loadQueue();
    } else if (authReady) {
      setLoading(false);
    }
  }, [authReady, isAuthorized, loadQueue]);

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <ShieldAlert className="w-8 h-8 text-red-600 mx-auto" aria-hidden="true" />
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Reviewer access required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Only accounts assigned the Reviewer or Administrator role by an Admin can inspect and
            moderate pending submissions.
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

  const activeList = tab === 'pending' ? pending : reviewed;
  const selectedNote = activeList.find((n) => n.id === selectedId) || activeList[0] || null;

  const handleApprove = async (noteId: string) => {
    setProcessing(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await api.approveNote(noteId);
      setActionSuccess('Note approved and published to Browse Notes.');
      setRejectionReason('');
      await loadQueue();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to approve note.');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (noteId: string) => {
    setActionError(null);
    setActionSuccess(null);
    if (rejectionReason.trim().length < 10) {
      setActionError('Please enter a clear rejection reason (minimum 10 characters).');
      return;
    }

    setProcessing(true);
    try {
      await api.rejectNote(noteId, rejectionReason.trim());
      setActionSuccess('Note rejected with feedback sent to the contributor.');
      setRejectionReason('');
      await loadQueue();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to reject note.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
            Reviewer Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Inspect pending PDF submissions, verify syllabus alignment, and publish or return with feedback.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => {
              setTab('pending');
              setSelectedId(pending[0]?.id || null);
              setActionError(null);
              setActionSuccess(null);
            }}
            className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors tabular-nums ${
              tab === 'pending'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pending Queue ({pending.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('reviewed');
              setSelectedId(reviewed[0]?.id || null);
              setActionError(null);
              setActionSuccess(null);
            }}
            className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors tabular-nums ${
              tab === 'reviewed'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Reviewed History ({reviewed.length})
          </button>
        </div>
      </div>

      {actionSuccess && (
        <div className="mt-5 flex items-center gap-2 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          {actionSuccess}
        </div>
      )}

      {loading ? (
        <div className="mt-6 h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : activeList.length === 0 ? (
        <div className="mt-6 bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Clock className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
            {tab === 'pending' ? 'Pending queue is clear' : 'No reviewed notes yet'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {tab === 'pending'
              ? 'All submitted student notes have been reviewed.'
              : 'Reviewed submissions will appear here once moderated.'}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Submission List */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-[760px] overflow-y-auto">
            {activeList.map((item) => {
              const isSelected = selectedNote?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setRejectionReason('');
                    setActionError(null);
                  }}
                  className={`w-full text-left p-4 transition-colors ${
                    isSelected ? 'bg-violet-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 truncate">
                      {item.subject} · {item.unit}
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        item.status === 'APPROVED'
                          ? 'text-emerald-700'
                          : item.status === 'REJECTED'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 font-display text-sm font-semibold text-slate-900 line-clamp-2">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    By {item.uploaderName} · {formatDate(item.createdAt)}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Inspection Workspace */}
          {selectedNote && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    {selectedNote.course} · {selectedNote.semester} · {selectedNote.subject} ·{' '}
                    {selectedNote.unit}
                  </p>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {formatBytes(selectedNote.fileSizeBytes)}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-xl font-bold text-slate-900">
                  {selectedNote.title}
                </h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {selectedNote.description}
                </p>
                <p className="mt-3 text-xs text-slate-500">
                  Contributor: <strong className="text-slate-800">{selectedNote.uploaderName}</strong>
                </p>

                {selectedNote.status === 'PENDING' ? (
                  <div className="mt-6 pt-5 border-t border-slate-200 space-y-4">
                    <div>
                      <label
                        htmlFor="reject-reason"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Rejection reason (required only if rejecting)
                      </label>
                      <textarea
                        id="reject-reason"
                        rows={2}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g., Pages 3-5 are blurry or missing Unit 2 coverage..."
                        className="mt-1.5 w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-violet-600"
                      />
                    </div>

                    {actionError && (
                      <p className="text-xs font-medium text-red-600" role="alert">
                        {actionError}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={processing}
                        onClick={() => handleApprove(selectedNote.id)}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Approve & Publish
                      </button>

                      <button
                        type="button"
                        disabled={processing}
                        onClick={() => handleReject(selectedNote.id)}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-red-700 bg-white border border-red-300 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors"
                      >
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        Reject Note
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-600">
                    <p>
                      Decision: <strong>{selectedNote.status}</strong> by{' '}
                      {selectedNote.reviewedBy || 'Reviewer'}
                      {selectedNote.reviewedAt ? ` on ${formatDate(selectedNote.reviewedAt)}` : ''}
                    </p>
                    {selectedNote.rejectionReason && (
                      <p className="mt-1.5 text-red-700">
                        Rejection reason: {selectedNote.rejectionReason}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <PdfPreviewFrame
                fileUrl={selectedNote.fileUrl}
                title={selectedNote.title}
                heightClass="h-[520px]"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
