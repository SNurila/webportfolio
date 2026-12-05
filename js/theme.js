// Day / night theme. The page always starts in the day theme; the visitor switches to night
// only with the header toggle. The choice is not stored (the site stores only the chosen
// language). Other modules read <html data-theme> and the "themechange" event (the garden
// redraws, the background swaps petals for fireflies).

export function initializeTheme({ button, documentRef = document } = {}) {
  const root = documentRef.documentElement;

  function apply(theme) {
    root.dataset.theme = theme;
    button?.setAttribute("aria-pressed", String(theme === "night"));
    documentRef.dispatchEvent(new CustomEvent("themechange", { detail: { theme } }));
  }

  apply("day");
  button?.addEventListener("click", () => apply(root.dataset.theme === "night" ? "day" : "night"));
  return { apply };
}
