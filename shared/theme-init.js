try {
  const stored = localStorage.getItem("color-scheme");
  if (stored === "light" || stored === "dark") {
    document.querySelector('meta[name="color-scheme"]').content = stored;
  }
} catch {
  /* follow the system scheme when storage is blocked */
}
