import { AppPage } from './Navbar';

interface FooterProps {
  onNavigate: (page: AppPage) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <p className="font-display text-base font-bold text-slate-900">SemStack</p>
          <p className="text-sm text-slate-500 mt-1">
            Your Semester. Your Notes. One Stack.
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-6 text-sm text-slate-600" aria-label="Footer">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="hover:text-slate-900 transition-colors"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('browse')}
            className="hover:text-slate-900 transition-colors"
          >
            Browse Notes
          </button>
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="hover:text-slate-900 transition-colors"
          >
            Upload Notes
          </button>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="hover:text-slate-900 transition-colors"
          >
            My Library
          </button>
        </nav>

        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} SemStack Academic Archive
        </p>
      </div>
    </footer>
  );
}
