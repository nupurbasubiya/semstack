import { Bookmark, Download, FileText } from 'lucide-react';
import { formatBytes, formatDate } from '../lib/api';
import { NoteRecord } from '../types';

interface NoteCardProps {
  note: NoteRecord;
  isBookmarked?: boolean;
  onOpen: (noteId: string) => void;
  onToggleBookmark?: (noteId: string) => void;
}

export function NoteCard({
  note,
  isBookmarked = false,
  onOpen,
  onToggleBookmark,
}: NoteCardProps) {
  return (
    <article className="group bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between transition-colors hover:border-slate-300">
      <div>
        {/* Zero-pill quiet kicker */}
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <p className="truncate">
            {note.subject} <span aria-hidden="true">·</span> {note.semester}
          </p>
          {onToggleBookmark && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleBookmark(note.id);
              }}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark note'}
              className={`p-1.5 rounded-md transition-colors shrink-0 ${
                isBookmarked
                  ? 'text-violet-700 bg-violet-50 hover:bg-violet-100'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpen(note.id)}
          className="mt-2.5 text-left w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 rounded"
        >
          <h3 className="font-display text-lg font-semibold text-slate-900 leading-snug group-hover:text-violet-800 transition-colors line-clamp-2">
            {note.title}
          </h3>
        </button>

        <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-2">
          {note.description}
        </p>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-4 text-xs text-slate-500">
        <div className="min-w-0 truncate">
          <span className="font-medium text-slate-700">{note.course}</span>
          <span aria-hidden="true"> · </span>
          <span>{note.unit}</span>
          <span aria-hidden="true"> · </span>
          <span className="tabular-nums">{formatBytes(note.fileSizeBytes)}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0 tabular-nums">
          <span className="inline-flex items-center gap-1 text-slate-600">
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {note.downloadCount}
          </span>
          <button
            type="button"
            onClick={() => onOpen(note.id)}
            className="inline-flex items-center gap-1 font-medium text-slate-900 hover:text-violet-700 transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            Open
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
        <span className="truncate">By {note.uploaderName}</span>
        <span className="tabular-nums shrink-0">{formatDate(note.createdAt)}</span>
      </div>
    </article>
  );
}
