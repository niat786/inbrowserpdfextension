# InBrowserPDF Chrome Extension: open any PDF in private browser tools, with no upload

![InBrowserPDF: Open any PDF. Upload nothing. Private PDF tools for every page.](screenshots/InBrowserPDF-Marquee-Promo-1400x560.png)

**InBrowserPDF Chrome Extension** is a free Chrome extension that finds the PDFs on the page you're viewing and opens the one you choose in an [InBrowserPDF](https://inbrowserpdf.app/) tool, already loaded, so you can compress, edit, sign, split, merge or convert it. The file goes from your browser tab to the tool inside your browser. It is never uploaded to a server.

- **Install:** [InBrowserPDF on the Chrome Web Store](https://chromewebstore.google.com/detail/inbrowserpdf-chrome-exten/blpojkblhjdojbilchfkchglkbgjgkdo)
- **Learn more:** [inbrowserpdf.app/chrome-extension](https://inbrowserpdf.app/chrome-extension/)
- **Privacy policy:** [inbrowserpdf.app/privacy-policy](https://inbrowserpdf.app/privacy-policy/#chrome-extension)

## Features

- **Finds every PDF on a page:** PDF links, embedded PDF viewers, and the PDF open in the current tab.
- **Suggests the right tool:** Edit, Compress (first for files over 5 MB), Split, Sign or Fill form (first for names like "invoice" or "form"), and Convert to Word.
- **Opens the file already loaded:** the InBrowserPDF tool opens in a new tab with your PDF in it. No download, no drag and drop.
- **Merges or compresses several PDFs at once:** tick PDFs from the same website and choose Merge or Bulk compress.
- **Right-click menu:** "Open in InBrowserPDF" on PDF links and PDF pages. You can turn it off in Settings.
- **Works with PDFs on your computer:** open a PDF in Chrome (`file://`) and click the extension, after allowing file access once.
- **All 39 tools in your toolbar:** browse InBrowserPDF tools by category, or search by name or file type.
- **Light and dark themes,** pinned tools, and keyboard navigation.

## Screenshots

![The extension popup listing eight PDFs found on a web page, each with an Open button.](screenshots/InBrowserPDF-Chrome-Store-1280x800.png)
*Every PDF on the page, found: click the toolbar icon to list PDF links, embedded PDFs and the open PDF.*

![The InBrowserPDF Rotate PDF tool open with the handed-over PDF already loaded.](screenshots/InBrowserPDF-Chrome-Store-05-1280x800.png)
*Opens in the tool, never uploaded: the PDF arrives in the InBrowserPDF tool, ready to work on.*

![A right-click menu on a PDF link with the item Open in InBrowserPDF.](screenshots/InBrowserPDF-Chrome-Store-04-1280x800.png)
*Right-click a PDF link to send it straight to Compress, Edit or Sign.*

![A PDF opened from the computer in Chrome, with the extension popup suggesting tools for it.](screenshots/InBrowserPDF-Chrome-Store-06-1280x800.png)
*Works on PDFs saved on your computer.*

![The All tools tab with pinned tools, recent tools and tools grouped by category.](screenshots/InBrowserPDF-Chrome-Store-02-1280x800.png)
*39 PDF tools in your toolbar, by category or by search.*

## How to use it

1. **Install** the extension from the [Chrome Web Store](https://chromewebstore.google.com/detail/inbrowserpdf-chrome-exten/blpojkblhjdojbilchfkchglkbgjgkdo) and pin it from Chrome's extensions menu.
2. **Click the icon** on any page with PDFs. The popup lists them, with file sizes when the website provides them.
3. **Tick a PDF** and choose a suggested action, or tick several and choose Merge.
4. **Finish in InBrowserPDF:** the tool opens in a new tab with your file loaded. Process it and download the result.

## Privacy

- **No upload.** The extension downloads the PDF you choose inside your browser, keeps it in memory for at most 60 seconds, and passes it to the InBrowserPDF tab in the same browser over Chrome's extension messaging. It deletes its copy as soon as the tool has it.
- **No access until you click.** It installs with no access to your websites, and reads a page only after you click its icon or one of its menu items.
- **No tracking.** No analytics, no advertising, no account. It stores only its settings, on your device.

### Permissions

| Permission | Why it's needed |
| --- | --- |
| `activeTab` | Access to the current tab, only after you click the extension. |
| `scripting` | A short, read-only scan of that tab for PDF links and embedded PDFs. |
| `contextMenus` | The "Open in InBrowserPDF" item on PDF links and PDF pages. |
| `offscreen` | Holds the PDF you chose in memory until the InBrowserPDF tab receives it. |
| `storage` | Your settings (theme, pinned tools, right-click menu on or off), kept on this device. |

No host permissions are requested.

## Requirements and limits

- Google Chrome 123 or later on Windows, macOS, Linux or ChromeOS.
- Up to 100 MB of PDFs per handoff, the same limit as InBrowserPDF's tools.
- PDFs hosted on a different website than the page you're on are marked **Other site**. Open one in its own tab, then click the extension there. (Chrome only lets an extension read the site you clicked it on.)
- PDFs on your computer need **Allow access to file URLs** turned on for InBrowserPDF at `chrome://extensions`. The extension shows a button for this.
- Links that need a sign-in you don't have, or that only work once, may not open. Download the PDF and drop it into the tool instead.

## FAQ

**Is the InBrowserPDF Chrome extension free?**
Yes. The extension and the InBrowserPDF tools it opens are free, with no account.

**Does it upload my PDFs?**
No. The PDF passes from the extension to the InBrowserPDF tab inside your browser, and the tools process it on your device with WebAssembly.

**Can I open a PDF saved on my computer?**
Yes. Turn on "Allow access to file URLs" for InBrowserPDF at `chrome://extensions`, open the PDF in Chrome, then click the extension.

**Why is a PDF marked "Other site"?**
It's hosted on a different website than the page you're on. Use its Open button, then click the extension on the new tab.

**Can I turn off the right-click menu?**
Yes. Open the extension's Menu, choose Settings, and switch off Right-click menu.

**What data does it collect?**
It reads the PDF links on a page you click it on and the PDF you choose, only to hand that PDF to InBrowserPDF in your browser. Nothing is sent to InBrowserPDF or anyone else.

## For developers

The extension is plain Manifest V3: HTML, CSS and JavaScript, with no framework and no build step.

| Part | Job |
| --- | --- |
| `popup/` | Injects `shared/scan.js` into the tab after a click, lists PDFs, suggests actions, and holds the All tools launcher. |
| `service-worker.js` | Routes popup and menu requests, creates the offscreen document and opens the tool tab. Never holds file bytes. |
| `offscreen/` | Fetches the chosen PDFs (local files with `XMLHttpRequest`), keeps them under a one-time token for 60 seconds, and streams them to the InBrowserPDF tab that claims the token. |
| `options/` | Settings page. |
| `shared/` | Page scan, suggestions, settings, tool list helpers and theme. |
| `tools/tools.json` | The 39 InBrowserPDF tools with names, categories and search synonyms. |

**Load it unpacked:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose this folder. The `key` in `manifest.json` fixes the development ID at `kajeihfmiipnnegkbbafgkhgjjccnmkd`; inbrowserpdf.app accepts files only from that ID and the Chrome Web Store ID. To test against a local copy of the site, set **Open tools on** in Settings to a local address.

**Tests** (Node 22 or later):

```sh
npm test
```

**Chrome Web Store build:**

```sh
npm run build:store   # writes dist/inbrowserpdf-extension-<version>.zip
```

The build removes the development `key` and localhost entries, and stops if a permission or host access is added. Store listing text is in `CHROMEWEBSTORE.md` and the privacy-policy text in `PRIVACY.md`.

## Links

- Website: [inbrowserpdf.app](https://inbrowserpdf.app/)
- Extension page: [inbrowserpdf.app/chrome-extension](https://inbrowserpdf.app/chrome-extension/)
- Chrome Web Store: [InBrowserPDF Chrome Extension](https://chromewebstore.google.com/detail/inbrowserpdf-chrome-exten/blpojkblhjdojbilchfkchglkbgjgkdo)
- How the privacy works: [inbrowserpdf.app/privacy-first](https://inbrowserpdf.app/privacy-first/)
- Support: [support@inbrowserpdf.app](mailto:support@inbrowserpdf.app)
