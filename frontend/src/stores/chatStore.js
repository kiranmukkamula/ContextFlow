import { create } from 'zustand';
import { conversationService } from '../services/conversationService';
import { aiChatService } from '../services/aiChatService';

export const DEFAULT_MODELS = [
  {
    id: 'gemini-3.1-flash-lite',
    provider: 'gemini',
    model: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash Lite',
    tagline: 'Fast • Lightweight & Consistent',
    description: 'Google Gemini 3.1 Flash Lite. Crisp, fast responses with stable free-tier availability.',
    badge: 'Gemini',
    icon: 'Sparkles',
    family: 'gemini',
    is_primary: true
  },
  {
    id: 'gemini-3.5-flash-lite',
    provider: 'gemini',
    model: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash Lite',
    tagline: 'Fast • Next-Gen Lite',
    description: 'Newer lightweight Gemini Flash Lite model — great quick alternative during spikes.',
    badge: 'Gemini',
    icon: 'Sparkles',
    family: 'gemini',
    is_primary: false
  },
  {
    id: 'gemini-3.5-flash',
    provider: 'gemini',
    model: 'gemini-3.5-flash',
    name: 'Gemini 3.5 Flash',
    tagline: 'Balanced • General Reasoning',
    description: 'Balanced Gemini 3.5 Flash for multi-step coding, architecture, and analysis.',
    badge: 'Gemini',
    icon: 'Sparkles',
    family: 'gemini',
    is_primary: false
  },
  {
    id: 'gemini-3.6-flash',
    provider: 'gemini',
    model: 'gemini-3.6-flash',
    name: 'Gemini 3.6 Flash',
    tagline: 'Smart • Mid-Generation Flash',
    description: 'Gemini 3.6 Flash offering strong structured synthesis and reasoning.',
    badge: 'Gemini',
    icon: 'Sparkles',
    family: 'gemini',
    is_primary: false
  },
  {
    id: 'gemini-3.7-flash',
    provider: 'gemini',
    model: 'gemini-3.7-flash',
    name: 'Gemini 3.7 Flash',
    tagline: 'Deep • High-Capability Flash',
    description: 'High-capability Gemini 3.7 Flash for complex problem solving.',
    badge: 'Gemini',
    icon: 'Sparkles',
    family: 'gemini',
    is_primary: false
  },
  {
    id: 'gemini-3.8-flash',
    provider: 'gemini',
    model: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    tagline: 'Latest Flash • High Quality',
    description: "Google's latest Flash generation with strong reasoning quality.",
    badge: 'Gemini',
    icon: 'Sparkles',
    family: 'gemini',
    is_primary: false
  },
  {
    id: 'gemini-4-hydrogen',
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    tagline: 'Experimental • Next-Gen Series',
    description: 'Next-generation Gemini 4 Hydrogen free-tier model.',
    badge: 'Gemini 4',
    icon: 'Sparkles',
    family: 'gemini',
    is_primary: false
  },
  {
    id: 'gemma-4-26b-a4b-it',
    provider: 'gemini',
    model: 'gemma-4-26b-a4b-it',
    name: 'Gemma 4 26B (MoE)',
    tagline: 'Backup • Open-Weight Google Model',
    description: 'Gemma 4 26B Mixture-of-Experts on Google API — great fallback when Gemini Flash spikes.',
    badge: 'Gemma',
    icon: 'Sparkles',
    family: 'gemini',
    is_primary: false
  },
  {
    id: 'gemma-4-31b-it',
    provider: 'gemini',
    model: 'gemma-4-31b-it',
    name: 'Gemma 4 31B IT',
    tagline: 'Backup • Large Open Google Model',
    description: 'Gemma 4 31B instruction-tuned open-weight model hosted on Google AI API.',
    badge: 'Gemma',
    icon: 'Sparkles',
    family: 'gemini',
    is_primary: false
  },
  {
    id: 'openai/gpt-oss-120b',
    provider: 'groq',
    model: 'openai/gpt-oss-120b',
    name: 'Groq (120B)',
    tagline: 'Ultra-Fast • Groq LPU',
    description: '120B model with ultra-low latency inference on Groq LPUs.',
    badge: 'Groq',
    icon: 'Zap',
    family: 'groq',
    is_primary: false
  }
];

