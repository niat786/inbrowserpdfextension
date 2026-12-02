# InBrowserPDF Chrome Extension — Overview, Features & UI

Nov 29, 2026 · @murad

## What InBrowserPDF is

[InBrowserPDF](https://inbrowserpdf.app) is a free, privacy-first PDF toolkit that runs entirely in the browser: files are processed on the user's device and are never uploaded, stored or shared. No sign-up, no trackers, light and dark themes, and a Fluent (WinUI 3) look.

It ships 39 tools in 9 groups:

| Group | Tools |
| --- | --- |
| Organize PDF | Merge, Split, Remove pages, Extract pages, Organize, Scan to PDF |
| Optimize PDF | Compress, Repair, OCR (printed English) |
| Convert to PDF | JPG, Word, PowerPoint, Excel, HTML to PDF |
| Convert from PDF | PDF to JPG, Word, PowerPoint, Excel, PDF/A |
| Edit PDF | Rotate, Page numbers, Watermark, Crop, Edit, Forms |
| PDF security | Unlock, Protect, Sign, Redact, Compare |
| PDF intelligence | AI PDF Summarizer (on-device), PDF to Markdown |
| E-invoices | E-invoice Studio |
| More PDF tools | Inspect, Remove metadata, Text to PDF, Extract images, PDF to text, Batch PDF |

The extension's job is to bring these tools to where PDFs already are — links, downloads, open tabs, upload forms — without breaking the "files never leave your device" promise.

## How it works

Every tool is compiled from Rust to WebAssembly (WASM) and runs inside a dedicated Web Worker, so heavy PDF work runs at near-native speed without freezing the page. There is no conversion server: even Word, PowerPoint and Excel conversion, OCR and the AI summarizer run locally.

A single tool run looks like this:

1. The user drops or selects a file. The browser reads it into memory as an ArrayBuffer — nothing goes over the network.
2. The UI spins up a Web Worker and lazy-loads only the WASM module that tool needs.
3. The file buffer is transferred (zero-copy) to the worker.
4. The Rust/WASM code parses, edits and re-writes the PDF inside the worker's memory.
5. The result buffer is transferred back, wrapped in a Blob URL and downloaded or previewed.
6. Buffers and Blob URLs are released; nothing is written to the server or to persistent storage.

**Why WASM:** it gives a mature, memory-safe PDF engine (Rust) in the browser, is much faster than plain JavaScript for parsing and compression, and works the same in every Chromium browser — which is exactly what lets the extension reuse the same engine offline.

## Goals and principles

The extension must feel invisible until it is needed, then do PDF work in one or two clicks. Five rules decide every feature:

1. **Files never leave the device.** No server, no analytics, no telemetry, no remote code. The extension makes zero network requests of its own.
2. **Zero cost on websites.** No content script runs on page load. Nothing is injected until the user clicks or uses a menu.
3. **Least privilege.** Ship with the smallest permission set; ask for anything more at the moment a feature needs it, and let users revoke it.
4. **Works offline.** The core tools are bundled inside the extension, so they work with no internet.
5. **Same look as the site.** Reuse the Fluent design tokens from the InBrowserPDF UI spec so the popup, side panel and site feel like one product.

## Features

Ship the MVP as a fast launcher plus offline core tools; add the "tools no one built yet" in v1 and later, each behind an opt-in permission.

| Feature | What it does | Priority | Extra permission |
| --- | --- | --- | --- |
| Quick tool launcher | Popup with instant search over all 39 tools, pinned and recent tools | MVP | none |
| Drop-to-process | Drag files onto the popup or side panel and pick a tool | MVP | none |
| Offline core tools | Merge, Split, Compress, Rotate, Organize, Protect/Unlock, Watermark, Page numbers, Remove metadata bundled as WASM | MVP | none |
| Right-click on a PDF link | "Open with InBrowserPDF › Compress / Merge / Summarize…" fetches the file inside the extension, no upload | MVP | contextMenus, host access on click only |
| Right-click on an image | "Image to PDF" or "Add to PDF basket" | MVP | contextMenus |
| PDF basket | Collect PDFs and images from many tabs, then merge or batch-process in one go | MVP | storage (session only) |
| Current page to PDF | Save the open tab as a clean PDF (reader-style or full page), made locally | v1 | activeTab, pageCapture |
| Screenshot / region to PDF | Capture visible area or a selected region into a PDF | v1 | activeTab |
| Open PDFs in InBrowserPDF viewer | Optional: PDFs open in the extension viewer with a toolbar for every tool | v1 | off by default |
| Download assistant | After a PDF finishes downloading, a quiet notification offers Compress / OCR / Summarize | v1 | downloads, notifications (opt-in) |
| Keyboard shortcuts and omnibox | Ctrl+Shift+P opens the launcher; type "pdf merge" in the address bar | v1 | none |
| Upload guard | When you attach a PDF to any site's upload field, offer to strip metadata, redact, compress or password-protect it first | Later | per-site opt-in, scripting |
| Local AI summary of the open PDF | Summarize or chat with the PDF in the current tab, on-device | Later | none (hands the file to the site's on-device summarizer) |
| Compare two tabs | Diff two open PDFs (e.g. contract v1 vs v2) side by side | Later | none |
| Privacy inspector | One-click report: hidden metadata, author names, embedded files, JavaScript, tracking links in a PDF | Later | none |
| Web clipper to PDF notebook | Send selected text and images from any page into a running local PDF | Later | activeTab |

The heavy tools (Office conversion, OCR models, AI) stay on the website: the extension opens them in a tab and hands the file over locally, which keeps the extension small.

## UI and UX

Three surfaces, each with one job: the popup launches, the side panel works, the context menu shortcuts. Everything uses the Fluent tokens from the site's UI spec (4px controls, 8px cards, accent blue, Mica background, light and dark).

**Popup (360 × 520 px) — "find a tool in 2 seconds"**

- Top: logo, a green **Local** pill, settings icon.
- Search box focused on open; matches tool names, file formats and synonyms ("shrink" → Compress).
- Pinned tools row (4 icon tiles, user-editable), then Recent tools.
- Compact drop zone: "Drop PDFs or images here".
- Basket counter when files are collected ("3 files — Merge · Batch").
- Footer trust line: "No upload · Works offline · No tracking".

**Side panel — "do the work without leaving the page"**

- Opens when a tool is chosen; shows breadcrumb, tool emblem, dropzone, page thumbnails, options and one primary action.
- Stays open while the user browses, so they can drag images or PDFs in from the page.
- Progress bar per file; results show Download, Copy to basket, and Open in another tool (chaining, e.g. Merge → Compress → Protect).

**Context menu — one grouped entry, never clutter**

- A single "InBrowserPDF" parent item, shown only on PDF links, images, selections and the page itself.
- Children are the 5–6 most relevant tools for that target, plus "More tools…".

**Making it easy**

1. First run: one welcome screen — what it does, the privacy promise, pin-to-toolbar hint. No account, no tour.
2. Defaults that need no setup; every option has a sensible preset (e.g. Compress = Balanced).
3. Plain-language labels and file-type hints on every tool.
4. Errors say what to do next ("This PDF is password-protected — Unlock it first").
5. Full keyboard support, visible focus rings, `prefers-reduced-motion` and forced-colors support.

**Options page:** theme, pinned tools, context-menu on/off, PDF viewer takeover (off by default), download assistant (off by default), per-site permissions list with Revoke buttons, and "Clear all local data".

## Privacy and performance rules

The extension should add 0 ms to page loads and need no host permissions at install.

| Permission | When requested | Why |
| --- | --- | --- |
| storage | Install | Settings, pinned and recent tools (chrome.storage.local, never synced) |
| contextMenus | Install | Right-click entries |
| sidePanel | Install | Workspace UI |
| activeTab | Install | Access to the current tab only after a user click; no warning shown |
| offscreen | Install | Run WASM workers in the background for menu actions |
| downloads, notifications | Optional, when the user turns on Download assistant | Offer tools on new PDF downloads |
| pageCapture | Optional, first use of Page to PDF | Read the page for local conversion |
| scripting + per-site host access | Optional, per site, for Upload guard | Inject only on sites the user approves |

**Privacy**

- No `<all_urls>` host permission and no always-on content scripts.
- No analytics, error reporting or remote config; no `fetch` to any server except fetching a PDF the user right-clicked.
- All code and WASM bundled in the package (Manifest V3 forbids remote code anyway); CSP `script-src 'self' 'wasm-unsafe-eval'`.
- Files live only in memory; Blob URLs revoked and buffers dropped after each run; the basket uses `chrome.storage.session`, which is cleared when the browser closes.
- A short public privacy policy that matches the Chrome Web Store data disclosure: "collects no data".

**Performance**

- Service worker does nothing on startup except register menus; it sleeps when idle.
- WASM modules split per tool and loaded only when that tool runs; workers terminated after the job.
- Popup opens in under 100 ms: plain HTML/CSS, no framework, no web fonts, tool list as a static JSON index.
- Large files processed with transferable buffers (no copies); page thumbnails rendered lazily.
- Package budget: core under \~8 MB; heavy engines (Office, OCR, AI) stay on the website.

## Architecture and roadmap

A Manifest V3 extension with five parts that share one WASM engine:

| Part | Role |
| --- | --- |
| Service worker | Registers context menus, routes clicks and shortcuts, opens the side panel; holds no files |
| Popup | Search, pinned/recent tools, drop zone, basket |
| Side panel | Full tool workspace (same components as the site) |
| Offscreen document | Hosts Web Workers for menu actions that run without UI (e.g. "Compress this link") |
| Web Workers + Rust WASM | The PDF engine, one lazy-loaded module per tool |

Flow for a right-click action: user clicks "Compress" on a PDF link → service worker gets temporary access via activeTab → file fetched as an ArrayBuffer → handed to a worker in the side panel or offscreen document → result downloaded with `chrome.downloads` or a Blob link.

**Roadmap**

1. **MVP (6–8 weeks):** popup launcher, side panel, offline core tools, context menus, PDF basket, options page, Web Store listing.
2. **v1:** page/screenshot to PDF, optional PDF viewer, download assistant, shortcuts and omnibox, tool chaining.
3. **Later:** upload guard, privacy inspector, compare two tabs, AI summary hand-off, web clipper; Edge and Firefox ports.

**Open questions**

- [ ] Which tools are in the offline bundle vs. hand-off to the site, given the size budget?
- [ ] Should the extension and site share settings (theme, pins), and how without a server?
- [ ] Name in the store: "InBrowserPDF — Private PDF Tools"?

Sources: [inbrowserpdf.app](https://inbrowserpdf.app), InBrowserPDF UI spec (project doc).
