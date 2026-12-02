# Chrome Web Store listing — InBrowserPDF

Everything to paste into the developer dashboard. Build the upload with `npm run build:store` (from `extension/`); it writes `dist/inbrowserpdf-extension-<version>.zip` with the dev `key` and localhost entries removed.

## Store listing

**Name (title):** InBrowserPDF — Private PDF Tools
The manifest `name` stays `InBrowserPDF Chrome Extension`; change it to the store title before the first upload if you want them to match.

**Summary (max 132 characters):**
Find PDFs on any page and open them in free InBrowserPDF tools — compress, edit, sign, merge. Files stay on your device.

**Category:** Productivity (alternative: Tools)

**Language:** English

**Description:**

> InBrowserPDF finds the PDFs on the page you're looking at and opens them in InBrowserPDF's free tools in one click — without uploading them anywhere.
>
> Click the toolbar icon on any page: it lists the PDF links, embedded PDFs, and the PDF you're viewing, with suggestions that fit — compress a large file, sign a form, split a long report, convert to Word, or merge several PDFs from the same page. Right-click a PDF link to open it straight in a tool (you can turn the menu off in options). PDFs opened from your computer work too (turn on "Allow access to file URLs").
>
> How it stays private:
> • The PDF goes from your browser tab to the InBrowserPDF tool inside your browser. No server receives it.
> • InBrowserPDF's tools run on your device with WebAssembly.
> • No account, no tracking, no analytics. The extension collects no data.
> • It only reads a page after you click the icon or a menu item, and it asks for no access to your websites when you install it.
>
> 39 tools: merge, split, compress, rotate, organize, OCR, edit, sign, fill forms, redact, protect, unlock, convert to and from Word, Excel, PowerPoint and images, PDF/A, summaries, and more.

## Privacy practices tab

**Single purpose:**
Find PDF files on the current page and open them in InBrowserPDF's in-browser PDF tools without uploading them.

**Permission justifications:**

| Permission | Justification |
| --- | --- |
| `activeTab` | Lets the extension look at the current tab only after the user clicks the toolbar icon or a context-menu item, so it can find PDFs there and read the one the user chose. |
| `scripting` | Runs a small, read-only script in the current tab after the user clicks the icon, to list PDF links and embedded PDFs. Nothing is injected on page load. |
| `contextMenus` | Adds "Open in InBrowserPDF" to the right-click menu on PDF links and PDF pages. Users can turn it off in options. |
| `offscreen` | Holds the PDF the user chose in memory for up to 60 seconds while the InBrowserPDF tab opens and claims it. The file is then deleted. |
| `storage` | Saves the user's settings on this device: theme, pinned and recent tools. Never synced. |

**Host permissions:** none.

**Remote code:** No, I am not using remote code. All JavaScript is in the package.

**Data usage:** tick only **Website content**. Google counts data handled locally, not just data sent to a server, and the extension reads a page's PDF links (hyperlinks) and the PDF the user chooses. Leave every other type unticked: nothing is sent to us, it keeps no browsing history, and it doesn't read passwords, form input or activity. PDFs are passed only to the InBrowserPDF page in the same browser.

Certify all three: not sold to third parties; not used for purposes unrelated to the single purpose; not used for creditworthiness or lending.

**Privacy policy URL:** `https://inbrowserpdf.app/privacy-policy/` — add the "Chrome extension" section from `PRIVACY.md` to that page before submitting.

## Graphics checklist

- [ ] Icon 128×128 — `icons/icon-128.png` (already in the package).
- [ ] At least one screenshot, 1280×800 or 640×400 (PNG or JPEG). Suggested set:
  1. Popup on a page with several PDFs, suggestions visible.
  2. The site tool opened with the PDF already loaded (the "No upload" pill visible).
  3. Right-click menu on a PDF link.
  4. Popup on a local `file://` PDF.
- [ ] Small promo tile 440×280 — check the dashboard's current rule before making it; make it only if it's required.

## After the first upload

1. Copy the store-assigned extension ID from the dashboard.
2. Add it to `EXTENSION_IDS` in `src/lib/extension-bridge.ts` on the site and deploy, **before** the listing goes public — otherwise the site will refuse files from the store build.
3. Keep the dev ID in that list so unpacked testing still works.
