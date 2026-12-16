export type StreamEvent =
  | {
      type: "meta";
      mode: "demo" | "live";
      provider: string;
      model: string;
      streamId: string;
      notice?: string;
      searched?: boolean;
    }
  | { type: "delta"; text: string }
  | { type: "done"; reason: "stop" | "length" }
  | { type: "error"; message: string };

export function createSseParser() {
  let buffer = "";
  const parseFrame = (frame: string): StreamEvent | null => {
    const data = frame
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join("\n");
    if (!data || data === "[DONE]") return null;
    try {
      const json = JSON.parse(data) as Partial<StreamEvent>;
      if (!json || typeof json.type !== "string") return null;
      if (json.type === "delta" && typeof (json as { text?: unknown }).text === "string") return json as StreamEvent;
      if (json.type === "meta" || json.type === "done" || json.type === "error") return json as StreamEvent;
      return null;
    } catch {
      return null;
    }
  };

  return {
    push(chunk: string): StreamEvent[] {
      buffer += chunk;
      const events: StreamEvent[] = [];
      while (true) {
        const lf = buffer.indexOf("\n\n");
        const cr = buffer.indexOf("\r\n\r\n");
        let index = -1;
        let width = 2;
        if (lf !== -1 && (cr === -1 || lf < cr)) index = lf;
        else if (cr !== -1) {
          index = cr;
          width = 4;
        }
        if (index === -1) break;
        const frame = buffer.slice(0, index);
        buffer = buffer.slice(index + width);
        const event = parseFrame(frame);
        if (event) events.push(event);
      }
      return events;
    },
    flush(): StreamEvent[] {
      if (!buffer.trim()) {
        buffer = "";
        return [];
      }
      const event = parseFrame(buffer);
      buffer = "";
      return event ? [event] : [];
    },
  };
}

export function encodeSse(event: StreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}
