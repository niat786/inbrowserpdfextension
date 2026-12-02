const FORM_WORDS = /(form|invoice|contract|agreement|application|consent|declaration)/i;
const LARGE_BYTES = 5 * 1024 * 1024;

// Returns up to 5 { slug, label } actions for the selected PDFs.
// `selected` items: { name, size } where size is a number or null.
export function suggestActions(selected) {
  if (!selected.length) return [];

  if (selected.length > 1) {
    return [
      { slug: "merge-pdf", label: `Merge ${selected.length} PDFs locally` },
      { slug: "batch-pdf", label: `Bulk compress ${selected.length} PDFs` }
    ];
  }

  const [file] = selected;
  const actions = [
    { slug: "edit-pdf", label: "Edit text & annotate" },
    { slug: "compress-pdf", label: "Compress PDF" },
    { slug: "split-pdf", label: "Split or extract pages" },
    { slug: "sign-pdf", label: "Sign PDF" },
    { slug: "pdf-to-word", label: "Convert to Word" }
  ];

  if (FORM_WORDS.test(file.name || "")) {
    moveToFront(actions, "pdf-forms", { slug: "pdf-forms", label: "Fill form" });
    moveToFront(actions, "sign-pdf");
  }
  if (Number.isFinite(file.size) && file.size > LARGE_BYTES) {
    moveToFront(actions, "compress-pdf");
  }
  return actions.slice(0, 5);
}

function moveToFront(actions, slug, insert) {
  const index = actions.findIndex((action) => action.slug === slug);
  const [item] = index === -1 ? [insert] : actions.splice(index, 1);
  if (item) actions.unshift(item);
}
