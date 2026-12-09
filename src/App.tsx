import { useCallback, useEffect, useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { AppPage, Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { BrowseNotesPage } from './pages/BrowseNotesPage';
import { NoteDetailsPage } from './pages/NoteDetailsPage';
import { UploadNotesPage } from './pages/UploadNotesPage';
import { LibraryPage } from './pages/LibraryPage';
import { AuthPage } from './pages/AuthPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReviewerDashboardPage } from './pages/ReviewerDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

function parseHashRoute(): { page: AppPage; noteId: string | null } {
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw || raw === '/') return { page: 'home', noteId: null };
  const parts = raw.split('/').filter(Boolean);
  if (parts[0] === 'note' && parts[1]) {
    return { page: 'note', noteId: decodeURIComponent(parts[1]) };
  }
  const validPages: AppPage[] = [
    'home',
    'browse',
    'upload',
    'library',
    'auth',
    'profile',
    'reviewer',
    'admin',
  ];
  if (validPages.includes(parts[0] as AppPage)) {
    return { page: parts[0] as AppPage, noteId: null };
  }
  return { page: 'home', noteId: null };
}

function AppShell() {
  const initial = parseHashRoute();
  const [page, setPage] = useState<AppPage>(initial.page);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(initial.noteId);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute();
      setPage(next.page);
      setSelectedNoteId(next.noteId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextPage: AppPage) => {
    setPage(nextPage);
    if (nextPage !== 'note') {
      setSelectedNoteId(null);
      window.location.hash = nextPage === 'home' ? '' : `#/${nextPage}`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openNote = useCallback((noteId: string) => {
    setSelectedNoteId(noteId);
    setPage('note');
    window.location.hash = `#/note/${encodeURIComponent(noteId)}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar currentPage={page} onNavigate={navigate} />

      <main className="flex-1">
        {page === 'home' && <HomePage onNavigate={navigate} onOpenNote={openNote} />}
        {page === 'browse' && <BrowseNotesPage onOpenNote={openNote} onNavigate={navigate} />}
        {page === 'note' && selectedNoteId && (
          <NoteDetailsPage noteId={selectedNoteId} onNavigate={navigate} />
        )}
        {page === 'upload' && <UploadNotesPage onNavigate={navigate} />}
        {page === 'library' && <LibraryPage onOpenNote={openNote} onNavigate={navigate} />}
        {page === 'auth' && <AuthPage onSuccess={navigate} />}
        {page === 'profile' && <ProfilePage onNavigate={navigate} />}
        {page === 'reviewer' && <ReviewerDashboardPage onNavigate={navigate} />}
        {page === 'admin' && (
          <AdminDashboardPage onNavigate={navigate} onOpenNote={openNote} />
        )}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
