import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { getPreferredLocale, initializeI18n, setLanguage, validateLocaleMessages } from "../js/i18n.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFile(path.join(root, relativePath), "utf8");
const localeCodes = ["en", "ru", "kk"];
const locales = Object.fromEntries(await Promise.all(localeCodes.map(async (code) => [code, JSON.parse(await read(`locales/${code}.json`))])));
const html = await read("index.html");
const styles = await read("css/styles.css");
const i18nSource = await read("js/i18n.js");
const mainSource = await read("js/main.js");
const gardenSource = await read("js/garden.js");
const stackMap = JSON.parse(await read("data/stack.json"));

function requiredPathsFromHtml(source) {
  return [...source.matchAll(/data-i18n(?:-aria-label|-content|-alt)?="([^"]+)"/g)].map((match) => match[1]);
}

function sameShape(left, right) {
  if (typeof left !== typeof right) return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((item, index) => sameShape(item, right[index]));
  }
  if (left && right && typeof left === "object") {
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    return leftKeys.length === rightKeys.length && leftKeys.every((key, index) => key === rightKeys[index] && sameShape(left[key], right[key]));
  }
  return typeof left === "string" && typeof right === "string";
}

test("all three locale files provide matching translations for the single page", () => {
  const baseline = locales.en;
  for (const locale of localeCodes) {
    assert.equal(sameShape(locales[locale], baseline), true, `${locale} locale schema differs from English`);
    assert.equal(validateLocaleMessages(locales[locale], requiredPathsFromHtml(html), baseline), true, `${locale} has missing page messages`);
    assert.ok(locales[locale].stack.categories.length >= 8, `${locale} stack catalog is incomplete`);
    for (const category of locales[locale].stack.categories) {
      assert.ok(category.title.trim());
      assert.ok(category.description.trim());
      assert.ok(category.tools.length > 0);
      assert.ok(category.tools.every((tool) => typeof tool === "string" && tool.trim()));
    }
  }
});

test("the pixel garden map, technologies, projects and locale keys stay in sync", () => {
  assert.equal(stackMap.tileSize, 16);
  assert.equal(stackMap.map.length, stackMap.height);
  assert.ok(stackMap.map.every((row) => row.length === stackMap.width));
  const technologies = stackMap.objects.filter((item) => item.type === "technology");
  assert.equal(technologies.length, 20);
  assert.equal(new Set(technologies.map((item) => item.id)).size, 20);
  assert.equal(stackMap.projects.length, 10);
  const technologyIds = new Set(technologies.map((item) => item.id));
  const zoneIds = new Set(stackMap.zones.map((zone) => zone.id));
  assert.ok(technologyIds.has("java"));
  assert.ok(!technologyIds.has("typescript"));
  assert.ok(stackMap.projects.find((project) => project.id === "oop-final").technologyIds.includes("java"));
  const mapPlants = new Set(stackMap.map.flat().filter((cell) => cell.startsWith("plant:")).map((cell) => cell.slice(6)));
  assert.deepEqual(mapPlants, technologyIds);
  for (const object of stackMap.objects) {
    assert.ok(zoneIds.has(object.zoneId), `${object.id} has no zone`);
    assert.equal(stackMap.map[object.y][object.x], object.type === "technology" ? `plant:${object.id}` : `object:${object.id}`);
  }
  for (const project of stackMap.projects) {
    assert.ok(project.technologyIds.every((id) => technologyIds.has(id)));
  }
  for (const locale of localeCodes) {
    for (const technology of technologies) {
      const value = technology.localeKey.split(".").reduce((current, key) => current?.[key], locales[locale]);
      assert.ok(value?.name && value?.description, `${locale} is missing ${technology.id}`);
    }
    for (const project of stackMap.projects) {
      const value = project.localeKey.split(".").reduce((current, key) => current?.[key], locales[locale]);
      assert.ok(value?.name && value?.summary, `${locale} is missing ${project.id}`);
    }
  }
});

