"use client";

import { useEffect, useRef } from "react";
import { IconClip, IconClose, IconSearch, IconSend, IconStop } from "@/components/icons";
import { ModelPicker } from "@/components/model-picker";
import { cx } from "@/lib/cx";
import { formatBytes } from "@/lib/ids";
import type { ProviderFlags } from "@/lib/types";
import type { DraftFile } from "@/components/use-chat";

export function Composer({
  modelId,
  providers,
  favorites,
  streaming,
  searchEnabled,
  drafts,
  fileError,
  enterToSend,
  onModel,
  onToggleFavorite,
  onSearch,
  onAttach,
  onRemove,
  onSend,
  onStop,
  autoFocus,
  inputId = "composer-input",
}: {
  modelId: string;
  providers: ProviderFlags | null;
  favorites: string[];
  streaming: boolean;
  searchEnabled: boolean;
  drafts: DraftFile[];
  fileError: string;
  enterToSend: boolean;
  onModel: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onSearch: () => void;
  onAttach: (files: File[]) => void;
  onRemove: (id: string) => void;
  onSend: (text: string) => void;
  onStop: () => void;
  autoFocus?: boolean;
  inputId?: string;
}) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef("");

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    const field = inputRef.current;
    if (!field) return;
    field.style.height = "0px";
    field.style.height = `${Math.min(field.scrollHeight, 200)}px`;
  });

  function submit() {
    const text = valueRef.current;
    if (!text.trim() && drafts.length === 0) return;
    if (streaming) return;
    onSend(text);
    valueRef.current = "";
    if (inputRef.current) {
      inputRef.current.value = "";
      inputRef.current.style.height = "0px";
    }
  }

  return (
    <form
      className="composer"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onAttach([...event.dataTransfer.files]);
      }}
    >
      {drafts.length > 0 && (
        <div className="draft-row">
          {drafts.map((file) => (
            <span key={file.id} className="draft-chip">
              {file.previewUrl && <img src={file.previewUrl} alt="" />}
              <span>
                {file.name}
                <small>{formatBytes(file.size)}</small>
              </span>
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => onRemove(file.id)}>
                <IconClose />
              </button>
            </span>
          ))}
        </div>
      )}
      <textarea
        ref={inputRef}
        rows={1}
        placeholder="Message Lucent"
        id={inputId}
        aria-label="Message"
        onChange={(event) => {
          valueRef.current = event.target.value;
        }}
        onPaste={(event) => {
          const files = [...event.clipboardData.files];
          if (files.length) {
            event.preventDefault();
            onAttach(files);
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey) return;
          const modified = event.metaKey || event.ctrlKey;
          if (enterToSend || modified) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div className="composer-bar">
        <ModelPicker modelId={modelId} providers={providers} favorites={favorites} onSelect={onModel} onToggleFavorite={onToggleFavorite} />
        <button type="button" className="icon-button" aria-label="Attach files" onClick={() => fileRef.current?.click()}>
          <IconClip />
        </button>
        <button type="button" className={cx("icon-button", searchEnabled && "is-on")} aria-pressed={searchEnabled} aria-label="Toggle web search" onClick={onSearch}>
          <IconSearch />
        </button>
        <span className="spacer" />
        {streaming ? (
          <button type="button" className="send-button" aria-label="Stop generating" onClick={onStop}>
            <IconStop />
          </button>
        ) : (
          <button type="submit" className="send-button" aria-label="Send message">
            <IconSend />
          </button>
        )}
      </div>
      {fileError && <p className="file-error">{fileError}</p>}
      <input
        ref={fileRef}
        type="file"
        hidden
        multiple
        accept="image/png,image/jpeg,image/gif,image/webp,text/plain,text/markdown,text/csv,application/json,application/pdf,.md,.ts,.tsx,.py,.css"
        onChange={(event) => {
          onAttach([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
    </form>
  );
}
