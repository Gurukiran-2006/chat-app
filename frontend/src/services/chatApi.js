import { request, ApiError, networkError, API_BASE } from "./apiClient";

export const chatApi = {
  models: () => request("/chat/models"),
  listConversations: () => request("/chat/conversations"),
  getConversation: (id) => request(`/chat/conversations/${id}`),
  createConversation: ({ model, systemPrompt = "" }) =>
    request("/chat/conversations", { method: "POST", body: { model, systemPrompt } }),
  // The backend resets systemPrompt to "" when it is omitted, so always send the current one.
  renameConversation: (id, title, systemPrompt = "") =>
    request(`/chat/conversations/${id}`, { method: "PATCH", body: { title, systemPrompt } }),
  deleteConversation: (id) => request(`/chat/conversations/${id}`, { method: "DELETE" }),

  /**
   * Sends a message and reads the NDJSON reply.
   * Errors from the guards arrive as plain JSON with a non-2xx status (and a `code`)
   * before any stream starts, so they surface as ApiError.
   */
  async sendMessage(id, content, { onDelta, signal } = {}) {
    let res;
    try {
      res = await fetch(`${API_BASE}/chat/conversations/${id}/messages`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
        signal,
      });
    } catch (err) {
      if (err.name === "AbortError") throw err;
      throw networkError();
    }

    if (!res.ok) {
      let data = null;
      try {
        data = await res.json();
      } catch {
        /* non-JSON error body */
      }
      throw new ApiError(data?.message || `Request failed (${res.status})`, {
        status: res.status,
        code: data?.code ?? null,
      });
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    const handleLine = (line) => {
      if (!line.trim()) return;
      let evt;
      try {
        evt = JSON.parse(line);
      } catch {
        return;
      }
      if (evt.type === "delta" && typeof evt.content === "string") onDelta?.(evt.content);
      if (evt.type === "error") throw new ApiError(evt.message || "The reply failed.", { status: 500 });
    };

    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();
        lines.forEach(handleLine);
      }
      handleLine(buffer);
    } catch (err) {
      if (err.name === "AbortError" || err instanceof ApiError) throw err;
      throw new ApiError("The connection dropped before the reply finished.", { status: 0, code: "STREAM" });
    }
  },
};
