import { useMemo } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({
  gfm: true,
  breaks: true,
});

interface MarkdownViewerProps {
  content: string;
  emptyMessage?: string;
}

export function MarkdownViewer({
  content,
  emptyMessage = 'Este bloco de notas ainda está vazio.',
}: MarkdownViewerProps) {
  const html = useMemo(() => {
    if (!content.trim()) return '';
    const rawHtml = marked.parse(content) as string;
    return DOMPurify.sanitize(rawHtml);
  }, [content]);

  if (!content.trim()) {
    return (
      <div className="py-16 text-center text-sm text-slate-400 dark:text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div
      className="prose prose-slate max-w-none dark:prose-invert prose-headings:scroll-mt-20 prose-a:text-indigo-600 dark:prose-a:text-indigo-400 prose-pre:bg-slate-900 prose-pre:text-slate-100"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
