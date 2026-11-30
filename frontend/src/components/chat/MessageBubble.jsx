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

  const contextColors = {
    green: 'bg-emerald-500 hover:bg-emerald-600',   // Directly included in LLM context
    blue: 'bg-blue-500 hover:bg-blue-600',          // Represented through summary
    red: 'bg-rose-500 hover:bg-rose-600',           // Excluded from latest request
    purple: 'bg-purple-500 hover:bg-purple-600',    // Retrieved from another conversation/branch
  };

  const contextLabels = {
    green: 'Directly included in current LLM context window (Click to inspect)',
    blue: 'Represented in current context via compressed summary (Click to inspect)',
    red: 'Excluded from recent LLM context request (Click to restore)',
    purple: 'Cross-retrieved from branch context (Click to inspect)',
  };

  return (
    <div className={cn(
      "group relative flex items-start gap-3 py-4 px-4 rounded-xl transition-all",
      isSelectable ? "hover:bg-stone-100/60 dark:hover:bg-[#24242C] cursor-pointer" : "hover:bg-stone-50/50 dark:hover:bg-[#1A1A20]"
    )}>
      {/* Checkbox when in selective merge mode */}
      {isSelectable && (
        <div className="pt-1">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect && onToggleSelect(message.id)}
            className="w-4 h-4 rounded border-stone-300 dark:border-stone-600 text-claude-accent focus:ring-claude-accent/30 cursor-pointer"
          />
        </div>
      )}

      {/* Role Avatar */}
      <div className={cn(
        "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-semibold shadow-xs",
        isAssistant
          ? "bg-claude-accent text-white"
          : "bg-stone-200 dark:bg-[#2C2C34] text-stone-700 dark:text-stone-200"
      )}>
        {isAssistant ? <Sparkles className="w-4 h-4" /> : <User className="w-4 h-4" />}
      </div>

      {/* Message Content Container */}
      <div className="flex-1 min-w-0 pr-6">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-heading font-bold text-claude-text dark:text-white tracking-tight">
            {isAssistant ? 'ContextFlow' : 'You'}
          </span>
          <span className="text-[10px] text-claude-muted dark:text-stone-400">
            {message.created_at ? new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
          </span>
          {isRestored && (
            <span className="inline-flex items-center gap-1 text-[10px] font-heading font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 px-1.5 py-0.2 rounded-full">
              <Pin className="w-2.5 h-2.5 text-amber-600" />
              <span>Pinned</span>
            </span>
          )}
        </div>

        {/* Text */}
        <MarkdownRenderer content={message.content} />

        {/* Message Actions */}
        <div className="flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={copyContent}
            className="inline-flex items-center gap-1 text-[11px] text-claude-subtext dark:text-stone-400 hover:text-claude-text dark:hover:text-white p-1 rounded hover:bg-stone-200/50 dark:hover:bg-[#2C2C36] transition-colors cursor-pointer font-heading"
            title="Copy message"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {onForkFromHere && (
            <button
              onClick={() => onForkFromHere(message.id)}
              className="inline-flex items-center gap-1 text-[11px] text-claude-accent hover:text-claude-accent-hover p-1 rounded hover:bg-orange-50 dark:hover:bg-orange-950/40 transition-colors cursor-pointer font-heading"
              title="Branch side conversation from this message"
            >
              <GitFork className="w-3 h-3" />
              <span>Branch side conversation</span>
            </button>
          )}

          {onInspectContext && (
            <button
              onClick={() => onInspectContext(message)}
              className="inline-flex items-center gap-1 text-[11px] text-claude-subtext dark:text-stone-400 hover:text-claude-text dark:hover:text-white p-1 rounded hover:bg-stone-200/50 dark:hover:bg-[#2C2C36] transition-colors cursor-pointer font-heading"
              title="Inspect context allocation"
            >
              <span>Inspect Context</span>
            </button>
          )}
        </div>
      </div>

      {/* Context Indicator Strip (Right Edge) - Interactive */}
      <button
        type="button"
        onClick={() => onInspectContext && onInspectContext(message)}
        className={cn(
          "absolute right-2 top-3 bottom-3 w-2 rounded-full transition-all cursor-pointer hover:w-3 focus:outline-none shadow-2xs",
          contextColors[contextState] || contextColors.green
        )}
        title={contextReason || contextLabels[contextState]}
      />
    </div>
  );
});

MessageBubble.displayName = 'MessageBubble';
