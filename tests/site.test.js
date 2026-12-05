import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { getPreferredLocale, initializeI18n, setLanguage, validateLocaleMessages } from "../js/i18n.js";
import { PET_STATES, PetFetchMachine } from "../js/pet-animation.js";
import { GardenProgress, findGardenPath, isWalkableCell } from "../js/garden-state.js";
import { HIDDEN_COMMANDS, TERMINAL_COMMANDS, TerminalInputHistory, completeCommand, resolveCommand } from "../js/terminal.js";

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
  return [...source.matchAll(/data-i18n(?:-aria-label|-content|-alt|-placeholder)?="([^"]+)"/g)].map((match) => match[1]);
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
    const { layers, services } = locales[locale].stack.architecture;
    assert.deepEqual(layers.map((layer) => layer.id), ["frontend", "backend", "data", "devops"]);
    const tools = new Set(layers.flatMap((layer) => layer.tools));
    for (const layer of layers) {
      assert.ok(layer.title.trim());
      assert.ok(layer.tools.length > 0);
      assert.ok(layer.tools.every((tool) => typeof tool === "string" && tool.trim()));
    }
    for (const service of services) {
      assert.ok(service.project === "site" || locales[locale].garden.projects[service.project], `${locale} service ${service.project} has no project`);
      assert.ok(service.tools.every((tool) => tools.has(tool)), `${locale} service ${service.project} uses a tool outside the layers`);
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
  assert.equal(stackMap.projects.length, 8);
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
      assert.ok(value?.name, `${locale} is missing ${technology.id}`);
      assert.equal(Object.hasOwn(value, "description"), false, `${locale} garden finding ${technology.id} should contain a name only`);
    }
    for (const project of stackMap.projects) {
      const value = project.localeKey.split(".").reduce((current, key) => current?.[key], locales[locale]);
      assert.ok(value?.name, `${locale} is missing ${project.id}`);
      assert.equal(Object.hasOwn(value, "summary"), false, `${locale} garden project ${project.id} should not include a description`);
    }
  }
  assert.doesNotMatch(gardenSource, /copy\.description|projectCopy\.summary|copy\.summary/);
  assert.doesNotMatch(gardenSource, /garden\.noProjects/);
  const technologyPanelSource = gardenSource.match(/function showTechnology\(technology\) \{([\s\S]*?)\n  \}\n\n  function showProjectShed/)?.[1];
  assert.ok(technologyPanelSource, "technology notes renderer should exist");
  assert.doesNotMatch(technologyPanelSource, /projectsFor|projectsLabel|appendToolTags|garden-project-list/);
  assert.match(technologyPanelSource, /panelProjects\.replaceChildren\(\)/);
});

test("console helper invites exploration and garden findings omit prose descriptions", () => {
  assert.doesNotMatch(html, /Walk the pixel garden to discover technologies\. Discoveries track what you explore, not skill level\./);
  assert.doesNotMatch(html, /data-i18n="stack\.description"/);
  for (const locale of localeCodes) {
    assert.match(locales[locale].terminal.description, /explore|исследуйте|таныс/i);
    assert.equal(Object.hasOwn(locales[locale].stack, "description"), false);
    assert.equal(Object.hasOwn(locales[locale].garden, "noProjects"), false);
    assert.equal(Object.hasOwn(locales[locale].garden, "projectShedDescription"), false);
  }
});

test("the garden provides walking, discovery, projects and an accessible text fallback without a list toggle", () => {
  assert.match(html, /id="garden-canvas"[^>]*tabindex="0"/);
  assert.match(html, /id="garden-counter"[^>]*aria-live="polite"/);
  assert.match(html, /id="garden-list"[^>]*aria-labelledby="garden-list-title"/);
  assert.doesNotMatch(html, /garden-view-toggle|View as list/i);
  assert.doesNotMatch(html, /garden-expand-button|garden-collapse-button|garden-zones|Expand garden|garden-zone-list/);
  assert.match(html, /id="garden-controls-copy" class="visually-hidden"/);
  assert.doesNotMatch(html, /class="garden-instructions"/);
  assert.doesNotMatch(styles, /\.garden-instructions/);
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
  assert.match(styles, /\.garden-controls\s*\{[^}]*align-items:\s*flex-end/s);
  assert.match(styles, /\.garden-heading p:last-child[^}]*font-size: 17px/s);
  assert.doesNotMatch(styles, /garden-zone-list|garden-layout\.is-expanded/);
  assert.match(html, /class="footer-snowfall" aria-hidden="true"/);
  const snowfallMarkup = html.match(/<div class="footer-snowfall"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";
  assert.equal((snowfallMarkup.match(/<i><\/i>/g) ?? []).length, 16, "footer snowfall has a sparse set of flakes");
  assert.match(styles, /@keyframes footer-snow-fall/);
  assert.match(styles, /\.footer-snowfall i \{[^}]*animation: footer-snow-fall/s);
  assert.doesNotMatch(html, /footer-snowdrift/);
  // Owner request (4 Dec 2026): snow slowly builds up on the floor and the Christmas tree while the footer is on screen.
  assert.match(html, /class="footer-snow-cover" aria-hidden="true"/);
  assert.match(styles, /@keyframes snow-build-up/);
  assert.doesNotMatch(styles, /footer-snowdrift/);
  assert.match(styles, /\.footer-snowfall i \{ top: var\(--rest-y, 35%\); translate: none; opacity: \.55; animation: none; \}/);
});

