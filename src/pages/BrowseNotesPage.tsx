import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { api, NotesListResponse } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { NoteCard } from '../components/NoteCard';
import { AppPage } from '../components/Navbar';

interface BrowseNotesPageProps {
  onOpenNote: (noteId: string) => void;
  onNavigate: (page: AppPage) => void;
}

export function BrowseNotesPage({ onOpenNote, onNavigate }: BrowseNotesPageProps) {
  const { user } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [queryText, setQueryText] = useState('');
  const [course, setCourse] = useState('ALL');
  const [semester, setSemester] = useState('ALL');
  const [subject, setSubject] = useState('ALL');
  const [unit, setUnit] = useState('ALL');
  const [sort, setSort] = useState<'newest' | 'popular'>('newest');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<NotesListResponse | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getNotes({
        q: queryText,
        course,
        semester,
        subject,
        unit,
        sort,
        page,
        limit: 9,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notes.');
    } finally {
      setLoading(false);
    }
  }, [queryText, course, semester, subject, unit, sort, page]);

  useEffect(() => {
    void fetchNotes();
  }, [fetchNotes]);

  useEffect(() => {
    if (!user) {
      setBookmarkedIds(new Set());
      return;
    }
    api
      .getLibrary()
      .then((lib) => {
        setBookmarkedIds(new Set(lib.bookmarks.map((b) => b.id)));
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setQueryText(searchInput.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleReset = () => {
    setSearchInput('');
    setQueryText('');
    setCourse('ALL');
    setSemester('ALL');
    setSubject('ALL');
    setUnit('ALL');
    setSort('newest');
    setPage(1);
  };

  const handleToggleBookmark = async (noteId: string) => {
    if (!user) {
      onNavigate('auth');
      return;
    }
    try {
      const res = await api.toggleBookmark(noteId);
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (res.bookmarked) next.add(noteId);
        else next.delete(noteId);
        return next;
      });
      setToast(res.bookmarked ? 'Saved to My Library.' : 'Removed from bookmarks.');
      setTimeout(() => setToast(null), 2500);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not update bookmark.');
      setTimeout(() => setToast(null), 3000);
    }
  };

  const hasActiveFilters =
    Boolean(queryText) ||
    course !== 'ALL' ||
    semester !== 'ALL' ||
    subject !== 'ALL' ||
    unit !== 'ALL';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
            Browse Notes
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Search verified, peer-reviewed academic PDFs across courses, semesters, and syllabus units.
          </p>
        </div>

        {/* Sort segmented control */}
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => {
              setSort('newest');
              setPage(1);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              sort === 'newest'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Newest
          </button>
          <button
            type="button"
            onClick={() => {
              setSort('popular');
              setPage(1);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              sort === 'popular'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Most Popular
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="mt-6 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by note title, subject, or topic..."
            aria-label="Search approved notes"
            className="w-full pl-10 pr-4 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={course}
            onChange={(e) => {
              setCourse(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by course"
            className="px-3 py-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
          >
            <option value="ALL">All Courses</option>
            {data?.facets.courses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={semester}
            onChange={(e) => {
              setSemester(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by semester"
            className="px-3 py-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
          >
            <option value="ALL">All Semesters</option>
            {data?.facets.semesters.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by subject"
            className="px-3 py-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
          >
            <option value="ALL">All Subjects</option>
            {data?.facets.subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <select
            value={unit}
            onChange={(e) => {
              setUnit(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by unit"
            className="px-3 py-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-600"
          >
            <option value="ALL">All Units</option>
            {data?.facets.units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleReset}
            disabled={!hasActiveFilters && sort === 'newest'}
            className="inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Filters
          </button>
        </div>
      </div>

      {/* Result Count & Toast */}
      <div className="mt-6 flex items-center justify-between gap-4 text-xs text-slate-500">
        <p className="tabular-nums">
          {data ? `Showing ${data.items.length} of ${data.total} approved notes` : 'Loading archive...'}
        </p>
        {toast && <p className="font-medium text-violet-700">{toast}</p>}
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-52 bg-white border border-slate-200 rounded-xl p-6 animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="mt-6 bg-white border border-red-200 rounded-xl p-8 text-center">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => void fetchNotes()}
            className="mt-4 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            Retry
          </button>
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="mt-6 bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No matching notes found
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            Try clearing one of your subject or semester filters, or upload your own notes for this
            course.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              Upload PDF Note
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.items.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                isBookmarked={bookmarkedIds.has(note.id)}
                onOpen={onOpenNote}
                onToggleBookmark={handleToggleBookmark}
              />
            ))}
          </div>

          {/* Pagination */}
          {data.totalPages > 1 && (
            <div className="mt-10 flex items-center justify-between border-t border-slate-200 pt-6">
              <p className="text-xs text-slate-500 tabular-nums">
                Page {data.page} of {data.totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={data.page >= data.totalPages}
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
