// Sites the extension may hand files to. The first one is the default.
// Localhost entries exist for testing against `npm run dev` / `npm run preview`;
// remove them (and the matching externally_connectable entries) before a store build.
export const SITE_ORIGINS = [
  { origin: "https://inbrowserpdf.app", label: "inbrowserpdf.app (live)" },
  { origin: "http://localhost:5173", label: "Local dev (npm run dev, port 5173)" },
  { origin: "http://localhost:4173", label: "Local preview (npm run preview, port 4173)" }
];

export const ALLOWED_ORIGINS = SITE_ORIGINS.map((site) => site.origin);

// How long fetched bytes wait for the site to claim them.
export const HANDOFF_TTL_MS = 60_000;

// Matches the site's shared input limit (MAX_INPUT_BYTES = 100 MiB).
export const MAX_TOTAL_BYTES = 100 * 1024 * 1024;

// Base64 chunk size for the port transfer (raw bytes per message).
export const CHUNK_BYTES = 1024 * 1024;

export function toolUrl(origin, slug, token) {
  const base = `${origin}/${encodeURIComponent(slug)}/`;
  return token ? `${base}?source=extension#t=${encodeURIComponent(token)}` : base;
}
