import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MessageBody } from "@/components/message-body";
import { buildWidgetSrcDoc } from "@/components/sandboxes";
import { highlightCode } from "@/lib/highlight";
import { showcaseMarkdown } from "@/lib/demo-content";

describe("message renderer", () => {
  it("renders the showcase without throwing and mounts sandboxed frames", () => {
    const html = renderToStaticMarkup(<MessageBody content={showcaseMarkdown()} />);
    expect(html).toContain("Sortable table");
    expect(html).toContain("katex");
    expect(html).toContain("Weekly focus minutes");
    expect(html).toContain('sandbox="allow-scripts"');
    expect(html).toContain("/sandbox/scene.html");
    expect(html).toContain("/sandbox/mermaid.html");
    expect(html).toContain("Sandboxed widget");
    expect(html).not.toContain("allow-same-origin");
    expect(html).toContain("Flower");
  });

  it("does not throw when a fence is still streaming", () => {
    const partial = "Here is a chart\n```chart\n{\"title\": \"Half\"";
    expect(() => renderToStaticMarkup(<MessageBody content={partial} streaming />)).not.toThrow();
    const html = renderToStaticMarkup(<MessageBody content={partial} streaming />);
    expect(html).toContain("Here is a chart");
    expect(html).toContain("Half");
    expect(html).toContain("caret");
  });

  it("escapes markup inside code and locks the widget sandbox", () => {
    expect(highlightCode("<script>alert(1)</script>", "ts")).toContain("&lt;script&gt;");
    const srcdoc = buildWidgetSrcDoc("<script>document.body</script><iframe src='https://evil.test'></iframe>");
    expect(srcdoc).toContain("script-src 'unsafe-inline'");
    expect(srcdoc).toContain("connect-src 'none'");
    expect(srcdoc).not.toContain("<iframe");
  });
});
