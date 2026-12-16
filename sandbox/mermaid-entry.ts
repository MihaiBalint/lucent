import mermaid from "mermaid";

const root = document.getElementById("root");
let count = 0;

let delivered = false;
let lastSource = "";
const announce = window.setInterval(() => {
  if (!delivered) window.parent.postMessage({ type: "lucent-ready", kind: "mermaid" }, "*");
}, 200);

window.addEventListener("message", (event: MessageEvent) => {
  const data = event.data as { type?: string; source?: string; theme?: string } | null;
  if (!data || data.type !== "lucent-mermaid" || typeof data.source !== "string" || !root) return;
  const key = `${data.theme ?? "neutral"}\n${data.source}`;
  if (key === lastSource) return;
  delivered = true;
  lastSource = key;
  window.clearInterval(announce);
  void render(data.source, data.theme === "dark" ? "dark" : "neutral");
});

async function render(source: string, theme: "dark" | "neutral") {
  if (!root) return;
  try {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme,
      fontFamily: "ui-sans-serif, system-ui, sans-serif",
    });
    count += 1;
    const result = await mermaid.render(`lucentDiagram${count}`, source);
    root.innerHTML = result.svg;
    const svg = root.querySelector("svg");
    if (svg) {
      svg.removeAttribute("height");
      svg.style.maxWidth = "100%";
      svg.style.height = "auto";
    }
  } catch {
    root.replaceChildren();
    const paragraph = document.createElement("p");
    paragraph.id = "msg";
    paragraph.textContent = "This diagram is incomplete or the Mermaid syntax is invalid.";
    root.appendChild(paragraph);
  }
}

window.parent.postMessage({ type: "lucent-ready", kind: "mermaid" }, "*");
