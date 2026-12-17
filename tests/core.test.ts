import { describe, expect, it } from "vitest";
import { remapBackup } from "@/lib/backup";
import { normalizeChart, parseChartSource } from "@/lib/chart";
import { classifyFile } from "@/lib/files";
import { parseGallery } from "@/lib/gallery";
import { buildMockReply } from "@/lib/mock";
import { allowLiveCall, readProviderEnv, resolveModel } from "@/lib/provider-resolve";
import { resetRateLimits, takeRateLimit } from "@/lib/rate-limit";
import { parseScene } from "@/lib/scene";
import { balanceInline, extractThink, splitSegments } from "@/lib/segments";
import { decodeShare, encodeShare, exportForThread } from "@/lib/share";
import { compareCells } from "@/lib/sort";
import { createSseParser, encodeSse } from "@/lib/sse";
import { groupThreads, leafUnder, pathToLeaf, siblingIds } from "@/lib/tree";
import { safeHref, safeImageSrc } from "@/lib/safe-url";
import { parseVideo } from "@/lib/video";
import { showcaseMarkdown } from "@/lib/demo-content";
import type { Message } from "@/lib/types";

describe("segments", () => {
  it("keeps an unclosed fence as pending code", () => {
    const segments = splitSegments("Hello\n```chart\n{\"title\":");
    expect(segments.map((segment) => segment.type)).toEqual(["markdown", "code"]);
    const code = segments[1];
    expect(code).toMatchObject({ type: "code", lang: "chart", closed: false });
  });

  it("extracts every rich language from the showcase", () => {
    const langs = splitSegments(showcaseMarkdown())
      .filter((segment) => segment.type === "code")
      .map((segment) => (segment.type === "code" ? segment.lang : ""));
    for (const lang of ["ts", "mermaid", "chart", "gallery", "video", "scene", "widget"]) {
      expect(langs).toContain(lang);
    }
    expect(splitSegments(showcaseMarkdown()).filter((segment) => segment.type === "code").every((segment) => segment.type === "code" && segment.closed)).toBe(true);
  });

  it("balances a dangling emphasis marker without throwing", () => {
    expect(balanceInline("**still open")).toBe("**still open**");
    expect(extractThink("<think>planning</think>\n\nHello").rest).toBe("Hello");
    expect(extractThink("<think>still going").open).toBe(true);
  });
});

describe("sse", () => {
  it("parses events split across chunks", () => {
    const parser = createSseParser();
    const encoded = encodeSse({ type: "delta", text: "Hello from the stream" }) + encodeSse({ type: "done", reason: "stop" });
    expect(parser.push(encoded.slice(0, 10))).toEqual([]);
    const events = parser.push(encoded.slice(10));
    expect(events.map((event) => event.type)).toEqual(["delta", "done"]);
  });

  it("ignores malformed frames", () => {
    const parser = createSseParser();
    expect(parser.push("data: {nope}\n\n")).toEqual([]);
  });
});

describe("tree", () => {
  const messages: Message[] = [
    { id: "u1", threadId: "t", parentId: null, role: "user", content: "A", createdAt: 1, status: "complete" },
    { id: "a1", threadId: "t", parentId: "u1", role: "assistant", content: "one", createdAt: 2, status: "complete" },
    { id: "a2", threadId: "t", parentId: "u1", role: "assistant", content: "two", createdAt: 3, status: "complete" },
    { id: "u2", threadId: "t", parentId: "a2", role: "user", content: "B", createdAt: 4, status: "complete" },
  ];

  it("walks the active branch and lists siblings", () => {
    expect(pathToLeaf(messages, "u2").map((message) => message.id)).toEqual(["u1", "a2", "u2"]);
    expect(siblingIds(messages, "a1")).toEqual(["a1", "a2"]);
    expect(
      siblingIds(
        [...messages, { id: "other", threadId: "other", parentId: null, role: "user", content: "Z", createdAt: 9, status: "complete" }],
        "u1",
      ),
    ).toEqual(["u1"]);
    expect(leafUnder(messages, "a2")).toBe("u2");
  });

  it("groups pinned threads ahead of recency buckets", () => {
    const nowDate = new Date();
    nowDate.setHours(15, 0, 0, 0);
    const now = nowDate.getTime();
    const groups = groupThreads(
      [
        { id: "old", updatedAt: now - 10 * 86_400_000, pinned: false },
        { id: "pin", updatedAt: now - 86_400_000, pinned: true },
        { id: "today", updatedAt: now, pinned: false },
      ],
      now,
    );
    expect(groups[0]?.label).toBe("Pinned");
    expect(groups[0]?.items.map((item) => item.id)).toEqual(["pin"]);
  });
});

describe("chart and scene", () => {
  it("normalizes a Vega-Lite subset and lays out bars", () => {
    const chart = parseChartSource(JSON.stringify({
      title: "Hours",
      mark: "bar",
      data: { values: [{ day: "Mon", hours: 2 }, { day: "Tue", hours: 5 }] },
      encoding: { x: { field: "day" }, y: { field: "hours" } },
    }));
    expect(chart?.rows).toHaveLength(2);
    expect(chart?.title).toBe("Hours");
    expect(normalizeChart({ mark: "nope" })).toBeNull();
  });

  it("accepts a scene and rejects unknown geometry", () => {
    const scene = parseScene(JSON.stringify({
      meshes: [{ geometry: "box", color: "#4f46e5", position: [0, 1, 0] }],
    }));
    expect(scene?.meshes).toHaveLength(1);
    expect(parseScene(JSON.stringify({ meshes: [{ geometry: "teapot", color: "red" }] }))).toBeNull();
  });
});

