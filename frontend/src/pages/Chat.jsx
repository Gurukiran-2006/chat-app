
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { chatApi } from "../services/chatApi";
import ConversationList from "../components/chat/ConversationList";
import MessageList from "../components/chat/MessageList";
import Composer from "../components/chat/Composer";
import { ErrorState, Icon, Spinner } from "../components/ui";

const uid = (p) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function noticeFor(err) {
  switch (err.code) {
    case "BLOCKED_BY_GUARD":
      return {
        tone: "block",
        title: "Message blocked",
        text: "Input Guard blocked the message or uploaded PDF before it reached the model.",
      };
    case "OUTPUT_BLOCKED":
      return {
        tone: "block",
        title: "Reply blocked",
        text: "The model's reply was stopped by the output scanner and not shown.",
      };
    case "GUARD_UNAVAILABLE":
      return {
        tone: "flag",
        title: "Safety check unavailable",
        text: "Input Guard didn't respond, so the message wasn't sent. Try again.",
      };
    case "OUTPUT_GUARD_UNAVAILABLE":
    case "OUTPUT_GUARD_EMPTY":
      return {
        tone: "flag",
        title: "Reply check unavailable",
        text: "The reply couldn't be verified by the output scanner.",
      };
    default:
      if (err.status === 429) {
        return { tone: "flag", title: "Reply in progress", text: err.message };
      }
      return { tone: "error", title: "Message failed", text: err.message };
  }
}