test("the garden provides walking, discovery, projects and an accessible text fallback without a list toggle", () => {
  assert.match(html, /id="garden-canvas"[^>]*tabindex="0"/);
  assert.match(html, /id="garden-counter"[^>]*aria-live="polite"/);
  assert.match(html, /id="garden-list"[^>]*aria-labelledby="garden-list-title"/);
  assert.doesNotMatch(html, /garden-view-toggle|View as list/i);
  assert.match(gardenSource, /list\.classList\.add\("visually-hidden"\)/);
  assert.match(gardenSource, /list\.classList\.remove\("visually-hidden"\)/);
  assert.equal((html.match(/data-move="(?:up|down|left|right)"/g) ?? []).length, 4);
  assert.match(html, /id="garden-inspect"/);
  assert.match(gardenSource, /requestAnimationFrame/);
  assert.match(gardenSource, /findPath/);
  assert.match(gardenSource, /prefers-reduced-motion/);
  assert.match(gardenSource, /fillRect\(/);
  assert.match(gardenSource, /function drawWildflower/);
  assert.match(gardenSource, /py \+ 26, 22, 3/);
  assert.match(gardenSource, /updateLocale:/);
  assert.doesNotMatch(gardenSource, /localStorage|\.innerHTML\s*=|\beval\s*\(/);
  assert.match(styles, /\.garden-dpad button \{ min-width: 48px; min-height: 48px/);
  assert.match(styles, /\.garden-heading p:last-child[^}]*font-size: 17px/s);
  assert.match(styles, /\.garden-zone-list li[^}]*font: 14px/s);
});

test("the portfolio has one page route and anchor-based navigation", async () => {
  const htmlFiles = (await readdir(root)).filter((file) => file.endsWith(".html")).sort();
  assert.deepEqual(htmlFiles, ["index.html"]);
  assert.match(html, /<header\b/);
  assert.match(html, /<main\b[^>]*id="main-content"/);
  assert.match(html, /<footer\b/);
  assert.match(html, /class="skip-link"/);
  assert.match(html, /id="language-select"/);
  assert.match(html, /id="primary-menu"/);
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
  for (const anchor of ["#home", "#tech-stack"]) assert.ok(html.includes(`href="${anchor}"`), `missing ${anchor} navigation`);
  assert.doesNotMatch(html, /id="contact"|class="contact-links"|data-i18n="footer\.heading"/);
  assert.doesNotMatch(html, /(?:projects|learning|about|education)\.html/i);
  assert.doesNotMatch(mainSource, /(?:projects|learning|about|education)\.html/i);
});

test("the removed cube interaction is absent from the page and runtime", () => {
  assert.doesNotMatch(html, /data-cube|cube-face|has-cube/i);
  assert.doesNotMatch(mainSource, /cubeDestinations|initializeCubes|pointerdown|pointerup/);
  assert.doesNotMatch(styles, /cube|has-cube/i);
  for (const locale of localeCodes) assert.equal(locales[locale].cube, undefined);
});

test("student-supplied public education, subjects, projects, stack and hobbies are available", () => {
  for (const locale of localeCodes) {
    const content = JSON.stringify(locales[locale]);
    for (const token of ["Python", "Java 17", "Docker", "LinkedIn", "GitHub"]) {
      assert.ok(content.includes(token), `${locale} is missing ${token}`);
    }
    assert.equal(locales[locale].terminal.responses.courses.length, 6);
    assert.equal(locales[locale].terminal.responses.projects.length, 5);
    assert.equal(locales[locale].stack.categories.length, 8);
    assert.ok(locales[locale].terminal.responses.education.length > 20);
    assert.ok(locales[locale].terminal.responses.hobbies.length > 20);
    assert.ok(!locales[locale].stack.categories[0].tools.includes("amo_webhook.php"));
    assert.match(locales[locale].terminal.responses.about, /Almaty|Алматы/);
    assert.match(locales[locale].terminal.responses.about, /Kazakh|казах|қазақ/i);
  }
  const englishContent = JSON.stringify(locales.en);
  for (const token of ["Python", "JavaScript", "TypeScript", "PHP", "FastAPI", "SQLAlchemy", "Flask", "Django REST Framework", "Angular", "React", "Vite", "Tailwind CSS", "Vitest", "WordPress", "pandas", "NumPy", "scikit-learn", "Hugging Face Transformers", "PostgreSQL", "SQLite", "Docker Compose", "Plesk", "amoCRM", "Yandex Metrica", "Google Tag Manager", "Albato", "Radist.Online", "LeetCode", "Flutter"]) {
    assert.ok(englishContent.includes(token), `stack catalog is missing ${token}`);
  }
  assert.match(html, /id="stack-grid"/);
  assert.match(html, /id="interactive-console"/);
  assert.doesNotMatch(html, /data-command="stack"|data-i18n="terminal\.commandStack"/);
  assert.doesNotMatch(JSON.stringify(locales.en.stack.categories[0]), /amo_webhook\.php/);
});

test("about copy includes Almaty, SWE focus and all three spoken languages in every locale", () => {
  const expected = {
    en: [/Almaty/i, /software engineering|SWE/i, /Kazakh/i, /Russian/i, /English/i],
    ru: [/Алматы/i, /software engineering|разработк[а-яё\s]+программного обеспечения|SWE/i, /казах/i, /русск/i, /английск/i],
    kk: [/Алматы/i, /бағдарламалық инженерия|SWE/i, /қазақ/i, /орыс/i, /ағылшын/i]
  };
  for (const locale of localeCodes) {
    const copy = `${locales[locale].home.role} ${locales[locale].home.intro} ${locales[locale].terminal.responses.about}`;
    for (const pattern of expected[locale]) assert.match(copy, pattern, `${locale} is missing ${pattern}`);
  }
});

test("the footer uses the licensed library background behind the original reduced-motion pixel animation", async () => {
  const art = await read("assets/pixel-play.svg");
  const libraryBackground = await readFile(path.join(root, "assets/library-background.png"));
  const assetRegister = await read("docs/asset-licenses.md");
  const libraryLicense = await read("assets/licenses/vscode-pets-MIT-LICENSE.txt");
  assert.match(html, /data-i18n-alt="footer\.animationAlt"/);
  assert.match(html, /id="pet-play-button"/);
  assert.match(html, /id="pet-play-caption" class="visually-hidden" role="status" aria-live="polite"/);
  assert.match(html, /class="library-backdrop" src="\.\/assets\/library-background\.png" width="2048" height="512"/);
  assert.equal(libraryBackground.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(libraryBackground.readUInt32BE(16), 2048);
  assert.equal(libraryBackground.readUInt32BE(20), 512);
  assert.match(art, /girl-arm/);
  assert.match(art, /girl-body/);
  assert.match(art, /cat-tail/);
  assert.match(art, /cat-bob/);
  assert.match(art, /catch-paw/);
  assert.match(art, /ball-flight/);
  assert.match(art, /scale\(\.78\)/);
  assert.match(art, /prefers-reduced-motion: reduce/);
  assert.match(art, /viewBox="0 0 1440 220"/);
  assert.doesNotMatch(art, /<rect width="1440" height="220" fill=/);
  assert.doesNotMatch(art, /Original rose library shelves/);
  assert.doesNotMatch(art, /fill="#(?:FFF1F2|FFFFFF)"/i);
  assert.match(html, /class="pixel-scene"[^>]+width="1440" height="220"/);
  assert.match(styles, /\.footer-inner\s*\{[^}]*padding:\s*42px 0 0/s);
  assert.match(styles, /\.footer-art\s*\{[^}]*left:\s*50%;[^}]*width:\s*100vw;[^}]*margin:\s*0;[^}]*transform:\s*translateX\(-50%\)[^}]*aspect-ratio:\s*4 \/ 1/s);
  assert.match(styles, /\.library-backdrop\s*\{[^}]*object-fit:\s*contain;[^}]*object-position:\s*center bottom/s);
  assert.match(styles, /\.pixel-scene\s*\{[^}]*object-fit:\s*contain/s);
  assert.doesNotMatch(styles, /\.library-backdrop\s*\{[^}]*object-fit:\s*cover/s);
  assert.match(assetRegister, /\| AST-26 \| VS Code Pets dark large library background/);
  assert.match(assetRegister, /AI-generated and adapted/);
  assert.match(libraryLicense, /Permission is hereby granted/);
  assert.match(mainSource, /initializePetPlay/);
  assert.match(mainSource, /localScenePath\}\?replay=\$\{Date\.now\(\)\}/);
  assert.match(mainSource, /reducedMotion \? 200 : 2200/);
  assert.doesNotMatch(html, /pet-fetch-ball/);
  for (const locale of localeCodes) {
    assert.ok(!("animationCaption" in locales[locale].footer), `${locale} still has a visible pet caption`);
    assert.ok(locales[locale].footer.playButton, `${locale} is missing the pet play label`);
    assert.ok(locales[locale].footer.animationPlaying, `${locale} is missing the pet play announcement`);
    const textFallbackDescription = { en: /screen-reader-accessible text/, ru: /Текстовая версия/, kk: /мәтіндік нұсқа/ }[locale];
    assert.match(locales[locale].garden.listDescription, textFallbackDescription, `${locale} is missing the accessible garden text description`);
  }
  assert.match(locales.en.footer.animationAlt, /smaller orange cat to catch/);
  assert.match(locales.en.footer.animationPlaying, /throws the ball.*catches it/);
  assert.match(html, /id="privacy-title"/);
  assert.match(styles, /--font-body:\s*"Lucida Console", Monaco, "Cascadia Mono", Consolas, monospace/);
  assert.doesNotMatch(styles, /"Courier New"/);
  assert.match(styles, /-webkit-font-smoothing: none/);
  assert.match(styles, /--button-face:\s*#A53860/);
  assert.match(styles, /--button-hover:\s*#DA627D/);
  assert.match(styles, /\.privacy-note > p:last-child\s*\{[^}]*color:\s*var\(--accent-deep\)[^}]*font-size:\s*16px[^}]*font-weight:\s*600/s);
  for (const color of ["#FFA5AB", "#DA627D", "#A53860", "#450920"]) assert.ok(styles.includes(color), `missing palette color ${color}`);
});

