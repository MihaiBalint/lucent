"use client";

import type { MouseEvent, PointerEvent, ReactNode, Ref } from "react";
import { cx } from "@/lib/cx";

export function CloseGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function TitleBar({
  title,
  children,
  onPointerDown,
  onDoubleClick,
}: {
  title: string;
  children?: ReactNode;
  onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
  onDoubleClick?: (event: MouseEvent<HTMLElement>) => void;
}) {
  return (
    <header className="window-titlebar" onPointerDown={onPointerDown} onDoubleClick={onDoubleClick}>
      <strong>{title}</strong>
      {children}
    </header>
  );
}

export function FrameClose({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <div className="window-controls">
      <button type="button" className="is-close" aria-label={label} onClick={onClose}>
        <CloseGlyph />
      </button>
    </div>
  );
}

export function WindowFrame({
  title,
  closeLabel,
  onClose,
  className,
  label,
  panelRef,
  children,
}: {
  title: string;
  closeLabel: string;
  onClose: () => void;
  className?: string;
  label: string;
  panelRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div ref={panelRef} className={cx("window-frame", className)} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
      <TitleBar title={title}>
        <FrameClose label={closeLabel} onClose={onClose} />
      </TitleBar>
      <div className="window-scroll">{children}</div>
    </div>
  );
}
