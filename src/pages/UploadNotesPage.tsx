import React, { useRef, useState } from 'react';
import { CheckCircle2, FileUp, Lock, X } from 'lucide-react';
import { api, formatBytes } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  COURSE_OPTIONS,
  NoteRecord,
  SEMESTER_OPTIONS,
  SUBJECT_SUGGESTIONS,
  UNIT_OPTIONS,
} from '../types';
import { AppPage } from '../components/Navbar';

interface UploadNotesPageProps {
  onNavigate: (page: AppPage) => void;
}

const MAX_PDF_BYTES = 15 * 1024 * 1024;

export function UploadNotesPage({ onNavigate }: UploadNotesPageProps) {
  const { user, authReady } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState<string>(COURSE_OPTIONS[0]);
  const [semester, setSemester] = useState<string>(SEMESTER_OPTIONS[3]);
  const [subject, setSubject] = useState('');
  const [unit, setUnit] = useState<string>(UNIT_OPTIONS[0]);
  const [description, setDescription] = useState('');

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submittedNote, setSubmittedNote] = useState<NoteRecord | null>(null);

  if (!authReady) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <Lock className="w-8 h-8 text-violet-700 mx-auto" aria-hidden="true" />
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Sign in to upload notes
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Create a student account or sign in to submit PDF lecture notes. Uploaded notes enter
            our review queue before publishing.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="mt-6 px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            Sign In or Register
          </button>
        </div>
      </div>
    );
  }

  const handleFilePicked = (picked: File | undefined | null) => {
    setError(null);
    if (!picked) return;
    const isPdfMime = picked.type === 'application/pdf' || picked.type === 'application/x-pdf';
    const isPdfName = picked.name.toLowerCase().endsWith('.pdf');
    if (!isPdfMime && !isPdfName) {
      setError('Only PDF files (.pdf) are accepted.');
      return;
    }
    if (picked.size > MAX_PDF_BYTES) {
      setError('PDF exceeds the 15 MB maximum file size limit.');
      return;
    }
    if (picked.size === 0) {
      setError('The selected PDF file is empty.');
      return;
    }
    setFile(picked);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!file) {
      setError('Please select a PDF file to upload.');
      return;
    }
    if (title.trim().length < 4) {
      setError('Note title must be at least 4 characters.');
      return;
    }
    if (subject.trim().length < 2) {
      setError('Please enter or choose a subject.');
      return;
    }
    if (description.trim().length < 15) {
      setError('Please write a helpful description (minimum 15 characters).');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title.trim());
    formData.append('course', course);
    formData.append('semester', semester);
    formData.append('subject', subject.trim());
    formData.append('unit', unit);
    formData.append('description', description.trim());

    setUploading(true);
    setProgress(0);
    try {
      const res = await api.uploadNoteWithProgress(formData, (pct) => {
        setProgress(pct);
      });
      setSubmittedNote(res.note);
      setFile(null);
      setTitle('');
      setSubject('');
      setDescription('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  if (submittedNote) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Note submitted for review
            </h1>
          </div>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            <strong>{submittedNote.title}</strong> has been uploaded and assigned{' '}
            <span className="font-semibold text-amber-700">PENDING</span> status. A reviewer will
            inspect the PDF before it appears in Browse Notes.
          </p>

          <div className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 space-y-1">
            <p>
              {submittedNote.course} · {submittedNote.semester} · {submittedNote.subject} ·{' '}
              {submittedNote.unit}
            </p>
            <p className="tabular-nums">
              File: {submittedNote.fileName} ({formatBytes(submittedNote.fileSizeBytes)})
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              Track in My Library
            </button>
            <button
              type="button"
              onClick={() => {
                setSubmittedNote(null);
                setProgress(0);
              }}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Upload Another Note
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div>
        <h1 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
          Upload Notes
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Submit clean, legible PDF lecture notes or unit summaries. Maximum size 15 MB.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
      >
        {/* PDF File Picker */}
        <div>
          <label className="block text-sm font-medium text-slate-900">
            PDF Document <span className="text-red-600">*</span>
          </label>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFilePicked(e.dataTransfer.files?.[0]);
            }}
            className="mt-2 border-2 border-dashed border-slate-300 rounded-xl p-6 text-center bg-slate-50/60 hover:border-violet-500 transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => handleFilePicked(e.target.files?.[0])}
              className="sr-only"
              id="pdf-upload-input"
            />
            {file ? (
              <div className="flex items-center justify-between gap-4 text-left bg-white border border-slate-200 rounded-lg px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{file.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    PDF · {formatBytes(file.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  aria-label="Remove selected file"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div>
                <FileUp className="w-7 h-7 text-violet-700 mx-auto" aria-hidden="true" />
                <p className="mt-2 text-sm text-slate-700">
                  Drag and drop your PDF here, or{' '}
                  <label
                    htmlFor="pdf-upload-input"
                    className="font-semibold text-violet-700 hover:text-violet-900 cursor-pointer underline"
                  >
                    browse from device
                  </label>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  PDF format only · Up to 15 MB
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Title */}
        <div>
          <label htmlFor="note-title" className="block text-sm font-medium text-slate-900">
            Note Title <span className="text-red-600">*</span>
          </label>
          <input
            id="note-title"
            type="text"
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Process Synchronization & Deadlocks — Complete Unit 2"
            required
            className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20"
          />
        </div>

        {/* Course & Semester */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="note-course" className="block text-sm font-medium text-slate-900">
              Course <span className="text-red-600">*</span>
            </label>
            <select
              id="note-course"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
            >
              {COURSE_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="note-semester" className="block text-sm font-medium text-slate-900">
              Semester <span className="text-red-600">*</span>
            </label>
            <select
              id="note-semester"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
            >
              {SEMESTER_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Subject & Unit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="note-subject" className="block text-sm font-medium text-slate-900">
              Subject <span className="text-red-600">*</span>
            </label>
            <input
              id="note-subject"
              type="text"
              list="subject-suggestions"
              maxLength={100}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Operating Systems"
              required
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20"
            />
            <datalist id="subject-suggestions">
              {SUBJECT_SUGGESTIONS.map((sub) => (
                <option key={sub} value={sub} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="note-unit" className="block text-sm font-medium text-slate-900">
              Unit / Module <span className="text-red-600">*</span>
            </label>
            <select
              id="note-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
            >
              {UNIT_OPTIONS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Description */}
        <div>
          <label htmlFor="note-description" className="block text-sm font-medium text-slate-900">
            Description <span className="text-red-600">*</span>
          </label>
          <textarea
            id="note-description"
            rows={4}
            maxLength={1200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summarize topics, theorems, or solved exam questions covered in this PDF..."
            required
            className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20"
          />
        </div>

        {/* Upload Progress Bar */}
        {uploading && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Uploading PDF to SemStack...</span>
              <span className="tabular-nums">{progress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-violet-700 transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <p className="text-sm text-red-600 font-medium" role="alert">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-between gap-4 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Initial status will be set to <strong>PENDING</strong> until approved.
          </p>
          <button
            type="submit"
            disabled={uploading}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {uploading ? 'Uploading...' : 'Submit Note for Review'}
          </button>
        </div>
      </form>
    </div>
  );
}