export default function Chat() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [convos, setConvos] = useState([]);
  const [convosState, setConvosState] = useState("loading");
  const [models, setModels] = useState([]);
  const [modelsError, setModelsError] = useState("");
  const [model, setModel] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");

  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [threadState, setThreadState] = useState("idle");
  const [threadError, setThreadError] = useState("");

  const [draft, setDraft] = useState("");
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [convOpen, setConvOpen] = useState(false);

  const abortRef = useRef(null);
  const skipLoadFor = useRef(null);

  const loadConvos = useCallback(async () => {
    try {
      const d = await chatApi.listConversations();
      setConvos(d.conversations);
      setConvosState("ready");
    } catch {
      setConvosState("error");
    }
  }, []);

  const loadModels = useCallback(async () => {
    setModelsError("");
    try {
      const d = await chatApi.models();
      setModels(d.models);
      setModel((m) => m || d.models[0] || "");
    } catch (err) {
      setModelsError(err.message);
    }
  }, []);

  useEffect(() => {
    loadConvos();
    loadModels();
    return () => abortRef.current?.abort();
  }, [loadConvos, loadModels]);

  useEffect(() => {
    if (!id) {
      setActive(null);
      setMessages([]);
      setThreadState("idle");
      return;
    }

    if (skipLoadFor.current === id) {
      skipLoadFor.current = null;
      setThreadState("ready");
      return;
    }

    let live = true;
    setThreadState("loading");

    chatApi
      .getConversation(id)
      .then((d) => {
        if (!live) return;
        setActive(d.conversation);
        setMessages(d.messages);
        setThreadState("ready");
      })
      .catch((err) => {
        if (!live) return;
        setThreadError(err.message);
        setThreadState(
          err.status === 404 || err.status === 400 ? "missing" : "error"
        );
      });

    return () => {
      live = false;
    };
  }, [id]);

  const addNotice = (notice) =>
    setMessages((m) => [...m, { _id: uid("n"), role: "notice", ...notice }]);

  const send = async () => {
    const text = draft.trim();
    const selectedFile = file;

    if ((!text && !selectedFile) || sending) return;

    const tempId = uid("u");
    const replyId = uid("a");
    const ctrl = new AbortController();

    abortRef.current = ctrl;

    setSending(true);
    setDraft("");
    setFile(null);

    try {
      let convId = id;

      if (!convId) {
        if (!model) {
          throw Object.assign(new Error("Select a model first."), {
            status: 400,
          });
        }

        const d = await chatApi.createConversation({
          model,
          systemPrompt,
        });

        convId = d.conversation.id;
        skipLoadFor.current = convId;
        setActive(d.conversation);
        setConvos((c) => [d.conversation, ...c]);

        navigate(`/chat/${convId}`, { replace: true });
      }

      const displayContent = [
        text,
        selectedFile ? `📎 ${selectedFile.name}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      setMessages((m) => [
        ...m,
        {
          _id: tempId,
          role: "user",
          content: displayContent,
        },
      ]);

      let reply = "";

      await chatApi.sendMessage(convId, text, {
        signal: ctrl.signal,
        file: selectedFile,
        onDelta: (piece) => {
          reply += piece;

          setMessages((m) => {
            const has = m.some((x) => x._id === replyId);

            return has
              ? m.map((x) =>
                  x._id === replyId ? { ...x, content: reply } : x
                )
              : [
                  ...m,
                  {
                    _id: replyId,
                    role: "assistant",
                    content: reply,
                  },
                ];
          });
        },
      });

      loadConvos();

      chatApi
        .getConversation(convId)
        .then((d) => {
          setActive(d.conversation);
          setMessages(d.messages);
        })
        .catch(() => {});
    } catch (err) {
      if (err.name === "AbortError") {
        addNotice({
          tone: "muted",
          title: "Stopped",
          text: "You stopped this reply.",
        });
      } else if (err.code === "BLOCKED_BY_GUARD") {
        setMessages((m) =>
          m.map((x) =>
            x._id === tempId ? { ...x, blocked: true } : x
          )
        );

        addNotice(noticeFor(err));
      } else {
        const unsent =
          err.code === "GUARD_UNAVAILABLE" ||
          err.status === 400 ||
          err.status === 413 ||
          err.status === 422 ||
          err.status === 429;

        if (unsent) {
          setMessages((m) => m.filter((x) => x._id !== tempId));
          setDraft(text);
          setFile(selectedFile);
        }

        addNotice(noticeFor(err));
      }
    } finally {
      setSending(false);
      abortRef.current = null;
    }
  };

  const rename = async (c, title) => {
    try {
      const d = await chatApi.renameConversation(
        c.id,
        title,
        c.systemPrompt || ""
      );

      setConvos((list) =>
        list.map((x) => (x.id === c.id ? d.conversation : x))
      );

      if (active?.id === c.id) setActive(d.conversation);
    } catch (err) {
      addNotice({
        tone: "error",
        title: "Rename failed",
        text: err.message,
      });
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete "${c.title}"? This removes all of its messages.`)) {
      return;
    }

    try {
      await chatApi.deleteConversation(c.id);

      setConvos((list) => list.filter((x) => x.id !== c.id));

      if (id === c.id) navigate("/chat");
    } catch (err) {
      addNotice({
        tone: "error",
        title: "Delete failed",
        text: err.message,
      });
    }
  };

  const newChat = () => {
    setConvOpen(false);
    setFile(null);
    setDraft("");
    navigate("/chat");
  };

  const fresh = !id;
  const noModels = fresh && !modelsError && models.length === 0;

  return (
    <div className="chat">
      <div
        className={"scrim" + (convOpen ? " on" : "")}
        onClick={() => setConvOpen(false)}
      />

      <aside className={"convos-panel" + (convOpen ? " open" : "")}>
        <ConversationList
          conversations={convos}
          state={convosState}
          activeId={id}
          busy={sending}
          onNew={newChat}
          onRename={rename}
          onDelete={remove}
          onNavigate={() => setConvOpen(false)}
          onRetry={loadConvos}
        />
      </aside>

      <section className="thread">
        <header className="thread-head">
          <button
            className="icon-btn only-mobile"
            onClick={() => setConvOpen(true)}
            aria-label="Show conversations"
          >
            <Icon name="panel" />
          </button>

          <h1>{active ? active.title : "New chat"}</h1>

          {active ? (
            <span className="chip mono">{active.model}</span>
          ) : (
            <select
              className="select"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              disabled={sending || models.length === 0}
              aria-label="Model"
            >
              {models.length === 0 && <option value="">No models</option>}
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </header>

        {threadState === "loading" && (
          <div className="thread-center">
            <Spinner size={24} />
          </div>
        )}

        {threadState === "missing" && (
          <div className="thread-center">
            <ErrorState
              title="Conversation not found"
              message={threadError}
              onRetry={() => navigate("/chat")}
            />
          </div>
        )}

        {threadState === "error" && (
          <div className="thread-center">
            <ErrorState
              message={threadError}
              onRetry={() => navigate(0)}
            />
          </div>
        )}

        {(threadState === "idle" || threadState === "ready") &&
          (fresh && messages.length === 0 ? (
            <div className="thread-center">
              <div className="welcome">
                <h2>What do you want to work on?</h2>
                <p className="muted">
                  Pick a model above, then write your first message. Each
                  conversation is tied to the model you start it with.
                </p>

                {modelsError && (
                  <ErrorState
                    title="Couldn't load models"
                    message={modelsError}
                    onRetry={loadModels}
                  />
                )}

                {noModels && (
                  <p className="form-error">
                    No Ollama models are installed. Pull one with{" "}
                    <code>ollama pull</code> and reload.
                  </p>
                )}

                <details className="sys">
                  <summary>System prompt (optional)</summary>
                  <textarea
                    value={systemPrompt}
                    maxLength={2000}
                    rows={4}
                    onChange={(e) => setSystemPrompt(e.target.value)}
                    placeholder="Instructions that apply to the whole conversation"
                  />
                </details>
              </div>
            </div>
          ) : (
            <MessageList messages={messages} sending={sending} />
          ))}

        <Composer
          value={draft}
          onChange={setDraft}
          onSend={send}
          onStop={() => abortRef.current?.abort()}
          sending={sending}
          disabled={
            threadState === "loading" ||
            threadState === "missing" ||
            threadState === "error" ||
            (fresh && !model)
          }
          file={file}
          onFileChange={setFile}
        />
      </section>
    </div>
  );
}
