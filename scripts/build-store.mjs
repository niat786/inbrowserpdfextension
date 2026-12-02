// Builds the Chrome Web Store upload: dist/inbrowserpdf-extension-<version>.zip
// Strips everything that only exists for local testing:
//   - the manifest "key" (fixes the dev ID; the store assigns its own)
//   - localhost entries in externally_connectable and shared/config.js
// Usage (from extension/): npm run build:store
import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = path.join(root, "dist");
const out = path.join(dist, "store");
const INCLUDE = ["manifest.json", "service-worker.js", "icons", "offscreen", "options", "popup", "shared", "tools"];
const EXPECTED_PERMISSIONS = ["activeTab", "contextMenus", "offscreen", "scripting", "storage"];

await rm(dist, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const entry of INCLUDE) {
  await cp(path.join(root, entry), path.join(out, entry), {
    recursive: true,
    filter: (source) => !source.endsWith(".DS_Store")
  });
}

const manifestPath = path.join(out, "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
delete manifest.key;
manifest.externally_connectable.matches = manifest.externally_connectable.matches.filter((match) =>
  match.startsWith("https://")
);
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

const configPath = path.join(out, "shared", "config.js");
const config = (await readFile(configPath, "utf8")).replace(/^\s*\{ origin: "http:\/\/(localhost|127\.0\.0\.1)[^\n]*\n/gm, "");
await writeFile(configPath, config.replace(/,(\s*\];)/, "$1"));

// Guards: nothing local left, no host access, permissions unchanged.
for (const file of await walk(out)) {
  if (!/\.(js|json|html|css)$/.test(file)) continue;
  const text = await readFile(file, "utf8");
  if (/localhost|127\.0\.0\.1/.test(text)) throw new Error(`Local address left in ${path.relative(out, file)}`);
}
if (manifest.host_permissions?.length || manifest.content_scripts?.length) {
  throw new Error("The store build must not request host access or declare content scripts.");
}
const permissions = [...manifest.permissions].sort();
if (JSON.stringify(permissions) !== JSON.stringify(EXPECTED_PERMISSIONS)) {
  throw new Error(`Permissions changed: ${permissions.join(", ")}. Update CHROMEWEBSTORE.md and this check.`);
}

const zipName = `inbrowserpdf-extension-${manifest.version}.zip`;
execFileSync("zip", ["-r", "-X", "-q", path.join("..", zipName), "."], { cwd: out, stdio: "inherit" });
console.log(`Built dist/${zipName} (version ${manifest.version}, permissions: ${permissions.join(", ")})`);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]))
  );
  return files.flat();
}