test("garden collision and pathfinding keep every discovery reachable", () => {
  const signs = new Set(stackMap.zones.map((zone) => `${zone.sign.x},${zone.sign.y}`));
  const canWalk = (x, y) => isWalkableCell(stackMap.map, signs, x, y);
  assert.equal(canWalk(stackMap.start.x, stackMap.start.y), true);
  assert.equal(canWalk(0, 0), false);
  assert.equal(canWalk(41, 20), false, "pond water is blocked");
  for (const object of stackMap.objects) {
    assert.equal(canWalk(object.x, object.y), false, `${object.id} is an obstacle`);
    const route = findGardenPath(stackMap.start, (x, y) => Math.abs(object.x - x) + Math.abs(object.y - y) === 1, canWalk);
    assert.ok(route, `${object.id} has a reachable adjacent tile`);
    assert.ok(route.every(({ x, y }) => canWalk(x, y)));
  }
});

test("garden discoveries, category rewards, journal progress and reset remain in page memory", () => {
  const technologies = stackMap.objects.filter((object) => object.type === "technology");
  const progress = new GardenProgress(technologies);
  assert.deepEqual(progress.discover("not-a-technology"), { newDiscovery: false, unlocked: [] });
  assert.deepEqual(progress.discover("python"), { newDiscovery: true, unlocked: ["first"] });
  assert.deepEqual(progress.discover("python"), { newDiscovery: false, unlocked: [] });
  assert.equal(progress.count(), 1);
  const remaining = technologies.filter((item) => item.id !== "python");
  for (const item of remaining) progress.discover(item.id);
  assert.equal(progress.count(), 20);
  assert.equal(progress.count("backend-bed"), progress.total("backend-bed"));
  for (const id of ["backend", "frontend", "data", "greenhouse", "database", "seedling", "curious", "master"]) {
    assert.ok(progress.unlocked.has(id), `${id} should be unlocked by exploration`);
  }
  progress.reset();
  assert.equal(progress.count(), 0);
  assert.equal(progress.unlocked.size, 0);
  assert.deepEqual(progress.discover("python"), { newDiscovery: true, unlocked: ["first"] });
});

