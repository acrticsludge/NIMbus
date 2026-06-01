'use client';

/**
 * Lightweight markdown renderer for chat messages.
 * Handles: **bold**, *italic*, `inline code`, ```code blocks```, and paragraphs.
 * Avoids adding heavy dependencies like react-markdown.
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInline(text: string): string {
  // Must be applied in order to avoid interference
  let html = escapeHtml(text);

  // Inline code (must come before bold/italic to protect backtick content)
  html = html.replace(/`([^`]+)`/g, '<code class="bg-surface-container-high text-primary px-1.5 py-0.5 rounded text-code-sm font-code-sm">$1</code>');

  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>');

  // Italic
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  return html;
}

function renderCodeBlock(text: string): string {
  // Split by triple backtick fences
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part) => {
      const match = part.match(/```(?:\w+)?\n?([\s\S]*?)```/);
      if (match) {
        const code = escapeHtml(match[1].trimEnd());
        return `<pre class="bg-surface-container-high text-text-primary rounded-lg p-4 overflow-x-auto text-code-sm font-code-sm leading-relaxed my-2 border border-border-subtle"><code>${code}</code></pre>`;
      }
      return renderInline(part);
    })
    .join('');
}

export function MarkdownContent({ text }: { text: string }) {
  if (!text) return null;

  // Split on blank lines for paragraphs
  const paragraphs = text.split(/\n\s*\n/);

  return (
    <>
      {paragraphs.map((para, i) => {
        const trimmed = para.trim();
        if (!trimmed) return null;

        // Check if it starts with a code block (no paragraph wrapper)
        if (trimmed.startsWith('```')) {
          return (
            <div
              key={i}
              className="text-body-md font-body-md leading-relaxed"
              dangerouslySetInnerHTML={{ __html: renderCodeBlock(trimmed) }}
            />
          );
        }

        // Check for inline code within a paragraph
        const hasCodeBlock = trimmed.includes('```');
        if (hasCodeBlock) {
          return (
            <div
              key={i}
              className="text-body-md font-body-md leading-relaxed"
              dangerouslySetInnerHTML={{ __html: renderCodeBlock(trimmed) }}
            />
          );
        }

        // Regular paragraph with inline formatting
        const html = renderInline(trimmed);
        // If contains block-level HTML (pre), don't wrap in <p>
        if (html.includes('<pre') || html.includes('<code')) {
          return (
            <div
              key={i}
              className="text-body-md font-body-md leading-relaxed"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        return (
          <p
            key={i}
            className="text-body-md font-body-md leading-relaxed"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </>
  );
}
