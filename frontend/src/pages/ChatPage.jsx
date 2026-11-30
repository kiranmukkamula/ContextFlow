import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Sidebar } from '../components/layout/Sidebar';
import { Header } from '../components/layout/Header';
import { ChatWindow } from '../components/chat/ChatWindow';
import { SideConversationPanel } from '../components/chat/SideConversationPanel';
import { useAuthStore } from '../stores/authStore';
import { useChatStore } from '../stores/chatStore';
import { useBranchStore } from '../stores/branchStore';
import { mergeService } from '../services/mergeService';
import { contextService } from '../services/contextService';
import { CheckCircle2 } from 'lucide-react';

const MergePreviewModal = lazy(() =>
  import('../components/chat/MergePreviewModal').then((m) => ({ default: m.MergePreviewModal }))
);
const AuthModal = lazy(() =>
  import('../components/auth/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const ContextCapsuleModal = lazy(() =>
  import('../components/chat/ContextCapsuleModal').then((m) => ({ default: m.ContextCapsuleModal }))
);

export const ChatPage = () => {
  const { isAuthenticated, initAuth } = useAuthStore();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
  const [isCapsuleModalOpen, setIsCapsuleModalOpen] = useState(false);
  const [capsuleTargetId, setCapsuleTargetId] = useState(null);

  // Merge Preview State
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [mergePreviewData, setMergePreviewData] = useState(null);
  const [isMerging, setIsMerging] = useState(false);
  const [mergeSuccessNotice, setMergeSuccessNotice] = useState(null);

  // Context Engine Segments & Manifest State
  const [contextSegments, setContextSegments] = useState(null);

  // Main Chat Store
  const {
    conversations,
    activeConversationId,
    messages,
    isLoadingMessages,
    isStreaming: isMainStreaming,
    error: mainError,
    loadConversations,
    selectConversation,
    createNewConversation,
    updateConversationTitle,
    deleteConversation,
    sendMessage,
    clearError: clearMainError,
  } = useChatStore();

  // Side Branch Store
  const {
    branches,
    activeBranchId,
    activeBranch,
    branchMessages,
    snapshotMessages,
    isLoadingBranches,
    isLoadingMessages: isLoadingBranchMessages,
    isStreaming: isBranchStreaming,
    error: branchError,
    loadBranches,
    selectBranch,
    createBranch,
    deleteBranch,
    sendBranchMessage,
    clearError: clearBranchError,
  } = useBranchStore();

  // Initial Auth Check
  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Load conversations once user is authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadConversations();
    }
  }, [isAuthenticated, loadConversations]);

  // Load branches and context segments whenever activeConversationId changes
  useEffect(() => {
    if (isAuthenticated && activeConversationId) {
      loadBranches(activeConversationId);
      loadContextSegments(activeConversationId);
    }
  }, [isAuthenticated, activeConversationId, loadBranches]);

  const loadContextSegments = async (convId) => {
    if (!convId || !isAuthenticated) return;
    try {
      const data = await contextService.getContextSegments(convId);
      setContextSegments(data);
    } catch (err) {
      console.debug('Failed to load context segments:', err);
    }
  };

  // Handle send in main conversation
  const handleSendMainMessage = async (text) => {
    if (!isAuthenticated) {
      setIsAuthModalOpen(true);
      return;
    }
    await sendMessage(text);
    if (activeConversationId) {
      loadContextSegments(activeConversationId);
    }
  };

  // Handle Context Restoration (Pinning historical message)
  const handleRestoreMessage = async (messageId, reason) => {
    if (!activeConversationId) return;
    try {
      await contextService.restoreMessageContext(activeConversationId, messageId, reason);
      await loadContextSegments(activeConversationId);
      setMergeSuccessNotice('Message pinned. Context engine will prioritize it in future LLM requests.');
      setTimeout(() => setMergeSuccessNotice(null), 5000);
    } catch (err) {
      console.error('Failed to restore message:', err);
    }
  };

  // Handle Context Unrestoration (Unpinning message)
  const handleUnrestoreMessage = async (restorationId) => {
    if (!activeConversationId) return;
    try {
      await contextService.unrestoreMessageContext(activeConversationId, restorationId);
      await loadContextSegments(activeConversationId);
      setMergeSuccessNotice('Message unpinned from context.');
      setTimeout(() => setMergeSuccessNotice(null), 4000);
    } catch (err) {
      console.error('Failed to unpin message:', err);
    }
  };

  // Handle fork/branch action directly from a specific message bubble
  const handleForkFromMessage = async (messageId) => {
    if (!isAuthenticated) {
      setIsAuthModalOpen(true);
      return;
    }
    try {
      const sourceMsg = messages.find((m) => m.id === messageId);
      const title = sourceMsg ? `Branch: ${sourceMsg.content.slice(0, 30)}...` : undefined;
      await createBranch(activeConversationId, {
        title,
        fork_message_id: messageId,
      });
      setIsSidePanelOpen(true);
    } catch (err) {
      console.error('Failed to fork from message:', err);
    }
  };

  // Handle Context Capsule Modal
  const handleOpenCapsule = (convId = null) => {
    if (!isAuthenticated) {
      setIsAuthModalOpen(true);
      return;
    }
    const target = (typeof convId === 'string' && convId) ? convId : activeConversationId;
    if (!target) return;
    setCapsuleTargetId(target);
    setIsCapsuleModalOpen(true);
  };

  // Handle creating a new branch from current conversation state
  const handleCreateNewBranch = async () => {
    if (!isAuthenticated) {
      setIsAuthModalOpen(true);
      return;
    }
    if (!activeConversationId) return;
    try {
      await createBranch(activeConversationId);
      setIsSidePanelOpen(true);
    } catch (err) {
      console.error('Failed to create new branch:', err);
    }
  };

  // Handle send message in side branch
  const handleSendSideMessage = async (text) => {
    if (!activeBranchId) {
      await handleCreateNewBranch();
    }
    await sendBranchMessage(text);
  };

  // Handle Selective Merge Preview Trigger
  const handleOpenMergePreview = async (selectedMessageIds) => {
    if (!activeConversationId || !activeBranchId) return;
    try {
      const preview = await mergeService.getMergePreview({
        main_conversation_id: activeConversationId,
        side_conversation_id: activeBranchId,
        selected_message_ids: selectedMessageIds,
      });
      setMergePreviewData(preview);
      setIsMergeModalOpen(true);
    } catch (err) {
      console.error('Failed to generate merge preview:', err);
      alert(err.response?.data?.selected_message_ids || err.message || 'Failed to generate merge preview.');
    }
  };

  // Handle Approved Merge Commit
  const handleConfirmMerge = async (resolutions = []) => {
    if (!mergePreviewData) return;
    setIsMerging(true);
    try {
      const result = await mergeService.commitMerge({
        main_conversation_id: mergePreviewData.main_conversation_id,
        side_conversation_id: mergePreviewData.side_conversation_id,
        selected_message_ids: mergePreviewData.selected_messages.map((m) => m.id),
        title: mergePreviewData.title,
        resolutions,
      });

      const resolvedCount = resolutions?.length || 0;
      const resolutionNote = resolvedCount > 0 ? ` with ${resolvedCount} resolved technical decisions` : '';

      // Provide visible Context Artifact announcement in main chat
      const artifactNoticeMessage = {
        id: `artifact-notice-${Date.now()}`,
        role: 'assistant',
        content: `**[Context Artifact v${result.version} Merged from Branch "${mergePreviewData.side_conversation_title}"]**\n\n` +
          `Successfully synthesized ${mergePreviewData.selected_messages_count} messages into main conversation context${resolutionNote}. Future AI responses will incorporate this verified knowledge.`,
        created_at: new Date().toISOString(),
        contextState: 'purple',
        contextReason: `Synthesized from Branch "${mergePreviewData.side_conversation_title}"`,
      };

      useChatStore.setState((state) => ({
        messages: [...state.messages, artifactNoticeMessage],
      }));

      setMergeSuccessNotice(`Merged ${mergePreviewData.selected_messages_count} messages into "${mergePreviewData.main_conversation_title}" as Context Artifact v${result.version}${resolutionNote}.`);
      setIsMergeModalOpen(false);
      setMergePreviewData(null);
      setIsSidePanelOpen(false);

      setTimeout(() => setMergeSuccessNotice(null), 6000);
    } catch (err) {
      console.error('Failed to commit merge:', err);
      throw err;
    } finally {
      setIsMerging(false);
    }
  };

  const currentConv = conversations.find((c) => c.id === activeConversationId) || {
    id: activeConversationId,
    title: 'New Conversation',
  };

  const displayError = mainError || branchError;
  const handleClearError = () => {
    clearMainError();
    clearBranchError();
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-claude-bg">
      {/* Sidebar with Hierarchical IDE Folder Tree */}
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        activeBranchId={activeBranchId}
        currentBranches={branches}
        onSelectConversation={selectConversation}
        onSelectBranch={(branchId, parentId) => {
          if (activeConversationId !== parentId) {
            selectConversation(parentId);
          }
          selectBranch(branchId);
          setIsSidePanelOpen(true);
        }}
        onCreateBranch={(parentId) => {
          if (activeConversationId !== parentId) {
            selectConversation(parentId);
          }
          handleCreateNewBranch();
          setIsSidePanelOpen(true);
        }}
        onDeleteBranch={async (branchId) => {
          await deleteBranch(branchId);
          loadConversations();
        }}
        onNewConversation={() => {
          if (!isAuthenticated) {
            setIsAuthModalOpen(true);
          } else {
            createNewConversation('New Conversation');
          }
        }}
        onDeleteConversation={deleteConversation}
        onUpdateTitle={updateConversationTitle}
        onOpenAuth={() => setIsAuthModalOpen(true)}
      />

      {/* Main Conversation & Side Panel Container */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <Header
          conversation={currentConv}
          hasSidePanel={isSidePanelOpen}
          onToggleSidePanel={() => {
            const nextState = !isSidePanelOpen;
            setIsSidePanelOpen(nextState);
            if (nextState && branches.length === 0 && activeConversationId) {
              handleCreateNewBranch();
            }
          }}
          onForkBranch={handleCreateNewBranch}
          onOpenCapsule={handleOpenCapsule}
        />

        {mergeSuccessNotice && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 flex items-center justify-between text-xs text-emerald-800 animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{mergeSuccessNotice}</span>
            </div>
            <button
              onClick={() => setMergeSuccessNotice(null)}
              className="text-emerald-700 hover:underline font-medium text-xs ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        {displayError && (
          <div className="bg-red-50 border-b border-red-200 px-6 py-2 flex items-center justify-between text-xs text-red-600 animate-in fade-in">
            <span>{displayError}</span>
            <button
              onClick={handleClearError}
              className="font-medium text-red-700 hover:underline ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex-1 flex overflow-hidden relative">
          {/* Main Central Conversation */}
          <ChatWindow
            messages={messages}
            isLoading={isMainStreaming || isLoadingMessages}
            contextSegments={contextSegments}
            onSendMessage={handleSendMainMessage}
            onForkFromMessage={handleForkFromMessage}
            onRestoreMessage={handleRestoreMessage}
            onUnrestoreMessage={handleUnrestoreMessage}
            onOpenCapsule={handleOpenCapsule}
          />

          {/* Right Side-Conversation Panel */}
          {isSidePanelOpen && (
            <SideConversationPanel
              branches={branches}
              activeBranchId={activeBranchId}
              activeBranch={activeBranch}
              snapshotMessages={snapshotMessages}
              branchMessages={branchMessages}
              onSelectBranch={selectBranch}
              onCreateNewBranch={handleCreateNewBranch}
              onDeleteBranch={deleteBranch}
              onClose={() => setIsSidePanelOpen(false)}
              onSendMessage={handleSendSideMessage}
              onOpenMergePreview={handleOpenMergePreview}
              onOpenCapsule={handleOpenCapsule}
              isLoading={isBranchStreaming || isLoadingBranchMessages}
            />
          )}
        </div>
      </div>

      {/* Modals loaded lazily to minimize initial bundle size */}
      <Suspense fallback={null}>
        {isMergeModalOpen && (
          <MergePreviewModal
            isOpen={isMergeModalOpen}
            previewData={mergePreviewData}
            onClose={() => {
              setIsMergeModalOpen(false);
              setMergePreviewData(null);
            }}
            onConfirmMerge={handleConfirmMerge}
            isLoading={isMerging}
          />
        )}

        {isAuthModalOpen && (
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
          />
        )}

        {isCapsuleModalOpen && (capsuleTargetId || activeConversationId) && (
          <ContextCapsuleModal
            isOpen={isCapsuleModalOpen}
            onClose={() => {
              setIsCapsuleModalOpen(false);
              setCapsuleTargetId(null);
            }}
            conversationId={capsuleTargetId || activeConversationId}
            conversationTitle={
              (capsuleTargetId === activeBranchId
                ? activeBranch?.title
                : currentConv?.title) || 'Current Conversation'
            }
            totalMessagesCount={
              capsuleTargetId === activeBranchId
                ? branchMessages.length
                : messages.length
            }
          />
        )}
      </Suspense>
    </div>
  );
};
