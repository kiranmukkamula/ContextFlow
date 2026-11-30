import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export const MarkdownRenderer = ({ content }) => {
  if (!content) return null;

  return (
    <div className="text-sm text-claude-text leading-relaxed font-sans break-words max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ node, ...props }) => <h1 className="text-lg font-bold text-claude-text mt-4 mb-2 first:mt-0" {...props} />,
          h2: ({ node, ...props }) => <h2 className="text-base font-semibold text-claude-text mt-3.5 mb-1.5 first:mt-0" {...props} />,
          h3: ({ node, ...props }) => <h3 className="text-sm font-semibold text-claude-text mt-3 mb-1 first:mt-0" {...props} />,
          h4: ({ node, ...props }) => <h4 className="text-xs font-semibold text-claude-text mt-2.5 mb-1 first:mt-0" {...props} />,
          p: ({ node, ...props }) => <p className="mb-2.5 leading-relaxed last:mb-0" {...props} />,
          ul: ({ node, ...props }) => <ul className="list-disc pl-5 my-2 space-y-1" {...props} />,
          ol: ({ node, ...props }) => <ol className="list-decimal pl-5 my-2 space-y-1" {...props} />,
          li: ({ node, ...props }) => <li className="leading-relaxed" {...props} />,
          strong: ({ node, ...props }) => <strong className="font-semibold text-claude-text" {...props} />,
          blockquote: ({ node, ...props }) => (
            <blockquote className="border-l-3 border-claude-accent/60 pl-3.5 my-2.5 text-stone-600 italic bg-stone-50/60 py-1 rounded-r" {...props} />
          ),
          table: ({ node, ...props }) => (
            <div className="my-3 overflow-x-auto rounded-lg border border-stone-200 shadow-2xs">
              <table className="min-w-full text-xs divide-y divide-stone-200 border-collapse" {...props} />
            </div>
          ),
          thead: ({ node, ...props }) => <thead className="bg-stone-100/90 text-stone-800 font-semibold" {...props} />,
          tbody: ({ node, ...props }) => <tbody className="divide-y divide-stone-200 bg-white" {...props} />,
          tr: ({ node, ...props }) => <tr className="hover:bg-stone-50/80 transition-colors" {...props} />,
          th: ({ node, ...props }) => <th className="px-3 py-2 text-left font-semibold text-stone-700 tracking-wider" {...props} />,
          td: ({ node, ...props }) => <td className="px-3 py-2 text-stone-800 align-top" {...props} />,
          code: ({ node, inline, className, children, ...props }) => {
            const isCodeBlock = !inline && (className || String(children).includes('\n'));
            if (isCodeBlock) {
              return (
                <div className="my-3 rounded-lg overflow-hidden border border-stone-800 bg-stone-900 shadow-xs">
                  <pre className="p-3 overflow-x-auto font-mono text-xs text-stone-100 leading-snug">
                    <code {...props}>{children}</code>
                  </pre>
                </div>
              );
            }
            return (
              <code className="bg-stone-100 text-stone-800 px-1.5 py-0.5 rounded font-mono text-xs border border-stone-200/80 font-medium" {...props}>
                {children}
              </code>
            );
          },
          hr: () => <hr className="my-3.5 border-stone-200" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
