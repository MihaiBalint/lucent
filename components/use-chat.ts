"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { parseBackup, remapBackup, type BackupBundle } from "@/lib/backup";
import type { ChatMessage } from "@/lib/chat-request";
import { deleteThreadRecords, getBlob, loadLibrary, putBlob, saveMessages, saveProfiles, saveSettings, saveThread } from "@/lib/db";
import { classifyFile, MAX_FILES } from "@/lib/files";
import { titleFrom, uid } from "@/lib/ids";
import { modelById } from "@/lib/models";
import { createSeed, SHOWCASE_ID } from "@/lib/seed";
import { encodeShare, toMarkdownExport } from "@/lib/share";
import { createSseParser } from "@/lib/sse";
import { leafUnder, pathToLeaf, searchBlobFor, siblingIds } from "@/lib/tree";
import {
  DEFAULT_PROFILES,
  DEFAULT_SETTINGS,
  type AttachmentMeta,
  type Message,
  type Profile,
  type ProviderFlags,
  type Settings,
  type Thread,
} from "@/lib/types";

export interface DraftFile {
  id: string;
  name: string;
  mime: string;
  size: number;
  previewUrl?: string;
  text?: string;
  dataUrl?: string;
  buffer?: ArrayBuffer;
}

interface SendOptions {
  parentId?: string | null;
  modelId?: string;
  temporary?: boolean;
  fresh?: boolean;
  files?: DraftFile[];
}

