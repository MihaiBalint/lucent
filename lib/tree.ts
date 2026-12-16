import type { Message } from "./types";

export function pathToLeaf(messages: Message[], leafId: string | null): Message[] {
  if (!leafId) return [];
  const byId = new Map(messages.map((message) => [message.id, message]));
  const path: Message[] = [];
  const guard = new Set<string>();
  let current = byId.get(leafId);
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    path.push(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path.reverse();
}

export function siblingIds(messages: Message[], id: string): string[] {
  const message = messages.find((item) => item.id === id);
  if (!message) return [];
  return messages
    .filter((item) => item.threadId === message.threadId && item.parentId === message.parentId && item.role === message.role)
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
    .map((item) => item.id);
}

export function leafUnder(messages: Message[], startId: string): string {
  let current = startId;
  const guard = new Set<string>();
  while (!guard.has(current)) {
    guard.add(current);
    const children = messages
      .filter((message) => message.parentId === current)
      .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
    if (!children.length) return current;
    current = children[0].id;
  }
  return current;
}

export function searchBlobFor(messages: Message[]): string {
  return messages
    .map((message) => message.content)
    .join("\n")
    .slice(0, 8000);
}

export interface ThreadGroup {
  label: string;
  items: { id: string; updatedAt: number; pinned: boolean }[];
}

export function startOfLocalDay(now: number): number {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function groupThreads<T extends { id: string; updatedAt: number; pinned: boolean }>(
  threads: T[],
  now = Date.now(),
): { label: string; items: T[] }[] {
  const pinned = threads.filter((thread) => thread.pinned).sort((a, b) => b.updatedAt - a.updatedAt);
  const rest = threads.filter((thread) => !thread.pinned).sort((a, b) => b.updatedAt - a.updatedAt);
  const today = startOfLocalDay(now);
  const yesterday = today - 86_400_000;
  const week = today - 6 * 86_400_000;
  const buckets: { label: string; items: T[] }[] = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "Previous 7 days", items: [] },
    { label: "Older", items: [] },
  ];
  for (const thread of rest) {
    if (thread.updatedAt >= today) buckets[0].items.push(thread);
    else if (thread.updatedAt >= yesterday) buckets[1].items.push(thread);
    else if (thread.updatedAt >= week) buckets[2].items.push(thread);
    else buckets[3].items.push(thread);
  }
  const groups = buckets.filter((bucket) => bucket.items.length > 0);
  if (pinned.length) groups.unshift({ label: "Pinned", items: pinned });
  return groups;
}