describe("media safety", () => {
  it("rejects active content in links and images", () => {
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("https://example.com/a")).toMatch(/^https:\/\/example.com/);
    expect(safeImageSrc("data:text/html,hi")).toBeNull();
    expect(safeImageSrc("data:image/png;base64,aaaa")).toMatch(/^data:image\/png/);
  });

  it("parses gallery items and video hosts", () => {
    expect(parseGallery(JSON.stringify([{ src: "https://example.com/a.png", alt: "A" }]))).toHaveLength(1);
    expect(parseGallery("[{\"src\":\"javascript:alert(1)\"}]")).toBeNull();
    expect(parseVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ")?.kind).toBe("youtube");
    expect(parseVideo("javascript:alert(1)")).toBeNull();
    expect(parseVideo("https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4")?.kind).toBe("file");
  });

  it("classifies attachments and sorts numeric cells", () => {
    expect(classifyFile("image/png", "a.png", 100)).toBe("image");
    expect(classifyFile("image/png", "a.png", 5_000_000)).toBe("too-big");
    expect(classifyFile("application/pdf", "a.pdf", 1000)).toBe("binary");
    expect(compareCells("10", "2")).toBeGreaterThan(0);
    expect(compareCells("b", "a")).toBeGreaterThan(0);
  });
});

describe("share, mock, and providers", () => {
  it("exports and shares only the requested window's thread", () => {
    const messages = [
      { id: "a1", threadId: "win-a", parentId: null, role: "user" as const, content: "alpha only" },
      { id: "a2", threadId: "win-a", parentId: "a1", role: "assistant" as const, content: "alpha reply" },
      { id: "a-old", threadId: "win-a", parentId: "a1", role: "assistant" as const, content: "discarded branch" },
      { id: "b1", threadId: "win-b", parentId: null, role: "user" as const, content: "beta only" },
    ];
    const alpha = exportForThread({ id: "win-a", title: "Window A", leafId: "a2" }, messages);
    const beta = exportForThread({ id: "win-b", title: "Window B", leafId: "b1" }, messages);
    expect(alpha.threadId).toBe("win-a");
    expect(alpha.markdown).toContain("alpha only");
    expect(alpha.markdown).toContain("alpha reply");
    expect(alpha.markdown).not.toContain("beta only");
    expect(alpha.markdown).not.toContain("discarded branch");
    expect(alpha.json).not.toContain("beta only");
    expect(decodeShare(alpha.share || "")?.messages.map((message) => message.content)).toEqual(["alpha only", "alpha reply"]);
    expect(beta.markdown).toContain("beta only");
    expect(beta.markdown).not.toContain("alpha only");
    expect(JSON.parse(beta.json).title).toBe("Window B");
  });

  it("round-trips a share payload and rejects garbage", () => {
    const encoded = encodeShare({ v: 1, title: "Notes", messages: [{ role: "user", content: "Hi" }] });
    expect(encoded).toBeTruthy();
    expect(decodeShare(encoded || "")?.title).toBe("Notes");
    expect(decodeShare("v1.%%%")).toBeNull();
  });

  it("builds deterministic rich demo replies", () => {
    const first = buildMockReply("Show me every rich block you can render.");
    const second = buildMockReply("Show me every rich block you can render.");
    expect(first).toBe(second);
    expect(first).toContain("```mermaid");
    expect(first).toContain("```scene");
    expect(buildMockReply("plot a chart")).toContain("```chart");
    expect(buildMockReply("hello", { search: true }).toLowerCase()).toContain("sample sources");
  });

  it("falls back to demo without a key and refuses anonymous live calls", () => {
    const empty = readProviderEnv({});
    expect(resolveModel("grok-4", empty)).toMatchObject({ kind: "demo", reason: "no_key" });
    expect(resolveModel("demo", empty)).toMatchObject({ kind: "demo", reason: "demo" });
    const keyed = resolveModel("grok-4", { ...empty, xai: "test-key" });
    expect(keyed.kind).toBe("live");
    expect(allowLiveCall({ hasKey: true, viewerVerified: false })).toBe(false);
    expect(allowLiveCall({ hasKey: true, viewerVerified: true })).toBe(true);
  });

  it("remaps imported ids and rate limits a burst", () => {
    const mapped = remapBackup({
      version: 1,
      threads: [{ id: "t", title: "Imported", createdAt: 1, updatedAt: 2, pinned: false, modelId: "demo", leafId: "m" }],
      messages: [{ id: "m", threadId: "t", parentId: null, role: "user", content: "Hi", createdAt: 1, status: "complete" }],
    });
    expect(mapped.threads[0]?.id).not.toBe("t");
    expect(mapped.threads[0]?.leafId).toBe(mapped.messages[0]?.id);
    resetRateLimits();
    for (let count = 0; count < 30; count += 1) expect(takeRateLimit("ip", 0, 30, 1000).ok).toBe(true);
    expect(takeRateLimit("ip", 0, 30, 1000).ok).toBe(false);
  });
});
