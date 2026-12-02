// Injected into the active tab with chrome.scripting.executeScript({ func: scanPage }).
// Must stay self-contained: no imports, no outer variables.
export function scanPage() {
  const LIMIT = 200;
  const found = new Map();

  const looksPdf = (raw, element) => {
    const value = String(raw || "").toLowerCase();
    if (/\.pdf($|[?#])/.test(value)) return true;
    if (/[?&](format|type|ext|output|filetype)=pdf\b/.test(value)) return true;
    const download = element?.getAttribute?.("download") || "";
    if (download.toLowerCase().endsWith(".pdf")) return true;
    const type = (element?.getAttribute?.("type") || "").toLowerCase();
    return type === "application/pdf";
  };

  const add = (raw, source, label) => {
    if (found.size >= LIMIT || !raw) return;
    let url;
    try {
      url = new URL(raw, document.baseURI);
    } catch {
      return;
    }
    const allowed = url.protocol === "https:" || url.protocol === "http:" || (url.protocol === "file:" && location.protocol === "file:");
    if (!allowed) return;
    url.hash = "";
    if (found.has(url.href)) return;
    found.set(url.href, {
      url: url.href,
      source,
      label: String(label || "").replace(/\s+/g, " ").trim().slice(0, 120)
    });
  };

  if (document.contentType === "application/pdf") add(location.href, "tab", document.title);

  for (const anchor of document.querySelectorAll("a[href]")) {
    if (looksPdf(anchor.getAttribute("href"), anchor)) {
      add(anchor.href, "link", anchor.textContent || anchor.title || anchor.getAttribute("aria-label"));
    }
  }

  for (const element of document.querySelectorAll("embed, iframe, object")) {
    const src = element.getAttribute("src") || element.getAttribute("data");
    if (!src) continue;
    if (looksPdf(src, element)) add(src, "embed", element.getAttribute("title"));
  }

  return { pageUrl: location.href, items: [...found.values()] };
}

// Helpers used by the popup (not injected).
export function isFileUrl(url) {
  return /^file:/i.test(String(url || ""));
}

export function nameFromUrl(url, fallback = "document.pdf") {
  try {
    const parsed = new URL(url);
    const last = decodeURIComponent(parsed.pathname.split("/").filter(Boolean).pop() || "");
    if (last) return last.toLowerCase().endsWith(".pdf") ? last : `${last}.pdf`;
  } catch {
    /* fall through */
  }
  return fallback;
}

export function sameOrigin(a, b) {
  try {
    const left = new URL(a);
    const right = new URL(b);
    // file: URLs have an opaque "null" origin; treat two local files as the same place.
    if (left.protocol === "file:" || right.protocol === "file:") {
      return left.protocol === "file:" && right.protocol === "file:";
    }
    return left.origin === right.origin;
  } catch {
    return false;
  }
}
