import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/chat/route";
import { createSseParser } from "@/lib/sse";

describe("chat route", () => {
  beforeEach(() => {
    for (const name of ["XAI_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY", "OPENROUTER_API_KEY"]) {
      delete process.env[name];
    }
  });

  it("streams sample data when no provider key is configured", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: "grok-4",
          messages: [{ role: "user", content: "Show me every rich block you can render." }],
        }),
      }),
    );
    expect(response.status).toBe(200);
    const parser = createSseParser();
    const events = parser.push(await response.text()).concat(parser.flush());
    const meta = events.find((event) => event.type === "meta");
    const text = events
      .filter((event) => event.type === "delta")
      .map((event) => (event.type === "delta" ? event.text : ""))
      .join("");
    expect(meta && meta.type === "meta" ? meta.mode : "").toBe("demo");
    expect(text).toContain("```chart");
    expect(text).toContain("```scene");
    expect(JSON.stringify(events)).not.toContain("XAI_API_KEY");
    expect(events.some((event) => event.type === "done")).toBe(true);
  });

  it("rejects an empty message list", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: [] }),
      }),
    );
    expect(response.status).toBe(400);
  });
});
