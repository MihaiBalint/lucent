export type ProviderId = "xai" | "openai" | "anthropic" | "google" | "openrouter" | "demo";

export interface ModelInfo {
  id: string;
  provider: ProviderId;
  name: string;
  blurb: string;
  vision: boolean;
}

export const PROVIDER_LABEL: Record<ProviderId, string> = {
  xai: "xAI",
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  openrouter: "OpenRouter",
  demo: "Lucent",
};

export const MODELS: ModelInfo[] = [
  { id: "grok-4", provider: "xai", name: "Grok 4", blurb: "xAI flagship", vision: true },
  { id: "grok-4-fast", provider: "xai", name: "Grok 4 Fast", blurb: "Lower latency", vision: true },
  { id: "grok-3", provider: "xai", name: "Grok 3", blurb: "Previous flagship", vision: true },
  { id: "gpt-4.1", provider: "openai", name: "GPT-4.1", blurb: "OpenAI general", vision: true },
  { id: "gpt-4.1-mini", provider: "openai", name: "GPT-4.1 mini", blurb: "Faster OpenAI", vision: true },
  { id: "claude-sonnet-4-5", provider: "anthropic", name: "Claude Sonnet 4.5", blurb: "Careful writing", vision: true },
  { id: "claude-haiku-4-5", provider: "anthropic", name: "Claude Haiku 4.5", blurb: "Fast Anthropic", vision: true },
  { id: "gemini-2.5-pro", provider: "google", name: "Gemini 2.5 Pro", blurb: "Google flagship", vision: true },
  { id: "gemini-2.5-flash", provider: "google", name: "Gemini 2.5 Flash", blurb: "Fast Gemini", vision: true },
  { id: "openrouter/auto", provider: "openrouter", name: "OpenRouter Auto", blurb: "Routed model", vision: true },
  { id: "demo", provider: "demo", name: "Lucent Demo", blurb: "Sample rich replies", vision: true },
];

export function modelById(id: string | undefined): ModelInfo {
  return MODELS.find((model) => model.id === id) ?? MODELS[0];
}

export function providerForModel(id: string): ProviderId | null {
  if (id === "demo") return "demo";
  if (id.startsWith("grok-")) return "xai";
  if (id.startsWith("gpt-") || /^o\d/.test(id)) return "openai";
  if (id.startsWith("claude-")) return "anthropic";
  if (id.startsWith("gemini-")) return "google";
  if (id.startsWith("openrouter/")) return "openrouter";
  return null;
}
