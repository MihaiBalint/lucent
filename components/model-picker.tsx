"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { MODELS, PROVIDER_LABEL, type ProviderId } from "@/lib/models";
import type { ProviderFlags } from "@/lib/types";

const ORDER: ProviderId[] = ["xai", "openai", "anthropic", "google", "openrouter", "demo"];

export function ModelPicker({
  modelId,
  providers,
  favorites,
  onSelect,
  onToggleFavorite,
}: {
  modelId: string;
  providers: ProviderFlags | null;
  favorites: string[];
  onSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const current = MODELS.find((model) => model.id === modelId) ?? MODELS[0];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MODELS.filter((model) => !q || `${model.name} ${model.provider} ${model.blurb}`.toLowerCase().includes(q));
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function configured(provider: ProviderId) {
    if (!providers || provider === "demo") return provider === "demo" ? true : false;
    return providers[provider as keyof ProviderFlags];
  }

  return (
    <div className="model-picker" ref={rootRef}>
      <button ref={triggerRef} type="button" className="model-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span>{current.name}</span>
        <small>{PROVIDER_LABEL[current.provider]}</small>
      </button>
      {open && (
        <div className="model-popover" role="listbox" aria-label="Models">
          <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search models" aria-label="Search models" />
          {filtered.some((model) => favorites.includes(model.id)) && <p className="model-label">Favorites</p>}
          {filtered
            .filter((model) => favorites.includes(model.id))
            .map((model) => (
              <ModelRow
                key={`fav-${model.id}`}
                name={model.name}
                blurb={model.blurb}
                selected={model.id === modelId}
                favorite
                needsKey={model.provider !== "demo" && providers !== null && !configured(model.provider)}
                onSelect={() => {
                  onSelect(model.id);
                  setOpen(false);
                }}
                onFavorite={() => onToggleFavorite(model.id)}
              />
            ))}
          {ORDER.map((provider) => {
            const models = filtered.filter((model) => model.provider === provider);
            if (!models.length) return null;
            return (
              <div key={provider}>
                <p className="model-label">{PROVIDER_LABEL[provider]}</p>
                {models.map((model) => (
                  <ModelRow
                    key={model.id}
                    name={model.name}
                    blurb={model.blurb}
                    selected={model.id === modelId}
                    favorite={favorites.includes(model.id)}
                    needsKey={model.provider !== "demo" && providers !== null && !configured(model.provider)}
                    onSelect={() => {
                      onSelect(model.id);
                      setOpen(false);
                    }}
                    onFavorite={() => onToggleFavorite(model.id)}
                  />
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ModelRow({
  name,
  blurb,
  selected,
  favorite,
  needsKey,
  onSelect,
  onFavorite,
}: {
  name: string;
  blurb: string;
  selected: boolean;
  favorite: boolean;
  needsKey: boolean;
  onSelect: () => void;
  onFavorite: () => void;
}) {
  return (
    <div className={cx("model-row", selected && "is-selected")}>
      <button type="button" onClick={onSelect}>
        <strong>{name}</strong>
        <span>{needsKey ? "Demo fallback" : blurb}</span>
      </button>
      <button type="button" aria-label={favorite ? `Unfavorite ${name}` : `Favorite ${name}`} onClick={onFavorite}>
        {favorite ? "★" : "☆"}
      </button>
    </div>
  );
}
