import { apiClient } from './api';

export const conversationService = {
  async getConversations(params = {}) {
    const response = await apiClient.get('/conversations/', { params });
    // Handle paginated or flat list
    return response.data.results || response.data;
  },

  async createConversation(data = { title: 'New Conversation' }) {
    const response = await apiClient.post('/conversations/', data);
    return response.data;
  },

  async getConversation(id) {
    const response = await apiClient.get(`/conversations/${id}/`);
    return response.data;
  },

  async updateConversation(id, data) {
    const response = await apiClient.patch(`/conversations/${id}/`, data);
    return response.data;
  },

  async deleteConversation(id) {
    await apiClient.delete(`/conversations/${id}/`);
    return true;
  },

  async getMessages(conversationId) {
    const response = await apiClient.get(`/conversations/${conversationId}/messages/`);
    return response.data.results || response.data;
  },
};
