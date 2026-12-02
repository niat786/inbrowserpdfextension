# InBrowserPDF Quick-Bridge milestones

> **For agentic workers:** Do not implement the whole extension from this file. When a milestone starts, write that milestone's task plan and build only that milestone. Steps below use checkbox syntax for tracking.

**Goal:** A lightweight Manifest V3 extension that finds PDFs in the active tab (links, embedded viewers, the tab itself, local files), suggests the 3–5 most useful actions, and hands the file to the right tool on https://inbrowserpdf.app/ in one click. Files never touch a server.

**Architecture:** The extension finds and fetches PDFs; it does no PDF processing and bundles no WASM. The site's Rust WASM tools do the work. Bytes move from the extension's offscreen document to the site tab over a `chrome.runtime` port (`externally_connectable`), as base64 chunks. The site claims them with a one-time token from the URL hash.

**Where it lives:** `inbrowserpdfsite/extension/` (this folder). Site side: `src/lib/extension-bridge.ts` and `src/lib/components/Dropzone.svelte`.

**Tech Stack:** Manifest V3, plain HTML/CSS/JS, `chrome.scripting`, `chrome.contextMenus`, `chrome.offscreen`, `chrome.storage.local`. No framework, no web fonts, no analytics.

**Spec:** `docs/spec/inbrowserpdf-extension-overview.md`. Replaces the earlier offline-WASM plan (in git history).

## Status — 2026-11-29

| Milestone | Status |
| --- | --- |
| 0. Spikes | Done by building: handoff, same-origin fetch and PDF-viewer tabs work in manual testing |
| 1. Popup and page scan | Done |
| 2. Smart suggestions | Done |
| 3. One-file handoff | Done; site change deployed |
| Local files (`file://`) | Done (added, not in the original plan) |
| 4. Several PDFs | Done: Merge and Bulk compress (`batch-pdf`). Per-file progress not built |
| 5. Context menu | Done (PDF links only, on/off switch), needs manual test |
| 6. Icon indicator and floating pill | Not started (post-launch) |
| 7. Chrome Web Store | Prepared: `CHROMEWEBSTORE.md`, `PRIVACY.md`, `npm run build:store`. Screenshots, privacy-page update and upload left |

## Global constraints

- Files never leave the device. The only network requests are: fetching a PDF the user chose, a `HEAD` on same-origin PDFs after the user opened the popup, and opening an inbrowserpdf.app tab.
- Store permissions: `activeTab`, `scripting`, `contextMenus`, `offscreen`, `storage`. No host permissions, no `<all_urls>`, no install warning. `build-store.mjs` fails if this changes.
- No content script runs on page load. The scan is injected with `chrome.scripting.executeScript` only after the user clicks the icon.
- The service worker routes clicks and menus and never holds file bytes. Context menus are created in `runtime.onInstalled` after `removeAll()`.
- File bytes live only in the offscreen document's memory and are dropped after handoff or 60 seconds. Nothing is written to disk.
- The handoff token is in the URL hash, single-use, and expires. The site clears it from the address bar.
- The offscreen document accepts ports only from `ALLOWED_ORIGINS`; the site accepts files only from `EXTENSION_IDS`.
- Localhost origins, the manifest `key` and the "Local dev" site option exist only for testing; `npm run build:store` strips them.

## Known limits (designed around, not bugs)

1. **Cross-origin PDFs.** `activeTab` covers the current tab's site only. The popup marks other-site PDFs "Other site" with an Open button; the context menu opens such a link in a new tab and flags the icon.
2. **No count before the click.** Would need host access on all sites (Milestone 6 uses an icon change instead).
3. **`HEAD` is best effort.** Missing size = "unknown"; size-based suggestions are skipped. Local files never get a size.
4. **Local files need a user toggle.** "Allow access to file URLs" can't be turned on by the extension; the popup shows a button to the settings page.
5. **Tools with image-only drop zones** (JPG to PDF, Scan to PDF) reject a handed-over PDF with the site's own message. Suggestions never offer them.

## Decisions

