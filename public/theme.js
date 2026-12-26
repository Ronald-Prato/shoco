// Before anything is painted, so a dark page never flashes white. It is a file because the
// security policy allows no code inside the page. The rest is in src/lib/appearance.ts.
try {
  if (localStorage.getItem("shoco.theme") === "dark") {
    document.documentElement.dataset.theme = "dark";
  }
} catch {
  // Storage is blocked: the page is light.
}
