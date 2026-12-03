import React, { useState } from 'react';
import { Copy, Check, GitFork, User, Sparkles, Pin } from 'lucide-react';
import { cn } from '../../utils/cn';
import { MarkdownRenderer } from './MarkdownRenderer';

export const MessageBubble = React.memo(({
  message,
  contextState = 'green', // 'green' | 'blue' | 'red' | 'purple'
  contextReason,
  onForkFromHere,
  onInspectContext,
  isRestored = false,
  isSelectable = false,
  isSelected = false,
  onToggleSelect,
}) => {
  const [copied, setCopied] = useState(false);
  const isAssistant = message.role === 'assistant';

  const copyContent = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={cn(
      "group relative flex items-start gap-3 py-4 px-4 rounded-xl transition-all",
      isSelectable ? "hover:bg-stone-100/60 dark:hover:bg-[#2B2A27]/70 cursor-pointer" : "hover:bg-stone-50/50 dark:hover:bg-[#262522]/60"
    )}>
      {/* Checkbox when in selective merge mode */}
      {isSelectable && (
        <div className="pt-1">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect && onToggleSelect(message.id)}
            className="w-4 h-4 rounded border-stone-300 dark:border-[#383733] text-claude-accent focus:ring-claude-accent/30 cursor-pointer"
          />
        </div>
      )}

      {/* Role Avatar */}
      <div className={cn(
        "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-sm font-semibold shadow-xs",
        isAssistant
          ? "bg-claude-accent text-white"
          : "bg-stone-200 dark:bg-[#2B2A27] text-stone-700 dark:text-[#F0EFEA] border border-transparent dark:border-[#383733]"
      )}>
        {isAssistant ? <Sparkles className="w-4 h-4" /> : <User className="w-4 h-4" />}
      </div>

      {/* Message Content Container */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-sm font-serif font-bold text-stone-900 dark:text-[#F0EFEA] tracking-tight">
            {isAssistant ? 'ContextFlow' : 'You'}
          </span>
          <span className="text-xs text-stone-500 dark:text-[#A8A79E]">
            {message.created_at ? new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
          </span>
          {isRestored && (
            <span className="inline-flex items-center gap-1 text-xs font-sans font-bold bg-amber-50 dark:bg-[#2D2820] text-amber-800 dark:text-[#E8BD8C] border border-amber-200 dark:border-[#4A3D2C] px-2 py-0.5 rounded-full">
              <Pin className="w-3 h-3 text-amber-600 dark:text-[#D97757]" />
              <span>Pinned</span>
            </span>
          )}
        </div>

        {/* Text */}
        <MarkdownRenderer content={message.content} />

        {/* Message Actions */}
        <div className="flex items-center gap-2.5 mt-2.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={copyContent}
            className="inline-flex items-center gap-1.5 text-xs text-claude-subtext dark:text-[#A8A79E] hover:text-claude-text dark:hover:text-[#F0EFEA] px-2 py-1 rounded-md hover:bg-stone-200/50 dark:hover:bg-[#2B2A27] transition-colors cursor-pointer font-sans font-semibold"
            title="Copy message"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {onForkFromHere && (
            <button
              onClick={() => onForkFromHere(message.id)}
              className="inline-flex items-center gap-1.5 text-xs text-claude-accent hover:text-claude-accent-hover px-2 py-1 rounded-md hover:bg-orange-50 dark:hover:bg-[#2D2820] transition-colors cursor-pointer font-sans font-semibold"
              title="Branch side conversation from this message"
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>Branch side conversation</span>
            </button>
          )}

          {onInspectContext && (
            <button
              onClick={() => onInspectContext(message)}
              className="inline-flex items-center gap-1.5 text-xs text-claude-subtext dark:text-[#A8A79E] hover:text-claude-text dark:hover:text-[#F0EFEA] px-2 py-1 rounded-md hover:bg-stone-200/50 dark:hover:bg-[#2B2A27] transition-colors cursor-pointer font-sans font-semibold"
              title="Inspect context allocation"
            >
              <span>Inspect Context</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

MessageBubble.displayName = 'MessageBubble';