1. **No offline processing.** All tools run on inbrowserpdf.app.
2. **Handoff = `externally_connectable` port, not an iframe.** The site sends `frame-src 'none'` and `COEP: require-corp`, which block an extension iframe. A port needs no CSP change. Cost: base64 chunks (about 33% larger) instead of a zero-copy transfer; fine within the 100 MB limit.
3. **One receiver for all 39 tools.** Every tool takes files through `Dropzone.svelte`; the first enabled full-size dropzone claims the handoff.
4. **Fixed dev ID** `kajeihfmiipnnegkbbafgkhgjjccnmkd` via the manifest `key`. The store ID is added to `EXTENSION_IDS` after the first upload.
5. **Local files** are read with `XMLHttpRequest` in the offscreen document (`fetch` can't read `file:`).
6. **Settings stay in the extension** (`chrome.storage.local`, never synced).
7. **Store title:** "InBrowserPDF — Private PDF Tools".

## Milestones 1–3 — done

- [x] Scan on click: links (`.pdf`, PDF query hints, `download` attr), `embed` / `object` / `iframe`, the tab itself; dedupe; cap 200.
- [x] Same-origin `HEAD` for size and type, in the offscreen document.
- [x] Popup: This page / All tools views, Local pill, checkboxes, "Other site" rows with Open.
- [x] Suggestions (`shared/suggest.js`): Edit, Compress (first when > 5 MB), Split, Sign / Fill form (first for form-like names), Convert to Word.
- [x] All tools view = old launcher; choosing a tool with a PDF selected hands it over.
- [x] Offscreen fetch with cookies, `%PDF` check, 100 MB cap, token store with 60 s expiry.
- [x] Site receiver (`extension-bridge.ts` + `Dropzone.svelte`), tests in `tests/extension-bridge.test.ts`. Deployed.
- [x] Options: "Open tools on" (live / local dev / local preview).
- [x] Local `file://` PDFs and folder listings, with the file-access prompt.

## Milestone 4 — Several PDFs

- [x] Tick several PDFs → "Merge N PDFs locally" (`merge-pdf`) or "Bulk compress N PDFs" (`batch-pdf`, default operation is lossless compression).
- [x] Failed files are skipped and named in the popup.
- [ ] Per-file progress in the popup (now one "Getting N PDFs…" line). Optional.

## Milestone 5 — Context menu

- [x] "Open in InBrowserPDF" only on links that look like PDFs (`targetUrlPatterns`: `.pdf` paths and `format/type/ext/output=pdf` queries). Ordinary links get no menu; the popup scan covers unusual PDF links.
- [x] Three tools plus More: Compress, Edit, Sign, More tools… (opens the popup).
- [x] Same menu on the page itself when the tab is a PDF (`documentUrlPatterns`, http(s) and `file:`).
- [x] Options switch "Right-click menu", on by default; the service worker rebuilds or removes the menus when it changes.
- [x] Other-site link → the PDF opens in its own tab with a "1" badge; clicking the icon there shows a note, preselects the PDF and puts the chosen tool first. Other errors show a short "!" badge.
- [ ] Manual test: same-origin link, other-site link, PDF tab, local file, link that isn't a PDF.

## Milestone 6 — Icon indicator and floating pill (after launch)

- [ ] `declarativeContent` switches the icon to a "PDF found" variant on matching pages (needs the `declarativeContent` permission and a second icon set).
- [ ] Opt-in floating button on PDF pages ("Edit or Compress Locally (0 Uploads)") behind an optional host permission requested from options.

## Milestone 7 — Chrome Web Store

- [x] `CHROMEWEBSTORE.md`: title, summary, description, single purpose, permission justifications, privacy-practice answers.
- [x] `PRIVACY.md`: section to add to the site's privacy policy.
- [x] `npm run build:store` → `dist/inbrowserpdf-extension-<version>.zip` without `key` or localhost; fails on new permissions or host access.
- [ ] Add the `PRIVACY.md` section to `/privacy-policy/` and deploy.
- [ ] Screenshots (1280×800): popup with suggestions, tool with file loaded, context menu, local file.
- [ ] Check the dashboard's promo-tile rule.
- [ ] Upload, copy the store ID into `EXTENSION_IDS`, deploy the site, then publish.

## Untested cases

- [ ] PDF behind a login (bank or university portal).
- [ ] 50–100 MB file: transfer time.
- [ ] Chrome's PDF viewer showing extension menu items on the page context.

## Later

8. Keyboard shortcut for the popup (check `chrome://extensions/shortcuts` for conflicts).
9. Omnibox keyword: "pdf compress" opens that tool.
10. Edge port (same code); Firefox port (different messaging).

## Review focus

- No request before the user clicks; no content scripts or host permissions in the manifest.
- File bytes never sit in the service worker and never go through `runtime.sendMessage`.
- Offscreen ports: origin checked against `ALLOWED_ORIGINS`; site: extension ID checked against `EXTENSION_IDS`.
- Tokens in the hash, single-use, 60 s; bytes deleted after handoff or expiry.
- Every suggested or menu slug exists in `tools.json` and loads on the site.
- The store zip contains no `localhost` and no `key`.
