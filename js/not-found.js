// 404 page: shows the missing path in the fake console and translates the page.
// Language follows the main site's rule (?lang=, then the saved portfolio.locale, then English); nothing is written.
import { getPreferredLocale } from "./i18n.js";

const locale = getPreferredLocale();
let path = location.pathname;
try { path = decodeURI(path); } catch { /* keep the raw path */ }
path = path.slice(0, 60) || "/";
for (const id of ["nf-path", "nf-path-2"]) {
  const element = document.getElementById(id);
  if (element) element.textContent = path;
}

if (locale !== "en") {
  try {
    const response = await fetch(`/locales/${locale}.json`, { cache: "no-cache" });
    const copy = response.ok ? (await response.json()).notFound : null;
    if (copy) {
      document.documentElement.lang = locale;
      document.querySelectorAll("[data-nf]").forEach((element) => {
        const text = copy[element.dataset.nf];
        if (typeof text === "string") element.textContent = text;
      });
      for (const link of document.querySelectorAll(".nf-actions a")) {
        link.href = link.getAttribute("href").replace(/^\/(#|$)/, `/?lang=${locale}$1`);
      }
    }
  } catch {
    // English stays if the locale file cannot load.
  }
}
