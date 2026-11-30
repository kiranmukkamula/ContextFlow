import { apiClient } from './api';

export const branchService = {
  /**
   * List all side branches created from a parent conversation.
   */
  async getBranches(conversationId) {
    const response = await apiClient.get(`/conversations/${conversationId}/branches/`);
    return response.data.results || response.data;
  },

  /**
   * Create an independent side branch with context snapshot.
   */
  async createBranch(conversationId, { title, fork_message_id } = {}) {
    const response = await apiClient.post(`/conversations/${conversationId}/branches/`, {
      title,
      fork_message_id,
    });
    return response.data;
  },

  /**
   * Retrieve branch details and snapshot info.
   */
  async getBranch(branchId) {
    const response = await apiClient.get(`/branches/${branchId}/`);
    return response.data;
  },

  /**
   * Retrieve messages belonging to a side branch (optionally including snapshot messages).
   */
  async getBranchMessages(branchId, includeSnapshot = true) {
    const response = await apiClient.get(`/branches/${branchId}/messages/`, {
      params: { include_snapshot: includeSnapshot },
    });
    return response.data;
  },

  /**
   * Delete a side branch.
   */
  async deleteBranch(branchId) {
    await apiClient.delete(`/branches/${branchId}/`);
    return true;
  },
};
