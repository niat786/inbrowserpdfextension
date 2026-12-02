// Routes popup and menu requests to the offscreen document and opens site tabs.
// Never holds file bytes: the offscreen document fetches and keeps them.
import { ALLOWED_ORIGINS, toolUrl } from "./shared/config.js";
import { nameFromUrl, sameOrigin } from "./shared/scan.js";

const OFFSCREEN_PATH = "offscreen/offscreen.html";
const MENU_ROOT = "inbrowserpdf";
const MENU_TOOLS = [
  { id: "compress-pdf", title: "Compress PDF" },
  { id: "edit-pdf", title: "Edit text & annotate" },
  { id: "sign-pdf", title: "Sign PDF" }
];
// Only links that look like PDFs get the menu; the popup scan covers everything else.
// Chrome matches the path pattern against the path and query.
const PDF_LINK_PATTERNS = [
  "*://*/*.pdf",
  "*://*/*.PDF",
  "*://*/*.pdf?*",
  "*://*/*.PDF?*",
  "*://*/*.pdf#*",
  "*://*/*format=pdf*",
  "*://*/*type=pdf*",
  "*://*/*ext=pdf*",
  "*://*/*output=pdf*",
  "file:///*.pdf",
  "file:///*.PDF"
];
const PDF_PAGE_PATTERNS = ["*://*/*.pdf", "*://*/*.PDF", "*://*/*.pdf?*", "file:///*.pdf", "file:///*.PDF"];
let creating = null;

chrome.runtime.onInstalled.addListener(() => {
  void syncMenus();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "contextMenu" in changes) void syncMenus();
});

async function syncMenus() {
  const { contextMenu } = await chrome.storage.local.get({ contextMenu: true });
  await chrome.contextMenus.removeAll();
  if (contextMenu === false) return;
  const add = (props) =>
    new Promise((resolve) => chrome.contextMenus.create(props, () => resolve(chrome.runtime.lastError)));

  await add({ id: MENU_ROOT, title: "Open in InBrowserPDF", contexts: ["link"], targetUrlPatterns: PDF_LINK_PATTERNS });
  for (const tool of MENU_TOOLS) {
    await add({ id: `link:${tool.id}`, parentId: MENU_ROOT, title: tool.title, contexts: ["link"], targetUrlPatterns: PDF_LINK_PATTERNS });
  }
  await add({ id: "link-sep", parentId: MENU_ROOT, type: "separator", contexts: ["link"], targetUrlPatterns: PDF_LINK_PATTERNS });
  await add({ id: "more", parentId: MENU_ROOT, title: "More tools…", contexts: ["link"], targetUrlPatterns: PDF_LINK_PATTERNS });

  // On the page itself when the tab is a PDF.
  const page = { contexts: ["page"], documentUrlPatterns: PDF_PAGE_PATTERNS };
  await add({ id: `${MENU_ROOT}:page`, title: "Open in InBrowserPDF", ...page });
  for (const tool of MENU_TOOLS) {
    await add({ id: `page:${tool.id}`, parentId: `${MENU_ROOT}:page`, title: tool.title, ...page });
  }
  await add({ id: "page-sep", parentId: `${MENU_ROOT}:page`, type: "separator", ...page });
  await add({ id: "more-page", parentId: `${MENU_ROOT}:page`, title: "More tools…", ...page });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const id = String(info.menuItemId);
  if (id === "more" || id === "more-page") {
    void chrome.action.openPopup().catch(() => flag(tab, "Click the InBrowserPDF icon to see all tools."));
    return;
  }
  const slug = id.startsWith("link:") || id.startsWith("page:") ? id.slice(5) : "";
  if (!slug) return;
  const url = info.linkUrl || info.pageUrl;
  if (url) void handOffFromMenu(slug, url, tab);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== "service-worker") return false;
  handle(message).then(sendResponse, (error) => {
    sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) });
  });
  return true;
});

