import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon, Spinner } from "../ui";

export default function ConversationList({
  conversations, state, activeId, busy, onNew, onRename, onDelete, onNavigate, onRetry,
}) {
  const [editing, setEditing] = useState(null);
  const [value, setValue] = useState("");

  const startEdit = (c) => {
    setEditing(c.id);
    setValue(c.title);
  };

  const commit = (c) => {
    const title = value.trim();
    setEditing(null);
    if (title && title !== c.title) onRename(c, title);
  };

  return (
    <div className="convos">
      <div className="convos-head">
        <h2>Conversations</h2>
        <button className="btn small" onClick={onNew} disabled={busy}>
          <Icon name="plus" size={16} /> New chat
        </button>
      </div>

      <div className="convos-list">
        {state === "loading" && <div className="convos-note"><Spinner /></div>}
        {state === "error" && (
          <div className="convos-note">
            <p className="muted">Couldn't load conversations.</p>
            <button className="btn small" onClick={onRetry}>Try again</button>
          </div>
        )}
        {state === "ready" && conversations.length === 0 && (
          <p className="convos-note muted">No conversations yet. Start one with New chat.</p>
        )}

        {conversations.map((c) => (
          <div key={c.id} className={"convo" + (c.id === activeId ? " active" : "")}>
            {editing === c.id ? (
              <input
                className="convo-edit" autoFocus value={value} maxLength={100}
                onChange={(e) => setValue(e.target.value)}
                onBlur={() => commit(c)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commit(c);
                  if (e.key === "Escape") setEditing(null);
                }}
              />
            ) : (
              <Link
                to={`/chat/${c.id}`} onClick={(e) => { if (busy) e.preventDefault(); else onNavigate?.(); }}
                className="convo-link" aria-disabled={busy}
              >
                <span className="convo-title">{c.title}</span>
                <span className="convo-model mono">{c.model}</span>
              </Link>
            )}
            {editing !== c.id && (
              <span className="convo-actions">
                <button className="icon-btn small" onClick={() => startEdit(c)} aria-label={`Rename ${c.title}`} disabled={busy}>
                  <Icon name="edit" size={15} />
                </button>
                <button className="icon-btn small" onClick={() => onDelete(c)} aria-label={`Delete ${c.title}`} disabled={busy}>
                  <Icon name="trash" size={15} />
                </button>
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
