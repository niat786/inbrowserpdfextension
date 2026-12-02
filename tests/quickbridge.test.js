import assert from "node:assert/strict";
import test from "node:test";
import { bytesToBase64, isPdfBytes, nameFromHeaders } from "../shared/bytes.js";
import { toolUrl } from "../shared/config.js";
import { isFileUrl, nameFromUrl, sameOrigin } from "../shared/scan.js";
import { suggestActions } from "../shared/suggest.js";

const enc = (text) => new TextEncoder().encode(text);

test("PDF signature is found at the start or after a little junk", () => {
  assert.equal(isPdfBytes(enc("%PDF-1.7\n")), true);
  assert.equal(isPdfBytes(enc("\n\n%PDF-1.4")), true);
  assert.equal(isPdfBytes(enc("<!DOCTYPE html>")), false);
});

test("base64 matches Node's encoder", () => {
  const bytes = new Uint8Array(70000).map((_, i) => i % 256);
  assert.equal(bytesToBase64(bytes), Buffer.from(bytes).toString("base64"));
});

test("file names come from Content-Disposition, then the fallback", () => {
  const headers = (value) => new Headers(value ? { "content-disposition": value } : {});
  assert.equal(nameFromHeaders(headers('attachment; filename="Statement March.pdf"')), "Statement March.pdf");
  assert.equal(nameFromHeaders(headers("attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf")), "résumé.pdf");
  assert.equal(nameFromHeaders(headers(""), "report"), "report.pdf");
});

test("names from URLs always end in .pdf", () => {
  assert.equal(nameFromUrl("https://a.test/files/Q3%20report.pdf?x=1"), "Q3 report.pdf");
  assert.equal(nameFromUrl("https://a.test/download/123"), "123.pdf");
  assert.equal(nameFromUrl("not a url"), "document.pdf");
});

test("same-origin check", () => {
  assert.equal(sameOrigin("https://bank.test/a.pdf", "https://bank.test/home"), true);
  assert.equal(sameOrigin("https://cdn.test/a.pdf", "https://bank.test/home"), false);
  assert.equal(sameOrigin("file:///Users/me/a.pdf", "file:///Users/me/Desktop/"), true);
  assert.equal(sameOrigin("file:///Users/me/a.pdf", "https://bank.test/"), false);
});

test("local file URLs", () => {
  const url = "file:///Users/niatmurad/Desktop/InternationalCountryCodes-compressed.pdf";
  assert.equal(isFileUrl(url), true);
  assert.equal(isFileUrl("https://a.test/x.pdf"), false);
  assert.equal(nameFromUrl(url), "InternationalCountryCodes-compressed.pdf");
});

test("tool URLs keep the token in the hash", () => {
  assert.equal(
    toolUrl("http://localhost:5173", "compress-pdf", "abc"),
    "http://localhost:5173/compress-pdf/?source=extension#t=abc"
  );
  assert.equal(toolUrl("https://inbrowserpdf.app", "merge-pdf"), "https://inbrowserpdf.app/merge-pdf/");
});

test("suggestions: one PDF, a large one, a form, and several", () => {
  assert.equal(suggestActions([]).length, 0);
  const plain = suggestActions([{ name: "notes.pdf", size: 1000 }]);
  assert.equal(plain[0].slug, "edit-pdf");
  assert.ok(plain.length <= 5);
  assert.equal(suggestActions([{ name: "big.pdf", size: 9 * 1024 * 1024 }])[0].slug, "compress-pdf");
  const form = suggestActions([{ name: "tax-form-2026.pdf", size: null }]).map((a) => a.slug);
  assert.deepEqual(form.slice(0, 2), ["sign-pdf", "pdf-forms"]);
  assert.equal(form.length, 5);
  assert.deepEqual(suggestActions([{ name: "a.pdf" }, { name: "b.pdf" }]).map((a) => a.slug), ["merge-pdf", "batch-pdf"]);
});
