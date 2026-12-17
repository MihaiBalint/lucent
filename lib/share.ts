import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";

export interface SharePayload {
  v: 1;
  title: string;
  messages: { role: "user" | "assistant"; content: string }[];
}

const MAX_LINK = 60_000;

export function encodeShare(payload: SharePayload): string | null {
  const messages = payload.messages
    .filter((message) => message.content.trim())
    .slice(0, 80)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, 20_000),
    }));
  if (!messages.length) return null;
  const encoded = `v1.${compressToEncodedURIComponent(JSON.stringify({ v: 1, title: payload.title.slice(0, 120), messages }))}`;
  if (encoded.length > MAX_LINK) return null;
  return encoded;
}

export function decodeShare(hash: string): SharePayload | null {
  const raw = hash.replace(/^#/, "");
  if (!raw.startsWith("v1.")) return null;
  const json = decompressFromEncodedURIComponent(raw.slice(3));
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as SharePayload;
    if (parsed.v !== 1 || !Array.isArray(parsed.messages)) return null;
    const messages = parsed.messages
      .filter((message) => message && (message.role === "user" || message.role === "assistant") && typeof message.content === "string")
      .slice(0, 80)
      .map((message) => ({ role: message.role, content: message.content.slice(0, 20_000) }));
    if (!messages.length) return null;
    return { v: 1, title: typeof parsed.title === "string" ? parsed.title.slice(0, 120) : "Shared chat", messages };
  } catch {
    return null;
  }
}

export interface ThreadActionMessage {
  id: string;
  threadId: string;
  parentId: string | null;
  role: "user" | "assistant";
  content: string;
}

export interface ThreadExport {
  threadId: string;
  title: string;
  messages: { role: "user" | "assistant"; content: string }[];
  markdown: string;
  json: string;
  share: string | null;
}

function leafPath(messages: ThreadActionMessage[], leafId: string | null) {
  if (!leafId) return [];
  const byId = new Map(messages.map((message) => [message.id, message]));
  const path: ThreadActionMessage[] = [];
  const guard = new Set<string>();
  let current = byId.get(leafId);
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    path.push(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path.reverse();
}

export function exportForThread(
  thread: { id: string; title: string; leafId: string | null },
  messages: ThreadActionMessage[],
): ThreadExport {
  const leaf = leafPath(
    messages.filter((message) => message.threadId === thread.id),
    thread.leafId,
  ).map((message) => ({ role: message.role, content: message.content }));
  return {
    threadId: thread.id,
    title: thread.title,
    messages: leaf,
    markdown: toMarkdownExport(thread.title, leaf),
    json: JSON.stringify({ version: 1, title: thread.title, messages: leaf }, null, 2),
    share: encodeShare({ v: 1, title: thread.title, messages: leaf }),
  };
}

export function toMarkdownExport(title: string, messages: { role: string; content: string }[]): string {
  const body = messages
    .map((message) => `## ${message.role === "assistant" ? "Assistant" : "You"}\n\n${message.content.trim()}`)
    .join("\n\n");
  return `# ${title || "Chat"}\n\n${body}\n`;
}
