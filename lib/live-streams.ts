interface LiveStream {
  id: string;
  text: string;
  done: boolean;
  error?: string;
  listeners: Set<(chunk: string) => void>;
  created: number;
}

const streams = new Map<string, LiveStream>();

function sweep(now = Date.now()) {
  for (const [id, stream] of streams) {
    if (now - stream.created > 10 * 60 * 1000) streams.delete(id);
  }
}

export function openLiveStream(id: string, initial = ""): LiveStream {
  sweep();
  const stream: LiveStream = {
    id,
    text: initial,
    done: false,
    listeners: new Set(),
    created: Date.now(),
  };
  streams.set(id, stream);
  return stream;
}

export function appendLive(id: string, chunk: string): void {
  const stream = streams.get(id);
  if (!stream || stream.done || !chunk) return;
  stream.text += chunk;
  for (const listener of stream.listeners) listener(chunk);
}

export function finishLive(id: string, error?: string): void {
  const stream = streams.get(id);
  if (!stream || stream.done) return;
  stream.done = true;
  stream.error = error;
  for (const listener of stream.listeners) listener("");
}

export function getLive(id: string): LiveStream | undefined {
  return streams.get(id);
}

export function resetLiveStreams(): void {
  streams.clear();
}

export async function replayLive(
  id: string,
  offset: number,
  signal: AbortSignal,
  onDelta: (text: string) => void,
): Promise<"ok" | "missing" | "aborted"> {
  const stream = streams.get(id);
  if (!stream) return "missing";
  const pending = stream.text.slice(Math.max(0, offset));
  if (pending) onDelta(pending);
  if (stream.done || signal.aborted) return signal.aborted ? "aborted" : "ok";
  await new Promise<void>((resolve) => {
    const listener = (chunk: string) => {
      if (signal.aborted) {
        cleanup();
        resolve();
        return;
      }
      if (chunk) onDelta(chunk);
      if (stream.done) {
        cleanup();
        resolve();
      }
    };
    const cleanup = () => stream.listeners.delete(listener);
    stream.listeners.add(listener);
    if (stream.done) {
      cleanup();
      resolve();
    }
    signal.addEventListener("abort", () => {
      cleanup();
      resolve();
    }, { once: true });
  });
  return signal.aborted ? "aborted" : "ok";
}
