import React, { useState, useEffect } from 'react';
import {
  X,
  GitMerge,
  Check,
  AlertCircle,
  ArrowRight,
  Layers,
  Sparkles,
  AlertTriangle,
  MessageSquare
} from 'lucide-react';
import { Button } from '../common/Button';
import { ConflictResolver } from './ConflictResolver';
import { extractApiErrorMessage } from '../../utils/errorUtils';

export const MergePreviewModal = ({
  isOpen,
  previewData,
  onClose,
  onConfirmMerge,
  isLoading = false,
}) => {
  const [activeTab, setActiveTab] = useState('conflicts');
  const [resolutions, setResolutions] = useState({});
  const [error, setError] = useState(null);

  // Initialize default resolutions when previewData changes
  useEffect(() => {
    if (previewData?.conflicts) {
      const initial = {};
      previewData.conflicts.forEach((c, idx) => {
        const cid = c.id || `conflict-${idx}`;
        const aiRec = c.ai_recommendation;
        const mainVal = c.main_claim?.value || 'Baseline';
        const sideVal = c.side_claim?.value || 'Exploration';
        const chosenAction = aiRec?.action || 'accept_side';

        initial[cid] = {
          conflict_id: cid,
          entity: c.entity,
          attribute: c.attribute,
          action: chosenAction,
          selected_mode: 'ai_decide',
          ai_recommendation: aiRec,
          custom_resolution_text: aiRec?.custom_resolution_text || (chosenAction === 'keep_main' ? `Preserve ${mainVal}` : `Adopt ${sideVal}`),
        };
      });
      setResolutions(initial);

      // Default to 'conflicts' tab if conflicts exist, otherwise 'messages'
      if (previewData.has_conflicts) {
        setActiveTab('conflicts');
      } else {
        setActiveTab('messages');
      }
    }
  }, [previewData]);

  if (!isOpen || !previewData) return null;

  const handleResolutionChange = (conflictId, updatedRes) => {
    setResolutions((prev) => ({
      ...prev,
      [conflictId]: updatedRes,
    }));
  };

  const handleConfirm = async () => {
    setError(null);
    try {
      const resolutionList = Object.values(resolutions);
      await onConfirmMerge(resolutionList);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to commit merge.'));
    }
  };

  const hasConflicts = Boolean(previewData.has_conflicts && previewData.conflicts?.length > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-xs animate-in fade-in select-none">
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#1E1D1B] rounded-2xl shadow-2xl border border-claude-border dark:border-[#383733] flex flex-col max-h-[88vh] overflow-hidden text-claude-text dark:text-[#F0EFEA]">
        {/* Header */}
        <div className="p-5 border-b border-claude-border dark:border-[#33322E] flex items-center justify-between bg-stone-50/70 dark:bg-[#1A1918]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-100/70 dark:bg-[#2E2820] border border-orange-200 dark:border-[#524128] text-claude-accent flex items-center justify-center shrink-0">
              <GitMerge className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif font-bold text-base text-claude-text dark:text-[#F0EFEA]">
                  Intelligent Merge & Conflict Resolution
                </h3>
                <span className="px-2 py-0.5 rounded-full text-xs font-heading font-bold bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60">
                  Version {previewData.version}
                </span>
                {hasConflicts ? (
                  <span className="px-2 py-0.5 rounded-full text-xs font-heading font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800/60 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                    <span>{previewData.conflicts.length} Conflicts</span>
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-xs font-heading font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                    Conflict-Free
                  </span>
                )}
              </div>
              <p className="text-xs text-claude-subtext dark:text-stone-400 mt-0.5 font-sans">
                Review analyzed claims, resolve divergent decisions, and approve the synthesized context patch
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isLoading}
            className="p-1.5 rounded-lg text-claude-muted hover:text-claude-text hover:bg-stone-200/50 dark:hover:bg-[#202028] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Provenance Banner */}
        <div className="px-5 py-2.5 bg-amber-50/70 dark:bg-amber-950/40 border-b border-amber-200/50 dark:border-amber-800/60 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-1.5 truncate">
            <span className="font-bold">Source:</span>
            <span className="truncate max-w-xs font-mono">{previewData.side_conversation_title}</span>
            <ArrowRight className="w-3.5 h-3.5 text-claude-accent shrink-0 mx-1" />
            <span className="font-bold">Target:</span>
            <span className="truncate max-w-xs font-mono">{previewData.main_conversation_title}</span>
          </div>
          <span className="shrink-0 font-semibold">
            {previewData.selected_messages_count} messages selected
          </span>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-claude-border dark:border-[#22222C] px-5 bg-stone-50/40 dark:bg-[#101014] text-xs font-heading font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('conflicts')}
            className={`py-3 px-3.5 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'conflicts'
                ? 'border-claude-accent text-claude-accent'
                : 'border-transparent text-claude-subtext dark:text-stone-400 hover:text-claude-text dark:hover:text-white'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Conflict Analysis</span>
            {hasConflicts && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-100 font-bold">
                {previewData.conflicts.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`py-3 px-3.5 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'messages'
                ? 'border-claude-accent text-claude-accent'
                : 'border-transparent text-claude-subtext dark:text-stone-400 hover:text-claude-text dark:hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Selected Messages ({previewData.selected_messages_count})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('patch')}
            className={`py-3 px-3.5 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'patch'
                ? 'border-claude-accent text-claude-accent'
                : 'border-transparent text-claude-subtext dark:text-stone-400 hover:text-claude-text dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Context Artifact Preview</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-5 text-xs bg-stone-50/20 dark:bg-[#0E0E12]">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{typeof error === 'string' ? error : JSON.stringify(error)}</span>
            </div>
          )}

          {activeTab === 'conflicts' && (
            <ConflictResolver
              conflicts={previewData.conflicts || []}
              compatibleAdditions={previewData.compatible_additions || []}
              alternatives={previewData.alternatives || []}
              unresolved={previewData.unresolved || []}
              resolutions={resolutions}
              onResolutionChange={handleResolutionChange}
            />
          )}

          {activeTab === 'messages' && (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {previewData.selected_messages?.map((msg, idx) => (
                <div
                  key={msg.id || idx}
                  className="p-3.5 rounded-xl border border-claude-border dark:border-[#22222C] bg-stone-50/40 dark:bg-[#16161C] text-claude-text dark:text-stone-200"
                >
                  <div className="flex items-center justify-between text-[11px] text-claude-muted dark:text-stone-400 font-bold uppercase mb-1">
                    <span className={msg.role === 'assistant' ? 'text-claude-accent' : 'text-stone-700 dark:text-stone-300'}>
                      {msg.role === 'assistant' ? 'AI Assistant' : 'You (User)'}
                    </span>
                    <span>Seq #{msg.sequence_number || idx + 1}</span>
                  </div>
                  <p className="font-sans leading-relaxed text-sm break-words whitespace-pre-wrap">
                    {msg.content}
                  </p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'patch' && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-bold uppercase text-xs tracking-wide text-claude-muted dark:text-stone-400 flex items-center gap-1.5 font-heading">
                  <Layers className="w-3.5 h-3.5 text-claude-accent" />
                  <span>Synthesized Context Artifact</span>
                </h4>
                <span className="text-xs text-claude-muted dark:text-stone-400">
                  Will be recorded as immutable ContextArtifact v{previewData.version}
                </span>
              </div>
              <div className="p-4 rounded-xl bg-stone-900 dark:bg-[#0A0A0C] text-stone-100 font-mono text-xs leading-relaxed whitespace-pre-wrap max-h-[380px] overflow-y-auto border border-stone-800 dark:border-[#22222B]">
                {previewData.proposed_content}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-claude-border dark:border-[#22222C] bg-stone-50 dark:bg-[#101014] flex items-center justify-between">
          <div className="text-xs text-claude-muted dark:text-stone-400">
            {hasConflicts ? (
              <span className="flex items-center gap-1 text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>Selected resolutions will be applied atomically upon approval.</span>
              </span>
            ) : (
              <span>Safe to merge directly into main conversation.</span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={isLoading}
              className="text-xs px-3.5 h-8.5 font-heading font-semibold"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleConfirm}
              isLoading={isLoading}
              className="text-xs px-4 h-8.5 gap-1.5 shadow-sm bg-claude-accent hover:bg-orange-600 font-heading font-bold"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Approve & Merge to Main</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
