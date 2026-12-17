# Feature inventory

Lucent is an open-source chat interface modeled on the public behavior of [T3 Chat](https://t3.chat/). T3 Chat is a closed product, so this list comes from pages and write-ups that were public on 16 December 2026, not from its source.

Sources:

- [T3 Chat FAQ](https://t3.chat/faq), including `/new` query parameters for the prompt, model, reasoning effort, search, profile, and temporary chats
- The [T3 Chat feedback board](https://feedback.t3.chat/), including shipped branching, the model picker, keyboard requests, and the still-open request to render Mermaid
- Theo Browne’s public launch notes (January 2025): model selection, search, command-K, history import/export, local-only mode, math, tables, new-chat hotkey, `/new?q=`, shift-click delete, streaming errors, settings, autofocus, temperature
- Later public notes: retry across models, bring-your-own-key for major providers, reasoning output, profiles (February 2026), and the March 2025 redesign (light mode, resizable sidebar, full model list, faster highlighting)
- Product summaries that describe attachments, syntax highlighting, resumable streams, branching, sharing, and web search

## What we cloned

| T3 Chat behavior | Lucent |
| --- | --- |
| Sidebar thread list grouped in time | Pinned, Today, Yesterday, Previous 7 days, Older |
| Search threads | Sidebar filter over titles and message text, also inside the command palette |
| Pin, rename, delete | The same chat menu on the sidebar, a floating window, and the full pane. Double-click rename, Delete / Backspace on a focused row opens confirm, Shift-click deletes immediately |
| Branch a conversation | Editing a user message starts a sibling branch. Retry adds an assistant sibling. A `1 / 2` switcher stays on that message |
| Retry | Retry uses the model currently selected for the thread, so you can switch models and run the same turn again |
| Model picker | Providers grouped, search, favorites, and a visible demo fallback when a key is missing |
| Streaming with optimistic UI | The user turn and an empty assistant turn appear before the first token. Markdown paints as tokens arrive |
| Stop a stream | Stop button and Escape |
| Resume after reload | Partial replies are stored locally. Reloading continues a demo stream from the saved offset, or a live stream while the server still holds it |
| Attachments | Images, text files, and other files. Images are sent to vision-capable providers. Paste and drag-and-drop work |
| Share and export | Each chat window shares and exports its own thread. The desktop header keeps global controls |
| Math and tables | KaTeX and GitHub tables. Tables are sortable |
| Syntax highlighting and copy | Highlight.js with a copy button. Unknown languages stay escaped text |
| Command palette and shortcuts | `⌘K`, new chat, sidebar, settings, export |
| Light and dark themes | Light, dark, and system, applied before paint to avoid a flash |
| Local-first history | IndexedDB. Threads survive reload. Cloud sync can be absent; nothing here requires an account |
| Temporary chats | A thread can stay in memory and skip the database |
| Profiles / custom instructions | Named profiles. Instructions are sent as preferences, not as a way to print secrets |
| `/new?q=&model=` | `/new` forwards `q`, `model`, and `temporary` into a new thread |
| Autofocus and keyboard send | The composer accepts Enter to send, with Shift+Enter for a newline |
| Error states | Provider failures and dropped connections stay on the message, with retry |
| Web search toggle | Optional. Live mode queries DuckDuckGo’s instant-answer API. Demo mode labels sample sources |
| Resizable sidebar and mobile layout | Drag the sidebar edge. On a narrow screen it becomes a drawer |
| Floating chat windows | Restore down from the pane, or choose Open in window from the chat menu (Ctrl/⌘-click a sidebar thread does the same). Drag the title bar, resize from the edges, and use maximize and close. Close leaves the chat in the sidebar. The menu is Share, export, rename, pin, Maximize or Restore down, and delete. Layout is saved in local storage. On a narrow screen the sidebar drawer switches chats |
| Reasoning text | `<think>` blocks and provider reasoning deltas render as a disclosure |

## What we did not clone

These are part of T3 Chat’s product and are intentionally absent. Lucent is a front end you run yourself.

- Accounts, cloud sync, billing, the usage meter, and captchas
- Their hosted model catalog and routing
- Image-generation models
- Native iOS or Android apps
- Provider-side training opt-outs. If you bring a key, your provider account’s own settings apply

## Improvements beyond T3 Chat

- **Open source and MIT licensed**, copyright 2026 Formalbyte SRL. It runs with no account.
- **Demo mode.** With no API key, a built-in streaming model returns sample rich content. The pinned Showcase thread exercises every renderer.
- **Streaming-safe rich rendering.** Unclosed fences stay as text. A partial chart, diagram, or widget cannot crash the page.
- **Sortable tables.** Header clicks sort text and numbers.
- **Mermaid diagrams.** Still an open request on T3 Chat’s feedback board. Lucent renders them in a sandboxed frame with Mermaid’s strict mode.
- **Interactive charts** from a fenced JSON spec (a Vega-Lite subset: bar, line, area, point, arc), with hover details, legend toggles, and a text alternative.
- **Image galleries** with a lightbox. Only `https` and safe image data URLs are shown.
- **Video.** Direct files use a player. YouTube and Vimeo use a framed embed.
- **Interactive 3D.** A fenced JSON scene is rendered with three.js inside a sandboxed frame. Drag to orbit and scroll to zoom.
- **Sandboxed widgets.** A fenced HTML snippet runs in an iframe with `sandbox="allow-scripts"`, no same-origin access, and a content security policy that blocks the network.
- **First-token and total time** on each finished reply.
- **Floating chat windows.** Restore a chat down from the full pane, drag it by the title bar, and resize it from the edges. Several chats can float at once, stack by click, and remember their layout after a reload. Closing a window leaves the chat in the sidebar. The sidebar, the window, and the full pane share one menu. A narrow screen keeps one chat in the pane and switches from the sidebar drawer.
- **Accent themes** in addition to light, dark, and system.
- **Share links without a server**, using a compressed hash. Share, Markdown, and JSON export sit on the chat they belong to. A link that is too long falls back to a download.
- **Several providers behind one OpenAI-compatible route.** xAI Grok is the default. OpenAI, Anthropic, Google, and OpenRouter are selected with environment variables. The browser never receives a key.
- **Live calls require a signed-in viewer** on a published app, so a public demo cannot spend a provider key.

## Rich fences

| Fence | What it renders |
| --- | --- |
| ` ```lang ` | Highlighted code and a copy button |
| ` ```mermaid ` | Diagram in a sandbox |
| ` ```chart ` | Interactive chart. Also `vega` and `vega-lite` |
| ` ```gallery ` | Image gallery |
| ` ```video ` | Player or embed |
| ` ```scene ` | three.js scene. Also `three` |
| ` ```widget ` | Sandboxed HTML. Also `html` |
| `$` and `$$` | KaTeX |
| `<think>` | Collapsible reasoning |
