import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export const MarkdownRenderer = ({ content }) => {
  if (!content) return null;

  return (
    <div className="text-[15px] md:text-base text-stone-900 dark:text-[#F0EFEA] leading-[1.7] font-sans break-words max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ node, ...props }) => <h1 className="text-2xl font-heading font-extrabold text-stone-950 dark:text-[#F0EFEA] mt-5 mb-2.5 first:mt-0 tracking-tight" {...props} />,
          h2: ({ node, ...props }) => <h2 className="text-xl font-heading font-bold text-stone-950 dark:text-[#F0EFEA] mt-4 mb-2 first:mt-0 tracking-tight" {...props} />,
          h3: ({ node, ...props }) => <h3 className="text-lg font-heading font-bold text-stone-950 dark:text-[#F0EFEA] mt-3.5 mb-1.5 first:mt-0" {...props} />,
          h4: ({ node, ...props }) => <h4 className="text-base font-heading font-semibold text-stone-950 dark:text-[#F0EFEA] mt-3 mb-1 first:mt-0" {...props} />,
          p: ({ node, ...props }) => <p className="mb-3 leading-[1.7] last:mb-0 text-stone-900 dark:text-[#F0EFEA]" {...props} />,
          ul: ({ node, ...props }) => <ul className="list-disc pl-6 my-2.5 space-y-1.5 text-stone-900 dark:text-[#F0EFEA]" {...props} />,
          ol: ({ node, ...props }) => <ol className="list-decimal pl-6 my-2.5 space-y-1.5 text-stone-900 dark:text-[#F0EFEA]" {...props} />,
          li: ({ node, ...props }) => <li className="leading-[1.7] text-stone-900 dark:text-[#F0EFEA]" {...props} />,
          strong: ({ node, ...props }) => <strong className="font-bold text-stone-950 dark:text-white" {...props} />,
          em: ({ node, ...props }) => <em className="italic text-stone-900 dark:text-[#F0EFEA]" {...props} />,
          blockquote: ({ node, ...props }) => (
            <blockquote className="border-l-4 border-claude-accent pl-4 my-3 text-stone-800 dark:text-[#F0EFEA] italic bg-stone-100/60 dark:bg-[#252422] py-1.5 rounded-r-lg" {...props} />
          ),
          table: ({ node, ...props }) => (
            <div className="my-3.5 overflow-x-auto rounded-xl border border-stone-200 dark:border-[#383733] shadow-2xs">
              <table className="min-w-full text-sm divide-y divide-stone-200 dark:divide-[#383733] border-collapse" {...props} />
            </div>
          ),
          thead: ({ node, ...props }) => <thead className="bg-stone-100 dark:bg-[#262522] text-stone-950 dark:text-[#F0EFEA] font-semibold" {...props} />,
          tbody: ({ node, ...props }) => <tbody className="divide-y divide-stone-200 dark:divide-[#383733] bg-white dark:bg-[#212120]" {...props} />,
          tr: ({ node, ...props }) => <tr className="hover:bg-stone-50 dark:hover:bg-[#2B2A27] transition-colors" {...props} />,
          th: ({ node, ...props }) => <th className="px-4 py-2.5 text-left font-bold text-stone-950 dark:text-[#F0EFEA] text-xs tracking-wider uppercase font-sans" {...props} />,
          td: ({ node, ...props }) => <td className="px-4 py-2.5 text-stone-900 dark:text-[#F0EFEA] text-sm align-top leading-relaxed font-sans" {...props} />,
          code: ({ node, inline, className, children, ...props }) => {
            const isCodeBlock = !inline && (className || String(children).includes('\n'));
            if (isCodeBlock) {
              return (
                <div className="my-3.5 rounded-xl overflow-hidden border border-stone-800 dark:border-[#383733] bg-[#181716] shadow-sm">
                  <pre className="p-4 overflow-x-auto font-mono text-[13px] text-[#F0EFEA] leading-relaxed">
                    <code {...props}>{children}</code>
                  </pre>
                </div>
              );
            }
            return (
              <code className="bg-stone-100 dark:bg-[#2B2A27] text-stone-900 dark:text-[#F0EFEA] px-1.5 py-0.5 rounded-md font-mono text-[13px] border border-stone-200/80 dark:border-[#383733] font-medium" {...props}>
                {children}
              </code>
            );
          },
          hr: () => <hr className="my-4 border-stone-200 dark:border-[#33322E]" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
