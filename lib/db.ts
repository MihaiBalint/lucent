import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Message, Profile, Settings, Thread } from "./types";

interface StoredBlob {
  id: string;
  name: string;
  mime: string;
  data: ArrayBuffer;
}

interface LucentSchema extends DBSchema {
  threads: { key: string; value: Thread };
  messages: { key: string; value: Message; indexes: { "by-thread": string } };
  blobs: { key: string; value: StoredBlob };
  kv: { key: string; value: { id: string; value: unknown } };
}

let databasePromise: Promise<IDBPDatabase<LucentSchema>> | null = null;

function database() {
  if (typeof indexedDB === "undefined") return null;
  if (!databasePromise) {
    databasePromise = openDB<LucentSchema>("lucent", 1, {
      upgrade(db) {
        db.createObjectStore("threads", { keyPath: "id" });
        const messages = db.createObjectStore("messages", { keyPath: "id" });
        messages.createIndex("by-thread", "threadId");
        db.createObjectStore("blobs", { keyPath: "id" });
        db.createObjectStore("kv", { keyPath: "id" });
      },
    });
  }
  return databasePromise;
}

export async function loadLibrary(): Promise<{ threads: Thread[]; messages: Message[]; settings: Settings | null; profiles: Profile[] | null }> {
  const db = await database();
  if (!db) return { threads: [], messages: [], settings: null, profiles: null };
  const [threads, messages, settingsRow, profilesRow] = await Promise.all([
    db.getAll("threads"),
    db.getAll("messages"),
    db.get("kv", "settings"),
    db.get("kv", "profiles"),
  ]);
  return {
    threads,
    messages,
    settings: (settingsRow?.value as Settings | undefined) ?? null,
    profiles: (profilesRow?.value as Profile[] | undefined) ?? null,
  };
}

export async function saveThread(thread: Thread): Promise<void> {
  const db = await database();
  if (!db || thread.temporary) return;
  await db.put("threads", thread);
}

export async function saveMessages(messages: Message[]): Promise<void> {
  const db = await database();
  if (!db) return;
  const tx = db.transaction("messages", "readwrite");
  await Promise.all(messages.filter((message) => message.threadId !== "").map((message) => tx.store.put(message)));
  await tx.done;
}

export async function deleteThreadRecords(threadId: string): Promise<void> {
  const db = await database();
  if (!db) return;
  const messages = await db.getAllFromIndex("messages", "by-thread", threadId);
  const tx = db.transaction(["threads", "messages", "blobs"], "readwrite");
  await tx.objectStore("threads").delete(threadId);
  await Promise.all(messages.map((message) => tx.objectStore("messages").delete(message.id)));
  for (const message of messages) {
    for (const attachment of message.attachments ?? []) {
      await tx.objectStore("blobs").delete(attachment.id);
    }
  }
  await tx.done;
}

export async function saveSettings(settings: Settings): Promise<void> {
  const db = await database();
  if (!db) return;
  await db.put("kv", { id: "settings", value: settings });
}

export async function saveProfiles(profiles: Profile[]): Promise<void> {
  const db = await database();
  if (!db) return;
  await db.put("kv", { id: "profiles", value: profiles });
}

export async function putBlob(blob: StoredBlob): Promise<void> {
  const db = await database();
  if (!db) return;
  await db.put("blobs", blob);
}

export async function getBlob(id: string): Promise<StoredBlob | undefined> {
  const db = await database();
  if (!db) return undefined;
  return db.get("blobs", id);
}
