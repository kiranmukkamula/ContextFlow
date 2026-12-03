import React, { useState, useEffect } from 'react';
import {
  X,
  GitFork,
  GitMerge,
  ChevronDown,
  Plus,
  Trash2,
  Layers,
  Sparkles,
  CheckSquare,
  Square,
  ChevronRight
} from 'lucide-react';
import { Button } from '../common/Button';
import { MessageBubble } from './MessageBubble';
import { ChatComposer } from './ChatComposer';
import { isValidUuid } from '../../utils/uuid';

export const SideConversationPanel = ({
  branches = [],
  activeBranchId,
  activeBranch,
  snapshotMessages = [],
  branchMessages = [],
  onSelectBranch,
  onCreateNewBranch,
  onDeleteBranch,
  onClose,
  onSendMessage,
  onOpenMergePreview,
  onOpenCapsule,
  isLoading = false,
  isPreviewLoading = false,
}) => {
  const [isSnapshotExpanded, setIsSnapshotExpanded] = useState(false);
  const [isBranchDropdownOpen, setIsBranchDropdownOpen] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  // Reset merge selection when switching branches
  useEffect(() => {
    setSelectedMessageIds(new Set());
    setIsSelectionMode(false);
    setIsBranchDropdownOpen(false);
  }, [activeBranchId]);

  const mergeableMessages = branchMessages.filter((m) => isValidUuid(m.id) && !m.isError);

  const toggleSelectMessage = (id) => {
    if (!isValidUuid(id)) return;
    setSelectedMessageIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedMessageIds.size === mergeableMessages.length && mergeableMessages.length > 0) {
      setSelectedMessageIds(new Set());
    } else {
      setSelectedMessageIds(new Set(mergeableMessages.map((m) => m.id)));
    }
  };

  const handleToggleMergeMode = () => {
    const nextMode = !isSelectionMode;
    setIsSelectionMode(nextMode);
    if (!nextMode) {
      setSelectedMessageIds(new Set());
    } else {
      // Sync DB UUIDs if any branch message still holds a temporary ID
      const hasTempIds = branchMessages.some((m) => !isValidUuid(m.id) && !m.isError);
      if (hasTempIds && activeBranchId && onSelectBranch && !isLoading) {
        onSelectBranch(activeBranchId);
      }
    }
  };

  const handleStartMerge = () => {
    const validIds = Array.from(selectedMessageIds).filter(isValidUuid);
    if (validIds.length === 0) return;
    if (onOpenMergePreview) {
      onOpenMergePreview(validIds);
    }
  };

  return (
    <aside className="w-full md:w-[480px] lg:w-[540px] h-full flex flex-col bg-stone-50 dark:bg-[#1A1918] border-l border-claude-border dark:border-[#33322E] shadow-xl z-20 select-none transition-colors">
      {/* Side Panel Header */}
      <div className="h-15 border-b border-claude-border dark:border-[#33322E] bg-white dark:bg-[#212120] px-4 flex items-center justify-between">
        {/* Branch Selector Dropdown */}
        <div className="relative flex-1 min-w-0 mr-2">
          <button
            onClick={() => setIsBranchDropdownOpen(!isBranchDropdownOpen)}
            className="w-full flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-stone-100 dark:hover:bg-[#2B2A27] transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 truncate">
              <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-[#2E2820] border border-amber-200 dark:border-[#524128] text-claude-accent shrink-0">
                <GitFork className="w-4 h-4" />
              </div>
              <div className="truncate">
                <h3 className="text-sm font-sans font-bold text-claude-text dark:text-[#F0EFEA] truncate">
                  {activeBranch?.title || 'Side Branch'}
                </h3>
                <p className="text-xs text-claude-muted dark:text-[#A8A79E] truncate">
                  {branches.length} {branches.length === 1 ? 'branch' : 'branches'} available
                </p>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-claude-muted dark:text-[#A8A79E] shrink-0" />
          </button>

          {/* Dropdown Menu */}
          {isBranchDropdownOpen && (
            <div className="absolute top-13 left-0 right-0 max-h-60 overflow-y-auto bg-white dark:bg-[#262522] rounded-2xl border border-claude-border dark:border-[#383733] shadow-2xl py-2 z-30 animate-in fade-in">
              <div className="px-3.5 py-1.5 flex items-center justify-between border-b border-claude-border/50 dark:border-[#33322E] text-xs uppercase font-sans font-bold tracking-wider text-claude-muted dark:text-[#A8A79E]">
                <span>Side Branches</span>
                <button
                  onClick={() => {
                    setIsBranchDropdownOpen(false);
                    onCreateNewBranch && onCreateNewBranch();
                  }}
                  className="inline-flex items-center gap-1 text-claude-accent hover:underline font-bold normal-case text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Branch</span>
                </button>
              </div>

              {branches.length === 0 ? (
                <div className="px-4 py-5 text-center text-xs text-claude-subtext dark:text-[#A8A79E]">
                  No side branches yet.
                </div>
              ) : (
                branches.map((b) => (
                  <div
                    key={b.id}
                    onClick={() => {
                      onSelectBranch(b.id);
                      setIsBranchDropdownOpen(false);
                    }}
                    className={`flex items-center justify-between px-3.5 py-2.5 text-xs cursor-pointer hover:bg-stone-50 dark:hover:bg-[#2B2A27] transition-colors ${
                      b.id === activeBranchId ? 'bg-amber-50/70 dark:bg-[#342D22] font-bold text-claude-text dark:text-[#F0EFEA]' : 'text-claude-subtext dark:text-[#A8A79E]'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <GitFork className="w-3.5 h-3.5 text-claude-accent shrink-0" />
                      <span className="truncate">{b.title}</span>
                    </div>
                    {onDeleteBranch && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm('Delete this side branch?')) {
                            onDeleteBranch(b.id);
                          }
                        }}
                        className="p-1 rounded text-claude-muted hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                        title="Delete branch"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant={isSelectionMode ? 'primary' : 'secondary'}
            size="sm"
            onClick={handleToggleMergeMode}
            title="Toggle Selective Context Merge mode"
            className="text-xs h-8 px-2.5 gap-1.5"
          >
            <GitMerge className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isSelectionMode ? 'Done' : 'Merge'}</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={onCreateNewBranch}
            title="Create new branch from current conversation"
            className="text-xs h-8 px-2.5 gap-1.5 text-claude-accent hover:bg-orange-50 dark:hover:bg-[#2E2820]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Branch</span>
          </Button>

          <button
            onClick={onClose}
            className="p-2 rounded-lg text-claude-muted hover:text-claude-text dark:hover:text-[#F0EFEA] hover:bg-stone-100 dark:hover:bg-[#2B2A27] transition-colors"
            title="Close side workspace"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Selective Merge Control Bar (When selection mode is active) */}
      {isSelectionMode && (
        <div className="bg-amber-50/80 dark:bg-[#2E2820] border-b border-amber-200/80 dark:border-[#524128] px-4 py-2.5 flex items-center justify-between text-xs animate-in fade-in">
          <button
            onClick={handleSelectAll}
            className="flex items-center gap-2 text-claude-text dark:text-[#F0EFEA] font-bold hover:text-claude-accent transition-colors"
          >
            {selectedMessageIds.size === mergeableMessages.length && mergeableMessages.length > 0 ? (
              <CheckSquare className="w-4 h-4 text-claude-accent" />
            ) : (
              <Square className="w-4 h-4 text-claude-muted dark:text-[#A8A79E]" />
            )}
            <span>{selectedMessageIds.size === mergeableMessages.length && mergeableMessages.length > 0 ? 'Deselect all' : 'Select all'}</span>
          </button>

          <div className="flex items-center gap-2.5">
            <span className="text-xs text-claude-subtext dark:text-[#A8A79E] font-medium">
              {selectedMessageIds.size} selected
            </span>
            <Button
              size="sm"
              variant="primary"
              isLoading={isPreviewLoading}
              disabled={selectedMessageIds.size === 0 || isPreviewLoading}
              onClick={handleStartMerge}
              className="text-xs h-8 px-3 gap-1.5 shadow-xs font-bold"
            >
              <GitMerge className="w-3.5 h-3.5" />
              <span>{isPreviewLoading ? 'Analyzing...' : 'Preview Merge'}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Inherited Context Snapshot Collapsible Section */}
      {snapshotMessages.length > 0 && (
        <div className="border-b border-claude-border dark:border-[#33322E] bg-stone-100/70 dark:bg-[#212120]">
          <button
            onClick={() => setIsSnapshotExpanded(!isSnapshotExpanded)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-xs text-claude-subtext dark:text-[#A8A79E] hover:text-claude-text dark:hover:text-[#F0EFEA] transition-colors"
          >
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-claude-accent" />
              <span className="font-bold text-claude-text dark:text-[#F0EFEA]">
                Inherited Snapshot Context
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-[#2E2820] text-amber-800 dark:text-[#E8BD8C] text-xs font-bold border border-transparent dark:border-[#524128]">
                {snapshotMessages.length} msgs
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-claude-muted dark:text-[#A8A79E]">
              <span>{isSnapshotExpanded ? 'Collapse' : 'Inspect'}</span>
              <ChevronRight className={`w-4 h-4 transition-transform ${isSnapshotExpanded ? 'rotate-90' : ''}`} />
            </div>
          </button>

          {isSnapshotExpanded && (
            <div className="px-4 pb-3.5 pt-1.5 max-h-48 overflow-y-auto space-y-2 border-t border-claude-border/40 dark:border-[#33322E] text-xs">
              <p className="text-[11px] text-claude-muted dark:text-[#A8A79E] leading-tight">
                Point-in-time immutable snapshot captured from main conversation. Used as foundational context for LLM reasoning in this side workspace.
              </p>
              {snapshotMessages.map((sm, idx) => (
                <div
                  key={sm.id || idx}
                  className="p-2.5 rounded-xl bg-white dark:bg-[#2B2A27] border border-claude-border/80 dark:border-[#383733] text-xs text-claude-text dark:text-[#F0EFEA]"
                >
                  <div className="flex items-center justify-between text-[11px] text-claude-muted dark:text-[#A8A79E] mb-1 font-bold uppercase">
                    <span>{sm.role}</span>
                    <span>#{sm.sequence_number || idx + 1}</span>
                  </div>
                  <p className="line-clamp-3 font-sans leading-relaxed text-claude-subtext dark:text-[#A8A79E]">
                    {sm.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Side Chat Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-stone-50/50 dark:bg-[#1A1918]">
        {branchMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-claude-subtext">
            <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-[#2E2820] border border-orange-100 dark:border-[#524128] text-claude-accent flex items-center justify-center mb-3.5 shadow-sm">
              <Sparkles className="w-6 h-6" />
            </div>
            <p className="text-sm font-serif font-bold text-claude-text dark:text-[#F0EFEA]">Independent Side Workspace</p>
            <p className="text-xs text-claude-subtext dark:text-[#A8A79E] mt-1 max-w-xs leading-relaxed">
              Explore alternative hypotheses or decisions. You can selectively merge any useful conclusions back into the main conversation.
            </p>
          </div>
        ) : (
          branchMessages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              contextState={msg.contextState || 'green'}
              contextReason={msg.contextReason || 'Branch exploration message'}
              isSelectable={isSelectionMode && isValidUuid(msg.id) && !msg.isError}
              isSelected={selectedMessageIds.has(msg.id)}
              onToggleSelect={toggleSelectMessage}
            />
          ))
        )}

        {isLoading && (
          <div className="flex items-center gap-2.5 py-2.5 px-3.5 rounded-xl bg-white/70 dark:bg-[#262522] border border-claude-border/60 dark:border-[#383733]">
            <Sparkles className="w-4 h-4 text-claude-accent animate-spin" />
            <span className="text-xs text-claude-muted dark:text-[#A8A79E]">Side workspace is reasoning...</span>
          </div>
        )}
      </div>

      {/* Side Composer */}
      <div className="border-t border-claude-border dark:border-[#33322E] bg-white dark:bg-[#1A1918] pt-3.5 pb-2.5 px-3.5">
        <ChatComposer
          placeholder="Explore idea in side branch..."
          onSendMessage={onSendMessage}
          isLoading={isLoading}
          onOpenCapsule={onOpenCapsule && activeBranchId ? () => onOpenCapsule(activeBranchId) : undefined}
        />
      </div>
    </aside>
  );
};
