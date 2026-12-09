import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Download,
  Flag,
} from 'lucide-react';
import { api, formatBytes, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { NoteRecord } from '../types';
import { AppPage } from '../components/Navbar';
import { PdfPreviewFrame } from '../components/PdfPreviewFrame';

interface NoteDetailsPageProps {
  noteId: string;
  onNavigate: (page: AppPage) => void;
}

export function NoteDetailsPage({ noteId, onNavigate }: NoteDetailsPageProps) {
  const { user } = useAuth();
  const [note, setNote] = useState<NoteRecord | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  const loadNote = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getNoteDetail(noteId);
      setNote(res.note);
      setIsBookmarked(res.isBookmarked);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load note details.');
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    void loadNote();
  }, [loadNote]);

  const handleBookmark = async () => {
    if (!user) {
      onNavigate('auth');
      return;
    }
    if (!note) return;
    try {
      const res = await api.toggleBookmark(note.id);
      setIsBookmarked(res.bookmarked);
      setFeedback(res.bookmarked ? 'Note saved to My Library.' : 'Removed from My Library.');
      setTimeout(() => setFeedback(null), 2500);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to update bookmark.');
    }
  };

  const handleDownload = () => {
    if (!note) return;
    const downloadUrl = `${note.fileUrl}?download=1`;
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = note.fileName || 'semstack-note.pdf';
    document.body.appendChild(link);
    link.click();
    link.remove();

    if (note.status === 'APPROVED') {
      setNote((prev) =>
        prev ? { ...prev, downloadCount: prev.downloadCount + 1 } : prev
      );
    }
    setFeedback('Download started.');
    setTimeout(() => setFeedback(null), 2500);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('auth');
      return;
    }
    if (!note) return;
    if (reportReason.trim().length < 10) {
      setReportError('Please describe the issue in at least 10 characters.');
      return;
    }

    setSubmittingReport(true);
    setReportError(null);
    try {
      await api.submitReport(note.id, reportReason.trim());
      setShowReportForm(false);
      setReportReason('');
      setFeedback('Report submitted for Administrator review.');
      setTimeout(() => setFeedback(null), 3500);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="h-8 w-40 bg-slate-200 rounded animate-pulse" />
        <div className="mt-6 h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !note) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-10">
          <h1 className="font-display text-xl font-bold text-slate-900">
            Note unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-600">{error || 'This note could not be found.'}</p>
          <button
            type="button"
            onClick={() => onNavigate('browse')}
            className="mt-6 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            Back to Browse Notes
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <button
        type="button"
        onClick={() => onNavigate('browse')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Browse Notes
      </button>

      {/* Main Detail Header */}
      <div className="mt-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-violet-700">{note.course}</span>
              <span aria-hidden="true">·</span>
              <span>{note.semester}</span>
              <span aria-hidden="true">·</span>
              <span>{note.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{note.unit}</span>
            </div>

            <h1 className="mt-2.5 font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {note.title}
            </h1>

            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              {note.description}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
              <span>
                Uploaded by <strong className="font-medium text-slate-800">{note.uploaderName}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Published {formatDate(note.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Size {formatBytes(note.fileSizeBytes)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-medium text-slate-700">
                {note.downloadCount} downloads
              </span>
            </div>

            {note.status !== 'APPROVED' && (
              <div className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                Status: {note.status}
                {note.rejectionReason ? ` — ${note.rejectionReason}` : ''}
              </div>
            )}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap lg:flex-col gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download PDF
            </button>

            {note.status === 'APPROVED' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleBookmark}
                  className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium border rounded-lg transition-colors whitespace-nowrap ${
                    isBookmarked
                      ? 'bg-violet-50 border-violet-300 text-violet-800 hover:bg-violet-100'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Bookmark
                    className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  {isBookmarked ? 'Bookmarked' : 'Bookmark'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onNavigate('auth');
                      return;
                    }
                    setShowReportForm((v) => !v);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 transition-colors whitespace-nowrap"
                >
                  <Flag className="w-4 h-4" aria-hidden="true" />
                  Report
                </button>
              </div>
            )}
          </div>
        </div>

        {feedback && (
          <div className="mt-4 flex items-center gap-2 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            {feedback}
          </div>
        )}

        {/* Report Form Drawer */}
        {showReportForm && (
          <form
            onSubmit={handleReportSubmit}
            className="mt-6 pt-6 border-t border-slate-200 max-w-xl"
          >
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Report an issue with this note
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Flag inaccurate content, corrupted PDF pages, copyright issues, or misplaced semester metadata.
            </p>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Explain what is wrong with this note..."
              className="mt-3 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-violet-600"
              required
            />
            {reportError && <p className="mt-1.5 text-xs text-red-600">{reportError}</p>}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="submit"
                disabled={submittingReport}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {submittingReport ? 'Submitting...' : 'Submit Report'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowReportForm(false);
                  setReportError(null);
                }}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Inline PDF Preview */}
      <div className="mt-6">
        <PdfPreviewFrame fileUrl={note.fileUrl} title={note.title} />
      </div>
    </div>
  );
}