test("the portfolio has one page route and anchor-based navigation", async () => {
  const htmlFiles = (await readdir(root)).filter((file) => file.endsWith(".html")).sort();
  assert.deepEqual(htmlFiles, ["404.html", "index.html"]);
  assert.match(html, /<header\b/);
  assert.match(html, /<main\b[^>]*id="main-content"/);
  assert.match(html, /<footer\b/);
  assert.match(html, /class="skip-link"/);
  assert.match(html, /id="language-picker"/);
  assert.match(html, /class="language-options" role="group" data-i18n-aria-label="aria\.languageOptions"/);
  assert.equal((html.match(/data-locale-choice=/g) ?? []).length, 3);
  assert.match(styles, /\.language-options\s*\{[^}]*background:\s*var\(--surface\)/s);
  assert.match(styles, /\.language-option\[aria-pressed="true"\][^}]*background:\s*var\(--accent\)/s);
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
    const architecture = locales[locale].stack.architecture;
    assert.equal(architecture.layers.flatMap((layer) => layer.tools).length + architecture.learning.length, 45);
    assert.ok(locales[locale].terminal.responses.education.length > 20);
    assert.ok(locales[locale].terminal.responses.hobbies.length > 20);
    assert.match(locales[locale].terminal.responses.about, /Almaty|Алматы/);
    assert.match(locales[locale].terminal.responses.about, /Kazakh|казах|қазақ/i);
  }
  const englishContent = JSON.stringify(locales.en);
  for (const token of ["Python", "JavaScript", "TypeScript", "PHP", "FastAPI", "SQLAlchemy", "Flask", "Django REST Framework", "Angular", "React", "Vite", "Tailwind CSS", "Vitest", "WordPress", "pandas", "NumPy", "scikit-learn", "Hugging Face Transformers", "PostgreSQL", "SQLite", "Docker Compose", "Vercel", "LeetCode", "Flutter"]) {
    assert.ok(englishContent.includes(token), `stack catalog is missing ${token}`);
  }
  for (const locale of localeCodes) {
    const stack = JSON.stringify(locales[locale].stack.architecture);
    assert.doesNotMatch(stack, /Plesk|hoster\.kz|unittest/i);
    assert.match(stack, /Vercel/);
  }
  assert.match(html, /id="stack-layers"/);
  assert.match(html, /id="interactive-console"/);
  assert.doesNotMatch(html, /data-command="stack"|data-i18n="terminal\.commandStack"/);
  assert.doesNotMatch(JSON.stringify(locales.en.stack.architecture), /amo_webhook\.php/);
  for (const locale of localeCodes) {
    assert.doesNotMatch(JSON.stringify(locales[locale].stack.architecture), /CRM|amoCRM|Yandex Metrica|Google Tag Manager|yclid/i);
  }
  assert.doesNotMatch(JSON.stringify(stackMap.projects), /CRM|amoCRM/i);
});

test("about details are available through the console without a separate homepage block", () => {
  const expected = {
    en: [/Almaty/i, /software engineering|SWE/i, /Kazakh/i, /Russian/i, /English/i],
    ru: [/Алматы/i, /software engineering|разработк[а-яё\s]+программного обеспечения|SWE/i, /казах/i, /русск/i, /английск/i],
    kk: [/Алматы/i, /бағдарламалық инженерия|SWE/i, /қазақ/i, /орыс/i, /ағылшын/i]
  };
  assert.doesNotMatch(html, /class="page-lead"|class="hero-footnote"|A personal record of what I study/);
  for (const locale of localeCodes) {
    assert.equal(Object.hasOwn(locales[locale].home, "intro"), false);
    assert.equal(Object.hasOwn(locales[locale].home, "note"), false);
    const copy = `${locales[locale].home.role} ${locales[locale].terminal.responses.about}`;
    for (const pattern of expected[locale]) assert.match(copy, pattern, `${locale} is missing ${pattern}`);
  }
});

