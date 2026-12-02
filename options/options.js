import { SITE_ORIGINS } from "../shared/config.js";
import { groupTools } from "../shared/groups.js";
import { DEFAULTS, applyTheme, loadSettings, saveSettings } from "../shared/settings.js";

const form = document.getElementById("options-form");
const systemLabel = document.getElementById("theme-system-label");
const status = document.getElementById("options-status");
const dialog = document.getElementById("clear-dialog");
const pinSelects = [0, 1, 2, 3].map((index) => document.getElementById(`pin-${index}`));
const siteSelect = document.getElementById("site-origin");
const menuBox = document.getElementById("context-menu");
const switchLabel = document.querySelector(".switch-label");
const fileState = document.getElementById("file-access-state");
const fileButton = document.getElementById("file-access-button");
const siteLink = document.getElementById("site-link");
let toastTimer = 0;
const systemQuery = window.matchMedia("(prefers-color-scheme: dark)");

let tools = [];
let settings = await loadSettings();

applyTheme(settings.theme);
updateSystemLabel();
for (const site of SITE_ORIGINS) {
  const option = document.createElement("option");
  option.value = site.origin;
  option.textContent = site.label;
  siteSelect.append(option);
}
siteSelect.value = settings.siteOrigin;
menuBox.checked = settings.contextMenu;
updateSwitchLabel();
updateSiteLink();
document.getElementById("version").textContent = `Version ${globalThis.chrome?.runtime?.getManifest?.().version ?? ""}`;
void checkFileAccess();
window.addEventListener("focus", () => void checkFileAccess());
fileButton.addEventListener("click", () => {
  void chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
});
systemQuery.addEventListener("change", updateSystemLabel);

try {
  const url = globalThis.chrome?.runtime?.getURL?.("tools/tools.json") ?? "../tools/tools.json";
  const response = await fetch(url);
  if (!response.ok) throw new Error("Tool list request failed");
  tools = await response.json();
  fillPins();
  reflect();
} catch (error) {
  console.error(error);
  setStatus("The tool list could not be loaded.");
}

form.addEventListener("change", async (event) => {
  if (event.target.name === "theme") {
    settings = await saveSettings({ theme: event.target.value });
    applyTheme(settings.theme);
    setStatus("Theme saved.");
    return;
  }
  if (event.target === menuBox) {
    settings = await saveSettings({ contextMenu: menuBox.checked });
    updateSwitchLabel();
    setStatus(settings.contextMenu ? "Right-click menu turned on." : "Right-click menu turned off.");
    return;
  }
  if (event.target === siteSelect) {
    settings = await saveSettings({ siteOrigin: siteSelect.value });
    updateSiteLink();
    setStatus(`Tools now open on ${settings.siteOrigin}.`);
    return;
  }
  if (!event.target.id?.startsWith("pin-")) return;
  const next = pinSelects.map((select) => select.value);
  const changedIndex = pinSelects.indexOf(event.target);
  const duplicate = next.findIndex((id, index) => id === next[changedIndex] && index !== changedIndex);
  if (duplicate !== -1) {
    next[duplicate] = settings.pinned[changedIndex];
  }
  settings = await saveSettings({ pinned: next });
  reflect();
  setStatus("Pinned tools saved.");
});

document.getElementById("clear-data").addEventListener("click", () => {
  dialog.showModal();
});

dialog.addEventListener("close", async () => {
  if (dialog.returnValue !== "clear") return;
  settings = await saveSettings({ ...DEFAULTS });
  applyTheme(settings.theme);
  reflect();
  setStatus("Local data cleared.");
});

function fillPins() {
  const grouped = groupTools(tools);
  for (const select of pinSelects) {
    select.replaceChildren(
      ...grouped.map(({ group, tools: list }) => {
        const optgroup = document.createElement("optgroup");
        optgroup.label = group.name;
        for (const tool of list) {
          const option = document.createElement("option");
          option.value = tool.id;
          option.textContent = tool.name;
          optgroup.append(option);
        }
        return optgroup;
      })
    );
  }
}

function reflect() {
  const selected = form.querySelector(`input[name="theme"][value="${settings.theme}"]`);
  if (selected) selected.checked = true;
  siteSelect.value = settings.siteOrigin;
  menuBox.checked = settings.contextMenu;
  updateSwitchLabel();
  updateSiteLink();
  settings.pinned.forEach((id, index) => {
    pinSelects[index].value = id;
  });
}

function updateSystemLabel() {
  systemLabel.textContent = `System (currently ${systemQuery.matches ? "dark" : "light"})`;
}

function setStatus(message) {
  status.textContent = message;
  status.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => status.classList.remove("show"), 2600);
}

function updateSwitchLabel() {
  switchLabel.textContent = menuBox.checked ? "On" : "Off";
}

function updateSiteLink() {
  siteLink.href = `${settings.siteOrigin}/`;
}

async function checkFileAccess() {
  const allowed = await globalThis.chrome?.extension?.isAllowedFileSchemeAccess?.();
  fileState.textContent = allowed ? "Allowed" : "Not allowed";
  fileState.classList.toggle("on", Boolean(allowed));
  fileButton.hidden = Boolean(allowed);
}
