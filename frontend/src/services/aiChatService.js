const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export const aiChatService = {
  /**
   * Fetch available models and primary default from backend.
   */
  async getAvailableModels() {
    try {
      const response = await fetch(`${API_BASE_URL}/ai/models/`);
      if (response.ok) {
        return await response.json();
      }
    } catch (e) {
      console.warn('Could not fetch models dynamically, using defaults.', e);
    }
    return null;
  },

  /**
   * Streams chat completion via Server-Sent Events (SSE).
   */
  async streamChat({
    conversationId,
    content,
    provider,
    model,
    onStart,
    onChunk,
    onDone,
    onError
  }) {
    let token = null;
    try {
      const stored = localStorage.getItem('contextflow_auth');
      if (stored) {
        token = JSON.parse(stored).access;
      }
    } catch (e) {
      console.error('Error retrieving auth token for stream', e);
    }

    const headers = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/ai/chat/`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          conversation_id: conversationId,
          content,
          stream: true,
          provider: provider || undefined,
          model: model || undefined,
        }),
      });

      if (!response.ok) {
        let errMessage = `HTTP error ${response.status}`;
        try {
          const errData = await response.json();
          errMessage = errData.detail || errData.error || errData.message || JSON.stringify(errData);
        } catch (_) {}
        throw new Error(errMessage);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || ''; // Keep partial line in buffer

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data: ')) continue;
          const jsonStr = trimmed.replace(/^data:\s*/, '');
          try {
            const data = JSON.parse(jsonStr);
            if (data.type === 'start') {
              if (onStart) onStart(data);
            } else if (data.type === 'chunk') {
              if (onChunk) onChunk(data.delta);
            } else if (data.type === 'done') {
              if (onDone) onDone(data);
            } else if (data.type === 'error') {
              if (onError) onError(new Error(data.error));
            }
          } catch (parseErr) {
            console.error('Failed to parse SSE JSON chunk:', jsonStr, parseErr);
          }
        }
      }
    } catch (err) {
      console.error('StreamChat exception:', err);
      if (onError) onError(err);
    }
  }
};
