import { useEffect, useRef } from "react";
import { Icon } from "../ui";

const MAX = 4000;

export default function Composer({ value, onChange, onSend, onStop, sending, disabled }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [value]);

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <div className="composer-wrap">
      <div className="composer">
        <textarea
          ref={ref} rows={1} value={value} maxLength={MAX} disabled={disabled}
          placeholder="Message the model"
          onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown}
          aria-label="Message"
        />
        {sending ? (
          <button className="send stop" onClick={onStop} aria-label="Stop generating"><Icon name="stop" size={16} /></button>
        ) : (
          <button className="send" onClick={onSend} disabled={disabled || !value.trim()} aria-label="Send message">
            <Icon name="send" size={16} />
          </button>
        )}
      </div>
      <p className="composer-note muted">
        Messages are scanned before they reach the model, and replies are scanned before you see them.
        {value.length > 3000 && <span> {value.length}/{MAX}</span>}
      </p>
    </div>
  );
}
