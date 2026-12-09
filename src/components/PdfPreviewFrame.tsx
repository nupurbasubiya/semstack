import { ExternalLink } from 'lucide-react';

interface PdfPreviewFrameProps {
  fileUrl: string;
  title: string;
  heightClass?: string;
}

export function PdfPreviewFrame({
  fileUrl,
  title,
  heightClass = 'h-[620px]',
}: PdfPreviewFrameProps) {
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100">
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-4">
        <p className="text-xs font-medium text-slate-700 truncate">
          PDF Document Preview — {title}
        </p>
        <a
          href={fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-700 hover:text-violet-900 whitespace-nowrap shrink-0"
        >
          Open in New Tab
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>

      <object
        data={`${fileUrl}#toolbar=1&navpanes=0`}
        type="application/pdf"
        className={`w-full ${heightClass} bg-slate-50`}
        aria-label={`PDF preview of ${title}`}
      >
        <iframe
          src={fileUrl}
          title={`PDF preview of ${title}`}
          className={`w-full ${heightClass} border-0 bg-slate-50`}
        />
      </object>
    </div>
  );
}
