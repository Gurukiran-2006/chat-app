
import { useEffect, useRef } from "react";
import { Icon } from "../ui";

const MAX = 4000;
const MAX_PDF_SIZE = 5 * 1024 * 1024;

export default function Composer({
  value,
  onChange,
  onSend,
  onStop,
  sending,
  disabled,
  file,
  onFileChange,
}) {
  const ref = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [value]);

  const focusMessageInput = () => {
    ref.current?.focus();
  };

  const onKeyDown = (e) => {
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.nativeEvent.isComposing
    ) {
      e.preventDefault();

      if (!sending && !disabled && canSend) {
        onSend();
      }
    }
  };

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];

    if (!selected) {
      focusMessageInput();
      return;
    }

    if (
      selected.type !== "application/pdf" ||
      !selected.name.toLowerCase().endsWith(".pdf")
    ) {
      alert("Please select a PDF file.");
      e.target.value = "";
      focusMessageInput();
      return;
    }

    if (selected.size > MAX_PDF_SIZE) {
      alert("PDF must be 5 MB or smaller.");
      e.target.value = "";
      focusMessageInput();
      return;
    }

    onFileChange(selected);

    // Clear the input so the same PDF can be selected again.
    e.target.value = "";

    // Return keyboard focus to the message textarea.
    focusMessageInput();
  };

  const canSend = value.trim().length > 0 || Boolean(file);

  return (
    <div className="composer-wrap">
      <div className="composer">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          hidden
          onChange={handleFileChange}
          onCancel={focusMessageInput}
          disabled={disabled || sending}
        />

        {file && (
          <div className="composer-file">
            <span>
              <Icon name="file-text" size={16} />
              {" "}{file.name}
            </span>

            <button
              type="button"
              onClick={() => {
                onFileChange(null);
                focusMessageInput();
              }}
              disabled={sending}
              aria-label="Remove PDF"
            >
              <Icon name="x" size={16} />
            </button>
          </div>
        )}

        <div className="composer-input-row">
          <button
            type="button"
            className="composer-attach"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || sending}
            aria-label="Upload PDF"
            title="Upload PDF"
          >
            <Icon name="plus" size={20} />
          </button>

          <textarea
            ref={ref}
            rows={1}
            value={value}
            maxLength={MAX}
            disabled={disabled}
            placeholder="Message the model"
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label="Message"
          />

          {sending ? (
            <button
              type="button"
              className="send stop"
              onClick={onStop}
              aria-label="Stop generating"
            >
              <Icon name="stop" size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="send"
              onClick={onSend}
              disabled={disabled || !canSend}
              aria-label="Send message"
            >
              <Icon name="send" size={16} />
            </button>
          )}
        </div>
      </div>

      <p className="composer-note muted">
        Messages and uploaded documents are scanned before reaching the model,
        and replies are scanned before you see them.
        {value.length > 3000 && <span> {value.length}/{MAX}</span>}
      </p>
    </div>
  );
}
