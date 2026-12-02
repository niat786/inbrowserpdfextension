// Fetches PDFs the user chose, keeps them in memory under a one-time token,
// and streams them to an allowed InBrowserPDF tab that claims the token.
import { ALLOWED_ORIGINS, CHUNK_BYTES, HANDOFF_TTL_MS, MAX_TOTAL_BYTES } from "../shared/config.js";
import { bytesToBase64, isPdfBytes, nameFromHeaders } from "../shared/bytes.js";

const pending = new Map(); // token -> { files: [{ name, type, buffer }], timer }

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== "offscreen") return false;
  const job = message.type === "probe" ? probe(message.items) : prepare(message.token, message.items);
  job.then(sendResponse, (error) => {
    sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) });
  });
  return true;
});

chrome.runtime.onConnectExternal.addListener((port) => {
  const origin = port.sender?.origin ?? safeOrigin(port.sender?.url);
  if (port.name !== "inbrowserpdf-handoff" || !ALLOWED_ORIGINS.includes(origin)) {
    port.disconnect();
    return;
  }
  port.onMessage.addListener((message) => {
    if (message?.type === "claim") void deliver(port, String(message.token || ""));
  });
});

async function probe(items) {
  const results = await Promise.all(
    items.map(async (item) => {
      if (item.url.startsWith("file:")) return { url: item.url, ok: false }; // no HEAD for local files
      try {
        const response = await fetch(item.url, {
          method: "HEAD",
          credentials: "include",
          signal: AbortSignal.timeout(3000)
        });
        if (!response.ok) return { url: item.url, ok: false };
        const length = Number(response.headers.get("content-length"));
        return {
          url: item.url,
          ok: true,
          type: (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase(),
          size: Number.isFinite(length) && length > 0 ? length : null
        };
      } catch {
        return { url: item.url, ok: false };
      }
    })
  );
  return { ok: true, results };
}

async function prepare(token, items) {
  const files = [];
  const failed = [];
  let total = 0;

  for (const item of items) {
    try {
      const { buffer, headers } = item.url.startsWith("file:")
        ? { buffer: await readLocalFile(item.url), headers: new Headers() }
        : await fetchRemote(item.url);
      if (!isPdfBytes(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 1024)))) {
        throw new Error("This link did not return a PDF (it may need you to sign in).");
      }
      total += buffer.byteLength;
      if (total > MAX_TOTAL_BYTES) throw new Error("Files over 100 MB in total can't be handed over.");
      files.push({ name: nameFromHeaders(headers, item.name), type: "application/pdf", buffer });
    } catch (error) {
      failed.push({ url: item.url, name: item.name, error: error instanceof Error ? error.message : String(error) });
    }
  }

  if (!files.length) return { ok: false, failed, error: failed[0]?.error ?? "No file could be fetched." };

  const timer = setTimeout(() => pending.delete(token), HANDOFF_TTL_MS);
  pending.set(token, { files, timer });
  return { ok: true, count: files.length, failed };
}

async function deliver(port, token) {
  const entry = pending.get(token);
  if (!entry) {
    port.postMessage({ type: "error", message: "This handoff expired. Open the file from the extension again." });
    port.disconnect();
    return;
  }
  pending.delete(token);
  clearTimeout(entry.timer);

  try {
    port.postMessage({
      type: "meta",
      files: entry.files.map((file) => ({ name: file.name, type: file.type, size: file.buffer.byteLength }))
    });
    for (const [index, file] of entry.files.entries()) {
      const bytes = new Uint8Array(file.buffer);
      for (let offset = 0; offset < bytes.length; offset += CHUNK_BYTES) {
        port.postMessage({ type: "chunk", file: index, data: bytesToBase64(bytes.subarray(offset, offset + CHUNK_BYTES)) });
        // Let the port drain between chunks.
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    port.postMessage({ type: "done" });
  } catch (error) {
    console.error(error);
  } finally {
    entry.files.length = 0; // drop references so the buffers can be collected
  }
}

async function fetchRemote(url) {
  const response = await fetch(url, { credentials: "include", redirect: "follow" });
  if (!response.ok) throw new Error(`The site answered ${response.status}.`);
  return { buffer: await response.arrayBuffer(), headers: response.headers };
}

// fetch() can't read file: URLs; XMLHttpRequest can once "Allow access to file URLs" is on.
function readLocalFile(url) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("GET", url);
    request.responseType = "arraybuffer";
    request.onload = () => {
      if (request.response?.byteLength) resolve(request.response);
      else reject(new Error("This file could not be read. It may have been moved or deleted."));
    };
    request.onerror = () =>
      reject(new Error('Chrome blocked reading this file. Turn on "Allow access to file URLs" for InBrowserPDF.'));
    request.send();
  });
}

function safeOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
}
