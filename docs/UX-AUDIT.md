# Lucent UX audit

Date: 16 December 2026. The live app was https://lucent-e73b.apps.grok.bot. The audit ran against the local dev server after the owner reported that the page scrolled past the end of the app.

Seven browser sessions covered layout and scrolling (desktop, tablet, mobile, portrait and landscape), the composer, keyboard shortcuts and command palette, streaming and branching, every Showcase renderer including a streamed chart, sidebar search and share/export, and themes, focus, contrast and reduced motion. Follow-up checks remeasured contrast and document scroll after the fixes.

## Overscroll

The document itself was scrolling. On a 390×700 viewport the body `scrollHeight` was 2421px while the viewport was 700px. The shell was already `overflow: hidden`. The extra height came from the chart’s screen-reader table: the table had the `sr-only` class, tables ignore a 1px height, and `position: absolute` let the table’s layout box escape the shell.

The shell is now a fixed viewport:

- `html` uses `overflow: clip` and `overscroll-behavior: none`.
- `body` is `position: fixed`, with its height and top taken from the visual viewport (`--vv-height`, `--vv-offset`), falling back to `100dvh`.
- A client lock writes those variables from `visualViewport` on resize, scroll and orientation change.
- The viewport meta uses `viewport-fit: cover` and `interactive-widget: resizes-content`, so iOS Safari’s dynamic toolbar and keyboard resize the app instead of the document.
- Inputs, text areas and selects are 16px below 768px, so iOS does not zoom the page on focus.
- The app shell is `height: 100%` with `overflow: hidden` and safe-area padding. Only `.thread-scroll`, `.transcript`, `.palette`, `.dialog` and `.model-popover` scroll, and they use `overscroll-behavior: contain`.
- The chart table sits in a `div.sr-only`, and `.sr-only` also uses `clip-path: inset(50%)`. The chart card is `position: relative`.

After the change, body `scrollHeight` matched the viewport at 1280×800 (and earlier checks at 1440×900, 768×1024, 390×844 and 844×390). A physical iPhone was not available; the keyboard path is the visual-viewport lock above.

## Follow-up: horizontal pan after the keyboard

Reported on an iPhone 15 Plus in iOS Safari, about 430×932. After focusing the composer, typing, and dismissing the keyboard, the page could pan sideways a little.

Measured on a 430px-wide phone viewport: the composer textarea computed to `font-size: 15px`. The 16px rule sat above `font: inherit`, and the shorthand reset the size. iOS Safari zooms a focused field below 16px, and that zoom leaves the layout viewport wider than the screen after the keyboard closes, which is the sideways pan. Desktop Chromium and WebKit do not perform that zoom, so their document `scrollWidth` stayed equal to the viewport before the fix; the font size is the defect those engines can confirm. This WebKit build also ignores `interactive-widget` in the viewport meta. That tag is not what widened the page, and it stays so browsers that understand it still resize around the keyboard.

The fix puts the 16px size after the shorthand, caps the document at the visual viewport width, and snaps `scrollX` and a non-zero `visualViewport.offsetLeft` back to zero when the keyboard resizes or scrolls the visual viewport. The composer field no longer grows a focus outline past its box, and it does not scroll sideways on its own. Code blocks, tables, and chart cards still scroll inside themselves. `100vw` is gone, so a mobile drawer cannot widen the layout viewport.

## Findings

Severity is high when the app scrolls as a document, or a keyboard or screen-reader user cannot complete a basic action. Medium is a broken or misleading interaction that has a workaround. Low is polish, or a case that is easy to miss.

