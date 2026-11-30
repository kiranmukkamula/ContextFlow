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
      const errorMsg =
        err.response?.data?.conflicts ||
        err.response?.data?.detail ||
        err.message ||
        'Failed to commit merge.';
      setError(errorMsg);
    }
  };

  const hasConflicts = Boolean(previewData.has_conflicts && previewData.conflicts?.length > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in select-none">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-claude-border flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-claude-border flex items-center justify-between bg-stone-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-100/70 border border-orange-200 text-claude-accent flex items-center justify-center">
              <GitMerge className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-sm text-claude-text">
                  Intelligent Merge & Conflict Resolution
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-purple-800 border border-purple-200">
                  Version {previewData.version}
                </span>
                {hasConflicts ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                    <span>{previewData.conflicts.length} Conflicts</span>
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Conflict-Free
                  </span>
                )}
              </div>
              <p className="text-xs text-claude-subtext mt-0.5">
                Review analyzed claims, resolve divergent decisions, and approve the synthesized context patch
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isLoading}
            className="p-1 rounded-lg text-claude-muted hover:text-claude-text hover:bg-stone-200/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Provenance Banner */}
        <div className="px-5 py-2.5 bg-amber-50/60 border-b border-amber-200/50 flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-1.5 truncate">
            <span className="font-semibold">Source:</span>
            <span className="truncate max-w-xs font-mono">{previewData.side_conversation_title}</span>
            <ArrowRight className="w-3.5 h-3.5 text-claude-accent shrink-0 mx-1" />
            <span className="font-semibold">Target:</span>
            <span className="truncate max-w-xs font-mono">{previewData.main_conversation_title}</span>
          </div>
          <span className="shrink-0 font-medium">
            {previewData.selected_messages_count} messages selected
          </span>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-claude-border px-5 bg-stone-50/40 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('conflicts')}
            className={`py-2.5 px-3 font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'conflicts'
                ? 'border-claude-accent text-claude-accent'
                : 'border-transparent text-claude-subtext hover:text-claude-text'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Conflict Analysis</span>
            {hasConflicts && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-amber-200 text-amber-900 font-bold">
                {previewData.conflicts.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`py-2.5 px-3 font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'messages'
                ? 'border-claude-accent text-claude-accent'
                : 'border-transparent text-claude-subtext hover:text-claude-text'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Selected Messages ({previewData.selected_messages_count})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('patch')}
            className={`py-2.5 px-3 font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'patch'
                ? 'border-claude-accent text-claude-accent'
                : 'border-transparent text-claude-subtext hover:text-claude-text'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Context Artifact Preview</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center gap-2">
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
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {previewData.selected_messages?.map((msg, idx) => (
                <div
                  key={msg.id || idx}
                  className="p-3 rounded-xl border border-claude-border bg-stone-50/40 text-claude-text"
                >
                  <div className="flex items-center justify-between text-[10px] text-claude-muted font-semibold uppercase mb-1">
                    <span className={msg.role === 'assistant' ? 'text-claude-accent' : 'text-stone-700'}>
                      {msg.role === 'assistant' ? 'AI Assistant' : 'You (User)'}
                    </span>
                    <span>Seq #{msg.sequence_number || idx + 1}</span>
                  </div>
                  <p className="font-sans leading-relaxed text-xs break-words whitespace-pre-wrap">
                    {msg.content}
                  </p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'patch' && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-semibold uppercase text-[11px] tracking-wide text-claude-muted flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-claude-accent" />
                  <span>Synthesized Context Artifact</span>
                </h4>
                <span className="text-[10px] text-claude-muted">
                  Will be recorded as immutable ContextArtifact v{previewData.version}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-stone-900 text-stone-100 font-mono text-[11px] leading-relaxed whitespace-pre-wrap max-h-[380px] overflow-y-auto border border-stone-800">
                {previewData.proposed_content}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-claude-border bg-stone-50 flex items-center justify-between">
          <div className="text-[11px] text-claude-muted">
            {hasConflicts ? (
              <span className="flex items-center gap-1 text-amber-800">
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
              className="text-xs px-3.5 h-8"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleConfirm}
              isLoading={isLoading}
              className="text-xs px-4 h-8 gap-1.5 shadow-sm bg-claude-accent hover:bg-orange-600"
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
