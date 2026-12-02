export function isPdfFile(file) {
  const type = String(file?.type || "").toLowerCase();
  const name = String(file?.name || "").toLowerCase();
  return type === "application/pdf" || name.endsWith(".pdf");
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Shortens long names in the middle so the start and the ".pdf" ending stay visible.
export function middleTruncate(name, max = 40) {
  const text = String(name ?? "");
  if (text.length <= max) return text;
  const dot = text.lastIndexOf(".");
  const ext = dot > 0 && text.length - dot <= 6 ? text.slice(dot) : "";
  const stem = ext ? text.slice(0, dot) : text;
  const keep = max - ext.length - 1;
  const head = Math.ceil(keep * 0.65);
  const tail = keep - head;
  return `${stem.slice(0, head)}…${stem.slice(stem.length - tail)}${ext}`;
}
