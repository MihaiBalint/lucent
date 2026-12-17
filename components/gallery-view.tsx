"use client";

import { useEffect, useState } from "react";
import { IconClose } from "@/components/icons";
import { parseGallery, type GalleryItem } from "@/lib/gallery";

export function GalleryView({ source }: { source: string }) {
  const items = parseGallery(source);
  const [open, setOpen] = useState<GalleryItem | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  if (!items) return <pre className="pending-block">{source}</pre>;
  return (
    <>
      <div className="gallery">
        {items.map((item) => (
          <figure key={item.src.slice(0, 80) + item.alt}>
            <button type="button" onClick={() => setOpen(item)} aria-label={`Open ${item.alt}`}>
              <img src={item.src} alt={item.alt} />
            </button>
            {item.caption && <figcaption>{item.caption}</figcaption>}
          </figure>
        ))}
      </div>
      {open && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={open.alt} onClick={() => setOpen(null)}>
          <img src={open.src} alt={open.alt} onClick={(event) => event.stopPropagation()} />
          <button type="button" aria-label="Close image" onClick={() => setOpen(null)}>
            <IconClose />
          </button>
        </div>
      )}
    </>
  );
}
