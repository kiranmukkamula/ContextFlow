import React, { useState, useRef, useEffect } from 'react';
import { ArrowUp, Sparkles, Zap, ChevronDown, Check } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useChatStore } from '../../stores/chatStore';

// Dedicated Two-Tone Capsule Icon Graphic
export const CapsuleIcon = ({ className = "w-4 h-4", ...props }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <defs>
      <linearGradient id="cfCapsuleGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.9" />
        <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.85" />
        <stop offset="50.1%" stopColor="#ffffff" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0.9" />
      </linearGradient>
    </defs>
    <path
      d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"
      fill="url(#cfCapsuleGradient)"
    />
    <path d="m8.5 8.5 7 7" stroke="#d97706" strokeWidth="2" />
  </svg>
);

export const ChatComposer = ({
  onSendMessage,
  isLoading = false,
  placeholder = "Message ContextFlow...",
  disabled = false,
  onOpenCapsule,
}) => {
  const [content, setContent] = useState('');
  const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
  const textareaRef = useRef(null);

  const { availableModels, selectedModelId, setSelectedModelId, loadAvailableModels } = useChatStore();

  useEffect(() => {
    if (loadAvailableModels) {
      loadAvailableModels();
    }
  }, [loadAvailableModels]);

  const activeModel =
    (availableModels || []).find((m) => m.id === selectedModelId || m.model === selectedModelId || m.provider === selectedModelId) ||
    availableModels?.[0] ||
    DEFAULT_MODELS[0];

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [content]);

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (!content.trim() || isLoading || disabled) return;
    onSendMessage(content.trim());
    setContent('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 pb-4">
      <form
        onSubmit={handleSubmit}
        className={cn(
          "rounded-2xl bg-white dark:bg-[#1C1C22] border border-claude-border dark:border-[#2F2F38] shadow-xs transition-shadow focus-within:shadow-md focus-within:border-claude-accent/50 dark:focus-within:border-claude-accent/60 flex flex-col relative",
          disabled && "opacity-60 bg-stone-50 dark:bg-[#16161A]"
        )}
      >
        <div className="w-full px-4 pt-3 pb-1">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled || isLoading}
            rows={1}
            className="w-full min-h-[44px] max-h-48 resize-none bg-transparent text-sm text-claude-text dark:text-[#EDEDF0] placeholder-claude-muted/70 dark:placeholder-stone-500 focus:outline-none leading-relaxed block font-sans"
          />
        </div>

        <div className="px-3 py-2 bg-stone-50/50 dark:bg-[#18181D] border-t border-stone-100 dark:border-[#2A2A33] rounded-b-2xl flex items-center justify-between gap-2">
          {/* Left Actions: Model Switcher & Capsule */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Model Switcher Dropdown */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsModelMenuOpen((prev) => !prev)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] font-heading font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-[#25252C] hover:bg-stone-200/80 dark:hover:bg-[#2E2E38] border border-stone-200/80 dark:border-[#383844] transition-colors shadow-2xs cursor-pointer"
                title="Click to switch AI Model"
              >
                {activeModel?.provider === 'gemini' ? (
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                ) : (
                  <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                )}
                <span className="font-heading font-bold text-stone-800 dark:text-white">{activeModel?.name || 'Gemini Flash'}</span>
                <ChevronDown className="w-3 h-3 text-stone-400" />
              </button>

              {/* Dropdown Menu */}
              {isModelMenuOpen && (
                <>
                  {/* Backdrop to close */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsModelMenuOpen(false)}
                  />
                  <div className="absolute left-0 bottom-full mb-2 w-72 bg-white dark:bg-[#1F1F26] rounded-xl shadow-2xl border border-claude-border dark:border-[#33333F] p-1.5 z-50 animate-in fade-in slide-in-from-bottom-2">
                    <div className="px-2.5 py-1.5 text-[10px] font-heading font-bold uppercase tracking-wider text-claude-muted dark:text-stone-400 border-b border-stone-100 dark:border-[#2E2E38] flex items-center justify-between">
                      <span>Select AI Model</span>
                      <span className="text-[9px] bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded font-heading font-semibold">Active: {activeModel?.name}</span>
                    </div>

                    <div className="mt-1 space-y-1">
                      {(availableModels?.length ? availableModels : DEFAULT_MODELS).map((m) => {
                        const isSelected = m.id === activeModel?.id || m.model === activeModel?.model || m.id === selectedModelId;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setSelectedModelId(m.id);
                              setIsModelMenuOpen(false);
                            }}
                            className={cn(
                              "w-full text-left p-2 rounded-lg flex items-start justify-between gap-2 transition-colors cursor-pointer",
                              isSelected
                                ? "bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-stone-900 dark:text-white"
                                : "hover:bg-stone-50 dark:hover:bg-[#282832] text-stone-700 dark:text-stone-300"
                            )}
                          >
                            <div className="flex items-start gap-2 min-w-0">
                              <div className={cn(
                                "p-1 rounded-md shrink-0 mt-0.5",
                                m.provider === 'gemini' ? "bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400" : "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400"
                              )}>
                                {m.provider === 'gemini' ? (
                                  <Sparkles className="w-3.5 h-3.5" />
                                ) : (
                                  <Zap className="w-3.5 h-3.5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-heading font-semibold">{m.name}</span>
                                  {m.is_primary && (
                                    <span className="text-[9px] font-heading font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.2 rounded">
                                      Primary
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-stone-500 dark:text-stone-400 line-clamp-1 mt-0.5 font-sans">
                                  {m.tagline || m.description}
                                </p>
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4 text-claude-accent dark:text-[#E37E5A] shrink-0 mt-0.5" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Portable Context Capsule Image Button */}
            {onOpenCapsule && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onOpenCapsule();
                }}
                className="p-1 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100/90 dark:hover:bg-emerald-900/50 border border-emerald-200/90 dark:border-emerald-800/60 hover:border-emerald-300 transition-all shadow-2xs flex items-center justify-center group cursor-pointer"
                title="Portable AI Context Capsule (Export to ChatGPT, Claude, Gemini)"
              >
                <img
                  src="/capsule-green.png"
                  alt="Context Capsule"
                  className="w-5 h-5 object-contain group-hover:scale-110 group-hover:-rotate-6 transition-transform drop-shadow-2xs"
                />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="text-[11px] text-claude-muted dark:text-stone-400 font-sans hidden md:flex items-center gap-1">
              <span>Press</span>
              <kbd className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-[#25252C] border border-stone-200 dark:border-[#383844] text-[10px] font-mono dark:text-stone-300">Enter</kbd>
              <span>to send</span>
            </div>

            <button
              type="submit"
              disabled={!content.trim() || isLoading || disabled}
              className="p-1.5 rounded-xl bg-claude-accent text-white hover:bg-claude-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs"
              title="Send message"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
