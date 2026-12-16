import { chartReply, defaultReply, diagramReply, SAMPLE_SOURCES, sceneReply, showcaseMarkdown } from "./demo-content";

export function buildMockReply(userText: string, options: { search?: boolean; hasImage?: boolean } = {}): string {
  const text = userText.replace(/\s+/g, " ").trim();
  let body = pick(text);
  if (options.hasImage) {
    body = `I can see that an image was attached. Demo mode does not inspect pixels, so the reply below is still sample output.\n\n${body}`;
  }
  if (options.search) body += `\n${SAMPLE_SOURCES}`;
  return body;
}

function pick(text: string): string {
  if (/showcase|every rich|all renderer|renderers|demo thread/i.test(text)) return showcaseMarkdown();
  if (/\b(3d|three\.js|scene)\b/i.test(text)) return sceneReply();
  if (/\b(chart|plot|graph|vega)\b/i.test(text)) return chartReply();
  if (/\b(mermaid|diagram|flowchart)\b/i.test(text)) return diagramReply();
  return defaultReply(text);
}

export function streamDelayMs(): number {
  const raw = Number(process.env.LUCENT_STREAM_DELAY_MS ?? 12);
  if (!Number.isFinite(raw) || raw < 0) return 12;
  return Math.min(raw, 100);
}
