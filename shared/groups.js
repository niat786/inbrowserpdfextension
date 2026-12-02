// Tool groups in the site's order, with their Fluent tone and a 20×20 stroke icon.
export const GROUPS = [
  { name: "Organize PDF", tone: "organize", icon: "M4 4h5v5H4zM11 4h5v5h-5zM4 11h5v5H4zM11 11h5v5h-5z" },
  { name: "Optimize PDF", tone: "optimize", icon: "M7 3v4H3M13 3v4h4M7 17v-4H3M13 17v-4h4M3 3l4 4M17 3l-4 4M3 17l4-4M17 17l-4-4" },
  { name: "Convert to PDF", tone: "convert-to", icon: "M11 3H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7zM11 3v4h4M2 11h6M6 9l2 2-2 2" },
  { name: "Convert from PDF", tone: "convert-from", icon: "M9 3H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7zM9 3v4h4M12 11h6M16 9l2 2-2 2" },
  { name: "Edit PDF", tone: "edit", icon: "M13.5 3.5l3 3L7 16H4v-3zM11.5 5.5l3 3" },
  { name: "PDF security", tone: "security", icon: "M5 9h10v8H5zM7 9V6a3 3 0 0 1 6 0v3M10 12v2" },
  { name: "PDF intelligence", tone: "ai", icon: "M10 2.5l1.6 4.4 4.4 1.6-4.4 1.6L10 14.5l-1.6-4.4L4 8.5l4.4-1.6zM15.5 13l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" },
  { name: "E-invoices", tone: "more", icon: "M5 2.5h10v15l-2-1.5-1.5 1.5-1.5-1.5-1.5 1.5L7 16l-2 1.5zM8 7h4M8 10h4" },
  { name: "More PDF tools", tone: "more", icon: "M5 10h.01M10 10h.01M15 10h.01" }
];

const FALLBACK = GROUPS[GROUPS.length - 1];

export function groupFor(name) {
  return GROUPS.find((group) => group.name === name) ?? FALLBACK;
}

// Returns [{ group, tools }] in the site's group order, skipping empty groups.
export function groupTools(tools) {
  return GROUPS.map((group) => ({ group, tools: tools.filter((tool) => tool.group === group.name) })).filter(
    (entry) => entry.tools.length
  );
}

export function iconSvg(group, size = 18) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", group.icon);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", group.tone === "more" && group.name === "More PDF tools" ? "3" : "1.5");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}
