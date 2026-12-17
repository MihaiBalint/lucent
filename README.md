# Lucent

Lucent is a fast, local-first chat interface for rich model output. It follows the pace and layout of [T3 Chat](https://t3.chat/) — a sidebar of threads, a quiet composer, streaming replies — and then renders more of what a model can return: math, sortable tables, diagrams, charts, galleries, video, and sandboxed 3D.

It is MIT licensed, copyright 2026 Formalbyte SRL. No account is required. With no API key it still streams, using a built-in demo model and a pinned Showcase thread.

Chats can float as overlapping windows over a desktop area. Each window has a title bar with a shared ⋯ menu, maximize/restore, and close — no minimize and no dock.

![Desktop with overlapping floating chat windows](docs/images/desktop-windows.png)

## Features

- Thread sidebar with search, pin, rename, delete, and time groups
- Floating chat windows: drag, resize, cascade, and maximize; layout is remembered
- Shared chat menu (sidebar, window, and maximized pane): Share, Export Markdown, Export JSON, Rename, Pin/Unpin, Maximize/Restore down, Delete
- Branching by editing a message or retrying a reply, with a branch switcher
- Model picker with search and favorites. xAI Grok is the default provider
- Streaming replies, stop, and resume after reload
- Image and file attachments, including paste and drag-and-drop
- Share a thread by link, or export Markdown and JSON
- Light, dark, and system themes, plus accent colors
- IndexedDB persistence. Temporary chats stay in memory only
- Command palette and keyboard shortcuts
- Mobile drawer and a resizable sidebar
- Rich, streaming-safe rendering (see below)

The full map of T3 Chat behavior to this repo, including what we left out and what we added, is in [docs/FEATURES.md](docs/FEATURES.md).

![Maximized Showcase thread with table, code, and math](docs/images/maximized.png)

![Shared chat menu open on Showcase](docs/images/chat-menu.png)

![Settings dialog with theme, accents, and Enter to send](docs/images/settings.png)

## Rich rendering

Assistant messages can include:

| Kind | How |
| --- | --- |
| GitHub Markdown | Tables, task lists, quotes, links |
| Sortable tables | Click a header |
| Code | Language fence plus a copy button |
| Math | `$inline$` and `$$block$$` via KaTeX |
| Diagrams | ` ```mermaid ` in a sandboxed frame |
| Charts | ` ```chart ` JSON, a Vega-Lite subset |
| Galleries | ` ```gallery ` JSON |
| Video | ` ```video ` JSON or a bare https URL |
| 3D | ` ```scene ` JSON, rendered with three.js |
| Widgets | ` ```widget ` HTML in a locked-down iframe |

Partial fences are shown as text until they close, so a stream cannot break the page. Executable output runs in an iframe sandboxed with `allow-scripts` only. Widgets also get a content security policy that blocks network access. Links and images reject `javascript:` and other unsafe URLs.

![Showcase thread in light mode](docs/images/showcase-light.png)

| Table | Code | Math |
| --- | --- | --- |
| ![Sortable table](docs/images/renderer-table.png) | ![Highlighted code](docs/images/renderer-code.png) | ![KaTeX math](docs/images/renderer-math.png) |

| Mermaid | Chart | 3D scene |
| --- | --- | --- |
| ![Mermaid diagram](docs/images/renderer-mermaid.png) | ![Interactive chart](docs/images/renderer-chart.png) | ![three.js scene](docs/images/renderer-scene.png) |

![Dark mode with a sandboxed 3D scene](docs/images/scene-dark.png)

On a narrow screen the thread list becomes a drawer. Search, pin, and new chat stay one tap away.

![Thread list on a phone](docs/images/mobile.png)

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The Showcase thread is pinned. Sending a message with no key streams a sample reply. Useful prompts:

- `Show me every rich block you can render.`
- `Plot a chart of weekly focus time.`
- `Draw a mermaid diagram of a chat request.`

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm start
```

Regenerate the README screenshots (requires a running server on port 3000, or set `BASE_URL`):

```bash
npm run build && npm start
# in another shell
npm run screenshots
```

Deep link a new chat:

```text
/new?model=grok-4&q=Explain%20median%20in%20one%20paragraph
```

`temporary=true` keeps that thread out of IndexedDB.

## Configuration

Keys are read from the environment. Leave them unset to stay in demo mode. Copy `.env.example` to `.env.local` for local development. Never commit a real key.

| Variable | Provider | Default model |
| --- | --- | --- |
| `XAI_API_KEY` | xAI, the default | `grok-4` |
| `OPENAI_API_KEY` | OpenAI | `gpt-4.1` |
| `ANTHROPIC_API_KEY` | Anthropic, OpenAI-compatible endpoint | `claude-sonnet-4-5` |
| `GOOGLE_API_KEY` | Gemini, OpenAI-compatible endpoint | `gemini-2.5-pro` |
| `OPENROUTER_API_KEY` | OpenRouter | `openrouter/auto` |

The browser sends a model id. The server decides whether that provider has a key. Base URLs are fixed in code, so a request cannot choose an arbitrary host. On a published private app, live calls also require the signed-in viewer. A public demo keeps serving sample data even if a key is present.

Search is optional. The composer globe sends the latest user text to DuckDuckGo’s instant-answer API. Demo mode returns labeled sample sources instead.

## Architecture

```mermaid
flowchart LR
  Browser[React UI] --> IDB[(IndexedDB)]
  Browser --> API["POST /api/chat"]
  API --> Demo[Demo stream]
  API --> Providers[OpenAI-compatible providers]
  Browser --> Frames[Sandboxed iframes]
  Frames --> Scene[three.js scene]
  Frames --> Diagram[Mermaid]
```

- `components/` is the interface: sidebar, transcript, composer, palette, settings.
- `components/message-body.tsx` splits Markdown into safe segments and mounts each renderer.
- `lib/` holds pure pieces with tests: fences, charts, scenes, sharing, branching, the demo script.
- `app/api/chat/route.ts` is the only model route. It streams server-sent events.
- `sandbox/` builds the iframe runtimes into `public/sandbox/` at dev and build time. They are not part of the main page bundle.
- History lives in IndexedDB on the device. The server does not store threads.

## Keyboard

| Shortcut | Action |
| --- | --- |
| `⌘/Ctrl K` | Command palette |
| `⌘/Ctrl Shift O` | New chat |
| `⌘/Ctrl B` | Toggle the sidebar |
| `⌘/Ctrl ,` | Settings |
| `⌘/Ctrl Shift E` | Export the open thread as Markdown |
| `Enter` | Send, when that setting is on |
| `Shift Enter` | New line |
| `Esc` | Close a dialog, or stop generating |
| `Shift click` a thread | Delete it |

With a thread row focused: `P` pins, `R` renames, `Delete` removes it.

## Contributing

Issues and pull requests are welcome.

1. Fork the repository and create a branch.
2. Run `npm install`, then `npm test`, `npm run typecheck`, and `npm run lint`.
3. Keep provider keys in the environment. Do not commit secrets, tokens, or real user data.
4. Add or update tests when you change parsing, streaming, or a renderer.
5. Rich renderers must tolerate partial input. If a fence can execute anything, keep it in a sandbox that cannot read the host page.

Please open one focused change per pull request and describe how you checked it.

## Security

- API keys stay on the server. They are not written into the client bundle.
- Markdown is rendered without raw HTML. Code highlighting escapes text.
- Image and link URLs are limited to safe protocols.
- Mermaid, 3D scenes, and widgets run in sandboxed iframes. Widgets cannot navigate the parent or open the network.
- The chat route rate-limits callers, caps body size, and clamps temperature and context length.
- Live provider calls on a published app require a verified viewer, so an anonymous visitor cannot spend a key.

## License

MIT. Copyright 2026 Formalbyte SRL. See [LICENSE](LICENSE).
