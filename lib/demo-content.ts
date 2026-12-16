function art(background: string, ink: string, label: string): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='400'><rect width='640' height='400' fill='${background}'/><circle cx='210' cy='180' r='70' fill='${ink}' opacity='0.9'/><rect x='330' y='110' width='140' height='140' rx='28' fill='${ink}' opacity='0.75'/><text x='48' y='340' font-size='28' font-family='sans-serif' fill='${ink}'>${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const gallery = JSON.stringify(
  [
    { src: art("#1e1b4b", "#c7d2fe", "Dusk"), alt: "Dusk study", caption: "Sample mark generated in the demo thread" },
    { src: art("#042f2e", "#99f6e4", "Tide"), alt: "Tide study", caption: "A second gallery image" },
    { src: art("#431407", "#fdba74", "Ember"), alt: "Ember study", caption: "Open any image for a larger view" },
  ],
  null,
  2,
);

const barChart = JSON.stringify(
  {
    title: "Weekly focus minutes",
    mark: "bar",
    data: {
      values: [
        { day: "Mon", minutes: 42, person: "Ada" },
        { day: "Tue", minutes: 55, person: "Ada" },
        { day: "Wed", minutes: 38, person: "Ada" },
        { day: "Thu", minutes: 61, person: "Ada" },
        { day: "Fri", minutes: 47, person: "Ada" },
        { day: "Mon", minutes: 30, person: "Lin" },
        { day: "Tue", minutes: 44, person: "Lin" },
        { day: "Wed", minutes: 51, person: "Lin" },
        { day: "Thu", minutes: 36, person: "Lin" },
        { day: "Fri", minutes: 58, person: "Lin" },
      ],
    },
    encoding: {
      x: { field: "day", type: "nominal", title: "Day" },
      y: { field: "minutes", type: "quantitative", title: "Minutes" },
      color: { field: "person" },
    },
  },
  null,
  2,
);

const lineChart = JSON.stringify(
  {
    title: "Sample latency",
    mark: "line",
    data: {
      values: [
        { step: "1", ms: 180 },
        { step: "2", ms: 240 },
        { step: "3", ms: 210 },
        { step: "4", ms: 320 },
        { step: "5", ms: 260 },
      ],
    },
    encoding: {
      x: { field: "step", type: "nominal", title: "Step" },
      y: { field: "ms", type: "quantitative", title: "Milliseconds" },
    },
  },
  null,
  2,
);

const scene = JSON.stringify(
  {
    background: "#101218",
    animate: "spin",
    camera: { position: [4.2, 2.4, 5.2] },
    meshes: [
      { geometry: "box", args: [1.2, 1.2, 1.2], position: [0, 0.7, 0], color: "#4f46e5", roughness: 0.35 },
      { geometry: "sphere", args: [0.46], position: [1.7, 0.46, 0.25], color: "#f5b942" },
      { geometry: "torus", args: [0.55, 0.16], position: [-1.45, 0.9, 0.15], color: "#2dd4bf", rotation: [1.1, 0.4, 0] },
      { geometry: "cone", args: [0.38, 0.9], position: [0.15, 0.45, 1.55], color: "#fb7185" },
    ],
  },
  null,
  2,
);

export function showcaseMarkdown(): string {
  return `<think>
Plan one reply that exercises every renderer: a sortable table, highlighted code, KaTeX, a Mermaid diagram, interactive charts, an image gallery, a video player, a sandboxed 3D scene, and a sandboxed widget.
</think>

Lucent keeps partial Markdown intact while a reply is still streaming, then mounts the heavier blocks once their fences close.

## Sortable table

| Model | Latency | Strength |
| --- | ---: | --- |
| Grok 4 | 420 | Tool use and long context |
| Claude Sonnet | 510 | Careful writing |
| GPT-4.1 | 480 | Broad knowledge |
| Gemini Flash | 290 | Speed |
| Lucent Demo | 40 | Rich sample output |

Click a column header to sort. Numbers sort numerically.

## Code

\`\`\`ts
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return (sorted[mid - 1] + sorted[mid]) / 2;
  return sorted[mid];
}
\`\`\`

## Math

The normal density is $f(x)=\\frac{1}{\\sigma\\sqrt{2\\pi}}e^{-\\frac{1}{2}(\\frac{x-\\mu}{\\sigma})^2}$.

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}
$$

## Diagram

\`\`\`mermaid
flowchart LR
  Composer --> Stream
  Stream --> Splitter
  Splitter --> Markdown
  Splitter --> Charts
  Splitter --> Sandbox
  Sandbox --> Scene
  Sandbox --> Widget
\`\`\`

## Charts

A Vega-Lite flavored spec. Hover a mark, and click a legend entry to hide that series.

\`\`\`chart
${barChart}
\`\`\`

\`\`\`chart
${lineChart}
\`\`\`

## Gallery

\`\`\`gallery
${gallery}
\`\`\`

## Video

\`\`\`video
{"src":"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4","title":"Flower (CC0)"}
\`\`\`

## 3D scene

Drag to orbit, scroll to zoom. The scene is a JSON description rendered by three.js inside a sandboxed frame.

\`\`\`scene
${scene}
\`\`\`

## Sandboxed widget

\`\`\`widget
<div style="font-family:system-ui;padding:12px">
  <p style="margin:0 0 8px">This button runs inside a sandboxed frame. It cannot read the host page.</p>
  <button id="b" style="padding:8px 12px;border-radius:999px;border:0;background:#4f46e5;color:white">Add one</button>
  <strong id="n" style="margin-left:8px">0</strong>
</div>
<script>
  var count = 0;
  document.getElementById("b").addEventListener("click", function () {
    count += 1;
    document.getElementById("n").textContent = String(count);
  });
</script>
\`\`\`

> Sample data, rendered locally. A configured provider replaces this demo reply with a live model.
`;
}

export function chartReply(): string {
  return `Here is a sample chart. In demo mode the numbers are illustrative, not a live measurement.

\`\`\`chart
${barChart}
\`\`\`

Ask for a diagram or a 3D scene if you want the other renderers. The pinned Showcase thread contains every block.`;
}

export function sceneReply(): string {
  return `Here is a small sandboxed scene. Drag to look around.

\`\`\`scene
${scene}
\`\`\`
`;
}

export function diagramReply(): string {
  return `\`\`\`mermaid
flowchart TD
  Prompt --> Model
  Model --> Fence
  Fence --> Renderer
  Renderer --> Page
\`\`\`

The diagram is rendered in a sandbox after the fence closes, so a half-written reply cannot break the page.`;
}

export function defaultReply(prompt: string): string {
  const topic = prompt.replace(/\s+/g, " ").trim().slice(0, 80) || "your question";
  return `Demo mode is on, so this is a sample answer about “${topic}”, not a live model.

| Piece | What Lucent does |
| --- | --- |
| Threads | Stored in IndexedDB on this device |
| Streams | Stoppable, and reload can resume a demo reply |
| Output | Markdown, math, charts, diagrams, media, and 3D |

\`\`\`ts
const answer = {
  topic: ${JSON.stringify(topic)},
  mode: "demo",
};
\`\`\`

The mean of $1, 2, 3, 4$ is $\\bar{x} = 2.5$.

Open **Showcase** in the sidebar for every renderer, or ask for a chart, a diagram, or a 3D scene.`;
}

export const SAMPLE_SOURCES = `
### Sources

These are sample sources because search is on in demo mode. They are not live results.

1. [Reserved example](https://example.com/lucent) — Sample snippet describing local-first chat history.
2. [Reserved example, rendering](https://example.com/rendering) — Sample snippet describing sandboxed rich output.
`;
