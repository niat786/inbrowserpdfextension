# InBrowserPDF Quick-Bridge (Chrome extension)

Finds PDFs on the current page and opens them in InBrowserPDF's local tools. The file goes from the page to the tool inside the browser — no server, no upload.

Plan: `docs/superpowers/plans/2026-11-29-inbrowserpdf-extension.md`.

## Test it against the local site

1. Start the site from the repo root:
   ```sh
   npm run dev        # http://localhost:5173
   ```
2. In Chrome open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick this `extension/` folder.
   The ID must be `kajeihfmiipnnegkbbafgkhgjjccnmkd` (fixed by the `key` in `manifest.json`). The site only accepts files from the IDs in `src/lib/extension-bridge.ts`.
3. Open the extension's options (gear in the popup) and set **Open tools on** to **Local dev (port 5173)**.
4. Open any page with PDF links (for example a page on the same site that links to `.pdf` files), click the toolbar icon, pick a PDF, and choose an action.
   The tool page opens with the file already loaded.

Right-click a PDF link (or a PDF page) for **Open in InBrowserPDF**. It can be turned off in options.

After changing extension code, click the reload icon on the card in `chrome://extensions`. After changing site code, Vite reloads the page on its own.

## Local files (`file://`)

PDFs opened from your computer (for example `file:///Users/you/Desktop/report.pdf`) work too, once you allow it:
`chrome://extensions` → InBrowserPDF → **Details** → turn on **Allow access to file URLs**. The popup shows a button for this when it's off.
Local files are read with `XMLHttpRequest` in the offscreen document (`fetch()` can't read `file:` URLs) and handed over the same way. A folder listing opened in Chrome (`file:///Users/you/Desktop/`) is scanned for its PDFs as well.

## How it works

| Part | Job |
| --- | --- |
| `popup/` | On click, injects `shared/scan.js` into the tab (via `activeTab` + `scripting`), lists PDFs, suggests actions, and has the All tools launcher. |
| `service-worker.js` | Routes popup requests, creates the offscreen document, opens the tool tab. Never holds file bytes. |
| `offscreen/` | Fetches the chosen PDFs with the page's cookies, keeps them in memory under a one-time token (60 s), and streams them to the site when it claims the token. |
| Site: `src/lib/extension-bridge.ts` + `Dropzone.svelte` | On `?source=extension#t=…`, connects with `chrome.runtime.connect`, claims the token, rebuilds the `File`s, and passes them to the first dropzone. |

Permissions: `activeTab`, `scripting`, `storage`, `offscreen`, `contextMenus`. No host permissions.

## Known limits

- PDFs on another site than the current tab show **Other site** with an **Open** button: open the PDF, then click the icon again on that tab.
- Chrome's built-in PDF viewer may refuse the scan script; the tab's own URL is still offered when it ends in `.pdf`.
- `localhost` entries and the manifest `key` are for testing; `npm run build:store` removes them.

## Tests

```sh
npm test            # from extension/ (Node 22+)
```

## Store build

```sh
npm run build:store   # writes dist/inbrowserpdf-extension-<version>.zip
```

Listing text, permission reasons and the upload checklist are in `CHROMEWEBSTORE.md`; the privacy-policy section is in `PRIVACY.md`.
# inbrowserpdfextension
