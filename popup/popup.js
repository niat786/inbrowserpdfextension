import { formatFileSize, middleTruncate } from "../shared/files.js";
import { SITE_ORIGINS } from "../shared/config.js";
import { isFileUrl, nameFromUrl, sameOrigin, scanPage } from "../shared/scan.js";
import { filterTools } from "../shared/search.js";
import { groupFor, groupTools, iconSvg } from "../shared/groups.js";
import { applyTheme, loadSettings, saveSettings, watchSettings } from "../shared/settings.js";
import { suggestActions } from "../shared/suggest.js";

const $ = (id) => document.getElementById(id);
const welcome = $("welcome");
const launcher = $("launcher");
const pageView = $("page-view");
const toolsView = $("tools-view");
const tabPage = $("tab-page");
const tabTools = $("tab-tools");
const pageStatus = $("page-status");
const pageNote = $("page-note");
const remoteHint = $("remote-hint");
const menu = $("menu");
const pdfList = $("pdf-list");
const actionsSection = $("actions-section");
const actions = $("actions");
const handoffStatus = $("handoff-status");
const searchForm = $("search-form");
const searchInput = $("tool-search");
const searchStatus = $("search-status");
const toolsHint = $("tools-hint");
const browse = $("browse");
const groupsEl = $("groups");
const recentSection = $("recent-section");
const resultsSection = $("results-section");
const results = $("results");
const pins = $("pins");
const recent = $("recent");

let tools = [];
let settings = await loadSettings();
let pdfs = []; // { url, name, source, size, local }
let busy = false;
let preferredSlug = "";
let statusTimer = 0;

applyTheme(settings.theme);
showWelcome(settings.welcomeSeen);

$("welcome-continue").addEventListener("click", async () => {
  settings = await saveSettings({ welcomeSeen: true });
  showWelcome(true);
});
menu.addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  menu.hidePopover();
  if (action === "settings") void chrome.runtime.openOptionsPage();
  if (action === "site") void chrome.tabs.create({ url: `${settings.siteOrigin}/` });
  if (action === "privacy") void chrome.tabs.create({ url: `${SITE_ORIGINS[0].origin}/privacy-first/` });
});
menu.addEventListener("toggle", (event) => {
  $("menu-button").setAttribute("aria-expanded", String(event.newState === "open"));
  if (event.newState === "open") menu.querySelector("button")?.focus();
});
menu.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  const items = [...menu.querySelectorAll("button")];
  const index = items.indexOf(document.activeElement);
  const next = (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  items[next].focus();
});
tabPage.addEventListener("click", () => showView("page"));
tabTools.addEventListener("click", () => showView("tools"));

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  results.querySelector("button")?.click();
});
searchInput.addEventListener("input", renderSearch);

watchSettings(async () => {
  settings = await loadSettings();
  applyTheme(settings.theme);
  renderBrowse();
  renderSearch();
});

try {
  tools = await (await fetch(chrome.runtime.getURL("tools/tools.json"))).json();
  renderBrowse();
  renderSearch();
} catch (error) {
  console.error(error);
  searchStatus.textContent = "The tool list could not be loaded.";
}

await scanActiveTab();

// ---------- views ----------

function showWelcome(seen) {
  welcome.hidden = seen;
  launcher.hidden = !seen;
}

function showView(view) {
  const page = view === "page";
  pageView.hidden = !page;
  toolsView.hidden = page;
  tabPage.setAttribute("aria-selected", String(page));
  tabTools.setAttribute("aria-selected", String(!page));
  if (!page) {
    renderToolsHint();
    searchInput.focus();
  }
}

// ---------- scan ----------

