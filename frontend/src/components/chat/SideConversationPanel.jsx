import React, { useState } from 'react';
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
}) => {
  const [isSnapshotExpanded, setIsSnapshotExpanded] = useState(false);
  const [isBranchDropdownOpen, setIsBranchDropdownOpen] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  const toggleSelectMessage = (id) => {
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
    if (selectedMessageIds.size === branchMessages.length) {
      setSelectedMessageIds(new Set());
    } else {
      setSelectedMessageIds(new Set(branchMessages.map((m) => m.id)));
    }
  };

  const handleStartMerge = () => {
    if (selectedMessageIds.size === 0) return;
    if (onOpenMergePreview) {
      onOpenMergePreview(Array.from(selectedMessageIds));
    }
  };

  return (
    <aside className="w-full md:w-[480px] lg:w-[540px] h-full flex flex-col bg-stone-50 dark:bg-[#151518] border-l border-claude-border dark:border-[#2C2C34] shadow-xl z-20 select-none">
      {/* Side Panel Header */}
      <div className="h-14 border-b border-claude-border dark:border-[#2C2C34] bg-white dark:bg-[#1C1C22] px-4 flex items-center justify-between">
        {/* Branch Selector Dropdown */}
        <div className="relative flex-1 min-w-0 mr-2">
          <button
            onClick={() => setIsBranchDropdownOpen(!isBranchDropdownOpen)}
            className="w-full flex items-center justify-between gap-1.5 p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-[#25252C] transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-2 truncate">
              <div className="p-1 rounded bg-amber-50 border border-amber-200 text-claude-accent shrink-0">
                <GitFork className="w-3.5 h-3.5" />
              </div>
              <div className="truncate">
                <h3 className="text-xs font-heading font-semibold text-claude-text truncate">
                  {activeBranch?.title || 'Side Branch'}
                </h3>
                <p className="text-[10px] text-claude-muted truncate">
                  {branches.length} {branches.length === 1 ? 'branch' : 'branches'} available
                </p>
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-claude-muted shrink-0" />
          </button>

          {/* Dropdown Menu */}
          {isBranchDropdownOpen && (
            <div className="absolute top-12 left-0 right-0 max-h-60 overflow-y-auto bg-white rounded-xl border border-claude-border shadow-lg py-1.5 z-30 animate-in fade-in">
              <div className="px-3 py-1 flex items-center justify-between border-b border-claude-border/50 text-[10px] uppercase font-heading font-bold tracking-wider text-claude-muted">
                <span>Side Branches</span>
                <button
                  onClick={() => {
                    setIsBranchDropdownOpen(false);
                    onCreateNewBranch && onCreateNewBranch();
                  }}
                  className="inline-flex items-center gap-1 text-claude-accent hover:underline font-medium normal-case"
                >
                  <Plus className="w-3 h-3" />
                  <span>New Branch</span>
                </button>
              </div>

              {branches.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-claude-subtext">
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
                    className={`flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-stone-50 ${
                      b.id === activeBranchId ? 'bg-amber-50/60 font-medium text-claude-text' : 'text-claude-subtext'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <GitFork className="w-3 h-3 text-claude-accent shrink-0" />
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
                        className="p-1 rounded text-claude-muted hover:text-red-500 hover:bg-red-50"
                        title="Delete branch"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant={isSelectionMode ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => {
              setIsSelectionMode(!isSelectionMode);
              if (isSelectionMode) {
                setSelectedMessageIds(new Set());
              }
            }}
            title="Toggle Selective Context Merge mode"
            className="text-xs h-7 px-2 gap-1"
          >
            <GitMerge className="w-3 h-3" />
            <span className="hidden sm:inline">{isSelectionMode ? 'Done' : 'Merge'}</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={onCreateNewBranch}
            title="Create new branch from current conversation"
            className="text-xs h-7 px-2 gap-1 text-claude-accent hover:bg-orange-50"
          >
            <Plus className="w-3 h-3" />
            <span className="hidden sm:inline">Branch</span>
          </Button>

          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-claude-muted hover:text-claude-text hover:bg-stone-100 transition-colors"
            title="Close side workspace"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Selective Merge Control Bar (When selection mode is active) */}
      {isSelectionMode && (
        <div className="bg-amber-50/80 border-b border-amber-200/80 px-4 py-2 flex items-center justify-between text-xs animate-in fade-in">
          <button
            onClick={handleSelectAll}
            className="flex items-center gap-1.5 text-claude-text font-medium hover:text-claude-accent transition-colors"
          >
            {selectedMessageIds.size === branchMessages.length && branchMessages.length > 0 ? (
              <CheckSquare className="w-3.5 h-3.5 text-claude-accent" />
            ) : (
              <Square className="w-3.5 h-3.5 text-claude-muted" />
            )}
            <span>{selectedMessageIds.size === branchMessages.length && branchMessages.length > 0 ? 'Deselect all' : 'Select all'}</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-claude-subtext">
              {selectedMessageIds.size} selected
            </span>
            <Button
              size="sm"
              variant="primary"
              disabled={selectedMessageIds.size === 0}
              onClick={handleStartMerge}
              className="text-xs h-7 px-2.5 gap-1.5 shadow-xs"
            >
              <GitMerge className="w-3 h-3" />
              <span>Preview Merge</span>
            </Button>
          </div>
        </div>
      )}

      {/* Inherited Context Snapshot Collapsible Section */}
      {snapshotMessages.length > 0 && (
        <div className="border-b border-claude-border bg-stone-100/70">
          <button
            onClick={() => setIsSnapshotExpanded(!isSnapshotExpanded)}
            className="w-full px-4 py-2 flex items-center justify-between text-xs text-claude-subtext hover:text-claude-text transition-colors"
          >
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-claude-accent" />
              <span className="font-medium text-claude-text">
                Inherited Snapshot Context
              </span>
              <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">
                {snapshotMessages.length} msgs
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-claude-muted">
              <span>{isSnapshotExpanded ? 'Collapse' : 'Inspect'}</span>
              <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isSnapshotExpanded ? 'rotate-90' : ''}`} />
            </div>
          </button>

          {isSnapshotExpanded && (
            <div className="px-4 pb-3 pt-1 max-h-48 overflow-y-auto space-y-2 border-t border-claude-border/40 text-xs">
              <p className="text-[10px] text-claude-muted leading-tight">
                Point-in-time immutable snapshot captured from main conversation. Used as foundational context for LLM reasoning in this side workspace.
              </p>
              {snapshotMessages.map((sm, idx) => (
                <div
                  key={sm.id || idx}
                  className="p-2 rounded-lg bg-white border border-claude-border/80 text-[11px] text-claude-text"
                >
                  <div className="flex items-center justify-between text-[10px] text-claude-muted mb-1 font-semibold uppercase">
                    <span>{sm.role}</span>
                    <span>#{sm.sequence_number || idx + 1}</span>
                  </div>
                  <p className="line-clamp-3 font-sans leading-relaxed text-claude-subtext">
                    {sm.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Side Chat Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {branchMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-claude-subtext">
            <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 text-claude-accent flex items-center justify-center mb-3">
              <Sparkles className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-claude-text">Independent Side Workspace</p>
            <p className="text-[11px] text-claude-subtext mt-1 max-w-xs leading-relaxed">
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
              isSelectable={isSelectionMode}
              isSelected={selectedMessageIds.has(msg.id)}
              onToggleSelect={toggleSelectMessage}
            />
          ))
        )}

        {isLoading && (
          <div className="flex items-center gap-2.5 py-2 px-3 rounded-lg bg-white/60 border border-claude-border/60">
            <Sparkles className="w-3.5 h-3.5 text-claude-accent animate-spin" />
            <span className="text-xs text-claude-muted">Side workspace is reasoning...</span>
          </div>
        )}
      </div>

      {/* Side Composer */}
      <div className="border-t border-claude-border dark:border-[#2C2C34] bg-white dark:bg-[#18181D] pt-3 pb-2 px-3">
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
