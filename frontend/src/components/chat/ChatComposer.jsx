import React, { useState, useRef, useEffect } from 'react';
import { ArrowUp, Sparkles, Zap, ChevronDown, Check } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useChatStore, DEFAULT_MODELS } from '../../stores/chatStore';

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
          "rounded-2xl bg-white dark:bg-[#2B2A27] border border-claude-border dark:border-[#383733] shadow-md transition-shadow focus-within:shadow-lg focus-within:border-claude-accent/60 flex flex-col relative",
          disabled && "opacity-60 bg-stone-50 dark:bg-[#262522]"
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
            className="w-full min-h-[44px] max-h-48 resize-none bg-transparent text-sm md:text-base text-claude-text dark:text-[#F0EFEA] placeholder-claude-muted/70 dark:placeholder-[#787770] focus:outline-none leading-relaxed block font-sans"
          />
        </div>

        <div className="px-3.5 py-2 bg-stone-50/70 dark:bg-[#242320] border-t border-stone-100 dark:border-[#33322E] rounded-b-2xl flex items-center justify-between gap-2">
          {/* Left Actions: Model Switcher & Capsule */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Model Switcher Dropdown */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsModelMenuOpen((prev) => !prev)}
                className="h-8 flex items-center gap-1.5 px-3 rounded-xl text-xs font-sans font-semibold text-stone-800 dark:text-[#F0EFEA] bg-stone-100 dark:bg-[#2B2A27] hover:bg-stone-200/80 dark:hover:bg-[#34332F] border border-stone-200/80 dark:border-[#383733] transition-colors shadow-2xs cursor-pointer shrink-0"
                title="Click to switch AI Model"
              >
                {activeModel?.provider === 'gemini' ? (
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                ) : (
                  <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                )}
                <span className="font-sans font-bold text-stone-800 dark:text-[#F0EFEA] text-xs">{activeModel?.name || 'Gemini Flash'}</span>
                <ChevronDown className="w-3 h-3 text-stone-400 dark:text-[#787770]" />
              </button>

              {/* Dropdown Menu */}
              {isModelMenuOpen && (
                <>
                  {/* Backdrop to close */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsModelMenuOpen(false)}
                  />
                  <div className="absolute left-0 bottom-full mb-2 w-88 max-w-[90vw] bg-white dark:bg-[#262522] rounded-2xl shadow-2xl border border-claude-border dark:border-[#383733] p-2.5 z-50 animate-in fade-in slide-in-from-bottom-2">
                    <div className="px-3 py-2 text-xs font-sans font-bold uppercase tracking-wider text-claude-muted dark:text-[#A8A79E] border-b border-stone-100 dark:border-[#33322E] flex items-center justify-between gap-2">
                      <span>Select AI Model</span>
                      <span className="text-[10px] bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full font-sans font-bold truncate max-w-[170px]">{activeModel?.name}</span>
                    </div>

                    <div className="mt-1.5 space-y-1 max-h-[340px] overflow-y-auto pr-1">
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
                              "w-full text-left p-2.5 rounded-xl flex items-start justify-between gap-2.5 transition-colors cursor-pointer",
                              isSelected
                                ? "bg-amber-50/90 dark:bg-[#332D24] border border-amber-200/80 dark:border-[#4E3F2B] text-stone-900 dark:text-[#F0EFEA]"
                                : "hover:bg-stone-50 dark:hover:bg-[#2E2D2A] text-stone-700 dark:text-[#A8A79E] hover:text-stone-900 dark:hover:text-[#F0EFEA]"
                            )}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div className={cn(
                                "p-1.5 rounded-lg shrink-0 mt-0.5",
                                m.provider === 'gemini' ? "bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400" : "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400"
                              )}>
                                {m.provider === 'gemini' ? (
                                  <Sparkles className="w-4 h-4" />
                                ) : (
                                  <Zap className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-sm font-sans font-bold">{m.name}</span>
                                  {m.badge && (
                                    <span className={cn(
                                      "text-[10px] font-sans font-bold px-1.5 py-0.5 rounded",
                                      m.provider === 'gemini'
                                        ? "bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300"
                                        : "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300"
                                    )}>
                                      {m.badge}
                                    </span>
                                  )}
                                  {m.is_primary && (
                                    <span className="text-[10px] font-sans font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded">
                                      Default
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-stone-500 dark:text-[#A8A79E] line-clamp-1 mt-0.5 font-sans">
                                  {m.tagline || m.description}
                                </p>
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4 text-claude-accent dark:text-[#D97757] shrink-0 mt-1" />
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
                className="w-8 h-8 p-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/60 hover:border-emerald-300 transition-all shadow-2xs flex items-center justify-center shrink-0 group cursor-pointer overflow-hidden"
                title="Portable AI Context Capsule (Export to ChatGPT, Claude, Gemini)"
              >
                <img
                  src="/capsule-green.png"
                  alt="Context Capsule"
                  style={{ width: '20px', height: '20px', maxWidth: '20px', maxHeight: '20px' }}
                  className="w-5 h-5 max-w-[20px] max-h-[20px] object-contain group-hover:scale-110 group-hover:-rotate-6 transition-transform drop-shadow-2xs shrink-0 block"
                />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="text-xs text-claude-muted dark:text-[#787770] font-sans hidden md:flex items-center gap-1">
              <span>Press</span>
              <kbd className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-[#2B2A27] border border-stone-200 dark:border-[#383733] text-[11px] font-mono dark:text-[#A8A79E]">Enter</kbd>
              <span>to send</span>
            </div>

            <button
              type="submit"
              disabled={!content.trim() || isLoading || disabled}
              className="w-8 h-8 rounded-full bg-claude-accent text-white hover:bg-claude-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs flex items-center justify-center shrink-0 cursor-pointer"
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
