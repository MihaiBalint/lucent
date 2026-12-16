import { MODELS, providerForModel, type ProviderId } from "./models";

export interface ProviderEnv {
  xai: string;
  openai: string;
  anthropic: string;
  google: string;
  openrouter: string;
}

export type ResolvedModel =
  | { kind: "demo"; provider: "demo"; model: "demo"; reason: "demo" | "no_key" | "unknown"; requested: string }
  | { kind: "live"; provider: Exclude<ProviderId, "demo">; model: string; endpoint: string };

const ENDPOINTS: Record<Exclude<ProviderId, "demo">, string> = {
  xai: "https://api.x.ai/v1/chat/completions",
  openai: "https://api.openai.com/v1/chat/completions",
  anthropic: "https://api.anthropic.com/v1/chat/completions",
  google: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
};

const MODEL_PATTERN = /^[a-zA-Z0-9._:/-]{1,80}$/;

export function readProviderEnv(env: Record<string, string | undefined>): ProviderEnv {
  return {
    xai: clean(env.XAI_API_KEY),
    openai: clean(env.OPENAI_API_KEY),
    anthropic: clean(env.ANTHROPIC_API_KEY),
    google: clean(env.GOOGLE_API_KEY),
    openrouter: clean(env.OPENROUTER_API_KEY),
  };
}

export function providerFlags(env: ProviderEnv) {
  return {
    xai: Boolean(env.xai),
    openai: Boolean(env.openai),
    anthropic: Boolean(env.anthropic),
    google: Boolean(env.google),
    openrouter: Boolean(env.openrouter),
  };
}

export function resolveModel(modelId: string | undefined, env: ProviderEnv): ResolvedModel {
  const requested = (modelId || "grok-4").trim();
  if (!MODEL_PATTERN.test(requested)) {
    return { kind: "demo", provider: "demo", model: "demo", reason: "unknown", requested };
  }
  const known = MODELS.some((model) => model.id === requested) || providerForModel(requested);
  const provider = providerForModel(requested);
  if (!known || !provider) {
    return { kind: "demo", provider: "demo", model: "demo", reason: "unknown", requested };
  }
  if (provider === "demo") {
    return { kind: "demo", provider: "demo", model: "demo", reason: "demo", requested };
  }
  const key = env[provider];
  if (!key) {
    return { kind: "demo", provider: "demo", model: "demo", reason: "no_key", requested };
  }
  return { kind: "live", provider, model: requested, endpoint: ENDPOINTS[provider] };
}

export function allowLiveCall(options: { hasKey: boolean; viewerVerified: boolean }): boolean {
  return options.hasKey && options.viewerVerified;
}

function clean(value: string | undefined): string {
  return value?.trim() ?? "";
}
