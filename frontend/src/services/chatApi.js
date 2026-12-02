
import { request, ApiError, networkError, API_BASE } from "./apiClient";

export const chatApi = {
  models: () => request("/chat/models"),
  listConversations: () => request("/chat/conversations"),
  getConversation: (id) => request(`/chat/conversations/${id}`),

  createConversation: ({ model, systemPrompt = "" }) =>
    request("/chat/conversations", {
      method: "POST",
      body: { model, systemPrompt },
    }),

  renameConversation: (id, title, systemPrompt = "") =>
    request(`/chat/conversations/${id}`, {
      method: "PATCH",
      body: { title, systemPrompt },
    }),

  deleteConversation: (id) =>
    request(`/chat/conversations/${id}`, { method: "DELETE" }),

  async sendMessage(
    id,
    content,
    { onDelta, signal, file = null } = {}
  ) {
    let res;

    try {
      let body;
      const headers = {};

      if (file) {
        // Multipart request for PDF upload.
        body = new FormData();
        body.append("content", content);
        body.append("pdf", file);
      } else {
        // Existing JSON request for normal messages.
        headers["Content-Type"] = "application/json";
        body = JSON.stringify({ content });
      }

      res = await fetch(`${API_BASE}/chat/conversations/${id}/messages`, {
        method: "POST",
        credentials: "include",
        headers,
        body,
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

      throw new ApiError(
        data?.message || `Request failed (${res.status})`,
        {
          status: res.status,
          code: data?.code ?? null,
        }
      );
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

      if (evt.type === "delta" && typeof evt.content === "string") {
        onDelta?.(evt.content);
      }

      if (evt.type === "error") {
        throw new ApiError(
          evt.message || "The reply failed.",
          { status: 500 }
        );
      }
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
      if (err.name === "AbortError" || err instanceof ApiError) {
        throw err;
      }

      throw new ApiError(
        "The connection dropped before the reply finished.",
        { status: 0, code: "STREAM" }
      );
    }
  },
};

