import { showcaseMarkdown } from "./demo-content";
import { searchBlobFor } from "./tree";
import type { Message, Thread } from "./types";

export const SHOWCASE_ID = "showcase";
export const SHOWCASE_USER_ID = "showcase-user";
export const SHOWCASE_ASSISTANT_ID = "showcase-assistant";
const SEED_TIME = Date.UTC(2026, 0, 15, 12, 0, 0);

export function createSeed(): { thread: Thread; messages: Message[] } {
  const user: Message = {
    id: SHOWCASE_USER_ID,
    threadId: SHOWCASE_ID,
    parentId: null,
    role: "user",
    content: "Show me every rich block you can render.",
    createdAt: SEED_TIME,
    status: "complete",
  };
  const assistant: Message = {
    id: SHOWCASE_ASSISTANT_ID,
    threadId: SHOWCASE_ID,
    parentId: SHOWCASE_USER_ID,
    role: "assistant",
    content: showcaseMarkdown(),
    createdAt: SEED_TIME + 1000,
    status: "complete",
    modelId: "demo",
    demo: true,
    notice: "Sample data from the built-in demo model.",
    startedAt: SEED_TIME + 1000,
    firstTokenAt: SEED_TIME + 1180,
    completedAt: SEED_TIME + 3400,
  };
  const messages = [user, assistant];
  const thread: Thread = {
    id: SHOWCASE_ID,
    title: "Showcase",
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME + 1000,
    pinned: true,
    modelId: "demo",
    leafId: SHOWCASE_ASSISTANT_ID,
    searchBlob: searchBlobFor(messages),
  };
  return { thread, messages };
}
