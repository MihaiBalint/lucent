export type Role = "user" | "assistant";

export type MessageStatus = "complete" | "streaming" | "error" | "stopped";

export type ThemeSetting = "light" | "dark" | "system";

export type AccentId = "iris" | "ocean" | "teal" | "amber" | "rose" | "lime";

export interface AttachmentMeta {
  id: string;
  name: string;
  mime: string;
  size: number;
}

export interface Message {
  id: string;
  threadId: string;
  parentId: string | null;
  role: Role;
  content: string;
  createdAt: number;
  status: MessageStatus;
  modelId?: string;
  attachments?: AttachmentMeta[];
  error?: string;
  streamId?: string;
  startedAt?: number;
  firstTokenAt?: number;
  completedAt?: number;
  demo?: boolean;
  notice?: string;
}

export interface Thread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
  modelId: string;
  leafId: string | null;
  temporary?: boolean;
  search?: boolean;
  searchBlob?: string;
}

export interface Profile {
  id: string;
  name: string;
  instructions: string;
}

export interface Settings {
  theme: ThemeSetting;
  accent: AccentId;
  enterToSend: boolean;
  temperature: number;
  modelId: string;
  favoriteModelIds: string[];
  activeProfileId: string;
  lastThreadId?: string;
}

export interface ProviderFlags {
  xai: boolean;
  openai: boolean;
  anthropic: boolean;
  google: boolean;
  openrouter: boolean;
}

export const ACCENTS: { id: AccentId; label: string; swatch: string }[] = [
  { id: "iris", label: "Iris", swatch: "#4f46e5" },
  { id: "ocean", label: "Ocean", swatch: "#0284c7" },
  { id: "teal", label: "Teal", swatch: "#0f766e" },
  { id: "amber", label: "Amber", swatch: "#d97706" },
  { id: "rose", label: "Rose", swatch: "#e11d48" },
  { id: "lime", label: "Lime", swatch: "#4d7c0f" },
];

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  accent: "iris",
  enterToSend: true,
  temperature: 0.7,
  modelId: "grok-4",
  favoriteModelIds: ["grok-4", "demo"],
  activeProfileId: "default",
};

export const DEFAULT_PROFILES: Profile[] = [
  { id: "default", name: "Default", instructions: "" },
];
