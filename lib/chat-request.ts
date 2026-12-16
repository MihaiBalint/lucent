import { z } from "zod";

const imagePart = z.object({
  type: z.literal("image_url"),
  image_url: z.object({ url: z.string().min(1).max(1_500_000) }),
});

const textPart = z.object({
  type: z.literal("text"),
  text: z.string().max(32_000),
});

const contentSchema = z.union([z.string().max(32_000), z.array(z.union([textPart, imagePart])).max(8)]);

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: contentSchema,
});

const bodySchema = z.object({
  model: z.string().max(80).optional(),
  temperature: z.number().min(0).max(2).optional(),
  search: z.boolean().optional(),
  instructions: z.string().max(4000).optional(),
  messages: z.array(messageSchema).min(1).max(40),
  resume: z
    .object({
      streamId: z.string().max(80).optional(),
      offset: z.number().int().min(0).max(500_000).optional(),
    })
    .optional(),
});

export interface ChatMessage {
  role: "user" | "assistant";
  content: string | ChatPart[];
}

export type ChatPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface ChatRequest {
  model?: string;
  temperature: number;
  search: boolean;
  instructions: string;
  messages: ChatMessage[];
  resume?: { streamId?: string; offset?: number };
}

export function parseChatRequest(input: unknown): { ok: true; value: ChatRequest } | { ok: false; error: string } {
  const parsed = bodySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "The chat request is missing a valid message list." };
  let budget = 0;
  const messages: ChatMessage[] = [];
  for (const message of parsed.data.messages) {
    if (typeof message.content === "string") {
      budget += message.content.length;
      messages.push({ role: message.role, content: message.content });
      continue;
    }
    const parts: ChatPart[] = [];
    for (const part of message.content) {
      if (part.type === "text") {
        budget += part.text.length;
        parts.push({ type: "text", text: part.text });
        continue;
      }
      if (!isSafeImage(part.image_url.url)) return { ok: false, error: "An attachment is not an allowed image." };
      budget += part.image_url.url.length;
      parts.push({ type: "image_url", image_url: { url: part.image_url.url } });
    }
    messages.push({ role: message.role, content: parts });
  }
  if (budget > 180_000) return { ok: false, error: "That conversation is too large to send." };
  return {
    ok: true,
    value: {
      model: parsed.data.model,
      temperature: parsed.data.temperature ?? 0.7,
      search: parsed.data.search ?? false,
      instructions: (parsed.data.instructions ?? "").slice(0, 4000),
      messages,
      resume: parsed.data.resume,
    },
  };
}

export function plainText(content: ChatMessage["content"]): string {
  if (typeof content === "string") return content;
  return content
    .filter((part): part is { type: "text"; text: string } => part.type === "text")
    .map((part) => part.text)
    .join("\n");
}

export function hasImage(content: ChatMessage["content"]): boolean {
  return typeof content !== "string" && content.some((part) => part.type === "image_url");
}

export function lastUserMessage(messages: ChatMessage[]): ChatMessage | undefined {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === "user") return messages[index];
  }
  return undefined;
}

export function toProviderMessages(messages: ChatMessage[], system: string) {
  const trimmed = trimContext(messages);
  return [
    { role: "system" as const, content: system },
    ...trimmed.map((message) => ({ role: message.role, content: message.content })),
  ];
}

export function trimContext(messages: ChatMessage[], maxChars = 80_000): ChatMessage[] {
  const kept: ChatMessage[] = [];
  let used = 0;
  for (let index = messages.length - 1; index >= 0 && kept.length < 30; index -= 1) {
    const size = plainText(messages[index].content).length;
    if (kept.length && used + size > maxChars) break;
    used += size;
    kept.push(messages[index]);
  }
  return kept.reverse();
}

function isSafeImage(url: string): boolean {
  return /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(url) && url.length <= 1_500_000;
}
