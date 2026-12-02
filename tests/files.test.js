import assert from "node:assert/strict";
import test from "node:test";
import { formatFileSize, isPdfFile } from "../shared/files.js";

test("a PDF is recognized by type or name", () => {
  assert.equal(isPdfFile({ type: "application/pdf", name: "notes.bin" }), true);
  assert.equal(isPdfFile({ type: "", name: "Notes.PDF" }), true);
  assert.equal(isPdfFile({ type: "image/png", name: "page.png" }), false);
});

test("file sizes use bytes, KB, and MB", () => {
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(1536), "1.5 KB");
  assert.equal(formatFileSize(2.5 * 1024 * 1024), "2.5 MB");
});

test("long names are shortened in the middle and keep .pdf", async () => {
  const { middleTruncate } = await import("../shared/files.js");
  assert.equal(middleTruncate("short.pdf"), "short.pdf");
  const long = "International_Country_Codes_and_Dialing_Prefixes_2026_Final_Version.pdf";
  const out = middleTruncate(long, 40);
  assert.equal(out.length, 40);
  assert.ok(out.endsWith(".pdf"));
  assert.ok(out.startsWith("International_Country"));
  assert.ok(out.includes("…"));
});
