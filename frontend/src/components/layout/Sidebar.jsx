import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Plus,
  GitFork,
  Trash2,
  Edit2,
  Check,
  X,
  LogOut,
  LogIn,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { Button } from '../common/Button';
import { cn } from '../../utils/cn';

export const Sidebar = ({
  conversations = [],
  activeConversationId,
  activeBranchId,
  currentBranches = [],
  onSelectConversation,
  onSelectBranch,
  onCreateBranch,
  onDeleteBranch,
  onNewConversation,
  onDeleteConversation,
  onUpdateTitle,
  onOpenAuth,
}) => {
  const { user, isAuthenticated, logout } = useAuthStore();
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [expandedIds, setExpandedIds] = useState(new Set());

  // Automatically expand active conversation so branches are visible like in an IDE
  useEffect(() => {
    if (activeConversationId) {
      setExpandedIds((prev) => new Set([...prev, activeConversationId]));
    }
  }, [activeConversationId]);

  const toggleExpand = (e, id) => {
    e.stopPropagation();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const startEditing = (e, conv) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditTitle(conv.title || '');
  };

  const handleSaveTitle = (e, id) => {
    e.stopPropagation();
    if (editTitle.trim() && onUpdateTitle) {
      onUpdateTitle(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const handleCancelEditing = (e) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const handleDelete = (e, id) => {
    e.stopPropagation();
    if (window.confirm('Delete this conversation? All branches under it will also be deleted.')) {
      if (onDeleteConversation) onDeleteConversation(id);
    }
  };

  // Only display main parent conversations at top-level
  const parentConversations = (conversations || []).filter((c) => !c.parent);

  return (
    <aside className="w-64 h-screen flex flex-col bg-claude-sidebar border-r border-claude-border select-none">
      {/* Brand Header */}
      <div className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-claude-accent flex items-center justify-center text-white font-heading font-bold text-sm shadow-sm">
            CF
          </div>
          <div>
            <h1 className="font-heading font-bold text-sm tracking-tight text-claude-text">ContextFlow</h1>
            <p className="font-heading text-[10px] text-claude-subtext tracking-wider uppercase font-semibold">Context-Aware AI</p>
          </div>
        </div>
      </div>

      {/* New Conversation Button */}
      <div className="px-3 pb-2">
        <Button
          variant="secondary"
          onClick={onNewConversation}
          className="w-full justify-start gap-2 bg-white dark:bg-[#202026] hover:bg-stone-50 dark:hover:bg-[#282830] border-claude-border dark:border-[#303038] text-xs font-heading font-semibold text-claude-text dark:text-stone-100 shadow-xs"
        >
          <Plus className="w-4 h-4 text-claude-accent" />
          <span>New chat</span>
        </Button>
      </div>

      {/* Conversation List / IDE Tree View */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
        <div className="px-2 py-1.5 font-heading text-[11px] font-bold tracking-wider text-claude-muted dark:text-stone-400 uppercase flex items-center justify-between">
          <span>Recent Chats</span>
          <span className="text-[10px] font-normal text-stone-400 lowercase font-sans">
            {parentConversations.length} {parentConversations.length === 1 ? 'chat' : 'chats'}
          </span>
        </div>

        {parentConversations.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-claude-subtext dark:text-stone-400 font-sans">
            No conversations yet. Start a new chat to begin exploring!
          </div>
        ) : (
          parentConversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isEditing = editingId === conv.id;
            const isExpanded = expandedIds.has(conv.id);

            // Merge static backend branches with real-time active branches
            const branchMap = new Map();
            (conv.branches || []).forEach((b) => branchMap.set(b.id, b));
            if (conv.id === activeConversationId && currentBranches.length > 0) {
              currentBranches.forEach((cb) => branchMap.set(cb.id, cb));
            }
            const branchesList = Array.from(branchMap.values());
            const hasBranches = branchesList.length > 0;

            return (
              <div key={conv.id} className="space-y-0.5">
                {/* Main Parent Chat Item */}
                <div
                  onClick={() => {
                    if (!isEditing) {
                      onSelectConversation(conv.id);
                      // Auto expand on open
                      setExpandedIds((prev) => new Set([...prev, conv.id]));
                    }
                  }}
                  className={cn(
                    "group relative flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-colors cursor-pointer",
                    isActive
                      ? "bg-stone-200/90 dark:bg-[#282830] text-claude-text dark:text-white font-semibold shadow-2xs"
                      : "text-claude-subtext dark:text-stone-400 hover:bg-stone-200/50 dark:hover:bg-[#222228] hover:text-claude-text dark:hover:text-white"
                  )}
                >
                  <div className="flex items-center gap-1.5 truncate pr-1 flex-1">
                    {/* Folder / Expand Toggle */}
                    <button
                      type="button"
                      onClick={(e) => toggleExpand(e, conv.id)}
                      className="p-0.5 -ml-0.5 rounded hover:bg-stone-300/60 text-stone-400 hover:text-stone-700 transition-colors"
                      title={isExpanded ? "Collapse branches" : "Expand branches"}
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 text-stone-600" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                      )}
                    </button>

                    {/* Chat / Folder Icon */}
                    {hasBranches ? (
                      isExpanded ? (
                        <FolderOpen className="w-3.5 h-3.5 text-claude-accent shrink-0" />
                      ) : (
                        <Folder className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                      )
                    ) : (
                      <MessageSquare className="w-3.5 h-3.5 text-stone-400 shrink-0 group-hover:text-stone-700" />
                    )}

                    {isEditing ? (
                      <div className="flex items-center gap-1 w-full" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveTitle(e, conv.id);
                            if (e.key === 'Escape') handleCancelEditing(e);
                          }}
                          autoFocus
                          className="w-full text-xs bg-white border border-claude-accent px-1.5 py-0.5 rounded text-claude-text focus:outline-none"
                        />
                        <button
                          onClick={(e) => handleSaveTitle(e, conv.id)}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                          title="Save title"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          onClick={handleCancelEditing}
                          className="p-1 text-stone-400 hover:bg-stone-100 rounded"
                          title="Cancel"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <span className="truncate flex-1">{conv.title || 'Untitled conversation'}</span>
                    )}

                    {/* Branch count badge */}
                    {hasBranches && !isEditing && (
                      <span
                        className="px-1.5 py-0.2 rounded-full text-[10px] font-medium bg-amber-100 text-amber-800 border border-amber-200/60 shrink-0 flex items-center gap-0.5"
                        title={`${branchesList.length} side branches`}
                      >
                        <GitFork className="w-2.5 h-2.5" />
                        <span>{branchesList.length}</span>
                      </span>
                    )}
                  </div>

                  {/* Actions on hover (rename / delete) */}
                  {!isEditing && (
                    <div className="hidden group-hover:flex items-center gap-0.5 shrink-0 ml-1">
                      <button
                        onClick={(e) => startEditing(e, conv)}
                        className="p-1 rounded text-claude-muted hover:text-claude-text hover:bg-stone-300/50 transition-colors"
                        title="Rename conversation"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => handleDelete(e, conv.id)}
                        className="p-1 rounded text-claude-muted hover:text-red-500 hover:bg-red-50 transition-colors"
                        title="Delete conversation"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {/* IDE Folder Tree: Branches Nested Directly Under Main Chat */}
                {isExpanded && (
                  <div className="ml-3.5 pl-2.5 border-l-2 border-stone-200/90 my-1 space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                    {branchesList.length === 0 ? (
                      <div className="px-2 py-1 text-[11px] text-stone-400 italic">
                        No branches created yet
                      </div>
                    ) : (
                      branchesList.map((branch) => {
                        const isBranchActive = branch.id === activeBranchId;
                        return (
                          <div
                            key={branch.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onSelectBranch) {
                                onSelectBranch(branch.id, conv.id);
                              }
                            }}
                            className={cn(
                              "group/branch flex items-center justify-between px-2 py-1.5 rounded-md text-[11px] transition-colors cursor-pointer",
                              isBranchActive
                                ? "bg-amber-100/90 text-amber-950 font-semibold border border-amber-300/80 shadow-2xs"
                                : "text-stone-600 hover:bg-stone-200/60 hover:text-stone-900"
                            )}
                            title={`Branch: ${branch.title}`}
                          >
                            <div className="flex items-center gap-1.5 truncate pr-1 flex-1">
                              <GitFork className={cn(
                                "w-3 h-3 shrink-0",
                                isBranchActive ? "text-amber-700" : "text-stone-400 group-hover/branch:text-stone-600"
                              )} />
                              <span className="truncate">{branch.title || 'Untitled branch'}</span>
                            </div>

                            {/* Delete branch action on hover */}
                            <div className="hidden group-hover/branch:flex items-center">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (window.confirm(`Delete branch "${branch.title}"?`)) {
                                    if (onDeleteBranch) onDeleteBranch(branch.id);
                                  }
                                }}
                                className="p-0.5 rounded text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                title="Delete branch"
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}

                    {/* New Branch button under this parent */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onCreateBranch) onCreateBranch(conv.id);
                      }}
                      className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-medium text-stone-400 hover:text-claude-accent hover:bg-stone-200/50 rounded w-full transition-colors"
                      title="Create a new side branch from this chat"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New branch</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* User Profile Footer */}
      <div className="p-3 border-t border-claude-border bg-claude-sidebar">
        {isAuthenticated ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 truncate">
              <div className="w-7 h-7 rounded-full bg-stone-300 text-claude-text font-medium text-xs flex items-center justify-center shrink-0">
                {user?.name ? user.name[0].toUpperCase() : user?.email ? user.email[0].toUpperCase() : 'U'}
              </div>
              <div className="truncate">
                <p className="text-xs font-medium text-claude-text truncate">{user?.name || user?.email}</p>
                <p className="text-[10px] text-claude-subtext truncate">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={logout}
              title="Sign out"
              className="p-1.5 rounded-md text-claude-subtext hover:text-red-500 hover:bg-stone-200/60 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <Button
            variant="secondary"
            onClick={onOpenAuth}
            className="w-full justify-center gap-2 text-xs"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In / Sign Up</span>
          </Button>
        )}
      </div>
    </aside>
  );
};
