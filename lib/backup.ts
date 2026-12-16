import { z } from "zod";
import { uid } from "./ids";
import type { Message, Profile, Thread } from "./types";

const threadSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().max(200),
  createdAt: z.number(),
  updatedAt: z.number(),
  pinned: z.boolean().optional(),
  modelId: z.string().max(80).optional(),
  leafId: z.string().max(80).nullable().optional(),
  search: z.boolean().optional(),
  searchBlob: z.string().max(8000).optional(),
});

const messageSchema = z.object({
  id: z.string().min(1).max(80),
  threadId: z.string().min(1).max(80),
  parentId: z.string().max(80).nullable(),
  role: z.enum(["user", "assistant"]),
  content: z.string().max(200_000),
  createdAt: z.number(),
  status: z.enum(["complete", "streaming", "error", "stopped"]).optional(),
  modelId: z.string().max(80).optional(),
  demo: z.boolean().optional(),
});

const profileSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().max(80),
  instructions: z.string().max(4000),
});

const backupSchema = z.object({
  version: z.literal(1),
  threads: z.array(threadSchema).max(500),
  messages: z.array(messageSchema).max(20_000),
  profiles: z.array(profileSchema).max(50).optional(),
});

export interface BackupBundle {
  version: 1;
  threads: Thread[];
  messages: Message[];
  profiles?: Profile[];
}

export function parseBackup(input: unknown): BackupBundle | null {
  const parsed = backupSchema.safeParse(input);
  if (!parsed.success) return null;
  return parsed.data as BackupBundle;
}

export function remapBackup(bundle: BackupBundle, now = Date.now()): { threads: Thread[]; messages: Message[]; profiles: Profile[] } {
  const threadIds = new Map<string, string>();
  const messageIds = new Map<string, string>();
  for (const thread of bundle.threads) threadIds.set(thread.id, uid());
  for (const message of bundle.messages) messageIds.set(message.id, uid());

  const messages: Message[] = bundle.messages
    .filter((message) => threadIds.has(message.threadId))
    .map((message) => ({
      id: messageIds.get(message.id) ?? uid(),
      threadId: threadIds.get(message.threadId) ?? uid(),
      parentId: message.parentId ? messageIds.get(message.parentId) ?? null : null,
      role: message.role,
      content: message.content,
      createdAt: message.createdAt || now,
      status: message.status === "streaming" ? "stopped" : message.status ?? "complete",
      modelId: message.modelId,
      demo: message.demo,
    }));

  const threads: Thread[] = bundle.threads.map((thread) => {
    const id = threadIds.get(thread.id) ?? uid();
    const leaf = thread.leafId ? messageIds.get(thread.leafId) ?? null : null;
    return {
      id,
      title: thread.title || "Imported chat",
      createdAt: thread.createdAt || now,
      updatedAt: thread.updatedAt || now,
      pinned: Boolean(thread.pinned),
      modelId: thread.modelId || "grok-4",
      leafId: leaf,
      search: thread.search,
      searchBlob: thread.searchBlob,
    };
  });

  const profiles: Profile[] = (bundle.profiles ?? []).map((profile) => ({
    id: uid(),
    name: profile.name || "Imported",
    instructions: profile.instructions,
  }));

  return { threads, messages, profiles };
}