export function useChat() {
  const seed = useMemo(() => createSeed(), []);
  const [threads, setThreads] = useState<Thread[]>([seed.thread]);
  const [messages, setMessages] = useState<Message[]>(seed.messages);
  const [activeId, setActiveId] = useState<string | null>(SHOWCASE_ID);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [profiles, setProfiles] = useState<Profile[]>(DEFAULT_PROFILES);
  const [providers, setProviders] = useState<ProviderFlags | null>(null);
  const [drafts, setDrafts] = useState<DraftFile[]>([]);
  const [fileError, setFileError] = useState("");
  const [storageWarning, setStorageWarning] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [searchDefault, setSearchDefault] = useState(false);
  const [temporaryArmed, setTemporaryArmed] = useState(false);
  const [booted, setBooted] = useState(false);

  const threadsRef = useRef(threads);
  const messagesRef = useRef(messages);
  const settingsRef = useRef(settings);
  const profilesRef = useRef(profiles);
  const draftsRef = useRef(drafts);
  const activeRef = useRef(activeId);
  const searchDefaultRef = useRef(searchDefault);
  const temporaryRef = useRef(temporaryArmed);
  const abortRef = useRef<AbortController | null>(null);
  const resumedRef = useRef(new Set<string>());
  threadsRef.current = threads;
  messagesRef.current = messages;
  settingsRef.current = settings;
  profilesRef.current = profiles;
  draftsRef.current = drafts;
  activeRef.current = activeId;
  searchDefaultRef.current = searchDefault;
  temporaryRef.current = temporaryArmed;

  function writeThreads(updater: (current: Thread[]) => Thread[]) {
    const next = updater(threadsRef.current);
    threadsRef.current = next;
    setThreads(next);
  }

  function writeMessages(updater: (current: Message[]) => Message[]) {
    const next = updater(messagesRef.current);
    messagesRef.current = next;
    setMessages(next);
  }

  async function persist(thread: Thread, threadMessages: Message[]) {
    if (thread.temporary) return;
    try {
      const next = { ...thread, searchBlob: searchBlobFor(threadMessages) };
      await saveThread(next);
      await saveMessages(threadMessages);
    } catch {
      setStorageWarning(true);
    }
  }

  async function runStream(thread: Thread, assistantId: string, history: Message[], files: DraftFile[], resume?: { streamId?: string; offset: number; base: string }) {
    const controller = new AbortController();
    abortRef.current = controller;
    setStreamingId(assistantId);
    const profile = profilesRef.current.find((item) => item.id === settingsRef.current.activeProfileId) ?? profilesRef.current[0];
    const last = history[history.length - 1];
    const attached = files.length ? files : last ? await filesForMessage(last) : [];
    const apiMessages: ChatMessage[] = history.map((message) => ({
      role: message.role,
      content: message.id === last?.id ? apiContent(message.content, attached) : message.content,
    }));
    if (!apiMessages.length) {
      writeMessages((current) =>
        current.map((message) =>
          message.id === assistantId ? { ...message, status: "error", error: "There is no message to send.", completedAt: Date.now() } : message,
        ),
      );
      setStreamingId((current) => (current === assistantId ? null : current));
      abortRef.current = null;
      return;
    }
    let acc = resume?.base ?? "";
    let streamId = resume?.streamId;
    let notice: string | undefined;
    let demo = false;
    let sawToken = Boolean(resume?.base);
    const started = Date.now();
    let firstToken = sawToken ? started : undefined;
    let lastPersist = 0;

    const apply = (status: Message["status"], error?: string) => {
      writeMessages((current) =>
        current.map((message) =>
          message.id === assistantId
            ? {
                ...message,
                content: acc,
                status,
                error,
                streamId,
                demo: demo || message.demo,
                notice: notice ?? message.notice,
                startedAt: message.startedAt ?? started,
                firstTokenAt: firstToken ?? message.firstTokenAt,
                completedAt: status === "streaming" ? undefined : Date.now(),
              }
            : message,
        ),
      );
      const snapshot = threadsRef.current.find((item) => item.id === thread.id) ?? thread;
      if (!snapshot.temporary && Date.now() - lastPersist > 700) {
        lastPersist = Date.now();
        void persist(snapshot, messagesRef.current.filter((message) => message.threadId === thread.id));
      }
    };

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: thread.modelId,
          temperature: settingsRef.current.temperature,
          search: Boolean(thread.search),
          instructions: profile?.instructions ?? "",
          messages: apiMessages,
          resume: resume ? { streamId: resume.streamId, offset: resume.offset } : undefined,
        }),
      });
      if (!response.ok || !response.body) {
        const failure = (await response.json().catch(() => null)) as { error?: string } | null;
        apply("error", failure?.error || "The request failed.");
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const parser = createSseParser();
      const handle = (events: ReturnType<typeof parser.push>) => {
        for (const event of events) {
          if (event.type === "meta") {
            streamId = event.streamId;
            demo = event.mode === "demo";
            notice = event.notice;
          } else if (event.type === "delta") {
            if (!sawToken) {
              sawToken = true;
              firstToken = Date.now();
            }
            acc += event.text;
            apply("streaming");
          } else if (event.type === "error") {
            apply("error", event.message);
            return false;
          }
        }
        return true;
      };
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!handle(parser.push(decoder.decode(value, { stream: true })))) return;
      }
      if (!handle(parser.flush())) return;
      apply(controller.signal.aborted ? "stopped" : "complete");
    } catch (error) {
      const aborted = controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError");
      apply(aborted ? "stopped" : "error", aborted ? undefined : "The connection dropped.");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setStreamingId((current) => (current === assistantId ? null : current));
      const snapshot = threadsRef.current.find((item) => item.id === thread.id);
      if (snapshot) await persist(snapshot, messagesRef.current.filter((message) => message.threadId === thread.id));
    }
  }

  async function send(text: string, options: SendOptions = {}) {
    if (abortRef.current) return;
    const trimmed = text.trim();
    const files = options.files ?? draftsRef.current;
    if (!trimmed && files.length === 0) return;
    if (trimmed === "/showcase" || trimmed === "/demo") {
      selectThread(SHOWCASE_ID);
      return;
    }
    const knownModel = options.modelId && modelById(options.modelId).id === options.modelId ? options.modelId : undefined;
    const existing = options.fresh ? undefined : threadsRef.current.find((thread) => thread.id === activeRef.current);
    const now = Date.now();
    const created: Thread = existing ?? {
      id: uid(),
      title: titleFrom(trimmed || files[0]?.name || "New chat"),
      createdAt: now,
      updatedAt: now,
      pinned: false,
      modelId: knownModel || settingsRef.current.modelId,
      leafId: null,
      temporary: options.temporary ?? temporaryRef.current,
      search: searchDefaultRef.current,
    };
    const thread: Thread = {
      ...created,
      modelId: knownModel || created.modelId,
    };
    const parentId = options.parentId === undefined ? thread.leafId : options.parentId;
    const user: Message = {
      id: uid(),
      threadId: thread.id,
      parentId,
      role: "user",
      content: trimmed,
      createdAt: now,
      status: "complete",
      attachments: files.map(toMeta),
    };
    const assistant: Message = {
      id: uid(),
      threadId: thread.id,
      parentId: user.id,
      role: "assistant",
      content: "",
      createdAt: now + 1,
      status: "streaming",
      modelId: thread.modelId,
      startedAt: now,
    };
    const nextThread: Thread = {
      ...thread,
      title: existing && existing.title !== "New chat" ? existing.title : titleFrom(trimmed || existing?.title || "New chat"),
      leafId: assistant.id,
      updatedAt: now,
    };
    writeThreads((current) => {
      const without = current.filter((item) => item.id !== nextThread.id);
      return [nextThread, ...without];
    });
    writeMessages((current) => [...current, user, assistant]);
    setActiveId(nextThread.id);
    activeRef.current = nextThread.id;
    setDrafts([]);
    draftsRef.current = [];
    if (!nextThread.temporary) {
      for (const file of files) {
        if (file.buffer) {
          try {
            await putBlob({ id: file.id, name: file.name, mime: file.mime, data: file.buffer });
          } catch {
            setStorageWarning(true);
          }
        }
      }
    }
    const history = pathToLeaf(messagesRef.current, user.id);
    await runStream(nextThread, assistant.id, history, files);
  }

  const sendRef = useRef(send);
  sendRef.current = send;

  useEffect(() => {
    let cancel = false;
    void (async () => {
      try {
        const stored = await loadLibrary();
        if (cancel) return;
        if (stored.settings) {
          const next = { ...DEFAULT_SETTINGS, ...stored.settings };
          setSettings(next);
          settingsRef.current = next;
        }
        if (stored.profiles?.length) {
          setProfiles(stored.profiles);
          profilesRef.current = stored.profiles;
        }
        const params = new URLSearchParams(window.location.search);
        if (stored.threads.length) {
          writeThreads(() => stored.threads);
          writeMessages(() => stored.messages);
          const requested = params.get("t");
          const preferred = [requested, stored.settings?.lastThreadId].find(
            (value) => value && stored.threads.some((thread) => thread.id === value),
          );
          const id = preferred ?? stored.threads[0]?.id ?? null;
          setActiveId(id);
          activeRef.current = id;
        } else {
          const fresh = createSeed();
          writeThreads(() => [fresh.thread]);
          writeMessages(() => fresh.messages);
          setActiveId(fresh.thread.id);
          activeRef.current = fresh.thread.id;
          await saveThread(fresh.thread);
          await saveMessages(fresh.messages);
        }
        if (cancel) return;
        const query = params.get("q");
        if (query) {
          window.history.replaceState(null, "", "/");
          await sendRef.current(query, {
            fresh: true,
            modelId: params.get("model") || undefined,
            temporary: params.get("temporary") === "true" || params.get("temporary") === "1",
          });
        }
      } catch {
        if (!cancel) setStorageWarning(true);
      } finally {
        if (!cancel) setBooted(true);
      }
    })();
    void fetch("/api/providers")
      .then(async (response) => (response.ok ? ((await response.json()) as { providers: ProviderFlags }) : null))
      .then((json) => {
        if (!cancel && json) setProviders(json.providers);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!booted) return;
    const pending = messagesRef.current.find(
      (message) => message.threadId === activeRef.current && message.status === "streaming" && message.streamId,
    );
    if (!pending || abortRef.current) return;
    let cancel = false;
    const timer = window.setTimeout(() => {
      if (cancel || resumedRef.current.has(pending.id)) return;
      if (Date.now() - pending.createdAt > 10 * 60 * 1000) {
        writeMessages((current) => current.map((message) => (message.id === pending.id ? { ...message, status: "stopped" } : message)));
        return;
      }
      resumedRef.current.add(pending.id);
      const thread = threadsRef.current.find((item) => item.id === pending.threadId);
      if (!thread) return;
      const history = pathToLeaf(messagesRef.current, pending.parentId);
      void runStream(thread, pending.id, history, [], {
        streamId: pending.streamId,
        offset: pending.content.length,
        base: pending.content,
      });
    }, 0);
    return () => {
      cancel = true;
      window.clearTimeout(timer);
    };
    // Resume after IndexedDB hydration and when the open thread changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booted, activeId]);

  useEffect(() => {
    const save = () => {
      const thread = threadsRef.current.find((item) => item.id === activeRef.current);
      if (!thread) return;
      void persist(thread, messagesRef.current.filter((message) => message.threadId === thread.id));
      void saveSettings({ ...settingsRef.current, lastThreadId: thread.id });
    };
    window.addEventListener("pagehide", save);
    return () => window.removeEventListener("pagehide", save);
  }, []);

  function selectThread(id: string) {
    setActiveId(id);
    activeRef.current = id;
    const next = { ...settingsRef.current, lastThreadId: id };
    setSettings(next);
    settingsRef.current = next;
    void saveSettings(next);
    const url = new URL(window.location.href);
    url.search = `?t=${encodeURIComponent(id)}`;
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }

  function newChat() {
    abortRef.current?.abort();
    releaseThread();
  }

  function releaseThread() {
    setActiveId(null);
    activeRef.current = null;
    setDrafts([]);
    draftsRef.current = [];
    window.history.replaceState(null, "", "/");
  }

  function updateSettings(patch: Partial<Settings>) {
    const next = { ...settingsRef.current, ...patch };
    setSettings(next);
    settingsRef.current = next;
    void saveSettings(next);
    try {
      localStorage.setItem("lucent-theme", next.theme);
      localStorage.setItem("lucent-accent", next.accent);
    } catch {
      /* ignore private mode */
    }
  }

  function setModel(modelId: string) {
    updateSettings({ modelId });
    const id = activeRef.current;
    if (!id) return;
    writeThreads((current) => current.map((thread) => (thread.id === id ? { ...thread, modelId } : thread)));
    const thread = threadsRef.current.find((item) => item.id === id);
    if (thread) void persist(thread, messagesRef.current.filter((message) => message.threadId === id));
  }

  function toggleSearch() {
    const id = activeRef.current;
    if (!id) {
      setSearchDefault((value) => !value);
      return;
    }
    writeThreads((current) => current.map((thread) => (thread.id === id ? { ...thread, search: !thread.search } : thread)));
    const thread = threadsRef.current.find((item) => item.id === id);
    if (thread) void persist(thread, messagesRef.current.filter((message) => message.threadId === id));
  }

  async function retry(assistantId: string) {
    if (abortRef.current) return;
    const message = messagesRef.current.find((item) => item.id === assistantId);
    const thread = threadsRef.current.find((item) => item.id === message?.threadId);
    if (!message || !thread) return;
    const now = Date.now();
    const assistant: Message = {
      id: uid(),
      threadId: thread.id,
      parentId: message.parentId,
      role: "assistant",
      content: "",
      createdAt: now,
      status: "streaming",
      modelId: thread.modelId,
      startedAt: now,
    };
    const nextThread = { ...thread, leafId: assistant.id, updatedAt: now };
    writeThreads((current) => current.map((item) => (item.id === thread.id ? nextThread : item)));
    writeMessages((current) => [...current, assistant]);
    const history = pathToLeaf(messagesRef.current, message.parentId);
    await runStream(nextThread, assistant.id, history, []);
  }

  function switchBranch(messageId: string, direction: -1 | 1) {
    const all = messagesRef.current;
    const siblings = siblingIds(all, messageId);
    const index = siblings.indexOf(messageId);
    const nextId = siblings[index + direction];
    const message = all.find((item) => item.id === messageId);
    if (!nextId || !message) return;
    const leaf = leafUnder(all, nextId);
    writeThreads((current) =>
      current.map((thread) => (thread.id === message.threadId ? { ...thread, leafId: leaf, updatedAt: Date.now() } : thread)),
    );
    const thread = threadsRef.current.find((item) => item.id === message.threadId);
    if (thread) void persist(thread, all.filter((item) => item.threadId === thread.id));
  }

  async function renameThread(id: string, title: string) {
    const nextTitle = title.trim().slice(0, 80);
    if (!nextTitle) return;
    writeThreads((current) => current.map((thread) => (thread.id === id ? { ...thread, title: nextTitle } : thread)));
    const thread = threadsRef.current.find((item) => item.id === id);
    if (thread) await persist(thread, messagesRef.current.filter((message) => message.threadId === id));
  }

  async function pinThread(id: string) {
    writeThreads((current) => current.map((thread) => (thread.id === id ? { ...thread, pinned: !thread.pinned } : thread)));
    const thread = threadsRef.current.find((item) => item.id === id);
    if (thread) await persist(thread, messagesRef.current.filter((message) => message.threadId === id));
  }

  async function removeThread(id: string) {
    writeThreads((current) => current.filter((thread) => thread.id !== id));
    writeMessages((current) => current.filter((message) => message.threadId !== id));
    if (activeRef.current === id) newChat();
    try {
      await deleteThreadRecords(id);
    } catch {
      setStorageWarning(true);
    }
  }

  async function addFiles(files: File[]) {
    const next: DraftFile[] = [];
    for (const file of files) {
      if (draftsRef.current.length + next.length >= MAX_FILES) {
        setFileError(`You can attach up to ${MAX_FILES} files.`);
        break;
      }
      const mime = file.type || "application/octet-stream";
      const kind = classifyFile(mime, file.name, file.size);
      if (kind === "too-big") {
        setFileError(`${file.name} is too large.`);
        continue;
      }
      const draft: DraftFile = { id: uid(), name: file.name, mime, size: file.size, buffer: await file.arrayBuffer() };
      if (kind === "image") {
        draft.dataUrl = await readDataUrl(file);
        draft.previewUrl = URL.createObjectURL(file);
      } else if (kind === "text") {
        draft.text = (await file.text()).slice(0, 20_000);
      }
      next.push(draft);
    }
    if (next.length) {
      setDrafts((current) => {
        const merged = [...current, ...next];
        draftsRef.current = merged;
        return merged;
      });
      setFileError("");
    }
  }

  function removeDraft(id: string) {
    setDrafts((current) => {
      const target = current.find((file) => file.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      const next = current.filter((file) => file.id !== id);
      draftsRef.current = next;
      return next;
    });
  }

  function stop() {
    abortRef.current?.abort();
  }

  async function restoreShowcase() {
    const fresh = createSeed();
    writeThreads((current) => [fresh.thread, ...current.filter((thread) => thread.id !== SHOWCASE_ID)]);
    writeMessages((current) => [...current.filter((message) => message.threadId !== SHOWCASE_ID), ...fresh.messages]);
    selectThread(SHOWCASE_ID);
    await saveThread(fresh.thread);
    await saveMessages(fresh.messages);
  }

  async function importBackup(raw: unknown) {
    const bundle = parseBackup(raw);
    if (!bundle) return false;
    const mapped = remapBackup(bundle);
    writeThreads((current) => [...mapped.threads, ...current]);
    writeMessages((current) => [...current, ...mapped.messages]);
    if (mapped.profiles.length) {
      const nextProfiles = [...profilesRef.current, ...mapped.profiles];
      setProfiles(nextProfiles);
      profilesRef.current = nextProfiles;
      await saveProfiles(nextProfiles);
    }
    for (const thread of mapped.threads) await saveThread(thread);
    await saveMessages(mapped.messages);
    if (mapped.threads[0]) selectThread(mapped.threads[0].id);
    return true;
  }

  const activeThread = threads.find((thread) => thread.id === activeId) ?? null;
  const visible = useMemo(
    () => (activeThread ? pathToLeaf(messages.filter((message) => message.threadId === activeThread.id), activeThread.leafId) : []),
    [activeThread, messages],
  );

  function exportBundle(): BackupBundle {
    const kept = new Set(threads.filter((thread) => !thread.temporary).map((thread) => thread.id));
    return {
      version: 1,
      threads: threads.filter((thread) => kept.has(thread.id)),
      messages: messages.filter((message) => kept.has(message.threadId)),
      profiles,
    };
  }

  function shareHref(threadId?: string): string | null {
    const thread = threadsRef.current.find((item) => item.id === (threadId ?? activeRef.current)) ?? null;
    if (!thread) return null;
    const leaf = pathToLeaf(
      messagesRef.current.filter((message) => message.threadId === thread.id),
      thread.leafId,
    );
    const encoded = encodeShare({
      v: 1,
      title: thread.title,
      messages: leaf.map((message) => ({ role: message.role, content: message.content })),
    });
    if (!encoded || typeof window === "undefined") return null;
    return `${window.location.origin}/share#${encoded}`;
  }

  function markdownExport(threadId?: string): string | null {
    const thread = threadsRef.current.find((item) => item.id === (threadId ?? activeRef.current)) ?? null;
    if (!thread) return null;
    const leaf = pathToLeaf(
      messagesRef.current.filter((message) => message.threadId === thread.id),
      thread.leafId,
    );
    return toMarkdownExport(thread.title, leaf);
  }

  const demoMode =
    providers !== null &&
    !providers.xai &&
    !providers.openai &&
    !providers.anthropic &&
    !providers.google &&
    !providers.openrouter;

  return {
    threads,
    messages,
    booted,
    activeThread,
    visible,
    settings,
    profiles,
    providers,
    drafts,
    fileError,
    storageWarning,
    streaming: streamingId !== null,
    searchEnabled: activeThread ? Boolean(activeThread.search) : searchDefault,
    temporaryArmed,
    demoMode,
    siblings: (id: string) => siblingIds(messages, id),
    send,
    stop,
    retry,
    switchBranch,
    editMessage: (id: string, text: string) => {
      const message = messagesRef.current.find((item) => item.id === id);
      if (!message) return;
      return send(text, { parentId: message.parentId });
    },
    newChat,
    releaseThread,
    selectThread,
    renameThread,
    pinThread,
    removeThread,
    setModel,
    toggleSearch,
    setTemporaryArmed,
    updateSettings,
    setProfiles: (next: Profile[]) => {
      setProfiles(next);
      profilesRef.current = next;
      void saveProfiles(next);
    },
    addFiles,
    removeDraft,
    restoreShowcase,
    importBackup,
    exportBundle,
    shareHref,
    markdownExport,
  };
}

function toMeta(file: DraftFile): AttachmentMeta {
  return { id: file.id, name: file.name, mime: file.mime, size: file.size };
}

function apiContent(text: string, files: DraftFile[]): ChatMessage["content"] {
  const notes: string[] = [];
  const images: string[] = [];
  for (const file of files) {
    if (file.dataUrl) images.push(file.dataUrl);
    else if (file.text) notes.push(`Attached ${file.name}:\n${file.text}`);
    else notes.push(`Attached file ${file.name} (${file.mime}, ${file.size} bytes). Binary contents were not inlined.`);
  }
  const merged = [text.trim(), ...notes].filter(Boolean).join("\n\n");
  if (!images.length) return merged || "See the attachment.";
  return [
    { type: "text", text: merged || "See the attached images." },
    ...images.map((url) => ({ type: "image_url" as const, image_url: { url } })),
  ];
}

async function filesForMessage(message: Message): Promise<DraftFile[]> {
  const files: DraftFile[] = [];
  for (const attachment of message.attachments ?? []) {
    const stored = await getBlob(attachment.id);
    if (!stored) {
      files.push(attachment);
      continue;
    }
    const draft: DraftFile = { ...attachment, buffer: stored.data };
    if (stored.mime.startsWith("image/")) {
      draft.dataUrl = await readDataUrl(new Blob([stored.data], { type: stored.mime }));
    } else if (classifyFile(stored.mime, stored.name, stored.data.byteLength) === "text") {
      draft.text = new TextDecoder().decode(stored.data).slice(0, 20_000);
    }
    files.push(draft);
  }
  return files;
}

function readDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