test("the footer uses the licensed library background behind the original reduced-motion pixel animation", async () => {
  const art = await read("assets/pixel-play.svg");
  const libraryBackground = await readFile(path.join(root, "assets/library-background.png"));
  const assetRegister = await read("docs/asset-licenses.md");
  const libraryLicense = await read("assets/licenses/vscode-pets-MIT-LICENSE.txt");
  assert.match(html, /data-i18n-aria-label="footer\.animationAlt"/);
  assert.match(html, /id="pet-play-button"/);
  assert.match(html, /id="pet-play-caption" class="visually-hidden" role="status" aria-live="polite"/);
  assert.match(html, /class="library-backdrop" src="\.\/assets\/library-background\.png" width="2048" height="512"/);
  assert.equal(libraryBackground.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(libraryBackground.readUInt32BE(16), 2048);
  assert.equal(libraryBackground.readUInt32BE(20), 512);
  assert.match(art, /id="pet-girl"/);
  assert.match(art, /id="girl-arm"/);
  assert.match(art, /id="held-ball"/);
  assert.match(art, /id="flying-ball" visibility="hidden"/);
  assert.match(art, /id="cat-tail"/);
  assert.match(art, /id="cat-runner"/);
  const catPaws = [...art.matchAll(/id="cat-leg-(?:front|back)-(?:far|near)"/g)];
  assert.equal(catPaws.length, 4, "the original cat artwork has four paw groups");
  assert.doesNotMatch(art, /@keyframes|animation:/);
  assert.match(art, /viewBox="0 0 2048 512"/);
  assert.match(html, /<object class="pixel-scene" id="pixel-scene"[^>]+width="2048" height="512"/);
  assert.match(styles, /\.footer-inner\s*\{[^}]*padding:\s*42px 0 0/s);
  assert.match(styles, /\.footer-art\s*\{[^}]*left:\s*50%;[^}]*width:\s*100vw;[^}]*margin:\s*0;[^}]*transform:\s*translateX\(-50%\)[^}]*aspect-ratio:\s*4 \/ 1/s);
  assert.match(styles, /\.library-backdrop\s*\{[^}]*object-fit:\s*contain;[^}]*object-position:\s*center bottom/s);
  assert.match(styles, /\.pixel-scene\s*\{[^}]*object-fit:\s*contain/s);
  assert.doesNotMatch(styles, /\.library-backdrop\s*\{[^}]*object-fit:\s*cover/s);
  assert.match(assetRegister, /\| AST-26 \| VS Code Pets dark large library background/);
  assert.match(assetRegister, /AI-generated and adapted/);
  assert.match(libraryLicense, /Permission is hereby granted/);
  const petSource = await read("js/pet-animation.js");
  assert.match(mainSource, /initializePetAnimation/);
  assert.match(petSource, /IDLE:\s*"IDLE"[\s\S]*THROWING:\s*"THROWING"[\s\S]*CHASING:\s*"CHASING"[\s\S]*CATCHING:\s*"CATCHING"[\s\S]*RETURNING:\s*"RETURNING"/);
  assert.match(petSource, /getBoundingClientRect/);
  assert.match(petSource, /requestAnimationFrame/);
  for (const locale of localeCodes) {
    assert.ok(!("animationCaption" in locales[locale].footer), `${locale} still has a visible pet caption`);
    assert.ok(locales[locale].footer.playButton, `${locale} is missing the pet play label`);
    for (const state of Object.values(PET_STATES)) assert.ok(locales[locale].footer.states[state], `${locale} is missing ${state} status copy`);
    const textFallbackDescription = { en: /technology names and their related projects/, ru: /Текстовый список названий технологий/, kk: /Технология атаулары/ }[locale];
    assert.match(locales[locale].garden.listDescription, textFallbackDescription, `${locale} is missing the accessible garden text description`);
  }
  assert.match(locales.en.footer.animationAlt, /holds a ball.*cat waits/);
  assert.match(html, /id="privacy-title"/);
  assert.match(styles, /--font-body:\s*"Lucida Console", Monaco, "Cascadia Mono", Consolas, monospace/);
  assert.doesNotMatch(styles, /"Courier New"/);
  assert.match(styles, /-webkit-font-smoothing: none/);
  assert.match(styles, /--button-face:\s*#A53860/);
  assert.match(styles, /--button-hover:\s*#DA627D/);
  assert.match(styles, /\.privacy-note\s*\{[^}]*max-width:\s*740px[^}]*padding:\s*17px 0/s);
  assert.match(styles, /\.privacy-note > p:last-child\s*\{[^}]*color:\s*var\(--accent-deep\)[^}]*font-size:\s*14px[^}]*font-weight:\s*400/s);
  assert.match(styles, /@media\s*\(max-width:\s*760px\)[\s\S]*?\.privacy-note\s*\{[^}]*padding-block:\s*14px/s);
  for (const color of ["#FFA5AB", "#DA627D", "#A53860", "#450920"]) assert.ok(styles.includes(color), `missing palette color ${color}`);
});

test("the pet fetch interaction is user-triggered, sequential and replayable", () => {
  let time = 0;
  let frameCallback = null;
  let nextFrameId = 1;
  const transitions = [];
  const events = [];
  const machine = new PetFetchMachine({
    now: () => time,
    requestFrame(callback) { frameCallback = callback; return nextFrameId++; },
    cancelFrame() { frameCallback = null; },
    onPrepare: () => events.push("prepare"),
    onRelease: () => events.push("release"),
    onCatch: () => events.push("catch"),
    onStateChange: (next) => { transitions.push(next); events.push(`state:${next}`); }
  });
  const advance = (milliseconds) => {
    assert.equal(typeof frameCallback, "function", "an active animation should have one scheduled frame");
    const callback = frameCallback;
    frameCallback = null;
    time += milliseconds;
    callback(time);
  };

  assert.equal(machine.state, PET_STATES.IDLE);
  assert.equal(frameCallback, null, "the initial state schedules no animation");
  assert.equal(machine.start(), true);
  assert.equal(machine.start(), false, "a repeated activation cannot overlap the active sequence");
  assert.deepEqual(transitions, [PET_STATES.THROWING]);

  advance(520);
  assert.equal(machine.state, PET_STATES.CHASING);
  assert.ok(events.indexOf("release") < events.indexOf(`state:${PET_STATES.CHASING}`), "the ball is released before the cat starts chasing");
  advance(1050);
  assert.equal(machine.state, PET_STATES.CATCHING);
  assert.equal(events.filter((event) => event === "catch").length, 1);
  advance(1400);
  assert.equal(machine.state, PET_STATES.RETURNING);
  advance(900);
  assert.equal(machine.state, PET_STATES.IDLE);
  assert.equal(frameCallback, null, "the idle state leaves no animation frame pending");
  assert.deepEqual(transitions, ["THROWING", "CHASING", "CATCHING", "RETURNING", "IDLE"]);

  assert.equal(machine.start(), true, "the interaction can be replayed after returning to idle");
  assert.equal(events.filter((event) => event === "release").length, 1);
  machine.destroy();
});

