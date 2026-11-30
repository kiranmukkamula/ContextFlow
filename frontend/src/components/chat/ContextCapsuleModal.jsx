import React, { useState, useEffect } from 'react';
import {
  X,
  Copy,
  Check,
  RefreshCw,
  Sparkles,
  FileText,
  Edit3,
  Eye,
  Layers,
  ArrowRight,
  ShieldCheck,
  Bot,
  AlertCircle
} from 'lucide-react';
import { contextService } from '../../services/contextService';
import { MarkdownRenderer } from './MarkdownRenderer';
import { Button } from '../common/Button';

export const ContextCapsuleModal = ({
  isOpen,
  onClose,
  conversationId,
  conversationTitle = 'Conversation',
  totalMessagesCount = 0,
}) => {
  const [capsule, setCapsule] = useState(null);
  const [editedContent, setEditedContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState('preview'); // 'preview' | 'edit'
  const [copied, setCopied] = useState(false);

  const safeConversationId =
    typeof conversationId === 'string'
      ? conversationId
      : (conversationId?.id || conversationId?.conversation_id || null);

  useEffect(() => {
    if (isOpen && safeConversationId) {
      loadOrGenerateCapsule();
    } else {
      setCapsule(null);
      setEditedContent('');
      setError(null);
      setCopied(false);
      setViewMode('preview');
    }
  }, [isOpen, safeConversationId]);

  const loadOrGenerateCapsule = async (forceRegenerate = false) => {
    if (!safeConversationId) {
      setError('No active conversation selected to generate a capsule.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      // First attempt to get active capsule if not forcing regeneration
      let data = null;
      if (!forceRegenerate) {
        try {
          data = await contextService.getCapsule(safeConversationId);
        } catch (e) {
          // If 404, we'll generate below
          data = null;
        }
      }

      if (!data) {
        // Generate new capsule
        data = await contextService.generateCapsule(safeConversationId, forceRegenerate);
      }

      setCapsule(data);
      setEditedContent(data?.content || '');
    } catch (err) {
      console.error('Failed to generate capsule:', err);
      const errMsg =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        err.message ||
        'Failed to generate Context Capsule. Please try again.';
      setError(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegenerate = () => {
    loadOrGenerateCapsule(true);
  };

  const handleCopy = async () => {
    const textToCopy = editedContent || capsule?.content || '';
    if (!textToCopy) return;

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = textToCopy;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      console.error('Clipboard copy failed:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/50 dark:bg-black/70 backdrop-blur-xs animate-in fade-in select-none">
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#18181C] rounded-2xl shadow-2xl border border-claude-border dark:border-[#2C2C34] flex flex-col max-h-[92vh] overflow-hidden text-claude-text dark:text-[#EDEDEE]">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-claude-border dark:border-[#2C2C34] flex items-center justify-between bg-stone-50/80 dark:bg-[#1E1E24]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/90 dark:border-emerald-800/60 flex items-center justify-center shadow-xs shrink-0 p-1">
              <img
                src="/capsule-green.png"
                alt="Capsule"
                className="w-7 h-7 object-contain drop-shadow-2xs"
              />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-heading font-bold text-base text-claude-text dark:text-white">
                  Portable AI Context Capsule
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-heading font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80">
                  Ready to Transfer
                </span>
                {capsule?.version && (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-stone-100 dark:bg-[#282830] text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-[#383844]">
                    v{capsule.version}
                  </span>
                )}
              </div>
              <p className="text-xs text-claude-subtext dark:text-stone-400 mt-0.5 font-sans">
                Capture entire conversation context and paste into ChatGPT, Claude, Gemini, or other LLMs
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-claude-muted hover:text-claude-text dark:hover:text-white hover:bg-stone-200/50 dark:hover:bg-[#2C2C36] transition-colors shrink-0 cursor-pointer"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stats & Destination Compatibility Banner */}
        <div className="px-5 py-2.5 bg-gradient-to-r from-amber-50/70 via-stone-50 to-purple-50/50 dark:from-[#202026] dark:via-[#1D1D22] dark:to-[#221F28] border-b border-stone-200 dark:border-[#2C2C34] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 text-stone-700 dark:text-stone-300">
              <Layers className="w-3.5 h-3.5 text-claude-accent" />
              <span className="font-heading font-semibold">
                {capsule ? `${capsule.messages_analyzed_count} messages analyzed` : `${totalMessagesCount} messages in thread`}
              </span>
            </div>
            {capsule?.token_count > 0 && (
              <span className="font-mono text-[11px] bg-white dark:bg-[#25252C] px-2 py-0.5 rounded border border-stone-200 dark:border-[#33333F] text-stone-700 dark:text-stone-300">
                ~{capsule.token_count.toLocaleString()} tokens
              </span>
            )}
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/60 font-heading">
              <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>Secrets & credentials sanitized</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-stone-600 dark:text-stone-400 font-heading">
            <span>Compatible with:</span>
            <span className="font-bold text-stone-800 dark:text-stone-200 bg-white dark:bg-[#25252C] px-1.5 py-0.5 rounded border border-stone-200 dark:border-[#33333F]">
              ChatGPT
            </span>
            <span className="font-bold text-stone-800 dark:text-stone-200 bg-white dark:bg-[#25252C] px-1.5 py-0.5 rounded border border-stone-200 dark:border-[#33333F]">
              Claude
            </span>
            <span className="font-bold text-stone-800 dark:text-stone-200 bg-white dark:bg-[#25252C] px-1.5 py-0.5 rounded border border-stone-200 dark:border-[#33333F]">
              Gemini
            </span>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="px-5 py-2 border-b border-stone-200/80 dark:border-[#2C2C34] bg-white dark:bg-[#16161A] flex items-center justify-between">
          <div className="flex items-center gap-1 p-0.5 bg-stone-100 dark:bg-[#24242C] rounded-lg border border-stone-200 dark:border-[#343440] text-xs font-heading">
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                viewMode === 'preview'
                  ? 'bg-white dark:bg-[#1C1C22] text-claude-accent dark:text-[#E37E5A] shadow-2xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                viewMode === 'edit'
                  ? 'bg-white dark:bg-[#1C1C22] text-claude-accent dark:text-[#E37E5A] shadow-2xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Inspect & Edit</span>
            </button>
          </div>

          <span className="text-[11px] text-claude-muted dark:text-stone-400 hidden sm:inline font-sans">
            {viewMode === 'edit'
              ? 'You can customize or add notes before copying'
              : 'Markdown preview of the context capsule'}
          </span>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 text-sm bg-stone-50/30 dark:bg-[#131316]">
          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 flex items-center gap-2 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
              <div className="flex-1">
                <span className="font-semibold">Generation Note: </span>
                <span>{error}</span>
              </div>
              <button
                onClick={() => loadOrGenerateCapsule(true)}
                className="text-xs font-semibold text-red-800 dark:text-red-200 underline hover:no-underline ml-2"
              >
                Retry
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 space-y-4">
              <div className="relative">
                <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950 text-claude-accent flex items-center justify-center animate-pulse shadow-sm">
                  <Sparkles className="w-7 h-7 animate-spin text-claude-accent" />
                </div>
              </div>
              <div className="space-y-1 max-w-sm">
                <h4 className="font-heading font-bold text-base text-stone-900 dark:text-white">
                  Synthesizing Context Capsule...
                </h4>
                <p className="text-xs text-claude-muted dark:text-stone-400 leading-relaxed font-sans">
                  Collecting full discussion history, extracting confirmed technical decisions, constraints, and current task state.
                </p>
              </div>
              <div className="w-48 bg-stone-200 dark:bg-[#2A2A34] h-1 rounded-full overflow-hidden">
                <div className="bg-claude-accent h-full w-2/3 animate-[pulse_1s_ease-in-out_infinite]" />
              </div>
            </div>
          ) : viewMode === 'preview' ? (
            <div className="rounded-xl border border-stone-200 dark:border-[#2C2C34] bg-white dark:bg-[#1B1B20] p-5 shadow-xs">
              <MarkdownRenderer content={editedContent} />
            </div>
          ) : (
            <div className="space-y-2">
              <textarea
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
                rows={18}
                className="w-full p-4 rounded-xl border border-stone-200 dark:border-[#2C2C34] bg-white dark:bg-[#1B1B20] font-mono text-xs text-stone-800 dark:text-stone-200 focus:outline-none focus:border-claude-accent focus:ring-1 focus:ring-claude-accent/30 leading-relaxed shadow-2xs resize-none"
                placeholder="Capsule markdown content..."
              />
              <p className="text-[11px] text-claude-muted dark:text-stone-400 font-sans">
                Edits apply to your copied clipboard content.
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer / Actions */}
        <div className="p-4 sm:p-5 border-t border-claude-border dark:border-[#2C2C34] bg-white dark:bg-[#1E1E24] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400 font-sans">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Ready to paste via <kbd className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-[#282830] border border-stone-200 dark:border-[#383844] font-mono text-[10px] dark:text-stone-200">Ctrl + V</kbd> into any AI</span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRegenerate}
              disabled={isLoading}
              className="text-xs gap-1.5 font-heading font-semibold dark:bg-[#282830] dark:border-[#383844] dark:text-stone-200"
              title="Regenerate context capsule from conversation"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Regenerate</span>
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleCopy}
              disabled={isLoading || !editedContent}
              className="text-xs gap-1.5 bg-claude-accent hover:bg-claude-accent-hover text-white shadow-xs font-heading font-bold px-4"
              title="Copy complete markdown capsule to clipboard"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-300" />
                  <span>Copied to Clipboard!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Capsule</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
