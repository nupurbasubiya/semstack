import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FileCheck2, FolderKanban, Upload } from 'lucide-react';
import { api } from '../lib/api';
import { NoteRecord, PlatformStats } from '../types';
import { AppPage } from '../components/Navbar';
import { NoteCard } from '../components/NoteCard';

interface HomePageProps {
  onNavigate: (page: AppPage) => void;
  onOpenNote: (noteId: string) => void;
}

export function HomePage({ onNavigate, onOpenNote }: HomePageProps) {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [recentNotes, setRecentNotes] = useState<NoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [heroImgError, setHeroImgError] = useState(false);
  const [reviewImgError, setReviewImgError] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadHomeData() {
      try {
        const [statsRes, notesRes] = await Promise.all([
          api.getStats(),
          api.getNotes({ sort: 'newest', limit: 6 }),
        ]);
        if (!active) return;
        setStats(statsRes);
        setRecentNotes(notesRes.items);
      } catch {
        // Keep graceful defaults if initial load fails
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadHomeData();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="bg-slate-50">
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-violet-700">
                Your Semester. Your Notes. One Stack.
              </p>
              <h1
                className="mt-3 font-display font-bold text-slate-900 tracking-tight leading-[1.1]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Verified academic notes organized for every semester.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                SemStack brings student lecture PDFs, syllabus unit breakdowns, and peer-reviewed
                study guides into one structured archive. Search by course, semester, subject,
                and unit without sifting through dead links.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('browse')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
                >
                  Browse Notes
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('upload')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
                >
                  <Upload className="w-4 h-4 text-violet-700" aria-hidden="true" />
                  Upload Notes
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_semstack_desk_1796803169080.jpg"
                    alt="Bright university study workspace with organized lecture notebooks and laptop"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 to-violet-50">
                    <BookOpen className="w-10 h-10 text-slate-700 mb-3" />
                    <p className="font-display font-semibold text-slate-900">
                      Structured Semester Study Archive
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width 4-column Platform Statistics Strip */}
          <div className="mt-12 pt-10 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div>
              <p className="text-xs font-medium text-slate-500">Approved Study PDFs</p>
              <p className="mt-1 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats ? stats.approvedNotes : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Verified Downloads</p>
              <p className="mt-1 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats ? stats.totalDownloads.toLocaleString() : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Active Subjects</p>
              <p className="mt-1 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats ? stats.activeSubjects : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Contributing Students</p>
              <p className="mt-1 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats ? stats.contributors : '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Built for academic precision, not cluttered drives
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Every PDF uploaded to SemStack follows a strict syllabus taxonomy and passes reviewer
            inspection before reaching the public library.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <FolderKanban className="w-5 h-5 text-violet-700" aria-hidden="true" />
            <h3 className="mt-4 font-display text-lg font-semibold text-slate-900">
              Course, Semester & Unit Indexing
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Filter notes down to the exact syllabus unit and subject instead of hunting through
              unlabeled chat attachments.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <FileCheck2 className="w-5 h-5 text-violet-700" aria-hidden="true" />
            <h3 className="mt-4 font-display text-lg font-semibold text-slate-900">
              Mandatory Reviewer Approval
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              New submissions enter a pending queue where designated reviewers preview the PDF and
              verify accuracy before publication.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <CheckCircle2 className="w-5 h-5 text-violet-700" aria-hidden="true" />
            <h3 className="mt-4 font-display text-lg font-semibold text-slate-900">
              Personal Study Library
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Bookmark key units, track approval feedback on your uploads, and revisit your complete
              download history anytime.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-5">
              <div className="h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                {!reviewImgError ? (
                  <img
                    src="/src/assets/images/editorial_peer_review_1796803171618.jpg"
                    alt="Printed university syllabus and engineering diagrams with pen on matte desk"
                    referrerPolicy="no-referrer"
                    onError={() => setReviewImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 bg-slate-100 text-slate-600 text-sm">
                    Peer Review Workflow
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                How SemStack works
              </h2>
              <p className="mt-2 text-base text-slate-600">
                A transparent three-step workflow from student notes to verified semester archive.
              </p>

              <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
                <div className="py-5">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    01. Upload structured PDF notes
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    Registered students upload PDF files up to 15 MB tagged with course, semester,
                    subject, and unit. Every upload begins in Pending status.
                  </p>
                </div>

                <div className="py-5">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    02. Reviewer quality verification
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    Authorized reviewers inspect the embedded PDF directly in the Review Queue,
                    approving clear notes or providing a specific rejection reason.
                  </p>
                </div>

                <div className="py-5">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    03. Discover, preview, bookmark & download
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    Approved notes go live immediately in Browse Notes with inline PDF preview,
                    one-click downloads, bookmarks, and community reporting.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recently Uploaded Notes Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Recently approved notes
            </h2>
            <p className="mt-2 text-base text-slate-600">
              Latest peer-reviewed PDFs ready for preview and download.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('browse')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-900 transition-colors whitespace-nowrap shrink-0"
          >
            View all notes
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-52 bg-white border border-slate-200 rounded-xl p-6 animate-pulse"
              />
            ))}
          </div>
        ) : recentNotes.length === 0 ? (
          <div className="mt-8 bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm text-slate-600">No approved notes have been published yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="mt-4 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              Upload the first PDF
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentNotes.map((note) => (
              <NoteCard key={note.id} note={note} onOpen={onOpenNote} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