test("reduced-motion pet play skips travel movement and preserves the one-second catch pause", () => {
  let time = 0;
  let frameCallback = null;
  const reducedFrames = [];
  const machine = new PetFetchMachine({
    now: () => time,
    reducedMotion: true,
    requestFrame(callback) { frameCallback = callback; return 1; },
    cancelFrame() { frameCallback = null; },
    onFrame: (state, progress, elapsed, reducedMotion) => reducedFrames.push({ state, progress, elapsed, reducedMotion })
  });
  const advance = (milliseconds) => {
    const callback = frameCallback;
    assert.equal(typeof callback, "function");
    frameCallback = null;
    time += milliseconds;
    callback(time);
  };

  machine.start();
  advance(1);
  assert.equal(machine.state, PET_STATES.CHASING);
  advance(1);
  assert.equal(machine.state, PET_STATES.CATCHING);
  advance(1000);
  assert.equal(machine.state, PET_STATES.RETURNING);
  advance(1);
  assert.equal(machine.state, PET_STATES.IDLE);
  assert.ok(reducedFrames.every((frame) => frame.reducedMotion));
  assert.equal(reducedFrames.some((frame) => frame.state === PET_STATES.CATCHING && frame.elapsed >= 1000), true);
  machine.destroy();
});

test("runtime files exclude private academic results and do not implement tracking", async () => {
  const runtime = [
    html, styles, mainSource, i18nSource, gardenSource, await read("data/stack.json"),
    await read("locales/en.json"), await read("locales/ru.json"), await read("locales/kk.json")
  ].join("\n");
  // The owner approved publishing IELTS 6.5 and UNT 135 on 5 Dec 2026; GPA and other records stay private.
  assert.doesNotMatch(runtime, /\bGPA\b/i);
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
  for (const match of html.matchAll(/data-i18n-placeholder="([^"]+)"/g)) translatedNodes.push({ dataset: { i18nPlaceholder: match[1] }, setAttribute(name, value) { this[name] = value; } });

  const languageCurrent = { textContent: "English" };
  const languageOptions = ["en", "ru", "kk"].map((locale, index) => ({
    dataset: { localeChoice: locale },
    textContent: ["English", "Русский", "Қазақша"][index],
    setAttribute(name, value) { this[name] = value; }
  }));
  const status = translatedNodes.find((node) => node.dataset.i18n === "ui.languageReady");
  const storageValues = new Map();
  const fakeDocument = {
    documentElement: { lang: "en" },
    querySelectorAll(selector) {
      if (selector === "[data-i18n], [data-i18n-aria-label], [data-i18n-content], [data-i18n-alt], [data-i18n-placeholder]") return translatedNodes;
      if (selector === "[data-i18n]") return translatedNodes.filter((node) => node.dataset.i18n);
      if (selector === "[data-i18n-aria-label]") return translatedNodes.filter((node) => node.dataset.i18nAriaLabel);
      if (selector === "[data-i18n-content]") return translatedNodes.filter((node) => node.dataset.i18nContent);
      if (selector === "[data-i18n-alt]") return translatedNodes.filter((node) => node.dataset.i18nAlt);
      if (selector === "[data-i18n-placeholder]") return translatedNodes.filter((node) => node.dataset.i18nPlaceholder);
      if (selector === "[data-locale-choice]") return languageOptions;
      return [];
    },
    querySelector(selector) {
      if (selector === "#language-current") return languageCurrent;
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
  assert.equal(languageCurrent.textContent, "Русский");
  assert.equal(languageOptions.find((option) => option.dataset.localeChoice === "ru")["aria-pressed"], "true");
  assert.equal(languageOptions.find((option) => option.dataset.localeChoice === "en")["aria-pressed"], "false");
  assert.equal(translatedNodes.find((node) => node.dataset.i18n === "meta.title.home").textContent, locales.ru.meta.title.home);
  assert.equal(translatedNodes.find((node) => node.dataset.i18nAriaLabel === "aria.primaryNavigation")["aria-label"], locales.ru.aria.primaryNavigation);
  assert.equal(translatedNodes.find((node) => node.dataset.i18nContent === "meta.description.home").content, locales.ru.meta.description.home);
  assert.equal(translatedNodes.find((node) => node.dataset.i18nPlaceholder === "terminal.placeholder").placeholder, locales.ru.terminal.placeholder);
  assert.equal(translatedNodes.find((node) => node.dataset.i18nAriaLabel === "footer.animationAlt")["aria-label"], locales.ru.footer.animationAlt);
  assert.equal(storageValues.get("portfolio.locale"), "ru");

  assert.equal(await setLanguage("kk", { documentRef: fakeDocument, windowRef: fakeWindow, fetchImpl }), true);
  assert.equal(fakeDocument.documentElement.lang, "kk");
  assert.equal(languageCurrent.textContent, "Қазақша");
  assert.equal(languageOptions.find((option) => option.dataset.localeChoice === "kk")["aria-pressed"], "true");
  assert.equal(fakeWindow.history.lastUrl, "/index.html?lang=kk#main-content");
  assert.equal(storageValues.get("portfolio.locale"), "kk");

  const incompleteFetch = async () => ({ ok: true, async json() { return { ...locales.ru, privacy: { ...locales.ru.privacy, body: "" } }; } });
  assert.equal(await setLanguage("ru", { documentRef: fakeDocument, windowRef: fakeWindow, fetchImpl: incompleteFetch }), false);
  assert.equal(fakeDocument.documentElement.lang, "kk");
  assert.equal(languageCurrent.textContent, "Қазақша");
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
  assert.deepEqual(TERMINAL_COMMANDS, ["help", "about", "projects", "courses", "education", "hobbies", "contact", "theme", "secret", "clear"]);
  assert.doesNotMatch(mainSource, /stackResponse|command === "stack"|tools:\s*"stack"|tech:\s*"stack"/);
  assert.match(html, /role="log"[^>]*aria-live="polite"/);
  assert.match(html, /<label class="terminal-prompt" for="terminal-input"/);
  assert.match(html, /data-i18n-placeholder="terminal\.placeholder"/);
  assert.match(mainSource, /terminalEntries\.push/);
  assert.match(mainSource, /terminalHistory\.record/);
  assert.match(html, /<details class="primary-menu"/);
  assert.match(mainSource, /Escape/);
  assert.match(mainSource, /textContent/);
  assert.doesNotMatch(mainSource, /\.innerHTML\s*=|\beval\s*\(|new Function\s*\(/);
  assert.doesNotMatch(await read("js/terminal.js"), /localStorage|sessionStorage|\.innerHTML\s*=|\beval\s*\(|new Function\s*\(/);
  assert.match(styles, /@media \(max-width: 360px\)/);
  assert.match(styles, /@media \(max-width: 520px\)/);
  assert.match(styles, /@media \(max-width: 760px\)/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
  assert.match(styles, /:focus-visible/);
  const packageManifest = JSON.parse(await read("package.json"));
  assert.equal(Object.keys(packageManifest.dependencies ?? {}).length, 0);
  assert.equal(Object.keys(packageManifest.devDependencies ?? {}).length, 0);
});

test("terminal command completion and in-memory history follow keyboard expectations", () => {
  assert.equal(resolveCommand("  WHOAMI  "), "about");
  assert.deepEqual(completeCommand("edu"), { value: "education", matches: ["education"] });
  assert.deepEqual(completeCommand("c").matches, ["courses", "contact", "clear"]);
  assert.deepEqual(completeCommand("xyz"), { value: "xyz", matches: [] });

  const history = new TerminalInputHistory(2);
  history.record("about");
  history.record("projects");
  history.record("contact");
  assert.equal(history.previous("draft"), "contact");
  assert.equal(history.previous("contact"), "projects");
  assert.equal(history.previous("projects"), "projects");
  assert.equal(history.next(), "contact");
  assert.equal(history.next(), "draft");
  assert.equal(history.next(), null);
});

test("about --site explains the build in every locale and stays out of help", () => {
  assert.deepEqual(HIDDEN_COMMANDS, ["site"]);
  assert.equal(resolveCommand("  About   --SITE "), "site");
  assert.ok(!TERMINAL_COMMANDS.includes("site"));
  for (const locale of ["en", "ru", "kk"]) {
    assert.equal(locales[locale].terminal.responses.site.length, 7);
    assert.match(locales[locale].terminal.siteHint, /about --site/);
  }
});

test("404 page is a standalone, translated, non-indexed lost-garden page", async () => {
  const notFound = await read("404.html");
  const script = await read("js/not-found.js");
  assert.match(notFound, /<meta name="robots" content="noindex">/);
  assert.match(notFound, /href="\/css\/not-found\.css"/);
  assert.match(notFound, /src="\/assets\/lost-garden\.svg"[^>]*alt=""/);
  assert.match(notFound, /href="\/"/);
  assert.doesNotMatch(html, /404\.html/);
  assert.doesNotMatch(script, /localStorage|sessionStorage|\.innerHTML\s*=|\beval\s*\(/);
  const keys = ["title", "heading", "command", "error", "body", "home", "stack"];
  for (const locale of ["en", "ru", "kk"]) {
    assert.deepEqual(Object.keys(locales[locale].notFound), keys);
  }
  for (const key of new Set([...notFound.matchAll(/data-nf="([^"]+)"/g)].map((match) => match[1]))) {
    assert.ok(keys.includes(key), `missing notFound.${key}`);
  }
  assert.match(await read("css/not-found.css"), /prefers-reduced-motion: reduce/);
});

test("education shows commits, achievement tags, completed subjects and a roadmap board, and the stack is a layered system, in every locale", async () => {
  const sectionsSource = await read("js/portfolio-sections.js");
  assert.match(html, /<section class="journey-section" id="journey"/);
  assert.match(html, /href="#journey"[^>]*data-i18n="nav\.journey"/);
  for (const id of ["git-log", "subjects-grid", "subjects-summary", "roadmap-board", "stack-layers", "architecture-layers", "architecture-service-list", "contacts", "neofetch-packages"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing #${id}`);
  }
  assert.doesNotMatch(html, /full-stack-details|id="stack-grid"|stack-manifest|git-branches|skill-detail|skill-tree|stack-roadmap/);
  assert.match(html, /href="#journey"[^>]*>Education</);
  assert.doesNotMatch(sectionsSource, /innerHTML|\beval\s*\(|new Function|localStorage|sessionStorage/);
  assert.match(mainSource, /renderArchitecture/);
  assert.match(mainSource, /renderSubjects/);
  assert.match(sectionsSource, /subjects-leaf-name/);
  assert.match(sectionsSource, /subjects-leaf-description/);
  // Semesters are tree nodes: buttons that expand one horizontal branch of subjects. The progress stripe and
  // the branch release are decorative and still under reduced motion.
  assert.match(sectionsSource, /"button", "subjects-node"/);
  assert.match(sectionsSource, /aria-expanded/);
  assert.match(sectionsSource, /aria-controls/);
  const styles = await read("css/styles.css");
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\) \{[^@]*\.roadmap-progress \{ animation: none; \}/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\) \{[^@]*\.subjects-leaf \{ animation: none; \}/);
  // Contacts: only the two public profiles, opened safely in a new tab.
  const contacts = html.slice(html.indexOf('id="contacts"'), html.indexOf("</section>", html.indexOf('id="contacts"')));
  assert.equal((contacts.match(/class="contact-card"/g) ?? []).length, 2);
  for (const link of contacts.match(/<a [^>]*>/g)) assert.match(link, /target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(contacts, /mailto:|tel:/);
  for (const locale of localeCodes) {
    const { journey } = locales[locale];
    assert.equal(journey.commits.length, 6);
    assert.deepEqual(journey.commits.map((commit) => commit.refs.join()), locales.en.journey.commits.map((commit) => commit.refs.join()));
    assert.equal(Object.hasOwn(journey, "branches"), false);
    assert.deepEqual(journey.columns.map((column) => column.id), ["achievement", "extracurricular", "plan"]);
    assert.deepEqual(journey.columns.map((column) => column.cards.length), [3, 3, 3]);
    const achievements = JSON.stringify(journey.columns[0]);
    assert.match(achievements, /IELTS · 6\.5/);
    assert.match(achievements, /135/);
    // Scores appear only in the path, never in the console or the stack.
    const elsewhere = JSON.stringify({ ...locales[locale], journey: null });
    assert.doesNotMatch(elsewhere, /IELTS|\bUNT\b|ЕНТ|ҰБТ/);
    assert.match(locales[locale].neofetch.fields.packages.value, /\{count\}/);
    // Completed subjects include their names and brief neutral summaries, with no codes, credits or grades.
    assert.deepEqual(journey.subjects.terms.map((term) => term.subjects.length), [6, 5, 5, 6]);
    assert.match(journey.subjects.summary, /\{count\}/);
    assert.match(journey.subjects.passed, /\{count\}/);
    for (const term of journey.subjects.terms) {
      for (const subject of term.subjects) {
        assert.ok(typeof subject.name === "string" && subject.name.trim(), `${locale} subject needs a name`);
        assert.ok(typeof subject.description === "string" && subject.description.trim(), `${locale} ${subject.name} needs a description`);
        assert.ok(subject.description.length <= 140, `${locale} ${subject.name} description should stay concise`);
      }
    }
    for (const column of journey.columns) assert.ok(typeof column.stamp === "string" && column.stamp.trim(), `${locale} ${column.id} stamp`);
    assert.doesNotMatch(JSON.stringify(journey.subjects), /\b[A-Z]{3,4}\s?\d{3,4}\b|\bGPA\b|\b[A-F][+-]?\s*\(|\b\d{2,3}(?:\.\d+)?\s*%|credits?|кредит/i);
  }
  const englishLayers = locales.en.stack.architecture.layers.map((layer) => layer.tools.length);
  const englishServices = locales.en.stack.architecture.services.map((service) => `${service.project}:${service.tools.length}`);
  for (const locale of localeCodes) {
    assert.deepEqual(locales[locale].stack.architecture.layers.map((layer) => layer.tools.length), englishLayers, `${locale} layers differ`);
    assert.deepEqual(locales[locale].stack.architecture.services.map((service) => `${service.project}:${service.tools.length}`), englishServices, `${locale} services differ`);
  }
  assert.deepEqual(locales.en.projects.items.map((item) => item.id), ["parkinson", "mlBatch", "stockApi"]);
});

test("vercel.json sends strict security headers that still allow the same-origin runtime", async () => {
  const config = JSON.parse(await read("vercel.json"));
  assert.equal(config.buildCommand, "");
  assert.equal(config.outputDirectory, ".");
  const rule = config.headers.find((entry) => entry.source === "/(.*)");
  assert.ok(rule, "a catch-all header rule covers every path, including 404.html");
  const headers = Object.fromEntries(rule.headers.map(({ key, value }) => [key.toLowerCase(), value]));
  const csp = Object.fromEntries(headers["content-security-policy"].split(";").map((part) => part.trim().split(/\s+/)).map(([name, ...values]) => [name, values]));
  assert.deepEqual(csp["default-src"], ["'self'"]);
  assert.deepEqual(csp["script-src"], ["'self'"]);
  assert.deepEqual(csp["style-src"], ["'self'"]);
  assert.deepEqual(csp["connect-src"], ["'self'"]);
  // The footer scene is an <object> SVG, which browsers treat as a same-origin frame.
  assert.deepEqual(csp["object-src"], ["'self'"]);
  assert.deepEqual(csp["frame-src"], ["'self'"]);
  assert.deepEqual(csp["frame-ancestors"], ["'self'"]);
  assert.deepEqual(csp["form-action"], ["'none'"]);
  assert.ok("upgrade-insecure-requests" in csp);
  assert.doesNotMatch(headers["content-security-policy"], /unsafe-inline|unsafe-eval|https?:|\*/);
  assert.equal(headers["x-content-type-options"], "nosniff");
  assert.equal(headers["x-frame-options"], "SAMEORIGIN");
  assert.equal(headers["referrer-policy"], "strict-origin-when-cross-origin");
  assert.equal(headers["cross-origin-opener-policy"], "same-origin");
  assert.match(headers["strict-transport-security"], /max-age=\d{8,}/);
  assert.match(headers["permissions-policy"], /camera=\(\).*geolocation=\(\).*microphone=\(\)/);
  for (const page of [html, await read("404.html")]) {
    assert.doesNotMatch(page, /<script(?![^>]*\bsrc=)[^>]*>|<style\b|\sstyle="|\son[a-z]+="/, "pages stay compatible with the CSP: no inline scripts, styles or handlers");
  }
});
