// Day / night theme. It starts from the visitor's system preference and is not stored
// (the site stores only the chosen language). Other modules read <html data-theme> and the
// "themechange" event (the garden redraws, the background swaps petals for fireflies).

export function initializeTheme({ button, windowRef = window, documentRef = document } = {}) {
  const root = documentRef.documentElement;
  const systemDark = windowRef.matchMedia?.("(prefers-color-scheme: dark)");

  function apply(theme) {
    root.dataset.theme = theme;
    button?.setAttribute("aria-pressed", String(theme === "night"));
    documentRef.dispatchEvent(new CustomEvent("themechange", { detail: { theme } }));
  }

  apply(systemDark?.matches ? "night" : "day");
  button?.addEventListener("click", () => apply(root.dataset.theme === "night" ? "day" : "night"));
  return { apply };
}
