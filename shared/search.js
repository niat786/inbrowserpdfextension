export function filterTools(tools, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];

  const ranked = [];
  for (const tool of tools) {
    const name = tool.name.toLowerCase();
    const synonyms = tool.synonyms.map((synonym) => synonym.toLowerCase());
    const haystack = [name, tool.group, tool.summary, tool.slug, ...synonyms].join("\n").toLowerCase();
    if (!haystack.includes(needle)) continue;
    const rank = name.includes(needle) ? 0 : synonyms.some((synonym) => synonym.includes(needle)) ? 1 : 2;
    ranked.push({ tool, rank });
  }

  ranked.sort((a, b) => a.rank - b.rank || a.tool.name.localeCompare(b.tool.name));
  return ranked.map((item) => item.tool);
}
