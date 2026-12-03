import { create } from 'zustand';
import { branchService } from '../services/branchService';
import { aiChatService } from '../services/aiChatService';
import { useChatStore } from './chatStore';

export const useBranchStore = create((set, get) => ({
  branches: [],
  activeBranchId: null,
  activeBranch: null,
  branchMessages: [],
  snapshotMessages: [],
  isLoadingBranches: false,
  isLoadingMessages: false,
  isStreaming: false,
  error: null,

  loadBranches: async (mainConversationId) => {
    if (!mainConversationId) return;
    set({ isLoadingBranches: true, error: null });
    try {
      const branches = await branchService.getBranches(mainConversationId);
      set({ branches, isLoadingBranches: false });

      // If active branch does not belong to this main conversation, reset or pick first
      const currentActive = get().activeBranchId;
      const exists = branches.find((b) => b.id === currentActive);
      if (!exists) {
        if (branches.length > 0) {
          get().selectBranch(branches[0].id);
        } else {
          set({ activeBranchId: null, activeBranch: null, branchMessages: [], snapshotMessages: [] });
        }
      }
    } catch (err) {
      console.error('Failed to load branches:', err);
      set({ isLoadingBranches: false, error: 'Could not load side branches.' });
    }
  },

  selectBranch: async (branchId) => {
    if (!branchId) return;
    set({ activeBranchId: branchId, isLoadingMessages: true, error: null });
    try {
      const [branchData, messagesData] = await Promise.all([
        branchService.getBranch(branchId),
        branchService.getBranchMessages(branchId, true),
      ]);

      const snapshotMsgs = messagesData.snapshot?.snapshot_data || [];
      const branchMsgs = (messagesData.messages || []).map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        created_at: m.created_at,
        sequence_number: m.sequence_number,
        contextState: m.metadata?.contextState || 'green',
        contextReason: m.metadata?.contextReason || 'Branch exploration message',
      }));

      set({
        activeBranch: branchData,
        snapshotMessages: snapshotMsgs,
        branchMessages: branchMsgs,
        isLoadingMessages: false,
      });
    } catch (err) {
      console.error('Failed to select branch:', err);
      set({ isLoadingMessages: false, error: 'Failed to load side conversation.' });
    }
  },

  createBranch: async (mainConversationId, { title, fork_message_id } = {}) => {
    if (!mainConversationId) return null;
    set({ isLoadingBranches: true, error: null });
    try {
      const newBranch = await branchService.createBranch(mainConversationId, {
        title,
        fork_message_id,
      });

      set((state) => ({
        branches: [newBranch, ...state.branches],
        isLoadingBranches: false,
      }));

      // Automatically select the newly created branch
      await get().selectBranch(newBranch.id);
      return newBranch;
    } catch (err) {
      console.error('Failed to create branch:', err);
      set({ isLoadingBranches: false, error: 'Could not create side conversation.' });
      throw err;
    }
  },

  deleteBranch: async (branchId) => {
    try {
      await branchService.deleteBranch(branchId);
      set((state) => {
        const remaining = state.branches.filter((b) => b.id !== branchId);
        const nextId = remaining.length > 0 ? remaining[0].id : null;
        return {
          branches: remaining,
          activeBranchId: nextId,
        };
      });

      const nextId = get().activeBranchId;
      if (nextId) {
        get().selectBranch(nextId);
      } else {
        set({ activeBranch: null, branchMessages: [], snapshotMessages: [] });
      }
    } catch (err) {
      console.error('Failed to delete branch:', err);
      set({ error: 'Could not delete branch.' });
    }
  },

  sendBranchMessage: async (content) => {
    const branchId = get().activeBranchId;
    if (!branchId || !content.trim() || get().isStreaming) return;

    const tempUserId = `temp-buser-${Date.now()}`;
    const tempAssistantId = `temp-bassistant-${Date.now()}`;

    const userMessage = {
      id: tempUserId,
      role: 'user',
      content,
      created_at: new Date().toISOString(),
      contextState: 'green',
      contextReason: 'Side branch input',
    };

    const chatState = useChatStore.getState();
    const activeModel =
      (chatState.availableModels || []).find((m) => m.id === chatState.selectedModelId || m.model === chatState.selectedModelId || m.provider === chatState.selectedModelId) ||
      chatState.availableModels?.[0];
    const modelName = activeModel?.name || 'Gemini Flash';

    const assistantPlaceholder = {
      id: tempAssistantId,
      role: 'assistant',
      content: '',
      created_at: new Date().toISOString(),
      contextState: 'green',
      contextReason: `Streaming from ${modelName} (using snapshot)...`,
    };

    set((state) => ({
      branchMessages: [...state.branchMessages, userMessage, assistantPlaceholder],
      isStreaming: true,
      error: null,
    }));

    let accumulatedText = '';

    await aiChatService.streamChat({
      conversationId: branchId,
      content,
      provider: activeModel?.provider,
      model: activeModel?.model,
      onStart: (data) => {
        if (data.user_message_id) {
          set((state) => ({
            branchMessages: state.branchMessages.map((m) =>
              m.id === tempUserId ? { ...m, id: data.user_message_id } : m
            ),
          }));
        }
      },
      onChunk: (delta) => {
        accumulatedText += delta;
        set((state) => ({
          branchMessages: state.branchMessages.map((m) =>
            m.id === tempAssistantId ? { ...m, content: accumulatedText } : m
          ),
        }));
      },
      onDone: (data) => {
        set((state) => ({
          isStreaming: false,
          branchMessages: state.branchMessages.map((m) => {
            if (m.id === tempUserId && data.user_message_id) {
              return { ...m, id: data.user_message_id };
            }
            if (m.id === tempAssistantId) {
              return {
                ...m,
                id: data.message_id || tempAssistantId,
                content: data.content || accumulatedText,
                sequence_number: data.sequence_number,
                contextReason: `Generated by ${modelName} with snapshot context`,
              };
            }
            return m;
          }),
        }));
      },
      onError: (err) => {
        set((state) => ({
          isStreaming: false,
          error: err.message || 'Error occurred while streaming in side branch.',
          branchMessages: state.branchMessages.map((m) =>
            m.id === tempAssistantId
              ? {
                  ...m,
                  isError: true,
                  content: accumulatedText ? `${accumulatedText}\n\n*(Stream interrupted: ${err.message})*` : `⚠️ Error: ${err.message}`,
                  contextState: 'red',
                  contextReason: 'Stream error in branch',
                }
              : m
          ),
        }));
      },
    });
  },

  clearError: () => set({ error: null }),
}));