export const useChatStore = create((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: [],
  availableModels: DEFAULT_MODELS,
  selectedModelId: localStorage.getItem('contextflow_selected_model') || 'gemini-3.1-flash-lite',
  isLoadingConversations: false,
  isLoadingMessages: false,
  isStreaming: false,
  error: null,

  setSelectedModelId: (id) => {
    try {
      localStorage.setItem('contextflow_selected_model', id);
    } catch (_) {}
    set({ selectedModelId: id });
  },

  loadAvailableModels: async () => {
    const data = await aiChatService.getAvailableModels();
    if (data?.models && Array.isArray(data.models)) {
      set({ availableModels: data.models });
    }
  },

  loadConversations: async () => {
    set({ isLoadingConversations: true, error: null });
    try {
      const convs = await conversationService.getConversations({ parents_only: true });
      set({ conversations: convs, isLoadingConversations: false });

      // Automatically select first conversation if none selected
      const currentActive = get().activeConversationId;
      if (!currentActive && convs.length > 0) {
        get().selectConversation(convs[0].id);
      }
    } catch (err) {
      console.error('Failed to load conversations:', err);
      set({ isLoadingConversations: false, error: 'Could not load conversations.' });
    }
  },

  selectConversation: async (id) => {
    if (!id) return;
    set({ activeConversationId: id, isLoadingMessages: true, error: null });
    try {
      const msgs = await conversationService.getMessages(id);
      // Map to frontend expected shape
      const formatted = msgs.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        created_at: m.created_at,
        sequence_number: m.sequence_number,
        contextState: m.metadata?.contextState || 'green',
        contextReason: m.metadata?.contextReason || 'Included in context',
      }));
      set({ messages: formatted, isLoadingMessages: false });
    } catch (err) {
      console.error('Failed to load messages for conversation:', id, err);
      set({ isLoadingMessages: false, error: 'Failed to load messages.' });
    }
  },

  createNewConversation: async (title = 'New Conversation') => {
    try {
      const newConv = await conversationService.createConversation({ title });
      set((state) => ({
        conversations: [newConv, ...state.conversations],
        activeConversationId: newConv.id,
        messages: [],
      }));
      return newConv;
    } catch (err) {
      console.error('Failed to create conversation:', err);
      set({ error: 'Could not create conversation.' });
    }
  },

  updateConversationTitle: async (id, title) => {
    try {
      const updated = await conversationService.updateConversation(id, { title });
      set((state) => ({
        conversations: state.conversations.map((c) => (c.id === id ? { ...c, title: updated.title } : c)),
      }));
    } catch (err) {
      console.error('Failed to update conversation title:', err);
    }
  },

  deleteConversation: async (id) => {
    try {
      await conversationService.deleteConversation(id);
      set((state) => {
        const remaining = state.conversations.filter((c) => c.id !== id);
        let nextActive = state.activeConversationId;
        if (state.activeConversationId === id) {
          nextActive = remaining.length > 0 ? remaining[0].id : null;
        }
        return {
          conversations: remaining,
          activeConversationId: nextActive,
          messages: nextActive === null ? [] : state.messages,
        };
      });

      const nextActive = get().activeConversationId;
      if (nextActive) {
        get().selectConversation(nextActive);
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
      set({ error: 'Could not delete conversation.' });
    }
  },

  sendMessage: async (content) => {
    if (!content.trim() || get().isStreaming) return;

    let convId = get().activeConversationId;

    // Optimistically create conversation if none exists
    if (!convId) {
      const created = await get().createNewConversation('New Conversation');
      convId = created?.id;
      if (!convId) return;
    }

    const tempUserId = `temp-user-${Date.now()}`;
    const tempAssistantId = `temp-assistant-${Date.now()}`;

    const userMessage = {
      id: tempUserId,
      role: 'user',
      content,
      created_at: new Date().toISOString(),
      contextState: 'green',
      contextReason: 'Direct user input',
    };

    const activeModel =
      get().availableModels.find((m) => m.id === get().selectedModelId || m.model === get().selectedModelId || m.provider === get().selectedModelId) ||
      get().availableModels[0] ||
      DEFAULT_MODELS[0];
    const modelName = activeModel?.name || 'Gemini Flash';

    const assistantPlaceholder = {
      id: tempAssistantId,
      role: 'assistant',
      content: '',
      created_at: new Date().toISOString(),
      contextState: 'green',
      contextReason: `Streaming from ${modelName}...`,
    };

    set((state) => ({
      messages: [...state.messages, userMessage, assistantPlaceholder],
      isStreaming: true,
      error: null,
    }));

    let accumulatedText = '';

    await aiChatService.streamChat({
      conversationId: convId,
      content,
      provider: activeModel?.provider,
      model: activeModel?.model,
      onStart: (data) => {
        // Sync persisted user message ID and auto-update conversation title
        set((state) => ({
          messages: data.user_message_id
            ? state.messages.map((m) =>
                m.id === tempUserId ? { ...m, id: data.user_message_id } : m
              )
            : state.messages,
          conversations: data.conversation_title
            ? state.conversations.map((c) =>
                c.id === convId ? { ...c, title: data.conversation_title } : c
              )
            : state.conversations,
        }));
      },
      onChunk: (delta) => {
        accumulatedText += delta;
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === tempAssistantId ? { ...m, content: accumulatedText } : m
          ),
        }));
      },
      onDone: (data) => {
        set((state) => ({
          isStreaming: false,
          messages: state.messages.map((m) =>
            m.id === tempAssistantId
              ? {
                  ...m,
                  id: data.message_id || tempAssistantId,
                  content: data.content || accumulatedText,
                  sequence_number: data.sequence_number,
                  contextReason: `Generated by ${modelName}`,
                }
              : m
          ),
        }));
      },
      onError: (err) => {
        set((state) => ({
          isStreaming: false,
          error: err.message || 'Error occurred while streaming AI response.',
          messages: state.messages.map((m) =>
            m.id === tempAssistantId
              ? {
                  ...m,
                  content: accumulatedText ? `${accumulatedText}\n\n*(Stream interrupted: ${err.message})*` : `⚠️ Error: ${err.message}`,
                  contextState: 'red',
                  contextReason: 'Stream error',
                }
              : m
          ),
        }));
      },
    });
  },

  clearError: () => set({ error: null }),
}));
