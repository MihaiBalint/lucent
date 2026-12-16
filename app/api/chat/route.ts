import { getIdentity } from "../../../cursor/identity.js";
import { hasImage, lastUserMessage, parseChatRequest, plainText, toProviderMessages, type ChatMessage } from "@/lib/chat-request";
import { appendLive, finishLive, getLive, openLiveStream, replayLive } from "@/lib/live-streams";
import { buildMockReply, streamDelayMs } from "@/lib/mock";
import { demoNotice, buildSystemPrompt } from "@/lib/prompt";
import { allowLiveCall, readProviderEnv, resolveModel } from "@/lib/provider-resolve";
import { takeRateLimit } from "@/lib/rate-limit";
import { formatSnippets, searchWeb } from "@/lib/search-web";
import { encodeSse, type StreamEvent } from "@/lib/sse";
import { uid } from "@/lib/ids";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SSE_HEADERS = {
  "content-type": "text/event-stream; charset=utf-8",
  "cache-control": "no-cache, no-transform",
  "x-accel-buffering": "no",
};

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!takeRateLimit(ip).ok) {
    return Response.json({ error: "Too many requests. Wait a moment and try again." }, { status: 429 });
  }
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 2_000_000) {
    return Response.json({ error: "That request is too large." }, { status: 413 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "The request body was not valid JSON." }, { status: 400 });
  }
  const parsed = parseChatRequest(json);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  const identity = await getIdentity(request);
  const viewerVerified = Boolean(identity && "verified" in identity && identity.verified);
  const env = readProviderEnv(process.env);
  const resolved = resolveModel(parsed.value.model, env);
  const liveAllowed =
    resolved.kind === "live" && allowLiveCall({ hasKey: true, viewerVerified });

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: StreamEvent) => {
        controller.enqueue(new TextEncoder().encode(encodeSse(event)));
      };
      try {
        const resumeId = parsed.value.resume?.streamId;
        if (resumeId && getLive(resumeId)) {
          send({
            type: "meta",
            mode: liveAllowed ? "live" : "demo",
            provider: resolved.kind === "live" ? resolved.provider : "demo",
            model: resolved.kind === "live" ? resolved.model : "demo",
            streamId: resumeId,
          });
          await replayLive(resumeId, parsed.value.resume?.offset ?? 0, request.signal, (text) => {
            send({ type: "delta", text });
          });
          if (!request.signal.aborted) send({ type: "done", reason: "stop" });
          return;
        }
        if (parsed.value.resume && liveAllowed && resolved.kind === "live") {
          send({
            type: "meta",
            mode: "live",
            provider: resolved.provider,
            model: resolved.model,
            streamId: resumeId || uid(),
          });
          send({ type: "error", message: "This stream is no longer available. Retry the last turn." });
          return;
        }
        if (liveAllowed && resolved.kind === "live") {
          await streamUpstream(resolved, parsed.value, request.signal, send);
          return;
        }
        const reason = resolved.kind === "live" ? "signed_out" : resolved.reason;
        await streamDemo(
          parsed.value,
          request.signal,
          send,
          demoNotice(reason, resolved.kind === "demo" ? resolved.requested : resolved.model),
          parsed.value.resume?.offset ?? 0,
        );
      } catch {
        if (request.signal.aborted) send({ type: "done", reason: "stop" });
        else send({ type: "error", message: "The model request failed." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}

async function streamDemo(
  body: { messages: ChatMessage[]; search: boolean },
  signal: AbortSignal,
  send: (event: StreamEvent) => void,
  notice: string,
  offset = 0,
) {
  const last = lastUserMessage(body.messages);
  const text = last ? plainText(last.content) : "";
  const full = buildMockReply(text, { search: body.search, hasImage: last ? hasImage(last.content) : false });
  const streamId = uid();
  openLiveStream(streamId, full);
  finishLive(streamId);
  send({ type: "meta", mode: "demo", provider: "demo", model: "demo", streamId, notice, searched: body.search });
  const startAt = Math.min(Math.max(offset, 0), full.length);
  await pushChunks(full.slice(startAt), signal, (chunk) => send({ type: "delta", text: chunk }));
  if (!signal.aborted) send({ type: "done", reason: "stop" });
}

async function streamUpstream(
  resolved: { provider: "xai" | "openai" | "anthropic" | "google" | "openrouter"; model: string; endpoint: string },
  body: {
    messages: Parameters<typeof toProviderMessages>[0];
    temperature: number;
    search: boolean;
    instructions: string;
  },
  signal: AbortSignal,
  send: (event: StreamEvent) => void,
) {
  const env = readProviderEnv(process.env);
  const apiKey = env[resolved.provider];
  if (!apiKey) {
    await streamDemo(body, signal, send, demoNotice("no_key", resolved.model));
    return;
  }
  let snippets = "";
  if (body.search) {
    const last = lastUserMessage(body.messages);
    try {
      const found = await searchWeb(last ? plainText(last.content) : "", signal);
      snippets = formatSnippets(found);
    } catch {
      snippets = "";
    }
  }
  const streamId = uid();
  openLiveStream(streamId);
  send({
    type: "meta",
    mode: "live",
    provider: resolved.provider,
    model: resolved.model,
    streamId,
    searched: body.search && Boolean(snippets),
  });
  const response = await fetch(resolved.endpoint, {
    method: "POST",
    signal,
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
      ...(resolved.provider === "openrouter" ? { "x-title": "Lucent" } : {}),
    },
    body: JSON.stringify({
      model: resolved.model,
      temperature: body.temperature,
      max_tokens: 4096,
      stream: true,
      messages: toProviderMessages(body.messages, buildSystemPrompt(body.instructions, snippets)),
    }),
  });
  if (!response.ok || !response.body) {
    finishLive(streamId, "provider");
    send({ type: "error", message: `The provider returned status ${response.status}.` });
    return;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let thinking = false;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const json = JSON.parse(data) as {
          choices?: { delta?: { content?: string; reasoning_content?: string }; finish_reason?: string }[];
        };
        const delta = json.choices?.[0]?.delta;
        const reasoning = delta?.reasoning_content;
        const content = delta?.content;
        if (typeof reasoning === "string" && reasoning) {
          if (!thinking) {
            thinking = true;
            emit(streamId, send, "<think>\n");
          }
          emit(streamId, send, reasoning);
        }
        if (typeof content === "string" && content) {
          if (thinking) {
            thinking = false;
            emit(streamId, send, "\n</think>\n");
          }
          emit(streamId, send, content);
        }
      } catch {
        continue;
      }
    }
  }
  if (thinking) emit(streamId, send, "\n</think>\n");
  finishLive(streamId);
  if (!signal.aborted) send({ type: "done", reason: "stop" });
}

function emit(streamId: string, send: (event: StreamEvent) => void, text: string) {
  appendLive(streamId, text);
  send({ type: "delta", text });
}

async function pushChunks(text: string, signal: AbortSignal, onChunk: (chunk: string) => void) {
  const delay = streamDelayMs();
  const size = 32;
  for (let index = 0; index < text.length; index += size) {
    if (signal.aborted) return;
    onChunk(text.slice(index, index + size));
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 64) || "local";
  return "local";
}
