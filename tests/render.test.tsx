import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MessageBody } from "@/components/message-body";
import { buildWidgetSrcDoc } from "@/components/sandboxes";
import { Sidebar } from "@/components/sidebar";
import { highlightCode } from "@/lib/highlight";
import { showcaseMarkdown } from "@/lib/demo-content";
import type { Thread } from "@/lib/types";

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

  it("marks a chat that is open in a window", () => {
    const thread = (id: string, title: string): Thread => ({
      id,
      title,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      pinned: false,
      modelId: "grok-4",
      leafId: null,
    });
    const html = renderToStaticMarkup(
      <Sidebar
        threads={[thread("a", "Showcase"), thread("b", "hello")]}
        activeId="a"
        collapsed={false}
        mobileOpen={false}
        windowModes={{ a: "floating" }}
        onSelect={() => undefined}
        onShare={() => undefined}
        onExportMarkdown={() => undefined}
        onExportJson={() => undefined}
        onOpenWindow={() => undefined}
        onMaximize={() => undefined}
        onNew={() => undefined}
        onRename={() => undefined}
        onPin={() => undefined}
        onDelete={() => undefined}
        onToggleTheme={() => undefined}
        themeLabel="Light"
        onOpenSettings={() => undefined}
        onOpenPalette={() => undefined}
        onResizeStart={() => undefined}
      />,
    );
    expect(html).toContain("window-mark");
    expect(html).toContain("Open in a window");
    expect(html).toContain("More actions for Showcase");
    expect(html).not.toContain("window-dock");
    expect(html).not.toContain("Minimized");
  });
});
