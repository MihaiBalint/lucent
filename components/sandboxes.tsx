"use client";

import { useEffect, useRef } from "react";

export function buildWidgetSrcDoc(source: string): string {
  const stripped = source
    .slice(0, 20_000)
    .replace(/<meta\b[^>]*>/gi, "")
    .replace(/<base\b[^>]*>/gi, "")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
    .replace(/<iframe\b[^>]*\/?>/gi, "")
    .replace(/<object\b[\s\S]*?<\/object>/gi, "")
    .replace(/<embed\b[^>]*>/gi, "")
    .replace(/<link\b[^>]*>/gi, "")
    .replace(/<form\b[\s\S]*?<\/form>/gi, "");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; connect-src 'none'; font-src data:; form-action 'none'; base-uri 'none';"><style>html,body{margin:0;background:transparent;color:#111}</style></head><body>${stripped}</body></html>`;
}

export function WidgetFrame({ source }: { source: string }) {
  return (
    <iframe
      className="sandbox-frame sandbox-widget"
      title="Sandboxed widget"
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      srcDoc={buildWidgetSrcDoc(source)}
    />
  );
}

export function RichFrame({ kind, source }: { kind: "scene" | "mermaid"; source: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const src = kind === "scene" ? "/sandbox/scene.html" : "/sandbox/mermaid.html";

  useEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    let stop = false;
    const post = () => {
      if (stop) return;
      const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      frame.contentWindow?.postMessage(
        kind === "scene" ? { type: "lucent-scene", source } : { type: "lucent-mermaid", source, theme },
        "*",
      );
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return;
      const data = event.data as { type?: string } | null;
      if (data?.type === "lucent-ready") post();
    };
    window.addEventListener("message", onMessage);
    frame.addEventListener("load", post);
    const observer = new ResizeObserver(() => {
      frame.contentWindow?.postMessage({ type: "lucent-resize" }, "*");
    });
    observer.observe(frame);
    post();
    const timers = [80, 250, 700, 1600, 3200].map((delay) => window.setTimeout(post, delay));
    return () => {
      stop = true;
      window.removeEventListener("message", onMessage);
      frame.removeEventListener("load", post);
      observer.disconnect();
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [kind, source]);

  return (
    <iframe
      ref={ref}
      className={kind === "scene" ? "sandbox-frame sandbox-scene" : "sandbox-frame sandbox-mermaid"}
      title={kind === "scene" ? "Sandboxed 3D scene" : "Sandboxed diagram"}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      src={src}
    />
  );
}
