import { ALLOWED_ORIGINS } from "./config.js";

export const DEFAULT_PINS = ["merge-pdf", "split-pdf", "compress-pdf", "rotate-pdf"];

export const DEFAULTS = {
  welcomeSeen: false,
  theme: "system",
  pinned: [...DEFAULT_PINS],
  recent: [],
  siteOrigin: ALLOWED_ORIGINS[0],
  contextMenu: true
};

const PREVIEW_KEY = "inbrowserpdf-settings";

export function normalizePins(value) {
  const picked = Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  const unique = [];
  for (const id of picked) {
    if (!unique.includes(id)) unique.push(id);
  }
  for (const id of DEFAULT_PINS) {
    if (unique.length >= 4) break;
    if (!unique.includes(id)) unique.push(id);
  }
  return unique.slice(0, 4);
}

export function normalizeSettings(value) {
  const theme = value?.theme === "light" || value?.theme === "dark" ? value.theme : "system";
  const recent = Array.isArray(value?.recent)
    ? value.recent.filter((id) => typeof id === "string").filter((id, index, list) => list.indexOf(id) === index).slice(0, 6)
    : [];
  return {
    welcomeSeen: Boolean(value?.welcomeSeen),
    theme,
    pinned: normalizePins(value?.pinned),
    recent,
    siteOrigin: ALLOWED_ORIGINS.includes(value?.siteOrigin) ? value.siteOrigin : ALLOWED_ORIGINS[0],
    contextMenu: value?.contextMenu !== false
  };
}

export function applyTheme(theme) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) return;
  if (theme === "light" || theme === "dark") {
    meta.content = theme;
    try {
      localStorage.setItem("color-scheme", theme);
    } catch {
      /* site data can be blocked; the meta tag still updates this page */
    }
    return;
  }
  meta.content = "light dark";
  try {
    localStorage.removeItem("color-scheme");
  } catch {
    /* nothing else to persist */
  }
}

export async function loadSettings() {
  if (globalThis.chrome?.storage?.local) {
    const stored = await chrome.storage.local.get(DEFAULTS);
    const settings = normalizeSettings(stored);
    mirrorWelcome(settings.welcomeSeen);
    return settings;
  }
  try {
    const raw = localStorage.getItem(PREVIEW_KEY);
    return normalizeSettings(raw ? JSON.parse(raw) : DEFAULTS);
  } catch {
    return normalizeSettings(DEFAULTS);
  }
}

export async function saveSettings(partial) {
  const current = await loadSettings();
  const next = normalizeSettings({ ...current, ...partial });
  if (globalThis.chrome?.storage?.local) {
    await chrome.storage.local.set(next);
  } else {
    try {
      localStorage.setItem(PREVIEW_KEY, JSON.stringify(next));
    } catch {
      /* preview only */
    }
  }
  mirrorWelcome(next.welcomeSeen);
  applyTheme(next.theme);
  return next;
}

function mirrorWelcome(seen) {
  try {
    if (seen) localStorage.setItem("welcome-seen", "1");
    else localStorage.removeItem("welcome-seen");
  } catch {
    /* the page still updates */
  }
}

export function watchSettings(onChange) {
  if (!globalThis.chrome?.storage?.onChanged) return;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    onChange(changes);
  });
}
