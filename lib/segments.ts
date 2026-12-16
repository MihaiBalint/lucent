export type Segment =
  | { type: "markdown"; text: string }
  | { type: "code"; lang: string; text: string; closed: boolean };

export const RICH_LANGS = new Set([
  "mermaid",
  "chart",
  "vega",
  "vega-lite",
  "vegalite",
  "gallery",
  "images",
  "video",
  "scene",
  "three",
  "3d",
  "widget",
  "html",
  "thinking",
]);

interface OpenFence {
  tick: "`" | "~";
  len: number;
  lang: string;
}

function matchOpen(line: string): OpenFence | null {
  const match = /^( {0,3})(`{3,}|~{3,})([^\s`]*)[ \t]*$/.exec(line);
  if (!match) return null;
  const fence = match[2];
  return {
    tick: fence[0] as "`" | "~",
    len: fence.length,
    lang: (match[3] || "").toLowerCase(),
  };
}

function isClose(line: string, open: OpenFence): boolean {
  const pattern = new RegExp(`^ {0,3}${open.tick}{${open.len},}[ \\t]*$`);
  return pattern.test(line);
}

export function splitSegments(content: string): Segment[] {
  const lines = content.split(/\r?\n/);
  const segments: Segment[] = [];
  let buffer: string[] = [];

  const flush = () => {
    if (!buffer.length) return;
    const text = buffer.join("\n");
    if (text.trim()) segments.push({ type: "markdown", text });
    buffer = [];
  };

  let index = 0;
  while (index < lines.length) {
    const open = matchOpen(lines[index]);
    if (!open) {
      buffer.push(lines[index]);
      index += 1;
      continue;
    }
    flush();
    const body: string[] = [];
    index += 1;
    let closed = false;
    while (index < lines.length) {
      if (isClose(lines[index], open)) {
        closed = true;
        index += 1;
        break;
      }
      body.push(lines[index]);
      index += 1;
    }
    segments.push({ type: "code", lang: open.lang, text: body.join("\n"), closed });
  }
  flush();
  return segments;
}

export function balanceInline(text: string): string {
  let out = text;
  const blocks = out.match(/\$\$/g)?.length ?? 0;
  if (blocks % 2 === 1) out += "\n$$";
  const withoutBlocks = out.replace(/\$\$[\s\S]*?\$\$/g, "");
  const singles = withoutBlocks.match(/(^|[^\\$])\$/g)?.length ?? 0;
  if (singles % 2 === 1) out += "$";
  const bolds = out.match(/\*\*/g)?.length ?? 0;
  if (bolds % 2 === 1) out += "**";
  if (unclosedInlineCode(out)) out += "`";
  return out;
}

function unclosedInlineCode(text: string): boolean {
  let open = false;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== "`") continue;
    let j = i;
    while (j < text.length && text[j] === "`") j += 1;
    if (j - i === 1) open = !open;
    i = j - 1;
  }
  return open;
}

export interface ThinkSplit {
  think: string | null;
  rest: string;
  open: boolean;
}

export function extractThink(content: string): ThinkSplit {
  const start = content.indexOf("<think>");
  if (start === -1) return { think: null, rest: content, open: false };
  const end = content.indexOf("</think>", start + 7);
  if (end === -1) {
    return { think: content.slice(start + 7).trim(), rest: content.slice(0, start).trim(), open: true };
  }
  const think = content.slice(start + 7, end).trim();
  const rest = `${content.slice(0, start)}${content.slice(end + 8)}`.trim();
  return { think, rest, open: false };
}
