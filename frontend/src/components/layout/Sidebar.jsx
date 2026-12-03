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
import { BrandLogo } from '../common/BrandLogo';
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
    <aside className="w-72 h-screen flex flex-col bg-claude-sidebar dark:bg-[#1A1918] border-r border-claude-border dark:border-[#33322E] select-none transition-colors">
      {/* Brand Header */}
      <div className="px-6 py-5.5 flex items-center justify-between border-b border-claude-border dark:border-[#33322E]">
        <div className="flex items-center gap-3.5">
          <BrandLogo className="w-10 h-10" />
          <div>
            <h1 className="font-serif font-bold text-lg tracking-tight text-claude-text dark:text-[#F0EFEA] leading-tight">ContextFlow</h1>
            <p className="font-sans text-[11px] text-claude-subtext dark:text-[#A8A79E] tracking-wider uppercase font-semibold mt-0.5">Context-Aware AI</p>
          </div>
        </div>
      </div>

      {/* New Conversation Button */}
      <div className="px-5 pt-4.5 pb-3">
        <Button
          variant="secondary"
          onClick={onNewConversation}
          className="w-full justify-start gap-2.5 text-sm font-sans font-medium shadow-xs py-2.5 px-3.5 rounded-xl dark:bg-[#262522] dark:border-[#383733] dark:text-[#F0EFEA] dark:hover:bg-[#2F2E2A]"
        >
          <Plus className="w-4 h-4 text-claude-accent shrink-0" />
          <span>New chat</span>
        </Button>
      </div>

      {/* Conversation List / IDE Tree View */}
      <div className="flex-1 overflow-y-auto px-3.5 py-2 space-y-1.5">
        <div className="px-2.5 py-2 font-sans text-[11px] font-bold tracking-wider text-claude-muted dark:text-[#A8A79E] uppercase flex items-center justify-between">
          <span>Recent Chats</span>
          <span className="text-[10px] font-normal text-stone-400 dark:text-[#787770] lowercase font-sans">
            {parentConversations.length} {parentConversations.length === 1 ? 'chat' : 'chats'}
          </span>
        </div>

        {parentConversations.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-claude-subtext dark:text-[#A8A79E] font-sans">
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
                    "group relative flex items-center justify-between px-3 py-2.5 rounded-xl text-[14px] transition-colors cursor-pointer",
                    isActive
                      ? "bg-stone-200/90 dark:bg-[#2B2A27] text-claude-text dark:text-[#F0EFEA] font-semibold border border-transparent dark:border-[#383733] shadow-2xs"
                      : "text-claude-subtext dark:text-[#A8A79E] hover:bg-stone-200/50 dark:hover:bg-[#242320] hover:text-claude-text dark:hover:text-[#F0EFEA]"
                  )}
                >
                  <div className="flex items-center gap-2 truncate pr-1 flex-1">
                    {/* Folder / Expand Toggle */}
                    <button
                      type="button"
                      onClick={(e) => toggleExpand(e, conv.id)}
                      className="p-1 -ml-0.5 rounded hover:bg-stone-300/60 dark:hover:bg-[#34332F] text-stone-400 dark:text-[#A8A79E] hover:text-stone-700 dark:hover:text-[#F0EFEA] transition-colors"
                      title={isExpanded ? "Collapse branches" : "Expand branches"}
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-stone-600 dark:text-[#F0EFEA]" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-stone-400 dark:text-[#A8A79E]" />
                      )}
                    </button>

                    {/* Chat / Folder Icon */}
                    {hasBranches ? (
                      isExpanded ? (
                        <FolderOpen className="w-4 h-4 text-claude-accent shrink-0" />
                      ) : (
                        <Folder className="w-4 h-4 text-stone-500 dark:text-[#A8A79E] shrink-0" />
                      )
                    ) : (
                      <MessageSquare className="w-4 h-4 text-stone-400 dark:text-[#787770] shrink-0 group-hover:text-stone-700 dark:group-hover:text-[#F0EFEA]" />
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
                          className="w-full text-sm bg-white dark:bg-[#212120] border border-claude-accent px-2 py-1 rounded-lg text-claude-text dark:text-[#F0EFEA] focus:outline-none"
                        />
                        <button
                          onClick={(e) => handleSaveTitle(e, conv.id)}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded"
                          title="Save title"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={handleCancelEditing}
                          className="p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-[#2B2A27] rounded"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="truncate flex-1 font-sans">{conv.title || 'Untitled conversation'}</span>
                    )}

                    {/* Branch count badge */}
                    {hasBranches && !isEditing && (
                      <span
                        className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-[#2D2820] text-amber-800 dark:text-[#E8BD8C] border border-amber-200/60 dark:border-[#4A3D2C] shrink-0 flex items-center gap-1"
                        title={`${branchesList.length} side branches`}
                      >
                        <GitFork className="w-3 h-3" />
                        <span>{branchesList.length}</span>
                      </span>
                    )}
                  </div>

                  {/* Actions on hover (rename / delete) */}
                  {!isEditing && (
                    <div className="hidden group-hover:flex items-center gap-0.5 shrink-0 ml-1">
                      <button
                        onClick={(e) => startEditing(e, conv)}
                        className="p-1.5 rounded-md text-claude-muted dark:text-[#A8A79E] hover:text-claude-text dark:hover:text-[#F0EFEA] hover:bg-stone-300/50 dark:hover:bg-[#34332F] transition-colors"
                        title="Rename conversation"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleDelete(e, conv.id)}
                        className="p-1.5 rounded-md text-claude-muted dark:text-[#A8A79E] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        title="Delete conversation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* IDE Folder Tree: Branches Nested Directly Under Main Chat */}
                {isExpanded && (
                  <div className="ml-4.5 pl-3.5 border-l-2 border-stone-200/90 dark:border-[#33322E] my-1.5 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
                    {branchesList.length === 0 ? (
                      <div className="px-2.5 py-1.5 text-xs text-stone-400 dark:text-[#787770] italic">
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
                              "group/branch flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer",
                              isBranchActive
                                ? "bg-amber-100/90 dark:bg-[#2E2820] text-amber-950 dark:text-[#E8BD8C] font-semibold border border-amber-300/80 dark:border-[#524128] shadow-2xs"
                                : "text-stone-600 dark:text-[#A8A79E] hover:bg-stone-200/60 dark:hover:bg-[#242320] hover:text-stone-900 dark:hover:text-[#F0EFEA]"
                            )}
                            title={`Branch: ${branch.title}`}
                          >
                            <div className="flex items-center gap-2 truncate pr-1 flex-1">
                              <GitFork className={cn(
                                "w-3.5 h-3.5 shrink-0",
                                isBranchActive ? "text-amber-700 dark:text-[#E8BD8C]" : "text-stone-400 dark:text-[#787770] group-hover/branch:text-stone-600 dark:group-hover/branch:text-[#F0EFEA]"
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
                                className="p-0.5 rounded text-stone-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                                title="Delete branch"
                              >
                                <Trash2 className="w-3 h-3" />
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
                      className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-stone-400 dark:text-[#787770] hover:text-claude-accent dark:hover:text-[#D97757] hover:bg-stone-200/50 dark:hover:bg-[#242320] rounded-lg w-full transition-colors"
                      title="Create a new side branch from this chat"
                    >
                      <Plus className="w-3.5 h-3.5" />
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
      <div className="p-3.5 border-t border-claude-border dark:border-[#33322E] bg-claude-sidebar dark:bg-[#1A1918]">
        {isAuthenticated ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 truncate">
              <div className="w-8 h-8 rounded-full bg-stone-300 dark:bg-[#2B2A27] text-claude-text dark:text-[#F0EFEA] font-semibold text-sm flex items-center justify-center shrink-0 border border-transparent dark:border-[#383733]">
                {user?.name ? user.name[0].toUpperCase() : user?.email ? user.email[0].toUpperCase() : 'U'}
              </div>
              <div className="truncate">
                <p className="text-sm font-semibold text-claude-text dark:text-[#F0EFEA] truncate">{user?.name || user?.email}</p>
                <p className="text-xs text-claude-subtext dark:text-[#A8A79E] truncate">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={logout}
              title="Sign out"
              className="p-2 rounded-lg text-claude-subtext dark:text-[#A8A79E] hover:text-red-500 dark:hover:text-[#E58565] hover:bg-stone-200/60 dark:hover:bg-[#2B2A27] transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <Button
            variant="secondary"
            onClick={onOpenAuth}
            className="w-full justify-center gap-2 text-sm font-sans font-medium py-2 dark:bg-[#262522] dark:border-[#383733] dark:text-[#F0EFEA]"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In / Sign Up</span>
          </Button>
        )}
      </div>
    </aside>
  );
};
