import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { filterTools } from "../shared/search.js";

const tools = JSON.parse(await readFile(new URL("../tools/tools.json", import.meta.url), "utf8"));


test("the catalog lists 39 unique tools", () => {
  assert.equal(tools.length, 39);
  assert.equal(new Set(tools.map((tool) => tool.id)).size, 39);
  for (const tool of tools) {
    assert.equal(tool.id, tool.slug);
    assert.equal("offline" in tool, false);
    assert.ok(tool.summary.length > 0);
  }
});

test("shrink finds only Compress", () => {
  const hits = filterTools(tools, "shrink");
  assert.deepEqual(hits.map((tool) => tool.id), ["compress-pdf"]);
});

test("an empty search shows no result list", () => {
  assert.deepEqual(filterTools(tools, "   "), []);
});