test("runtime files exclude private academic results and do not implement tracking", async () => {
  const runtime = [
    html, styles, mainSource, i18nSource, gardenSource, await read("data/stack.json"),
    await read("locales/en.json"), await read("locales/ru.json"), await read("locales/kk.json")
  ].join("\n");
  assert.doesNotMatch(runtime, /\b(?:IELTS|UNT|GPA)\b/i);
  assert.doesNotMatch(runtime, /mailto:|type="email"/i);
  assert.doesNotMatch(runtime, /document\.cookie|gtag\s*\(|googletagmanager\.com|mc\.yandex|yclid=|utm_[a-z]+\s*=/i);
  assert.doesNotMatch(runtime, /type="password"|api[_-]?key\s*[:=]/i);
  assert.match(locales.en.privacy.body, /does not load analytics or tracking scripts/i);
  assert.match(locales.ru.privacy.body, /не загружает скрипты аналитики или отслеживания/i);
  assert.match(locales.kk.privacy.body, /аналитика не бақылау скрипттерін жүктемейді/i);
});

test("language preference honors URL values and safely falls back when storage fails", () => {
  assert.equal(getPreferredLocale("?lang=kk", { getItem: () => "ru" }), "kk");
  assert.equal(getPreferredLocale("?lang=unknown", { getItem: () => "ru" }), "ru");
  assert.equal(getPreferredLocale("", { getItem: () => "fr" }), "en");
  assert.equal(getPreferredLocale("", { getItem: () => { throw new Error("storage blocked"); } }), "en");
  assert.equal(getPreferredLocale("", null), "en");
});

test("language switching updates copy, metadata, page language, URL and preference", async () => {
  const translatedNodes = [];
  for (const match of html.matchAll(/data-i18n="([^"]+)"/g)) translatedNodes.push({ dataset: { i18n: match[1] }, textContent: "English snapshot", setAttribute(name, value) { this[name] = value; } });
  for (const match of html.matchAll(/data-i18n-aria-label="([^"]+)"/g)) translatedNodes.push({ dataset: { i18nAriaLabel: match[1] }, setAttribute(name, value) { this[name] = value; } });
  for (const match of html.matchAll(/data-i18n-content="([^"]+)"/g)) translatedNodes.push({ dataset: { i18nContent: match[1] }, setAttribute(name, value) { this[name] = value; } });
  for (const match of html.matchAll(/data-i18n-alt="([^"]+)"/g)) translatedNodes.push({ dataset: { i18nAlt: match[1] }, setAttribute(name, value) { this[name] = value; } });

  const languageSelect = { value: "en" };
  const status = translatedNodes.find((node) => node.dataset.i18n === "ui.languageReady");
  const storageValues = new Map();
  const fakeDocument = {
    documentElement: { lang: "en" },
    querySelectorAll(selector) {
      if (selector === "[data-i18n], [data-i18n-aria-label], [data-i18n-content], [data-i18n-alt]") return translatedNodes;
      if (selector === "[data-i18n]") return translatedNodes.filter((node) => node.dataset.i18n);
      if (selector === "[data-i18n-aria-label]") return translatedNodes.filter((node) => node.dataset.i18nAriaLabel);
      if (selector === "[data-i18n-content]") return translatedNodes.filter((node) => node.dataset.i18nContent);
      if (selector === "[data-i18n-alt]") return translatedNodes.filter((node) => node.dataset.i18nAlt);
      return [];
    },
    querySelector(selector) {
      if (selector === "#language-select") return languageSelect;
      if (selector === "#language-status") return status;
      return null;
    }
  };
  const fakeWindow = {
    location: { search: "?lang=ru", href: "https://portfolio.example/index.html?lang=ru#main-content" },
    history: { state: { original: true }, replaceState(state, _title, url) { this.lastUrl = url; } },
    localStorage: { getItem(key) { return storageValues.get(key) ?? null; }, setItem(key, value) { storageValues.set(key, value); } }
  };
  const fetchImpl = async (url) => {
    const locale = url.match(/locales\/(en|ru|kk)\.json$/)?.[1];
    return { ok: Boolean(locale), async json() { return structuredClone(locales[locale]); } };
  };

  const initial = await initializeI18n({ documentRef: fakeDocument, windowRef: fakeWindow, fetchImpl });
  assert.deepEqual(initial, { locale: "ru", loaded: true });
  assert.equal(fakeDocument.documentElement.lang, "ru");
  assert.equal(languageSelect.value, "ru");
  assert.equal(translatedNodes.find((node) => node.dataset.i18n === "meta.title.home").textContent, locales.ru.meta.title.home);
  assert.equal(translatedNodes.find((node) => node.dataset.i18nAriaLabel === "aria.primaryNavigation")["aria-label"], locales.ru.aria.primaryNavigation);
  assert.equal(translatedNodes.find((node) => node.dataset.i18nContent === "meta.description.home").content, locales.ru.meta.description.home);
  assert.equal(translatedNodes.find((node) => node.dataset.i18nAlt === "footer.animationAlt").alt, locales.ru.footer.animationAlt);
  assert.equal(storageValues.get("portfolio.locale"), "ru");

  assert.equal(await setLanguage("kk", { documentRef: fakeDocument, windowRef: fakeWindow, fetchImpl }), true);
  assert.equal(fakeDocument.documentElement.lang, "kk");
  assert.equal(languageSelect.value, "kk");
  assert.equal(fakeWindow.history.lastUrl, "/index.html?lang=kk#main-content");
  assert.equal(storageValues.get("portfolio.locale"), "kk");

  const incompleteFetch = async () => ({ ok: true, async json() { return { ...locales.ru, privacy: { ...locales.ru.privacy, body: "" } }; } });
  assert.equal(await setLanguage("ru", { documentRef: fakeDocument, windowRef: fakeWindow, fetchImpl: incompleteFetch }), false);
  assert.equal(fakeDocument.documentElement.lang, "kk");
  assert.equal(languageSelect.value, "kk");
  assert.equal(translatedNodes.find((node) => node.dataset.i18n === "home.name").textContent, locales.kk.home.name);
  assert.equal(status.textContent, locales.kk.ui.languageError);
});

test("all local asset URLs are relative and resolve; no removed route is linked", async () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  for (const fragment of [...html.matchAll(/href="#([^"]+)"/g)].map((match) => match[1])) {
    assert.ok(ids.has(fragment), `index.html has a missing fragment #${fragment}`);
  }
  const paths = [...html.matchAll(/(?:href|src)="(\.[^"]+)"/g)].map((match) => match[1]);
  for (const url of paths) {
    const file = path.resolve(root, url.replace(/^\.\//, ""));
    assert.ok(!url.endsWith(".html") || path.basename(file) === "index.html", `unexpected local page route ${url}`);
    await readFile(file);
  }
  assert.doesNotMatch(html, /(?:href|src)="\//);
  assert.doesNotMatch(html, /href="\.\/(?:projects|learning|about|education)\.html/i);
});

test("console-generated profile links use safe new-tab attributes without a footer contact block", () => {
  const links = [...mainSource.matchAll(/\["https:\/\/[^"]+",\s*"terminal\.[^"]+"\]/g)].map((match) => match[0]);
  assert.equal(links.length, 2);
  assert.doesNotMatch(html, /class="contact-links"|id="contact"/);
  assert.match(mainSource, /link\.rel = "noopener noreferrer"/);
  assert.match(mainSource, /link\.target = "_blank"/);
});

test("console uses safe local DOM output, and the page keeps accessibility and static-host safeguards", async () => {
  const commands = [...html.matchAll(/data-command="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(commands, ["help", "about", "projects", "courses", "education", "hobbies", "contact"]);
  assert.doesNotMatch(mainSource, /stackResponse|command === "stack"|tools:\s*"stack"|tech:\s*"stack"/);
  assert.match(html, /role="log"[^>]*aria-live="polite"/);
  assert.match(html, /<label for="terminal-input"/);
  assert.match(html, /id="terminal-clear"/);
  assert.match(html, /<details class="primary-menu"/);
  assert.match(mainSource, /Escape/);
  assert.match(mainSource, /textContent/);
  assert.match(mainSource, /commandAliases/);
  assert.doesNotMatch(mainSource, /\.innerHTML\s*=|\beval\s*\(|new Function\s*\(/);
  assert.match(styles, /@media \(max-width: 360px\)/);
  assert.match(styles, /@media \(max-width: 520px\)/);
  assert.match(styles, /@media \(max-width: 760px\)/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
  assert.match(styles, /:focus-visible/);
  const packageManifest = JSON.parse(await read("package.json"));
  assert.equal(Object.keys(packageManifest.dependencies ?? {}).length, 0);
  assert.equal(Object.keys(packageManifest.devDependencies ?? {}).length, 0);
});
