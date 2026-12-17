/**
 * Capture README / docs screenshots from a running Lucent server.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3000 npx tsx scripts/screenshots.ts
 *   npm run screenshots
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";
import sharp from "sharp";
import { chartReply, defaultReply, diagramReply, sceneReply, showcaseMarkdown } from "../lib/demo-content";
import { createSeed, SHOWCASE_ID } from "../lib/seed";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const oxipngModule = require("oxipng-bin") as string | { default: string };
const oxipng = typeof oxipngModule === "string" ? oxipngModule : oxipngModule.default;
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "docs", "images");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const VIEWPORT = { width: 1440, height: 900 };
const MOBILE = { width: 430, height: 932 };
const SCALE = 2;

const CHART_ID = "sample-chart";
const DIAGRAM_ID = "sample-diagram";
const MEDIAN_ID = "sample-median";
const SCENE_ID = "sample-scene";

type SeedMessage = {
  id: string;
  threadId: string;
  parentId: string | null;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  status: "complete";
  modelId?: string;
  demo?: boolean;
  notice?: string;
  startedAt?: number;
  firstTokenAt?: number;
  completedAt?: number;
};

type SeedThread = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
  modelId: string;
  leafId: string | null;
  searchBlob?: string;
};

function pair(
  threadId: string,
  title: string,
  userText: string,
  assistantText: string,
  createdAt: number,
  pinned = false,
): { thread: SeedThread; messages: SeedMessage[] } {
  const userId = `${threadId}-user`;
  const assistantId = `${threadId}-assistant`;
  const user: SeedMessage = {
    id: userId,
    threadId,
    parentId: null,
    role: "user",
    content: userText,
    createdAt,
    status: "complete",
  };
  const assistant: SeedMessage = {
    id: assistantId,
    threadId,
    parentId: userId,
    role: "assistant",
    content: assistantText,
    createdAt: createdAt + 900,
    status: "complete",
    modelId: "demo",
    demo: true,
    notice: "Sample data from the built-in demo model.",
    startedAt: createdAt + 900,
    firstTokenAt: createdAt + 1100,
    completedAt: createdAt + 2800,
  };
  return {
    thread: {
      id: threadId,
      title,
      createdAt,
      updatedAt: createdAt + 900,
      pinned,
      modelId: "demo",
      leafId: assistantId,
      searchBlob: `${title}\n${userText}\n${assistantText}`.slice(0, 8000),
    },
    messages: [user, assistant],
  };
}

function buildLibrary(lastThreadId = SHOWCASE_ID) {
  const seed = createSeed();
  const chart = pair(CHART_ID, "Weekly focus minutes", "Plot a chart of weekly focus time.", chartReply(), Date.UTC(2026, 0, 16, 9, 0, 0));
  const diagram = pair(
    DIAGRAM_ID,
    "Chat request flowchart",
    "Draw a mermaid diagram of a chat request.",
    diagramReply(),
    Date.UTC(2026, 0, 16, 10, 0, 0),
  );
  const median = pair(
    MEDIAN_ID,
    "Median in TypeScript",
    "Explain median in one paragraph, with a short TypeScript example.",
    defaultReply("Explain median in one paragraph, with a short TypeScript example."),
    Date.UTC(2026, 0, 16, 11, 0, 0),
  );
  const scene = pair(SCENE_ID, "Sandboxed 3D scene", "Build a small 3D scene with a cube and a sphere.", sceneReply(), Date.UTC(2026, 0, 16, 12, 0, 0));
  // Keep showcase content explicit so screenshots always include the full rich reply.
  seed.messages = seed.messages.map((message) =>
    message.role === "assistant" ? { ...message, content: showcaseMarkdown() } : message,
  );
  return {
    threads: [seed.thread, chart.thread, diagram.thread, median.thread, scene.thread],
    messages: [...seed.messages, ...chart.messages, ...diagram.messages, ...median.messages, ...scene.messages],
    settings: {
      theme: "light" as const,
      accent: "iris" as const,
      enterToSend: true,
      temperature: 0.7,
      modelId: "demo",
      favoriteModelIds: ["grok-4", "demo"],
      activeProfileId: "default",
      lastThreadId,
    },
  };
}

const DESKTOP_LAYOUT = {
  v: 1,
  placed: true,
  windows: [
    { threadId: CHART_ID, mode: "floating" as const, x: 36, y: 28, width: 560, height: 640, z: 1 },
    { threadId: DIAGRAM_ID, mode: "floating" as const, x: 220, y: 110, width: 540, height: 600, z: 2 },
    { threadId: MEDIAN_ID, mode: "floating" as const, x: 390, y: 190, width: 520, height: 560, z: 3 },
  ],
};

const MAXIMIZED_LAYOUT = {
  v: 1,
  placed: true,
  windows: [{ threadId: SHOWCASE_ID, mode: "maximized" as const, x: 48, y: 40, width: 520, height: 620, z: 1 }],
};

const DARK_LAYOUT = {
  v: 1,
  placed: true,
  windows: [{ threadId: SCENE_ID, mode: "maximized" as const, x: 48, y: 40, width: 520, height: 620, z: 1 }],
};

async function putLibrary(page: Page, library: ReturnType<typeof buildLibrary>, layout: unknown, theme: "light" | "dark") {
  await page.evaluate(
    async ({ library: lib, layout: winLayout, theme: nextTheme }) => {
      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("lucent", 1);
        open.onupgradeneeded = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains("threads")) db.createObjectStore("threads", { keyPath: "id" });
          if (!db.objectStoreNames.contains("messages")) {
            const messages = db.createObjectStore("messages", { keyPath: "id" });
            messages.createIndex("by-thread", "threadId");
          }
          if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs", { keyPath: "id" });
          if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv", { keyPath: "id" });
        };
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(["threads", "messages", "blobs", "kv"], "readwrite");
          const threads = tx.objectStore("threads");
          const messages = tx.objectStore("messages");
          const blobs = tx.objectStore("blobs");
          const kv = tx.objectStore("kv");
          threads.clear();
          messages.clear();
          blobs.clear();
          kv.clear();
          for (const thread of lib.threads) threads.put(thread);
          for (const message of lib.messages) messages.put(message);
          kv.put({ id: "settings", value: { ...lib.settings, theme: nextTheme } });
          kv.put({ id: "profiles", value: [{ id: "default", name: "Default", instructions: "" }] });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error ?? new Error("seed transaction failed"));
        };
        open.onerror = () => reject(open.error ?? new Error("open failed"));
      });
      localStorage.setItem("lucent-window-layout", JSON.stringify(winLayout));
      localStorage.setItem("lucent-sidebar-collapsed", "0");
      localStorage.removeItem("lucent-sidebar-w");
    },
    { library, layout, theme },
  );
}

async function boot(page: Page) {
  await page.goto(BASE_URL, { waitUntil: "load", timeout: 60_000 });
  await page.waitForSelector(".app-shell", { timeout: 30_000 });
  await page.waitForFunction(() => {
    const rows = document.querySelectorAll(".thread-select span");
    return [...rows].some((node) => (node.textContent ?? "").includes("Showcase"));
  }, undefined, { timeout: 30_000 });
  // Give layout + sandboxes a beat to settle.
  await page.waitForTimeout(500);
}

async function prepare(page: Page, layout: unknown, theme: "light" | "dark", lastThreadId = SHOWCASE_ID) {
  const library = buildLibrary(lastThreadId);
  // Seed on the app origin, then reload so React hydrates from IndexedDB.
  await page.goto(BASE_URL, { waitUntil: "load", timeout: 60_000 });
  await page.waitForSelector(".app-shell", { timeout: 30_000 });
  await putLibrary(page, library, layout, theme);
  await boot(page);
  await page.waitForFunction(
    (expected) => document.documentElement.dataset.theme === expected,
    theme,
    { timeout: 15_000 },
  );
}

async function waitForRenderers(page: Page, scope = "body") {
  const root = page.locator(scope);
  await root.locator(".markdown").first().waitFor({ state: "visible", timeout: 20_000 });
  // Charts, KaTeX, code, tables, or sandboxed frames count as "ready enough".
  await page.waitForFunction(
    (sel) => {
      const host = document.querySelector(sel) ?? document.body;
      return Boolean(
        host.querySelector(".katex") ||
          host.querySelector(".chart-card svg") ||
          host.querySelector(".code-block pre") ||
          host.querySelector(".table-wrap table") ||
          host.querySelector("iframe.sandbox-frame"),
      );
    },
    scope,
    { timeout: 20_000 },
  );
  const frames = root.locator("iframe.sandbox-frame");
  if ((await frames.count()) > 0) {
    await page.waitForTimeout(2800);
  }
}

async function scrollTranscriptTo(page: Page, text: string) {
  await page.evaluate((needle) => {
    const nodes = [...document.querySelectorAll(".markdown h2, .markdown p, .markdown pre, .think")];
    const hit = nodes.find((node) => (node.textContent ?? "").includes(needle));
    hit?.scrollIntoView({ block: "start", behavior: "instant" });
  }, text);
  await page.waitForTimeout(300);
}

async function scrollElementIntoView(page: Page, selector: string) {
  const locator = page.locator(selector).first();
  await locator.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  return locator;
}

async function savePng(buffer: Buffer, filename: string) {
  const target = path.join(OUT_DIR, filename);
  // Resize down if Playwright somehow exceeds intended pixel budget, keep PNG.
  const image = sharp(buffer, { failOn: "none" });
  const meta = await image.metadata();
  let pipeline = image.png({ compressionLevel: 9, adaptiveFiltering: true });
  if (meta.width && meta.width > VIEWPORT.width * SCALE * 1.1) {
    pipeline = sharp(buffer).resize({ width: VIEWPORT.width * SCALE }).png({ compressionLevel: 9 });
  }
  const written = await pipeline.toBuffer();
  await writeFile(target, written);
  const result = spawnSync(oxipng, ["-o", "4", "--strip", "safe", target], { encoding: "utf8" });
  if (result.status !== 0) {
    console.warn(`oxipng warning for ${filename}:`, result.stderr || result.stdout);
  }
  return target;
}

async function shot(page: Page, filename: string) {
  const buffer = await page.screenshot({ type: "png", fullPage: false });
  const target = await savePng(buffer, filename);
  console.log(`wrote ${path.relative(ROOT, target)}`);
}

async function shotElement(page: Page, selector: string, filename: string) {
  const locator = page.locator(selector).first();
  await locator.waitFor({ state: "visible", timeout: 15_000 });
  const buffer = await locator.screenshot({ type: "png" });
  const target = await savePng(buffer, filename);
  console.log(`wrote ${path.relative(ROOT, target)}`);
}

async function openChatMenu(page: Page, title: string) {
  const button = page.getByRole("button", { name: `More actions for ${title}` }).first();
  await button.click();
  await page.getByRole("menu", { name: `Actions for ${title}` }).waitFor({ state: "visible" });
  await page.waitForTimeout(200);
}

async function openSettings(page: Page) {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog", { name: "Settings" }).waitFor({ state: "visible" });
  await page.waitForTimeout(200);
}

async function captureDesktop(page: Page) {
  // Active thread must be one of the floating windows so the pane is the empty desktop.
  await prepare(page, DESKTOP_LAYOUT, "light", MEDIAN_ID);
  await page.waitForSelector(".chat-window", { timeout: 15_000 });
  await page.waitForSelector(".window-desktop", { timeout: 10_000 });
  await page.waitForTimeout(1500);
  await shot(page, "desktop-windows.png");
}

async function captureMaximized(page: Page) {
  await prepare(page, MAXIMIZED_LAYOUT, "light");
  await waitForRenderers(page, ".main-panel");
  await scrollTranscriptTo(page, "Sortable table");
  await page.waitForTimeout(800);
  await shot(page, "maximized.png");
}

async function captureMenu(page: Page) {
  await prepare(page, MAXIMIZED_LAYOUT, "light");
  await waitForRenderers(page, ".main-panel");
  await openChatMenu(page, "Showcase");
  await shot(page, "chat-menu.png");
}

async function captureSettings(page: Page) {
  await prepare(page, MAXIMIZED_LAYOUT, "light");
  await openSettings(page);
  await shot(page, "settings.png");
}

async function captureShowcase(page: Page) {
  await prepare(page, MAXIMIZED_LAYOUT, "light");
  await waitForRenderers(page, ".main-panel");
  await scrollTranscriptTo(page, "Sortable table");
  await page.waitForTimeout(600);
  await shot(page, "showcase-light.png");

  // Contiguous renderer crops (no stitching across distant regions).
  await scrollElementIntoView(page, ".table-wrap");
  await shotElement(page, ".table-wrap", "renderer-table.png");

  await scrollElementIntoView(page, ".code-block");
  await shotElement(page, ".code-block", "renderer-code.png");

  await scrollElementIntoView(page, ".katex-display, .katex");
  await shotElement(page, ".markdown .katex-display", "renderer-math.png");

  await scrollElementIntoView(page, "iframe.sandbox-mermaid");
  await page.waitForTimeout(500);
  await shotElement(page, "iframe.sandbox-mermaid", "renderer-mermaid.png");

  await scrollElementIntoView(page, ".chart-card");
  await shotElement(page, ".chart-card", "renderer-chart.png");

  await scrollElementIntoView(page, "iframe.sandbox-scene");
  await page.waitForTimeout(1200);
  await shotElement(page, "iframe.sandbox-scene", "renderer-scene.png");
}

async function captureDark(page: Page) {
  await prepare(page, DARK_LAYOUT, "dark");
  await waitForRenderers(page, ".main-panel");
  await scrollElementIntoView(page, "iframe.sandbox-scene");
  await page.waitForTimeout(1500);
  await shot(page, "scene-dark.png");
}

async function captureMobile(page: Page) {
  await page.setViewportSize(MOBILE);
  await prepare(page, emptyMobileLayout(), "light");
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  await page.waitForSelector(".sidebar.is-mobile-open", { timeout: 10_000 });
  await page.waitForTimeout(500);
  await shot(page, "mobile.png");
  await page.setViewportSize(VIEWPORT);
}

function emptyMobileLayout() {
  return { v: 1, placed: false, windows: [] as unknown[] };
}

async function clearObsolete(keep: Set<string>) {
  const existing = await readdir(OUT_DIR);
  for (const name of existing) {
    if (!/\.(png|webp|jpe?g|gif)$/i.test(name)) continue;
    if (keep.has(name)) continue;
    await rm(path.join(OUT_DIR, name));
    console.log(`removed obsolete ${name}`);
  }
}

async function main() {
  console.log(`capturing against ${BASE_URL}`);
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl", "--disable-gpu-sandbox"],
  });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    colorScheme: "light",
  });
  // Skip the external demo video so captures stay reliable and offline-friendly.
  await context.route("**/*flower.mp4*", (route) => route.abort());
  await context.route("**/interactive-examples.mdn.mozilla.net/**", (route) => route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(45_000);

  try {
    console.log("desktop windows…");
    await captureDesktop(page);
    console.log("maximized…");
    await captureMaximized(page);
    console.log("chat menu…");
    await captureMenu(page);
    console.log("settings…");
    await captureSettings(page);
    console.log("showcase + renderers…");
    await captureShowcase(page);
    console.log("dark scene…");
    await captureDark(page);
    console.log("mobile…");
    await captureMobile(page);

    const keep = new Set([
      "desktop-windows.png",
      "maximized.png",
      "chat-menu.png",
      "settings.png",
      "showcase-light.png",
      "renderer-table.png",
      "renderer-code.png",
      "renderer-math.png",
      "renderer-mermaid.png",
      "renderer-chart.png",
      "renderer-scene.png",
      "scene-dark.png",
      "mobile.png",
    ]);
    await clearObsolete(keep);
    console.log("done");
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
