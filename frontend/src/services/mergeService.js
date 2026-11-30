import { apiClient } from './api';

export const mergeService = {
  /**
   * Generates a preview and conflict analysis of the selective merge before committing.
   */
  async getMergePreview({
    main_conversation_id,
    side_conversation_id,
    selected_message_ids,
    title,
  }) {
    const response = await apiClient.post('/merges/preview/', {
      main_conversation_id,
      side_conversation_id,
      selected_message_ids,
      title,
    });
    return response.data;
  },

  /**
   * Dedicated endpoint for deep conflict analysis.
   */
  async analyzeMerge({
    main_conversation_id,
    side_conversation_id,
    selected_message_ids,
    title,
  }) {
    const response = await apiClient.post('/merges/analyze/', {
      main_conversation_id,
      side_conversation_id,
      selected_message_ids,
      title,
    });
    return response.data;
  },

  /**
   * Commits the approved merge with user resolutions, creating a ContextArtifact attached to main conversation.
   */
  async commitMerge({
    main_conversation_id,
    side_conversation_id,
    selected_message_ids,
    title,
    custom_content,
    resolutions = [],
  }) {
    const response = await apiClient.post('/merges/', {
      main_conversation_id,
      side_conversation_id,
      selected_message_ids,
      title,
      custom_content,
      resolutions,
    });
    return response.data;
  },

  /**
   * Resolve conflicts on an existing MergeOperation.
   */
  async resolveMergeConflicts(mergeId, resolutions) {
    const response = await apiClient.post(`/merges/${mergeId}/resolve/`, {
      resolutions,
    });
    return response.data;
  },

  /**
   * Get conflicts for a MergeOperation.
   */
  async getMergeConflicts(mergeId) {
    const response = await apiClient.get(`/merges/${mergeId}/conflicts/`);
    return response.data.results || response.data;
  },

  /**
   * Get knowledge claims for a conversation.
   */
  async getConversationClaims(conversationId) {
    const response = await apiClient.get(`/conversations/${conversationId}/claims/`);
    return response.data.results || response.data;
  },

  /**
   * List all merge operations for a target conversation.
   */
  async getMerges(conversationId) {
    const response = await apiClient.get(`/conversations/${conversationId}/merges/`);
    return response.data.results || response.data;
  },

  /**
   * List all context artifacts attached to a conversation.
   */
  async getContextArtifacts(conversationId, status = 'active') {
    const response = await apiClient.get(`/conversations/${conversationId}/context-artifacts/`, {
      params: { status },
    });
    return response.data.results || response.data;
  },

  /**
   * Rollback an approved merge operation.
   */
  async rollbackMerge(mergeId) {
    const response = await apiClient.post(`/merges/${mergeId}/rollback/`);
    return response.data;
  },
};
