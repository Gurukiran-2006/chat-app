
import { useEffect, useRef } from "react";
import Markdown from "./Markdown";
import { Icon } from "../ui";

// Extract the visible question and PDF filename
// from the message saved by the backend.
function getMessageDisplay(content = "") {
  const startMarker = "----- BEGIN PDF CONTENT -----";
  const endMarker = "----- END PDF CONTENT -----";

  if (
    !content.includes(startMarker) ||
    !content.includes(endMarker)
  ) {
    return {
      text: content,
      fileName: null,
    };
  }

  const questionMatch = content.match(
    /User question:\n([\s\S]*?)\n\nUploaded PDF:/
  );

  const fileMatch = content.match(
    /Uploaded PDF:\s*(.+)/
  );

  return {
    text: questionMatch?.[1]?.trim() || "",
    fileName: fileMatch?.[1]?.trim() || "Uploaded PDF",
  };
}

function Message({ m }) {
  if (m.role === "notice") {
    return (
      <div className={`notice ${m.tone}`} role="alert">
        <Icon name="alert" size={18} />
        <div>
          <strong>{m.title}</strong>
          <p>{m.text}</p>
        </div>
      </div>
    );
  }

  if (m.role === "user") {
    const display = getMessageDisplay(m.content);

    return (
      <div className="msg user">
        <div className={"bubble" + (m.blocked ? " blocked" : "")}>
          {m.blocked && (
            <span className="blocked-tag">
              Blocked by the safety filter. Never sent to the model.
            </span>
          )}

          {display.fileName && (
            <div className="message-file">
              <Icon name="file-pdf" size={22} />

              <div className="message-file-info">
                <strong>{display.fileName}</strong>
                <span>PDF attachment</span>
              </div>
            </div>
          )}

          {display.text && <p>{display.text}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="msg assistant">
      <span className="ai-mark">
        <Icon name="spark" size={16} />
      </span>

      <div className="assistant-body">
        <Markdown text={m.content} />
      </div>
    </div>
  );
}

export default function MessageList({ messages, sending }) {
  const endRef = useRef(null);

  const last = messages[messages.length - 1];
  const waiting = sending && last?.role !== "assistant";

  useEffect(() => {
    endRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, sending]);

  return (
    <div className="messages" aria-live="polite">
      <div className="messages-inner">
        {messages.map((m) => (
          <Message key={m._id} m={m} />
        ))}

        {waiting && (
          <div className="msg assistant">
            <span className="ai-mark">
              <Icon name="spark" size={16} />
            </span>

            <div className="assistant-body pending">
              <span className="dots">
                <i />
                <i />
                <i />
              </span>

              <span className="muted">
                Scanning and generating a reply…
              </span>
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>
    </div>
  );
}
