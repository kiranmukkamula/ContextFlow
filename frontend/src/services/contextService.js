import { apiClient } from './api';

export const contextService = {
  /**
   * Retrieves the latest completed ContextManifest for a conversation.
   */
  async getLatestManifest(conversationId) {
    const response = await apiClient.get(`/conversations/${conversationId}/context-manifest/`);
    return response.data;
  },

  /**
   * Retrieves historical manifests for a conversation.
   */
  async getManifestHistory(conversationId) {
    const response = await apiClient.get(`/conversations/${conversationId}/context-manifests/`);
    return response.data.results || response.data;
  },

  /**
   * Retrieves live context states (green/blue/red/purple) for all messages in the conversation.
   */
  async getContextSegments(conversationId) {
    const response = await apiClient.get(`/conversations/${conversationId}/context-segments/`);
    return response.data;
  },

  /**
   * Retrieves all conversation summaries.
   */
  async getSummaries(conversationId) {
    const response = await apiClient.get(`/conversations/${conversationId}/summaries/`);
    return response.data.results || response.data;
  },

  /**
   * Restores/pins an excluded message back into active LLM context.
   */
  async restoreMessageContext(conversationId, messageId, reason = '') {
    const response = await apiClient.post(`/conversations/${conversationId}/context/restore/`, {
      message_id: messageId,
      reason,
    });
    return response.data;
  },

  /**
   * Unpins a previously restored message.
   */
  async unrestoreMessageContext(conversationId, restorationId) {
    const response = await apiClient.delete(`/conversations/${conversationId}/context/restore/${restorationId}/`);
    return response.data;
  },

  /**
   * Previews semantic retrieval results for a query string.
   */
  async previewSemanticRetrieval(conversationId, query) {
    const response = await apiClient.get(`/conversations/${conversationId}/context/retrieval/`, {
      params: { q: query },
    });
    return response.data;
  },

  /**
   * Retrieves the active Context Capsule for a conversation.
   */
  async getCapsule(conversationId) {
    const response = await apiClient.get(`/conversations/${conversationId}/capsule/`);
    return response.data;
  },

  /**
   * Generates or regenerates a Portable AI Context Capsule.
   */
  async generateCapsule(conversationId, forceRegenerate = false) {
    const response = await apiClient.post(`/conversations/${conversationId}/capsule/`, {
      force_regenerate: forceRegenerate,
    });
    return response.data;
  },

  /**
   * Retrieves aggregated token consumption per model (daily today and all-time).
   */
  async getTokenConsumption() {
    const response = await apiClient.get('/context/token-consumption/');
    return response.data;
  },
};
