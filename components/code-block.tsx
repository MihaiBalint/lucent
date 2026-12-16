"use client";

import { useState } from "react";
import { highlightCode } from "@/lib/highlight";

export function CodeBlock({ lang, code, pending }: { lang?: string; code: string; pending?: boolean }) {
  const [copied, setCopied] = useState(false);
  const html = highlightCode(code, lang);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="code-block">
      <div className="code-toolbar">
        <span>{pending ? "Streaming" : lang || "text"}</span>
        <button type="button" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}