async function handle(message) {
  if (message.type === "probe") {
    await ensureOffscreen();
    return chrome.runtime.sendMessage({ target: "offscreen", type: "probe", items: message.items });
  }
  if (message.type === "handoff") return handOff(message.origin, message.slug, message.items);
  if (message.type === "open-tool") {
    await chrome.tabs.create({ url: toolUrl(message.origin, message.slug) });
    return { ok: true };
  }
  return { ok: false, error: `Unknown request: ${message.type}` };
}

async function handOff(origin, slug, items) {
  await ensureOffscreen();
  const token = crypto.randomUUID();
  const prepared = await chrome.runtime.sendMessage({ target: "offscreen", type: "prepare", token, items });
  if (!prepared?.ok) return prepared ?? { ok: false, error: "The file could not be prepared." };
  await chrome.tabs.create({ url: toolUrl(origin, slug, token) });
  return prepared;
}

async function handOffFromMenu(slug, url, tab) {
  const { siteOrigin } = await chrome.storage.local.get({ siteOrigin: ALLOWED_ORIGINS[0] });
  const origin = ALLOWED_ORIGINS.includes(siteOrigin) ? siteOrigin : ALLOWED_ORIGINS[0];
  if (/^file:/i.test(url) && !(await chrome.extension.isAllowedFileSchemeAccess())) {
    flag(tab, 'Turn on "Allow access to file URLs" for InBrowserPDF to open local files.');
    return;
  }
  const result = await handOff(origin, slug, [{ url, name: nameFromUrl(url) }]).catch((error) => ({
    ok: false,
    error: error instanceof Error ? error.message : String(error)
  }));
  if (result?.ok) return;
  // activeTab only covers the tab's own site. Open the PDF in its own tab and leave a note
  // that the popup shows when the user clicks the icon there (which grants access to that tab).
  if (tab?.url && !sameOrigin(url, tab.url)) {
    await openWithNote(url, slug, tab);
  } else {
    flag(tab, result?.error ?? "This link could not be opened in InBrowserPDF.");
  }
}

async function openWithNote(url, slug, sourceTab) {
  const created = await chrome.tabs.create({ url, index: (sourceTab?.index ?? 0) + 1 });
  if (!created?.id) return;
  await chrome.storage.session.set({ [`note:${created.id}`]: { slug, url, at: Date.now() } });
  // Tab badges reset on navigation, so set it once the PDF has loaded.
  await waitForLoad(created.id);
  const target = { tabId: created.id };
  await chrome.action.setBadgeBackgroundColor({ color: "#005fb8", ...target });
  await chrome.action.setBadgeText({ text: "1", ...target });
  await chrome.action.setTitle({ title: "InBrowserPDF — click to open this PDF in a tool", ...target });
}

function waitForLoad(tabId) {
  return new Promise((resolve) => {
    const done = () => {
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);
      resolve();
    };
    const listener = (id, change) => {
      if (id === tabId && change.status === "complete") done();
    };
    const timer = setTimeout(done, 15000);
    chrome.tabs.onUpdated.addListener(listener);
  });
}

chrome.tabs.onRemoved.addListener((tabId) => {
  void chrome.storage.session.remove(`note:${tabId}`);
});

// Shows a short problem on the toolbar icon (badge + tooltip). No extra permission needed.
function flag(tab, message) {
  const target = tab?.id ? { tabId: tab.id } : {};
  void chrome.action.setBadgeBackgroundColor({ color: "#c42b1c", ...target });
  void chrome.action.setBadgeText({ text: "!", ...target });
  void chrome.action.setTitle({ title: `InBrowserPDF — ${message}`, ...target });
  setTimeout(() => {
    void chrome.action.setBadgeText({ text: "", ...target });
    void chrome.action.setTitle({ title: "InBrowserPDF", ...target });
  }, 8000);
}

async function ensureOffscreen() {
  const url = chrome.runtime.getURL(OFFSCREEN_PATH);
  const contexts = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"], documentUrls: [url] });
  if (contexts.length) return;
  if (!creating) {
    creating = chrome.offscreen
      .createDocument({
        url: OFFSCREEN_PATH,
        reasons: ["BLOBS"],
        justification: "Hold a PDF the user chose in memory until the InBrowserPDF tab claims it."
      })
      .finally(() => {
        creating = null;
      });
  }
  await creating;
}