async function scanActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !/^(https?|file):/.test(tab.url)) {
    pageStatus.textContent = "This page can't be scanned. Open a website with PDFs, or use All tools.";
    return;
  }
  if (isFileUrl(tab.url) && !(await chrome.extension.isAllowedFileSchemeAccess())) {
    showFileAccessHelp();
    return;
  }

  const note = await takeNote(tab);
  let found = [];
  try {
    const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: scanPage });
    found = injection?.result?.items ?? [];
  } catch (error) {
    // Chrome's own PDF viewer and some protected pages refuse injection.
    console.info("Scan was not injected:", error?.message);
  }
  if (!found.some((item) => item.url === stripHash(tab.url)) && /\.pdf($|[?#])/i.test(tab.url)) {
    found.unshift({ url: stripHash(tab.url), source: "tab", label: tab.title });
  }

  pdfs = found.map((item) => ({
    url: item.url,
    source: item.source,
    name: nameFromUrl(item.url, item.label ? `${item.label}.pdf` : "document.pdf"),
    size: null,
    local: sameOrigin(item.url, tab.url),
    selected: false
  }));

  const local = pdfs.filter((pdf) => pdf.local);
  if (local.length === 1) local[0].selected = true;
  if (note) {
    const fromTab = pdfs.find((pdf) => pdf.source === "tab");
    if (fromTab) {
      pdfs.forEach((pdf) => (pdf.selected = pdf === fromTab));
      preferredSlug = note.slug;
    }
  }
  renderList();
  if (!local.length) return;

  try {
    const probe = await send({ type: "probe", items: local.slice(0, 40).map(({ url }) => ({ url })) });
    for (const result of probe?.results ?? []) {
      const pdf = pdfs.find((item) => item.url === result.url);
      if (!pdf || !result.ok) continue;
      pdf.size = result.size;
      if (result.type && result.type !== "application/pdf" && result.type !== "application/octet-stream" && pdf.source !== "tab") {
        pdf.notPdf = true;
        pdf.selected = false;
      }
    }
    pdfs = pdfs.filter((pdf) => !pdf.notPdf);
    renderList();
  } catch (error) {
    console.info("Size check skipped:", error?.message);
  }
}

function renderList() {
  pdfList.replaceChildren();
  const count = pdfs.length;
  pageStatus.textContent = count
    ? `${count} ${count === 1 ? "PDF" : "PDFs"} found on this page`
    : "No PDFs found on this page. Use All tools to open a tool and drop a file.";
  remoteHint.hidden = !pdfs.some((pdf) => !pdf.local);

  // Pickable PDFs first, other-site ones after.
  const ordered = [...pdfs.filter((pdf) => pdf.local), ...pdfs.filter((pdf) => !pdf.local)];
  for (const pdf of ordered) {
    const item = document.createElement("li");
    const meta = document.createElement("span");
    meta.className = "meta";
    meta.append(labelFor(pdf));
    if (pdf.size) meta.append(` · ${formatFileSize(pdf.size)}`);

    if (pdf.local) {
      const row = document.createElement("label");
      row.className = "pdf-row";
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = pdf.selected;
      box.addEventListener("change", () => {
        pdf.selected = box.checked;
        renderActions();
      });
      row.append(box, fileIcon(), textBlock(pdf.name, meta));
      item.append(row);
    } else {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = "Other site";
      meta.prepend(chip);
      const row = document.createElement("div");
      row.className = "pdf-row remote";
      const open = document.createElement("button");
      open.type = "button";
      open.className = "open-link";
      open.textContent = "Open";
      open.setAttribute("aria-label", `Open ${pdf.name} in a new tab`);
      open.addEventListener("click", () => chrome.tabs.create({ url: pdf.url }));
      row.append(fileIcon(), textBlock(pdf.name, meta), open);
      item.append(row);
    }
    pdfList.append(item);
  }
  renderActions();
}

function fileIcon() {
  const icon = document.createElement("span");
  icon.className = "file-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "PDF";
  return icon;
}

function renderActions() {
  const selected = pdfs.filter((pdf) => pdf.selected);
  const suggestions = suggestActions(selected);
  if (preferredSlug && selected.length === 1) {
    const index = suggestions.findIndex((action) => action.slug === preferredSlug);
    const tool = tools.find((item) => item.slug === preferredSlug);
    const [first] = index === -1 ? (tool ? [{ slug: tool.slug, label: tool.name }] : []) : suggestions.splice(index, 1);
    if (first) {
      suggestions.unshift(first);
      suggestions.length = Math.min(suggestions.length, 5);
    }
  }
  actionsSection.hidden = !suggestions.length;
  actions.replaceChildren(
    ...suggestions.map((action, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = index === 0 ? "primary" : "action";
      button.textContent = action.label;
      button.disabled = busy;
      button.addEventListener("click", () => handOff(action.slug, selected));
      return button;
    })
  );
  if (!suggestions.length && pdfs.some((pdf) => pdf.local)) {
    handoffStatus.textContent = "Select a PDF to see what you can do with it.";
  } else if (!busy) {
    handoffStatus.textContent = "";
  }
  renderToolsHint();
}

// A note left by the right-click menu when a PDF on another site had to open in its own tab.
async function takeNote(tab) {
  const key = `note:${tab.id}`;
  const stored = await chrome.storage.session.get(key);
  const note = stored[key];
  if (!note) return null;
  await chrome.storage.session.remove(key);
  void chrome.action.setBadgeText({ text: "", tabId: tab.id });
  void chrome.action.setTitle({ title: "InBrowserPDF", tabId: tab.id });
  pageNote.textContent = "This PDF was on another site, so it opened in its own tab. Choose what to do with it below.";
  pageNote.hidden = false;
  return note;
}

function showFileAccessHelp() {
  pageStatus.textContent =
    'To open files from this computer, turn on "Allow access to file URLs" for InBrowserPDF, then click the icon again.';
  const button = document.createElement("button");
  button.type = "button";
  button.className = "primary";
  button.textContent = "Open extension settings";
  button.addEventListener("click", () => chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` }));
  actions.replaceChildren(button);
  actionsSection.hidden = false;
  document.getElementById("actions-title").textContent = "One-time setup";
}

// ---------- handoff ----------

async function handOff(slug, selected) {
  if (busy || !selected.length) return;
  busy = true;
  renderActions();
  handoffStatus.textContent = selected.length === 1 ? "Getting your PDF…" : `Getting ${selected.length} PDFs…`;
  rememberRecent(slug);
  try {
    const result = await send({
      type: "handoff",
      slug,
      origin: settings.siteOrigin,
      items: selected.map(({ url, name }) => ({ url, name }))
    });
    if (!result?.ok) {
      handoffStatus.textContent = result?.error ?? "The PDF could not be opened.";
      return;
    }
    if (result.failed?.length) {
      handoffStatus.textContent = `Opened ${result.count}. Skipped: ${result.failed.map((f) => f.name).join(", ")}.`;
    }
    // The new tab takes focus and Chrome closes this popup.
  } catch (error) {
    handoffStatus.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    busy = false;
    renderActions();
  }
}

function send(message) {
  return chrome.runtime.sendMessage({ target: "service-worker", ...message });
}

// ---------- all tools ----------

function renderToolsHint() {
  const selected = pdfs.filter((pdf) => pdf.selected);
  toolsHint.hidden = !selected.length;
  toolsHint.textContent = selected.length
    ? `The tool you choose opens with ${selected.length === 1 ? middleTruncate(selected[0].name, 34) : `${selected.length} selected PDFs`}.`
    : "";
}

function chooseTool(tool) {
  const selected = pdfs.filter((pdf) => pdf.selected);
  if (selected.length) {
    showView("page");
    void handOff(tool.slug, selected);
    return;
  }
  rememberRecent(tool.slug);
  void send({ type: "open-tool", slug: tool.slug, origin: settings.siteOrigin });
}

function rememberRecent(id) {
  if (!tools.some((tool) => tool.id === id)) return;
  const next = [id, ...settings.recent.filter((item) => item !== id)].slice(0, 6);
  void saveSettings({ recent: next }).then((value) => {
    settings = value;
  });
}

function renderBrowse() {
  pins.replaceChildren(
    ...settings.pinned
      .map((id) => tools.find((item) => item.id === id))
      .filter(Boolean)
      .map((tool) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "pin";
        button.dataset.tone = groupFor(tool.group).tone;
        button.title = tool.summary;
        const name = document.createElement("span");
        name.textContent = tool.name.replace(/ PDF$/, "");
        button.append(iconTile(tool), name);
        button.addEventListener("click", () => chooseTool(tool));
        return button;
      })
  );

  const recentTools = settings.recent
    .map((id) => tools.find((item) => item.id === id))
    .filter((tool) => tool && !settings.pinned.includes(tool.id))
    .slice(0, 3);
  recentSection.hidden = !recentTools.length;
  recent.replaceChildren(...recentTools.map((tool) => toolButton(tool)));

  groupsEl.replaceChildren(
    ...groupTools(tools).map(({ group, tools: list }) => {
      const section = document.createElement("section");
      section.className = "group";
      section.dataset.tone = group.tone;
      const heading = document.createElement("h2");
      const label = document.createElement("span");
      label.textContent = group.name;
      const count = document.createElement("span");
      count.className = "count";
      count.textContent = String(list.length);
      heading.append(label, count);
      const listEl = document.createElement("div");
      listEl.className = "tool-list";
      listEl.append(...list.map((tool) => toolButton(tool, { showGroup: false })));
      section.append(heading, listEl);
      return section;
    })
  );
}

function renderSearch() {
  const query = searchInput.value.trim();
  const hits = filterTools(tools, query);
  const searching = query.length > 0;
  browse.hidden = searching;
  resultsSection.hidden = !searching;
  if (!searching) return;
  if (hits.length) {
    results.replaceChildren(...hits.map((tool) => toolButton(tool, { showGroup: true })));
  } else {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No matching tools. Try another name or a file format like Word, JPG or Excel.";
    results.replaceChildren(empty);
  }
  window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => {
    searchStatus.textContent = hits.length === 1 ? "1 tool" : `${hits.length} tools`;
  }, 150);
}

function iconTile(tool) {
  const tile = document.createElement("span");
  const group = groupFor(tool.group);
  tile.className = "icon-tile";
  tile.dataset.tone = group.tone;
  tile.append(iconSvg(group));
  return tile;
}

function toolButton(tool, { showGroup = true } = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tool-button";
  const text = document.createElement("span");
  text.className = "text-block";
  const name = document.createElement("strong");
  name.textContent = tool.name;
  const detail = document.createElement("span");
  detail.className = "meta summary";
  detail.textContent = showGroup ? `${tool.group} · ${tool.summary}` : tool.summary;
  detail.title = tool.summary;
  text.append(name, detail);
  button.append(iconTile(tool), text);
  button.addEventListener("click", () => chooseTool(tool));
  return button;
}

// Arrow keys move between tools in the All tools view.
toolsView.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  if (event.target === searchInput && event.key === "ArrowUp") return;
  const items = [...toolsView.querySelectorAll(".pin, .tool-button")].filter((el) => el.offsetParent);
  if (!items.length) return;
  event.preventDefault();
  const index = items.indexOf(document.activeElement);
  if (index === -1) return items[0].focus();
  const next = index + (event.key === "ArrowDown" ? 1 : -1);
  if (next < 0) return searchInput.focus();
  items[Math.min(next, items.length - 1)].focus();
});

// ---------- helpers ----------

function textBlock(title, detail, max = 30) {
  const wrap = document.createElement("span");
  wrap.className = "text-block";
  const strong = document.createElement("strong");
  strong.textContent = middleTruncate(title, max);
  strong.title = title;
  let small = detail;
  if (typeof detail === "string") {
    small = document.createElement("span");
    small.className = "meta";
    small.textContent = detail;
  }
  wrap.append(strong, small);
  return wrap;
}

function labelFor(pdf) {
  if (isFileUrl(pdf.url)) return pdf.source === "tab" ? "On this computer" : "File on this computer";
  return pdf.source === "tab" ? "This tab" : pdf.source === "embed" ? "Embedded" : "Link";
}

function stripHash(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    return parsed.href;
  } catch {
    return url;
  }
}
