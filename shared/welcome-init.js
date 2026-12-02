try {
  if (localStorage.getItem("welcome-seen") === "1") {
    document.getElementById("welcome").hidden = true;
    document.getElementById("launcher").hidden = false;
  }
} catch {
  /* first run stays on the welcome screen */
}