| ID | Severity | Area | What happened | Status |
| --- | --- | --- | --- | --- |
| H1 | High | Layout | The page scrolled and rubber-banded past the app. Steps: open Showcase, scroll the trackpad or a touch drag on the top bar or past the thread. The document moved; the thread list and transcript were supposed to be the only scrollers. | Fixed |
| H2 | High | Focus | Search and the composer used `outline: none` and had no focus ring. Steps: Tab to the search field or click the composer. | Fixed. Both containers use a 2px accent ring on `:focus-within`. |
| H3 | High | Focus | Skip to composer set `#composer` on a non-focusable div, so focus landed on `body`. Steps: Tab once, activate the skip link. | Fixed. The link targets `#composer-input` and focuses that textarea. |
| H4 | High | Dialogs | Settings opened without moving focus and did not trap Tab. Escape left focus on `body`. Steps: open Settings, press Tab, then Escape. | Fixed. Dialogs move focus inside, wrap Tab, close on Escape, and restore the previous control. |
| M1 | Medium | Mobile | With the drawer open, focus stayed on Toggle sidebar and Tab walked the dimmed page. Escape and the backdrop did close it. | Fixed. The main pane is `inert` while the drawer is open, and the drawer search field takes focus. |
| M2 | Medium | Focus | The model picker and Settings did not return focus to the control that opened them. | Fixed, with the dialog focus restore and a picker trigger ref. |
| M3 | Medium | Contrast | Light placeholders were about 1.95:1 and 3.32:1. `--muted` `#78716c` on `#f4f3ef` was 4.32:1, so PINNED and timings failed. Dark placeholders were faded to about 2.7:1. Dark indigo eyebrows and links were about 3.1:1. Amber and ocean buttons with white text were 3.19:1 and 4.10:1. | Fixed. Light muted is `#44403c` (9.25:1 on the page, 10.04:1 on cards). Placeholders use that color at full opacity. Accent-colored text uses a mixed `--accent-text` that measured 6.14:1 or better on every accent in light and dark. Ocean buttons use `#0369a1` (5.93:1 with white). Amber buttons use `#1c1917` on `#d97706` (5.49:1). |
| M4 | Medium | Layout | Showcase painted at the top, then jumped to the bottom once the sample banner appeared. | Fixed. The transcript sticks to the bottom in a layout effect, before paint. |
| M5 | Medium | 3D | The scene iframe called `preventDefault` on every wheel, so the transcript could not scroll while the pointer was over the canvas. Landscape left about 164px of transcript against a 380px scene. The spin also ignored reduced motion. | Fixed. The wheel zooms only after a pointer press inside the scene, or with Ctrl/⌘. Reduced motion stops the spin. |
| M6 | Medium | Mobile | The Sample data chip wrapped onto two lines and the title truncated to about 120px. | Fixed. The chip does not wrap. |
| M7 | Medium | Palette | There was no touch control for the command palette. The search badge only filtered threads. | Fixed. The badge is a button labeled Open command palette. |
| M8 | Medium | Threads | Delete and Backspace on a focused row deleted the thread immediately. The menu path already asked for confirmation. | Fixed. The keys open the confirm menu. Shift-click still deletes immediately; that matches the t3.chat behavior in FEATURES.md. |
| M9 | Medium | Share | The share dialog ignored Escape. | Fixed. |
| M10 | Medium | Share | The share dialog stretched to the overlay height, with a large empty area. | Fixed. The overlay aligns to the top. A short thread’s dialog measured under 360px tall. |
| M11 | Medium | Share | Open Lucent sat only at the bottom of a long shared page. | Fixed. The same link is at the top. |
| M12 | Medium | Threads | Pin or Unpin left the row menu open over the next row. | Fixed. The menu closes. |
| L1 | Low | Streaming | The caret blinked to opacity 0 during the gap before the first token, so the bubble looked empty. | Fixed. An empty streaming reply says “Writing…”, and the caret stays visible for most of its cycle. |
| L2 | Low | Shortcuts | Shortcut hints used ⌘ on Linux. | Fixed. Hints start as Ctrl and switch to ⌘ on Apple devices. |
| L3 | Low | Model picker | The Favorites heading showed when the search excluded every favorite. | Fixed. |
| L4 | Low | Composer | New chat did not focus the composer. | Fixed. An empty thread focuses it. |
| L5 | Low | Touch | Several targets were about 32–36px. | Fixed. Icon, send and favorite controls are 40px on small screens. |
| L6 | Low | Settings | The checkbox sat centered above its label, and the checkbox and range used the native blue. Theme chips were lowercase. The theme button’s name was only the current mode. | Fixed. The checkbox is a row, controls use the accent, chips are Light / Dark / System, and the button name is “Theme: {mode}. Activate to change it.” |
| L7 | Low | Widgets | The widget iframe stayed white in dark mode. | Fixed. The sandbox body is transparent and the frame uses the card color. |
| L8 | Low | Names | Two controls were both named New chat. | Fixed. The icon is “Start a new chat”. |
| L9 | Low | Landscape | The sample banner plus the composer left the transcript about 164px tall at 844×390. | Fixed. The banner hides when the viewport is under 520px tall. The top bar still says Sample data. |
| L10 | Low | Buttons | New chat and Send had no hover change. | Fixed. They brighten on hover. |
| L11 | Low | Share | Sharing a thread with no messages said it was too long for a link. | Fixed. That case asks you to send a message first. A thread that is actually too long still says to export Markdown. |

## Left open

| ID | Severity | What is left | Why |
| --- | --- | --- | --- |
| O1 | Low | Stopping a reply before the first token can leave an empty bubble marked Stopped. | The branch controls still work. The “Writing…” line is only there while the reply is streaming. |
| O2 | Low | The video element adds several tab stops from the native controls. | Replacing those controls would drop playback, captions and the platform UI. |
| O3 | Low | One timing line did not match a manual stopwatch. | Not reproduced reliably. |
| O4 | Low | One headless run showed a black 3D canvas. A later run rendered the cube, sphere, cone and torus, and drag-orbit worked. | Treated as a WebGL startup miss in that session, not a product bug. |
| O5 | Note | iOS Safari’s keyboard and dynamic toolbar were not run on a device. | The lock follows `visualViewport` and `interactive-widget=resizes-content`. Desktop Chrome at phone and landscape sizes no longer scrolls the document. |

These were checked and left as they are:

- Demo replies for a short prompt can finish in a fraction of a second, before a click on Stop. Stop and Escape do stop a longer reply. The demo delay was not increased.
- Shift-click on a thread deletes it immediately.
- The app opens on Showcase so the sample renderers are visible.
- While a chart is still streaming, the unfinished fence is a code block. It becomes a chart when the fence closes. That is the streaming-safe path.
- The Next.js dev badge can cover the sidebar footer in `next dev`. The published app does not include it.
- The rate limiter was not changed.

## What the sessions already passed

Palette arrow keys, Enter, Escape, and Ctrl+K from the textarea. Ctrl+B, Ctrl+Comma, and Ctrl+Shift+E (the Showcase export was 7074 bytes). Model search and favorites. Attachments. Search pressed state. Share of a thread that fits in a link. Rename, pin, and confirm-delete from the menu. The mobile drawer search.

Showcase: numeric table sort, code copy, two KaTeX nodes, Mermaid in a script sandbox, chart hover and legend toggle, gallery lightbox and Escape, video controls, the 3D canvas, and the widget counter without changing the parent title. A streamed “plot a chart of weekly focus” rendered a bar chart with no leftover fence and no console errors.

## Counts

| Severity | Found | Fixed | Open |
| --- | ---: | ---: | ---: |
| High | 4 | 4 | 0 |
| Medium | 12 | 12 | 0 |
| Low | 15 | 11 | 4 |
| Total | 31 | 27 | 4 |

O5 is a device gap, not a fifth open defect. The four open lows are O1–O4.
