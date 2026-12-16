"use client";

import { Component, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { ChartView } from "@/components/chart-view";
import { CodeBlock } from "@/components/code-block";
import { GalleryView } from "@/components/gallery-view";
import { RichFrame, WidgetFrame } from "@/components/sandboxes";
import { VideoView } from "@/components/video-view";
import { balanceInline, extractThink, RICH_LANGS, splitSegments } from "@/lib/segments";
import { safeHref, safeImageSrc } from "@/lib/safe-url";
import { compareCells } from "@/lib/sort";

import "katex/dist/katex.min.css";

export function MessageBody({ content, streaming }: { content: string; streaming?: boolean }) {
  const { think, rest, open } = extractThink(content);
  const segments = splitSegments(rest);
  return (
    <div className="markdown">
      {think !== null && (
        <details className="think" open={open}>
          <summary>{open ? "Thinking…" : "Thought"}</summary>
          <p>{think}</p>
        </details>
      )}
      {segments.map((segment, index) => {
        if (segment.type === "markdown") {
          return <Markdown key={index} text={balanceInline(segment.text)} />;
        }
        if (!segment.closed || !RICH_LANGS.has(segment.lang)) {
          return <CodeBlock key={index} lang={segment.lang || undefined} code={segment.text} pending={!segment.closed} />;
        }
        return (
          <BlockBoundary key={index} source={segment.text}>
            <RichBlock lang={segment.lang} source={segment.text} />
          </BlockBoundary>
        );
      })}
      {streaming && <span className="caret" aria-hidden="true" />}
    </div>
  );
}

function RichBlock({ lang, source }: { lang: string; source: string }) {
  if (lang === "mermaid") return <RichFrame kind="mermaid" source={source} />;
  if (lang === "chart" || lang === "vega" || lang === "vega-lite" || lang === "vegalite") return <ChartView source={source} />;
  if (lang === "gallery" || lang === "images") return <GalleryView source={source} />;
  if (lang === "video") return <VideoView source={source} />;
  if (lang === "scene" || lang === "three" || lang === "3d") return <RichFrame kind="scene" source={source} />;
  if (lang === "widget" || lang === "html") return <WidgetFrame source={source} />;
  if (lang === "thinking") {
    return (
      <details className="think" open>
        <summary>Thought</summary>
        <p>{source}</p>
      </details>
    );
  }
  return <CodeBlock lang={lang} code={source} />;
}

function Markdown({ text }: { text: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: "ignore" }]]}
      urlTransform={(url) => safeHref(url) ?? ""}
      components={{
        a: ({ href, children }) => {
          const safe = safeHref(href);
          if (!safe) return <span>{children}</span>;
          const external = /^https?:/i.test(safe);
          return (
            <a href={safe} {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}>
              {children}
            </a>
          );
        },
        img: ({ src, alt }) => {
          const safe = safeImageSrc(typeof src === "string" ? src : undefined);
          if (!safe) return null;
          return <img src={safe} alt={alt || ""} className="markdown-img" />;
        },
        table: ({ children }) => <SortableTable>{children}</SortableTable>,
        th: ({ children, ...props }) => (
          <th {...props}>
            <button type="button">{children}</button>
          </th>
        ),
        pre: ({ children }) => <>{children}</>,
        code: ({ className, children }) => {
          const raw = String(children).replace(/\n$/, "");
          const lang = /language-([\w-]+)/.exec(className || "")?.[1];
          if (lang || raw.includes("\n")) return <CodeBlock lang={lang} code={raw} />;
          return <code>{raw}</code>;
        },
      }}
    >
      {text}
    </ReactMarkdown>
  );
}

function SortableTable({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLTableElement>(null);
  const [sort, setSort] = useState<{ index: number; dir: "asc" | "desc" } | null>(null);

  useLayoutEffect(() => {
    const table = ref.current;
    const body = table?.tBodies[0];
    if (!table || !body || !sort) return;
    const rows = [...body.rows];
    rows.sort((left, right) => {
      const compared = compareCells(left.cells[sort.index]?.innerText ?? "", right.cells[sort.index]?.innerText ?? "");
      return sort.dir === "asc" ? compared : -compared;
    });
    for (const row of rows) body.appendChild(row);
    table.querySelectorAll("th").forEach((cell, index) => {
      cell.setAttribute("aria-sort", index === sort.index ? (sort.dir === "asc" ? "ascending" : "descending") : "none");
    });
  });

  return (
    <div className="table-wrap">
      <table
        ref={ref}
        onClick={(event) => {
          const header = (event.target as HTMLElement).closest("th");
          if (!header?.parentElement) return;
          const index = [...header.parentElement.children].indexOf(header);
          if (index < 0) return;
          setSort((current) =>
            current?.index === index && current.dir === "asc" ? { index, dir: "desc" } : { index, dir: "asc" },
          );
        }}
      >
        {children}
      </table>
    </div>
  );
}

class BlockBoundary extends Component<{ children: ReactNode; source: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return <pre className="pending-block">{this.props.source}</pre>;
    return this.props.children;
  }
}
