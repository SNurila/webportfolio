import { getMessage } from "./i18n.js";
import { ACHIEVEMENTS, GardenProgress, findGardenPath, isWalkableCell } from "./garden-state.js";

const TILE = 16;
const WALK_MS = 140;
const DIRECTIONS = Object.freeze({
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function makeElement(documentRef, tagName, className, text) {
  const element = documentRef.createElement(tagName);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function isValidMap(data) {
  return Boolean(
    data && data.tileSize === TILE && Number.isInteger(data.width) && Number.isInteger(data.height) &&
    Array.isArray(data.map) && data.map.length === data.height &&
    data.map.every((row) => Array.isArray(row) && row.length === data.width) &&
    data.start && Number.isInteger(data.start.x) && Number.isInteger(data.start.y) &&
    Array.isArray(data.zones) && Array.isArray(data.objects) && Array.isArray(data.projects)
  );
}

function renderCatalogFallback(documentRef, container, messages) {
  const categories = getMessage(messages, "stack.categories");
  const fragment = documentRef.createDocumentFragment();
  if (Array.isArray(categories)) {
    categories.forEach((category) => {
      if (typeof category?.title !== "string" || !Array.isArray(category.tools)) return;
      fragment.append(
        makeElement(documentRef, "h4", "", category.title),
        makeElement(documentRef, "p", "", category.tools.join(" · "))
      );
    });
  }
  container.replaceChildren(fragment);
}

export async function initializeGarden({
  documentRef = document,
  windowRef = window,
  messagesProvider,
  fetchImpl = globalThis.fetch
} = {}) {
  const canvas = documentRef.querySelector("#garden-canvas");
  const game = documentRef.querySelector("#garden-game");
  const list = documentRef.querySelector("#garden-list");
  const listContent = documentRef.querySelector("#garden-list-content");
  const counter = documentRef.querySelector("#garden-counter");
  const progressArea = documentRef.querySelector(".garden-progress");
  const panel = documentRef.querySelector("#garden-panel");
  const panelTitle = documentRef.querySelector("#garden-panel-title");
  const panelDescription = documentRef.querySelector("#garden-panel-description");
  const panelProjects = documentRef.querySelector("#garden-panel-projects");
  const progressTrack = documentRef.querySelector("#garden-progress-track");
  const progressFill = documentRef.querySelector("#garden-progress-fill");
  const achievementCount = documentRef.querySelector("#garden-achievement-count");
  const journalButton = documentRef.querySelector("#garden-journal-button");
  const journal = documentRef.querySelector("#garden-journal");
  const journalClose = documentRef.querySelector("#garden-journal-close");
  const journalSummary = documentRef.querySelector("#garden-journal-summary");
  const journalContent = documentRef.querySelector("#garden-journal-content");
  const resetButton = documentRef.querySelector("#garden-reset-button");
  const hintButton = documentRef.querySelector("#garden-hint-button");
  const mapMessage = documentRef.querySelector("#garden-map-message");
  let mapMessageTimer = 0;
  const achievementToast = documentRef.querySelector("#garden-achievement-toast");
  const interactionHint = documentRef.querySelector("#garden-interaction-hint");
  const panelMeta = documentRef.querySelector("#garden-panel-meta");
  const panelStamp = documentRef.querySelector("#garden-panel-stamp");

  if (!canvas || !game || !list || !listContent || !counter || !panel || !panelTitle || !panelDescription || !panelProjects) return null;

  let data;
  try {
    const response = await fetchImpl("./data/stack.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Garden map is unavailable");
    data = await response.json();
    if (!isValidMap(data)) throw new Error("Garden map is invalid");
  } catch {
    renderCatalogFallback(documentRef, listContent, messagesProvider?.());
    game.hidden = true;
    if (progressArea) progressArea.hidden = true;
    list.classList.remove("visually-hidden");
    return null;
  }

  const screenContext = canvas.getContext("2d", { alpha: false });
  // Drawing helpers paint into `context`; it points at the offscreen terrain layer only while that layer is built.
  let context = screenContext;
  if (!context) {
    renderCatalogFallback(documentRef, listContent, messagesProvider?.());
    game.hidden = true;
    if (progressArea) progressArea.hidden = true;
    list.classList.remove("visually-hidden");
    return null;
  }

  const technologies = data.objects.filter((object) => object.type === "technology");
  const objectsByCell = new Map(data.objects.map((object) => [object.x + "," + object.y, object]));
  const objectsById = new Map(data.objects.map((object) => [object.id, object]));
  const signsByCell = new Set(data.zones.map((zone) => zone.sign.x + "," + zone.sign.y));
  const progressState = new GardenProgress(technologies);
  const { discovered } = progressState;
  let reducedMotion = windowRef.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  let player = { x: data.start.x, y: data.start.y, fromX: data.start.x, fromY: data.start.y, movedAt: 0, moving: false, facing: "down" };
  let camera = { x: 0, y: 0 };
  let metrics = { cssWidth: 0, cssHeight: 0, dpr: 1, zoom: 1, viewWidth: 0, viewHeight: 0 };
  let selectedId = "";
  let pathQueue = [];
  let pathTarget = null;
  let pendingClick = null;
  let frameId = 0;
  let pathTimer = 0;
  let resizeObserver = null;
  let sceneryFrameId = 0;
  let lastSceneryFrame = 0;
  let sceneryVisible = false;
  let visibilityObserver = null;
  let toastTimer = 0;
  let discoverySparkle = null;
  // Pointer feedback: the object under the mouse, or the one tapped most recently on touch screens.
  let hoveredObject = null;
  let tapHighlight = null;
  // Where a click/tap walk is heading; shown as a small marker until the player arrives.
  let walkTarget = null;
  let hoveredSign = null;
  // The orange garden cat that trots to the nearest undiscovered plant when "Cat hint" is pressed.
  let hintCat = null;
  let hintFrameId = 0;
  let hintTimer = 0;
  // How many featured projects use each technology; plants used by 2+ projects grow a little bigger.
  const usageCount = new Map();
  data.projects.forEach((project) => project.technologyIds.forEach((id) => usageCount.set(id, (usageCount.get(id) ?? 0) + 1)));
  // Decorative wildflowers are kept off the ring of tiles around interactive objects so plants stand out.
  const nearObjectCells = new Set();
  data.objects.forEach((object) => {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) nearObjectCells.add((object.x + dx) + "," + (object.y + dy));
    }
  });
  // Static ground (tiles, beds, greenhouse, border trees) is painted once into this layer and copied each frame.
  let terrainLayer = null;
  let foregroundLayer = null;
  const waterCells = [];
  const grassTufts = [];
  data.map.forEach((row, y) => row.forEach((cell, x) => {
    if (cell === "water") waterCells.push([x, y]);
    const leafy = cell === "grass" || cell === "orchard" || cell === "flowerbed";
    if (leafy && !nearObjectCells.has(x + "," + y) && hash(x, y, 7) % 6 === 0) grassTufts.push([x, y, hash(x, y, 9)]);
  }));

  function messages() {
    return messagesProvider?.() ?? null;
  }

  function text(key, fallback) {
    const value = getMessage(messages(), key);
    return typeof value === "string" && value ? value : (fallback ?? "");
  }

  function format(key, values) {
    let output = text(key);
    Object.entries(values).forEach(([name, value]) => {
      output = output.replaceAll("{" + name + "}", String(value));
    });
    return output;
  }

  function localized(object) {
    const value = getMessage(messages(), object.localeKey);
    return value && typeof value === "object" ? value : { name: object.id };
  }

  function projectsFor(technologyId) {
    return data.projects.filter((project) => project.technologyIds.includes(technologyId));
  }

  function renderCounter(discoveryName = "") {
    counter.textContent = discoveryName
      ? format("garden.announcement", { name: discoveryName, found: discovered.size, total: technologies.length })
      : format("garden.counter", { found: discovered.size, total: technologies.length });
    if (progressTrack && progressFill) {
      progressTrack.setAttribute("aria-valuenow", String(discovered.size));
      progressFill.style.width = `${(discovered.size / technologies.length) * 100}%`;
    }
    if (achievementCount) achievementCount.textContent = format("garden.achievementCount", { count: progressState.unlocked.size });
  }

  function renderJournal() {
    if (!journalContent || !journalSummary) return;
    journalSummary.textContent = format("garden.journalSummary", {
      found: discovered.size, total: technologies.length, achievements: progressState.unlocked.size
    });
    const fragment = documentRef.createDocumentFragment();
    data.zones.forEach((zone) => {
      const zoneItems = technologies.filter((item) => item.zoneId === zone.id);
      if (!zoneItems.length) return;
      const section = makeElement(documentRef, "section", "journal-zone", "");
      const heading = makeElement(documentRef, "h4", "", text(zone.labelKey, zone.id));
      const count = makeElement(documentRef, "span", "journal-zone-count", format("garden.foundInZone", {
        found: progressState.count(zone.id), total: zoneItems.length
      }));
      heading.append(count);
      const items = makeElement(documentRef, "ul", "journal-items", "");
      zoneItems.forEach((technology) => {
        const found = discovered.has(technology.id);
        const item = makeElement(documentRef, "li", found ? "is-found" : "", "");
        item.append(
          makeElement(documentRef, "span", "journal-icon", found ? "✿" : "?"),
          makeElement(documentRef, "span", "", found ? localized(technology).name : text("garden.undiscovered"))
        );
        items.append(item);
      });
      section.append(heading, items);
      fragment.append(section);
    });
    const achievementSection = makeElement(documentRef, "section", "journal-achievements", "");
    achievementSection.append(makeElement(documentRef, "h4", "", text("garden.achievementsTitle")));
    const achievementItems = makeElement(documentRef, "ul", "journal-items", "");
    ACHIEVEMENTS.forEach(({ id }) => {
      const found = progressState.unlocked.has(id);
      const item = makeElement(documentRef, "li", found ? "is-found" : "", "");
      item.append(
        makeElement(documentRef, "span", "journal-icon", found ? "✦" : "?"),
        makeElement(documentRef, "span", "", found ? text(`garden.achievements.${id}`) : text("garden.undiscovered"))
      );
      achievementItems.append(item);
    });
    achievementSection.append(achievementItems);
    fragment.append(achievementSection);
    journalContent.replaceChildren(fragment);
  }

  function announceAchievement(ids) {
    if (!ids.length || !achievementToast) return;
    if (toastTimer) windowRef.clearTimeout(toastTimer);
    const unlockedText = `${text("garden.achievementUnlocked")} ✦ ${ids.map((id) => text(`garden.achievements.${id}`)).join(" · ")}`;
    // Finding every plant unlocks a pointer to the console's secret note.
    achievementToast.textContent = ids.includes("master") ? `${unlockedText} ${text("garden.secretUnlocked")}` : unlockedText;
    achievementToast.classList.toggle("is-master", ids.includes("master"));
    achievementToast.classList.remove("is-appearing");
    // Restart the short entrance effect when several discoveries happen in a row.
    void achievementToast.offsetWidth;
    achievementToast.classList.add("is-appearing");
    achievementToast.hidden = false;
    toastTimer = windowRef.setTimeout(() => {
      achievementToast.hidden = true;
      achievementToast.classList.remove("is-appearing", "is-master");
      toastTimer = 0;
    }, ids.includes("master") ? 7000 : 3000);
  }

  function updateInteractionHint() {
    if (!interactionHint) return;
    interactionHint.hidden = !data.objects.some((object) => Math.abs(object.x - player.x) + Math.abs(object.y - player.y) === 1);
  }

  function appendToolTags(parent, tools) {
    if (!Array.isArray(tools) || !tools.length) return;
    const tags = makeElement(documentRef, "ul", "garden-tool-tags", "");
    tools.forEach((tool) => tags.append(makeElement(documentRef, "li", "", tool)));
    parent.append(tags);
  }

  function renderList() {
    const items = makeElement(documentRef, "ul", "garden-fallback-list", "");
    technologies.forEach((technology) => {
      const copy = localized(technology);
      const item = makeElement(documentRef, "li", "", "");
      item.append(makeElement(documentRef, "h4", "", copy.name));
      const projectNames = projectsFor(technology.id).map((project) => localized(project).name);
      if (projectNames.length) {
        item.append(makeElement(documentRef, "p", "fallback-projects", text("garden.projectsLabel") + ": " + projectNames.join(" · ")));
      }
      items.append(item);
    });
    listContent.replaceChildren(items);
  }

  function addProjectCard(project) {
    const copy = localized(project);
    const item = makeElement(documentRef, "li", "", "");
    item.append(makeElement(documentRef, "strong", "", copy.name));
    appendToolTags(item, project.tools);
    return item;
  }

  function showTechnology(technology) {
    const copy = localized(technology);
    panelTitle.textContent = copy.name;
    panelDescription.textContent = "";
    const uses = usageCount.get(technology.id) ?? 0;
    const usage = uses ? ` · ${format("garden.usedIn", { count: uses })}` : "";
    if (panelMeta) panelMeta.textContent = `${text(data.zones.find((zone) => zone.id === technology.zoneId)?.labelKey ?? "garden.zones.backend")} · ${text("garden.discoveredStatus")}${usage}`;
    if (panelStamp) panelStamp.textContent = technology.zoneId === "data-orchard" ? "♣" : technology.zoneId === "database-pond" ? "◈" : "✿";
    panelProjects.replaceChildren();
  }

  function showProjectShed(shed) {
    const copy = localized(shed);
    // The shed has no per-object locale entry; use its translated label instead of the raw id.
    panelTitle.textContent = text("garden.projectShed", copy.name);
    panelDescription.textContent = "";
    const zoneLabel = text("garden.zones.shed");
    if (panelMeta) panelMeta.textContent = zoneLabel === panelTitle.textContent ? "" : zoneLabel;
    if (panelStamp) panelStamp.textContent = "⌂";
    const heading = makeElement(documentRef, "h5", "garden-projects-heading", text("garden.toolsLabel"));
    const projectList = makeElement(documentRef, "ul", "garden-shed-projects", "");
    data.projects.forEach((project) => projectList.append(addProjectCard(project)));
    panelProjects.replaceChildren(heading, projectList);
  }

  function showObject(object, countDiscovery = true) {
    selectedId = object.id;
    if (object.type === "technology") {
      const result = countDiscovery ? progressState.discover(object.id) : { newDiscovery: false, unlocked: [] };
      showTechnology(object);
      renderCounter(result.newDiscovery ? localized(object).name : "");
      renderJournal();
      announceAchievement(result.unlocked);
      if (result.newDiscovery) discoverySparkle = { x: object.x, y: object.y, at: windowRef.performance?.now?.() ?? Date.now() };
    } else {
      renderCounter();
      showProjectShed(object);
    }
    panel.scrollTop = 0;
  }

  function showNoNearby() {
    selectedId = "";
    panelTitle.textContent = text("garden.noNearbyTitle");
    panelDescription.textContent = text("garden.noNearby");
    if (panelMeta) panelMeta.textContent = "";
    panelProjects.replaceChildren();
  }

  function cellAt(x, y) {
    return data.map[y]?.[x] ?? "fence";
  }

  function walkable(x, y) {
    return isWalkableCell(data.map, signsByCell, x, y);
  }

  function cancelPath() {
    walkTarget = null;
    pathQueue = [];
    pathTarget = null;
    pendingClick = null;
    if (pathTimer) windowRef.clearTimeout(pathTimer);
    pathTimer = 0;
  }

  function findPath(goal) {
    return findGardenPath({ x: player.x, y: player.y }, goal, walkable);
  }

  function beginPath(route, target = null) {
    if (!route) return false;
    pathQueue = route;
    pathTarget = target;
    if (!route.length) {
      const immediateTarget = pathTarget;
      pathTarget = null;
      if (immediateTarget) showObject(immediateTarget);
      return true;
    }
    continuePath();
    return true;
  }

  function walkToCell(x, y) {
    if (!walkable(x, y)) return false;
    const started = beginPath(findPath((targetX, targetY) => targetX === x && targetY === y));
    if (started && pathQueue.length) walkTarget = { x, y };
    return started;
  }

  function walkToObject(object) {
    const route = findPath((x, y) => Math.abs(object.x - x) + Math.abs(object.y - y) === 1);
    const started = beginPath(route, object);
    if (started && (pathQueue.length || player.moving)) walkTarget = { x: object.x, y: object.y, object: true };
    return started;
  }

  function continuePath() {
    pathTimer = 0;
    if (!pathQueue.length) {
      const target = pathTarget;
      pathTarget = null;
      if (target) showObject(target);
      return;
    }
    const next = pathQueue.shift();
    const moved = movePlayer(next.x - player.x, next.y - player.y, true);
    if (!moved) cancelPath();
  }

  function completeMove() {
    player.moving = false;
    if (!pathQueue.length && !pendingClick) walkTarget = null;
    updateInteractionHint();
    draw();
    if (pendingClick) {
      const action = pendingClick;
      pendingClick = null;
      cancelPath();
      if (action.object) walkToObject(action.object);
      else walkToCell(action.x, action.y);
      return;
    }
    if (pathQueue.length) {
      pathTimer = windowRef.setTimeout(continuePath, reducedMotion ? 0 : 18);
      return;
    }
    walkTarget = null;
    if (pathTarget) {
      const target = pathTarget;
      pathTarget = null;
      showObject(target);
    }
  }

  function movePlayer(dx, dy, isPathStep = false) {
    if (player.moving) return false;
    if (!isPathStep) cancelPath();
    const nextX = player.x + dx;
    const nextY = player.y + dy;
    if (!walkable(nextX, nextY)) {
      draw();
      return false;
    }
    player.fromX = player.x;
    player.fromY = player.y;
    player.facing = dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up";
    player.x = nextX;
    player.y = nextY;
    if (reducedMotion) {
      completeMove();
      return true;
    }
    player.movedAt = windowRef.performance?.now?.() ?? Date.now();
    player.moving = true;
    scheduleFrame();
    return true;
  }

  function inspectNearby() {
    const adjacent = data.objects
      .filter((object) => Math.abs(object.x - player.x) + Math.abs(object.y - player.y) === 1)
      .sort((left, right) => Number(right.type === "project-shed") - Number(left.type === "project-shed"));
    if (adjacent.length) showObject(adjacent[0]);
    else showNoNearby();
  }

  function cellFromPointer(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.floor(((event.clientX - rect.left) / metrics.zoom + camera.x) / TILE),
      y: Math.floor(((event.clientY - rect.top) / metrics.zoom + camera.y) / TILE)
    };
  }

  // Orchard trees are drawn a tile taller than their map cell, so their canopy also counts as the tree.
  function objectAtCell(x, y) {
    const direct = objectsByCell.get(x + "," + y);
    if (direct) return direct;
    const below = objectsByCell.get(x + "," + (y + 1));
    return below?.zoneId === "data-orchard" ? below : null;
  }

  function handlePointerMove(event) {
    if (!metrics.zoom || event.pointerType === "touch") return;
    const { x, y } = cellFromPointer(event);
    const object = objectAtCell(x, y);
    const sign = object ? null : data.zones.find((zone) => zone.sign.x === x && zone.sign.y === y) ?? null;
    if (object === hoveredObject && sign === hoveredSign) return;
    hoveredObject = object;
    hoveredSign = sign;
    canvas.classList.toggle("is-over-object", Boolean(object));
    if (!player.moving) draw();
  }

  function handlePointerLeave() {
    if (!hoveredObject && !hoveredSign) return;
    hoveredObject = null;
    hoveredSign = null;
    canvas.classList.remove("is-over-object");
    if (!player.moving) draw();
  }

  function handleCanvasClick(event) {
    if (!metrics.zoom) return;
    const { x, y } = cellFromPointer(event);
    const object = objectAtCell(x, y);
    if (object && event.pointerType !== "mouse") {
      tapHighlight = { object, at: windowRef.performance?.now?.() ?? Date.now() };
      windowRef.setTimeout(() => { if (!player.moving) draw(); }, 1700);
    }
    canvas.focus({ preventScroll: true });
    if (player.moving) {
      cancelPath();
      pendingClick = object ? { object } : { x, y };
      return;
    }
    cancelPath();
    const moved = object ? walkToObject(object) : walkToCell(x, y);
    if (!moved) showNoNearby();
  }

  function handleKeydown(event) {
    if (event.target.closest?.("input, textarea, select, button, a")) return;
    const key = event.key.toLowerCase();
    const direction = key === "arrowup" || key === "w" ? DIRECTIONS.up
      : key === "arrowdown" || key === "s" ? DIRECTIONS.down
        : key === "arrowleft" || key === "a" ? DIRECTIONS.left
          : key === "arrowright" || key === "d" ? DIRECTIONS.right : null;
    if (direction) {
      event.preventDefault();
      if (!event.repeat) movePlayer(direction.x, direction.y);
    } else if (key === "e" || (key === "enter" && event.target === canvas)) {
      event.preventDefault();
      inspectNearby();
    }
  }

  function resizeCanvas() {
    if (game.hidden) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(2, windowRef.devicePixelRatio || 1);
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    // Fit the whole map on wide screens; on phones keep tiles at least ~13 px and let the camera follow the player.
    const fitZoom = rect.width / (data.width * TILE);
    const zoom = clamp(rect.width < 560 ? Math.max(fitZoom, 0.82) : fitZoom, 0.45, 1.5);
    metrics = { cssWidth: rect.width, cssHeight: rect.height, dpr, zoom, viewWidth: rect.width / zoom, viewHeight: rect.height / zoom };
    context.imageSmoothingEnabled = false;
    draw();
  }

  function scheduleFrame() {
    if (!frameId) frameId = windowRef.requestAnimationFrame(animate);
  }

  function animate(time) {
    frameId = 0;
    draw(time);
    if (!player.moving) return;
    if ((time - player.movedAt) < WALK_MS) scheduleFrame();
    else completeMove();
  }

  function sceneryLoop(time) {
    sceneryFrameId = 0;
    if (!sceneryVisible || reducedMotion || documentRef.hidden) return;
    // About 30 fps keeps butterflies, petals and fireflies gliding without redrawing the map every display frame.
    if (time - lastSceneryFrame >= 32 && !player.moving) {
      lastSceneryFrame = time;
      draw(time);
    }
    sceneryFrameId = windowRef.requestAnimationFrame(sceneryLoop);
  }

  function startScenery() {
    if (sceneryFrameId || !sceneryVisible || reducedMotion || documentRef.hidden) return;
    sceneryFrameId = windowRef.requestAnimationFrame(sceneryLoop);
  }

  function stopScenery() {
    if (!sceneryFrameId) return;
    windowRef.cancelAnimationFrame(sceneryFrameId);
    sceneryFrameId = 0;
  }

  // Plants and the shed never change between frames (only when a plant is discovered), so each state is drawn
  // once into a small sprite at 4× art resolution and reused. This removes most per-frame fillRect calls.
  const spriteCache = new Map();
  function drawCached(key, x0, y0, width, height, paint) {
    let sprite = spriteCache.get(key);
    if (!sprite) {
      const scale = 4;
      sprite = documentRef.createElement("canvas");
      sprite.width = width * scale;
      sprite.height = height * scale;
      const previous = context;
      context = sprite.getContext("2d");
      context.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
      paint();
      context = previous;
      spriteCache.set(key, sprite);
    }
    context.drawImage(sprite, x0, y0, width, height);
  }

  function fillTile(color, x, y) {
    context.fillStyle = color;
    context.fillRect(x * TILE, y * TILE, TILE, TILE);
  }

  function pixel(color, x, y, width, height) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }

  function hash(x, y, salt = 0) {
    let value = Math.imul(x + 17 + salt, 374761393) + Math.imul(y + 31, 668265263);
    value = Math.imul(value ^ (value >>> 13), 1274126177);
    return (value ^ (value >>> 16)) >>> 0;
  }

  function isLeafy(type) {
    return type === "grass" || type === "orchard" || type === "flowerbed" || String(type).startsWith("plant:") || String(type).startsWith("object:");
  }

  function drawTerrain(type, x, y, time) {
    const px = x * TILE;
    const py = y * TILE;
    const seed = hash(x, y);
    // Slightly cooler greens and warmer paths, so the pink accents stand out.
    const grass = ["#6c9c64", "#72a26a", "#79a86f", "#6a9860"][seed % 4];
    const bases = {
      grass, orchard: seed % 3 ? "#659760" : "#6c9e66", path: "#c8a679",
      fence: "#574036", water: "#46b8c4", soil: x < 16 ? "#7e5644" : "#86503f", greenhouse: "#97bdb0", flowerbed: "#65985f"
    };
    fillTile(bases[type] ?? grass, x, y);
    if (type === "grass" || type === "orchard" || type === "flowerbed") {
      pixel(seed % 2 ? "#a9cf86" : "#4f8352", px + 2 + seed % 9, py + 2 + (seed >>> 4) % 9, 2, 3);
      if (seed % 5 === 0) pixel("#bfe09a", px + 11, py + 10, 2, 2);
      if (seed % 29 === 3) pixel("#5b8a4f", px + 1, py + 12, 6, 2);
      const clearOfPlants = !nearObjectCells.has(x + "," + y);
      if (clearOfPlants && type === "flowerbed" && seed % 3 === 0) drawWildflower(x, y);
      if (clearOfPlants && type === "orchard" && seed % 11 === 0) drawWildflower(x, y);
      if (clearOfPlants && type === "grass" && seed % 17 === 0) drawWildflower(x, y);
      if ((type === "grass" || type === "orchard") && seed % 41 === 0) {
        pixel("#eee1bb", px + 3, py + 8, 5, 2);
        pixel("#ae6a64", px + 4, py + 5, 3, 3);
      }
      if (clearOfPlants && type === "grass" && seed % 37 === 5) {
        pixel("#7f8a7d", px + 4, py + 9, 6, 4);
        pixel("#b5bfae", px + 5, py + 9, 3, 1);
      }
      // Fallen sakura petals on the grass.
      if (seed % 9 === 0) pixel("#ffc6cc", px + (seed >>> 3) % 13, py + (seed >>> 7) % 13, 2, 1);
      if (seed % 23 === 0) pixel("#f4a3b4", px + (seed >>> 5) % 12, py + (seed >>> 9) % 12, 1, 2);
    } else if (type === "path") {
      pixel("#e2c495", px + 1, py + 1, 8 + seed % 5, 4);
      pixel("#9c7d60", px + 1, py + 5, 10, 1);
      pixel("#ecd2a6", px + 5, py + 9, 10, 4);
      pixel("#9c7d60", px + 5, py + 13, 10, 1);
      pixel("#7d634f", px + seed % 13, py + 7, 2, 2);
      if (seed % 19 === 0) {
        pixel("#7d634f", px + 3, py + 9, 1, 3);
        pixel("#7d634f", px + 4, py + 11, 2, 1);
      }
      if (seed % 23 === 0) pixel("#7fa863", px + 2 + seed % 9, py + 12, 3, 2);
      // Soft grass edges creep over the bricks instead of a hard line.
      const blade = (bx, by, w, h) => { pixel("#6c9c64", bx, by, w, h); pixel("#8fbd73", bx, by, 1, 1); };
      if (isLeafy(cellAt(x - 1, y))) [1, 6, 11].forEach((k) => blade(px, py + ((k + seed) % 14), 2 + (seed + k) % 2, 2));
      if (isLeafy(cellAt(x + 1, y))) [3, 8, 13].forEach((k) => blade(px + 14 - (seed + k) % 2, py + ((k + seed) % 14), 2 + (seed + k) % 2, 2));
      if (isLeafy(cellAt(x, y - 1))) [2, 7, 12].forEach((k) => blade(px + ((k + seed) % 14), py, 2, 2 + (seed + k) % 2));
      if (isLeafy(cellAt(x, y + 1))) [4, 9, 14].forEach((k) => blade(px + ((k + seed) % 14), py + 14 - (seed + k) % 2, 2, 2 + (seed + k) % 2));
    } else if (type === "soil") {
      pixel(x < 16 ? "#a77555" : "#b06a52", px + 1, py + 3, 14, 2);
      pixel("#654637", px + 1, py + 12, 14, 2);
      if (seed % 4 === 0) {
        pixel("#4d7d49", px + 7, py + 8, 2, 5);
        pixel("#72a35a", px + 4, py + 7, 4, 2);
        pixel("#72a35a", px + 9, py + 6, 3, 2);
      }
    } else if (type === "greenhouse") {
      pixel("#bfe0cf", px + 1, py + 2, 14, 1);
      pixel("#d9f2e6", px + 2, py + 3, 2, 9);
      pixel("#5b877c", px + 11, py + 2, 2, 13);
      pixel("#5f8f73", px + 6, py + 11, 3, 3);
    } else if (type === "water") {
      pixel("#2f8fa0", px, py, 16, 2);
      const shift = reducedMotion ? 0 : Math.floor(time / 470) % 5;
      pixel("#a6ece6", px + 2 + (seed + shift) % 7, py + 6, 5, 2);
      if (seed % 5 === 0) pixel("#7fd6d6", px + 9 - (seed + shift) % 5, py + 11, 4, 1);
    } else if (type === "fence") {
      pixel("#b68755", px, py + 5, 16, 4);
      pixel("#d5a36b", px, py + 3, 16, 2);
      pixel("#3c292e", px + 2, py, 3, 16);
      pixel("#8f6149", px + 3, py + 1, 2, 13);
    }
  }

  function drawWildflower(x, y) {
    const px = x * TILE;
    const py = y * TILE;
    const seed = hash(x, y, 3);
    const kind = seed % 6;
    const petal = ["#FFA5AB", "#E8C870", "#FFF1F2", "#C99DE1", "#DA627D", "#9cc7e8"][(x + y) % 6];
    context.fillStyle = "#527c49";
    context.fillRect(px + 7, py + 8, 2, 6);
    context.fillRect(px + 5, py + 10, 3, 2);
    context.fillRect(px + 8, py + 11, 3, 2);
    context.fillStyle = petal;
    if (kind === 0 || kind === 1) {
      // Four-petal daisy (the original flower).
      context.fillRect(px + 6, py + 3, 3, 3);
      context.fillRect(px + 10, py + 6, 3, 3);
      context.fillRect(px + 3, py + 6, 3, 3);
      context.fillRect(px + 6, py + 9, 3, 3);
      context.fillStyle = "#fff0a8";
      context.fillRect(px + 7, py + 6, 3, 3);
    } else if (kind === 2) {
      // Tulip.
      context.fillRect(px + 5, py + 3, 6, 5);
      context.fillStyle = "rgb(69 9 32 / 22%)";
      context.fillRect(px + 7, py + 3, 2, 2);
      context.fillRect(px + 5, py + 7, 6, 1);
    } else if (kind === 3) {
      // Bell flowers on a bent stem.
      context.fillRect(px + 9, py + 4, 3, 3);
      context.fillRect(px + 4, py + 6, 3, 3);
      context.fillStyle = "#527c49";
      context.fillRect(px + 6, py + 4, 4, 1);
      context.fillRect(px + 5, py + 5, 1, 1);
    } else if (kind === 4) {
      // Tiny three-bloom cluster.
      context.fillRect(px + 4, py + 5, 2, 2);
      context.fillRect(px + 8, py + 3, 2, 2);
      context.fillRect(px + 11, py + 6, 2, 2);
      context.fillStyle = "#fff0a8";
      context.fillRect(px + 8, py + 6, 1, 1);
    } else {
      // Clover leaves with one bud.
      context.fillStyle = "#6fa35a";
      context.fillRect(px + 3, py + 9, 3, 3);
      context.fillRect(px + 10, py + 9, 3, 3);
      context.fillStyle = petal;
      context.fillRect(px + 6, py + 4, 4, 4);
      context.fillStyle = "#fff0a8";
      context.fillRect(px + 7, py + 5, 2, 2);
    }
  }

  function drawBush(px, py, bloom = false) {
    pixel("#304e3d", px + 2, py + 9, 19, 7);
    pixel("#4b7e4a", px, py + 5, 24, 8);
    pixel("#79a75b", px + 3, py + 2, 7, 6);
    pixel("#679853", px + 12, py + 1, 8, 7);
    if (bloom) {
      pixel("#ffb4bd", px + 5, py + 5, 3, 3);
      pixel("#eed078", px + 16, py + 8, 3, 3);
    }
  }

  function drawBedBorder(bounds) {
    const x = bounds.x * TILE - 2;
    const y = bounds.y * TILE - 2;
    const width = bounds.width * TILE + 4;
    const height = bounds.height * TILE + 4;
    pixel("#6b4532", x, y + height - 3, width, 3);
    pixel("#6b4532", x, y, 3, height);
    pixel("#6b4532", x + width - 3, y, 3, height);
    pixel("#b88358", x, y + height - 3, width, 1);
    pixel("#b88358", x + 1, y, 1, height);
    pixel("#b88358", x + width - 2, y, 1, height);
  }

  function drawZoneStructures() {
    const backend = data.zones.find((zone) => zone.id === "backend-bed")?.bounds;
    const seedlings = data.zones.find((zone) => zone.id === "seedling-corner")?.bounds;
    if (seedlings) drawBedBorder(seedlings);
    if (backend) {
      drawBedBorder(backend);
      // A thin irrigation line with drips along the bottom of the backend bed, and a watering can beside it.
      const pipeY = (backend.y + backend.height) * TILE - 5;
      pixel("#5f6f7a", backend.x * TILE + 2, pipeY, backend.width * TILE - 4, 2);
      pixel("#94a6b2", backend.x * TILE + 2, pipeY, backend.width * TILE - 4, 1);
      for (let i = 10; i < backend.width * TILE - 4; i += 22) pixel("#9fe3f0", backend.x * TILE + i, pipeY + 2, 1, 2);
      const canX = (backend.x + backend.width) * TILE + 2;
      const canY = (backend.y + backend.height) * TILE + 3;
      pixel("rgb(30 40 30 / 25%)", canX + 1, canY + 8, 11, 2);
      pixel("#4f7590", canX + 2, canY + 2, 8, 7);
      pixel("#79a5c2", canX + 3, canY + 3, 3, 2);
      pixel("#4f7590", canX + 10, canY + 3, 4, 2);
      pixel("#4f7590", canX + 13, canY + 1, 2, 2);
      pixel("#33536a", canX + 3, canY, 6, 1);
      pixel("#33536a", canX + 2, canY, 1, 3);
      const x = backend.x * TILE;
      const y = backend.y * TILE;
      pixel("#52392f", x, y, backend.width * TILE, 3);
      pixel("#c4925f", x, y, backend.width * TILE, 2);
      for (let i = 0; i <= backend.width; i += 3) {
        pixel("#684736", x + i * TILE, y - 3, 4, 11);
        pixel("#d8ae73", x + i * TILE + 1, y - 3, 2, 7);
      }
    }
    const greenhouse = data.zones.find((zone) => zone.id === "greenhouse")?.bounds;
    if (greenhouse) {
      const x = greenhouse.x * TILE;
      const y = greenhouse.y * TILE;
      pixel("rgb(30 50 40 / 22%)", x + greenhouse.width * TILE, y + 6, 5, greenhouse.height * TILE);
      pixel("rgb(30 50 40 / 22%)", x + 6, y + greenhouse.height * TILE, greenhouse.width * TILE - 1, 4);
      // Faint diagonal reflections on the glass.
      for (let i = 0; i < 3; i += 1) {
        const startX = x + 30 + i * 62;
        for (let step = 0; step < 26; step += 1) pixel("rgb(255 255 255 / 22%)", startX + step, y + 10 + step * 2, 2, 2);
      }
      // A warm lantern hanging inside.
      const lanternX = x + greenhouse.width * TILE - 36;
      const lanternY = y + 14;
      pixel("rgb(255 214 140 / 18%)", lanternX - 10, lanternY - 6, 26, 24);
      pixel("rgb(255 214 140 / 22%)", lanternX - 5, lanternY - 2, 16, 16);
      pixel("#3b2a2a", lanternX + 2, lanternY - 5, 2, 4);
      pixel("#3b2a2a", lanternX, lanternY - 1, 6, 8);
      pixel("#ffd27a", lanternX + 1, lanternY, 4, 6);
      pixel("#fff1c8", lanternX + 2, lanternY + 1, 2, 3);
      pixel("#315955", x, y, greenhouse.width * TILE, 4);
      pixel("#d4e5c8", x + 3, y + 1, greenhouse.width * TILE - 6, 2);
      pixel("#315955", x, y, 3, greenhouse.height * TILE);
      pixel("#315955", x + greenhouse.width * TILE - 3, y, 3, greenhouse.height * TILE);
      for (let i = 4; i < greenhouse.width; i += 4) {
        pixel("#4c8278", x + i * TILE, y, 3, greenhouse.height * TILE);
      }
    }
    const frontend = data.zones.find((zone) => zone.id === "frontend-patch")?.bounds;
    if (frontend) {
      for (let i = 0; i < frontend.width; i += 3) {
        drawBush((frontend.x + i) * TILE, frontend.y * TILE - 9, true);
      }
    }
    const orchard = data.zones.find((zone) => zone.id === "data-orchard")?.bounds;
    if (orchard) {
      for (let i = 0; i < orchard.width; i += 4) {
        drawBush((orchard.x + i) * TILE, orchard.y * TILE - 8, i % 2 === 0);
      }
    }
    // Stone bank, reeds and stepping stones decorate the existing impassable pond.
    for (let y = 19; y <= 23; y += 1) {
      pixel("#697a71", 39 * TILE - 3, y * TILE + 2, 4, 11);
      pixel("#d4bd91", 44 * TILE - 1, y * TILE + 3, 4, 10);
    }
    pixel("#9a9180", 40 * TILE + 2, 20 * TILE + 6, 13, 6);
    pixel("#b6a88c", 42 * TILE + 4, 22 * TILE + 3, 13, 7);
    pixel("#3b704d", 39 * TILE - 8, 20 * TILE - 4, 2, 15);
    pixel("#3b704d", 39 * TILE - 4, 20 * TILE - 1, 2, 12);
    pixel("#c79e68", 19 * TILE + 6, 24 * TILE + 4, 3, 11);
    pixel("#6b8b55", 19 * TILE + 3, 24 * TILE + 2, 8, 3);
    pixel("#ad8d5c", 25 * TILE + 2, 18 * TILE + 5, 8, 3);
    pixel("#57382e", 26 * TILE + 4, 18 * TILE + 4, 2, 12);
  }

  function drawPlant(technology, x, y) {
    const discoveredNow = discovered.has(technology.id);
    const px = x * TILE;
    const py = y * TILE;
    const grown = (usageCount.get(technology.id) ?? 0) >= 2;
    const variant = hash(technology.x, technology.y, 11) % 4;
    // Soft offset shadow under every plant.
    context.fillStyle = "rgb(30 50 35 / 22%)";
    context.fillRect(px + 3, py + 13, 12, 3);
    if (technology.zoneId === "data-orchard") {
      context.fillStyle = "rgb(30 50 35 / 24%)";
      context.fillRect(px - 5, py + 12, 30, 5);
      pixel("#48382e", px + 5, py + 5, 8, 13);
      pixel("#8b6249", px + 7, py + 4, 4, 13);
      pixel("#2f563a", px - 5, py - 16, 27, 21);
      pixel("#4e8a4d", px - 7, py - 10, 31, 12);
      pixel("#79aa5d", px - 2, py - 18, 20, 9);
      pixel("#91bb63", px + 1, py - 14, 8, 4);
      // Each tree bears a different fruit; found trees also burst into pink blossom.
      const fruit = ["#d9534f", "#e8c547", "#8c5ab8", "#f0913a"][variant];
      [[1, -6], [13, -10], [-3, -1], [17, -2]].forEach(([fx, fy], index) => {
        if (index < 2 || grown) {
          pixel(fruit, px + fx, py + fy, 4, 4);
          pixel("rgb(255 255 255 / 45%)", px + fx, py + fy, 1, 1);
        }
      });
      if (discoveredNow) {
        [[4, -16], [10, -13], [-4, -8], [19, -9], [8, -4]].forEach(([bx, by]) => {
          pixel("#ffc6cc", px + bx, py + by, 3, 3);
          pixel("#da627d", px + bx + 1, py + by + 1, 1, 1);
        });
      }
      return;
    }
    if (technology.zoneId === "greenhouse") {
      pixel("#684d40", px + 1, py + 8, 14, 7);
      pixel("#b87460", px + 3, py + 9, 10, 4);
      pixel("#356d51", px + 7, py + 2 - (grown ? 3 : 0), 2, 9 + (grown ? 3 : 0));
      pixel("#63a666", px + 3, py + 2, 5, 4);
      pixel("#74b471", px + 9, py + 1, 5, 5);
      if (variant % 2) pixel("#8fc77f", px + 4, py - 1, 3, 3);
      if (discoveredNow) {
        pixel("#ffa5ab", px + 6, py - 2 - (grown ? 3 : 0), 4, 4);
        pixel("#fff0a8", px + 7, py - 1 - (grown ? 3 : 0), 2, 2);
      }
      return;
    }
    if (technology.zoneId === "database-pond") {
      pixel("#48604b", px + 7, py + 5, 3, 11);
      pixel("#70ac6e", px + 2, py + 3, 6, 4);
      pixel("#70ac6e", px + 9, py + 1, 5, 5);
      pixel(discoveredNow ? "#ffb3bd" : "#e7c678", px + 5, py - 2, 5, 6);
      if (discoveredNow) pixel("#fff1c8", px + 6, py - 1, 3, 2);
      return;
    }
    if (technology.zoneId === "seedling-corner") {
      pixel("#644333", px + 2, py + 12, 12, 3);
      pixel("#386d4d", px + 7, py + 5, 2, 8);
      pixel("#7fb761", px + 3, py + 5, 5, 3);
      pixel("#7fb761", px + 9, py + 3, 5, 3);
      if (discoveredNow) pixel("#ffa5ab", px + 6, py + 1, 4, 4);
      return;
    }
    // Beds: four distinct flower shapes (daisy, tulip, rose, bells) so plants differ by shape, not only colour.
    const lift = grown ? 3 : 0;
    context.fillStyle = "#4f7f4a";
    context.fillRect(px + 7, py + 7 - lift, 2, 8 + lift);
    context.fillRect(px + 4, py + 10, 4, 2);
    context.fillRect(px + 8, py + 8, 4, 2);
    const blossom = discoveredNow ? "#DA627D" : technology.zoneId === "backend-bed" ? "#e7c273" : "#C85D78";
    const heart = discoveredNow ? "#FFF0A8" : "#FFF1F2";
    const top = py - lift;
    context.fillStyle = blossom;
    if (variant === 0) {
      context.fillRect(px + 6, top + 1, 4, 4);
      context.fillRect(px + 2, top + 4, 4, 4);
      context.fillRect(px + 10, top + 4, 4, 4);
      context.fillRect(px + 6, top + 8, 4, 4);
      context.fillStyle = heart;
      context.fillRect(px + 6, top + 4, 4, 4);
    } else if (variant === 1) {
      context.fillRect(px + 4, top + 1, 8, 7);
      context.fillStyle = "rgb(69 9 32 / 25%)";
      context.fillRect(px + 7, top + 1, 2, 3);
      context.fillStyle = heart;
      context.fillRect(px + 5, top + 2, 1, 2);
    } else if (variant === 2) {
      context.fillRect(px + 3, top + 2, 10, 8);
      context.fillStyle = "rgb(69 9 32 / 22%)";
      context.fillRect(px + 5, top + 4, 6, 4);
      context.fillStyle = blossom;
      context.fillRect(px + 6, top + 5, 4, 2);
      context.fillStyle = heart;
      context.fillRect(px + 4, top + 2, 2, 1);
    } else {
      context.fillRect(px + 2, top + 3, 5, 5);
      context.fillRect(px + 9, top + 1, 5, 5);
      context.fillStyle = heart;
      context.fillRect(px + 3, top + 7, 3, 1);
      context.fillRect(px + 10, top + 5, 3, 1);
    }
    if (grown) {
      context.fillStyle = blossom;
      context.fillRect(px + 11, py + 9, 3, 3);
      context.fillStyle = heart;
      context.fillRect(px + 12, py + 10, 1, 1);
    }
    if (discoveredNow) {
      // "Bloomed": a few loose petals around a found flower.
      pixel("#ffc6cc", px + 1, top + 1, 2, 2);
      pixel("#ffc6cc", px + 13, top + 9, 2, 2);
      pixel("#fff1c8", px + 13, top + 1, 1, 1);
    }
  }

  function drawShed(x, y) {
    const px = x * TILE;
    const py = y * TILE;
    context.fillStyle = "rgb(30 40 30 / 26%)";
    context.fillRect(px + 1, py + 13, 21, 4);
    // Walls with planks, a pitched roof, a clear door, a lit window and tools leaning on the side.
    pixel("#5b3a30", px - 1, py + 2, 18, 14);
    pixel("#9a6549", px, py + 3, 16, 12);
    [3, 8, 13].forEach((plank) => pixel("#7b4c3a", px + plank, py + 3, 1, 12));
    pixel("#6e2f3c", px - 3, py - 2, 22, 5);
    pixel("#a5525e", px - 1, py - 3, 18, 2);
    pixel("#c86b77", px + 1, py - 4, 14, 1);
    pixel("#3b2526", px + 4, py + 6, 7, 10);
    pixel("#7a4a3b", px + 5, py + 7, 5, 9);
    pixel("#5f3a31", px + 5, py + 11, 5, 1);
    pixel("#f0cd73", px + 9, py + 11, 1, 1);
    pixel("#3b2526", px + 12, py + 5, 4, 4);
    pixel("#ffe3a3", px + 13, py + 6, 2, 2);
    pixel("#c49a6c", px + 17, py - 1, 1, 15);
    pixel("#8b8f96", px + 15, py - 1, 5, 1);
    [15, 17, 19].forEach((tooth) => pixel("#8b8f96", px + tooth, py, 1, 2));
    pixel("#a8794f", px + 19, py + 3, 1, 12);
    pixel("#9aa3ab", px + 18, py + 13, 3, 3);
  }

  function objectBounds(object) {
    const px = object.x * TILE;
    const py = object.y * TILE;
    if (object.type === "project-shed") return { x: px - 3, y: py - 4, width: 22, height: 21 };
    if (object.zoneId === "data-orchard") return { x: px - 8, y: py - 19, width: 33, height: 38 };
    return { x: px - 1, y: py - 3, width: 18, height: 20 };
  }

  // A soft lantern-like glow on the ground marks every object that can be inspected.
  function drawObjectGlow(object, time) {
    const px = object.x * TILE;
    const py = object.y * TILE;
    const found = object.type !== "technology" || discovered.has(object.id);
    const breathe = reducedMotion ? 0 : Math.sin(time / 760 + object.x) * 0.08;
    const strength = (found ? 0.2 : 0.34) + breathe;
    context.fillStyle = `rgb(255 241 200 / ${strength.toFixed(3)})`;
    context.fillRect(px - 3, py + 10, 22, 4);
    context.fillRect(px - 1, py + 8, 18, 8);
    context.fillRect(px + 2, py + 7, 12, 10);
    context.fillStyle = `rgb(255 165 171 / ${(strength * 0.7).toFixed(3)})`;
    context.fillRect(px + 1, py + 15, 14, 2);
  }

  // Undiscovered plants twinkle with a small four-point star that hops between three spots.
  function drawUndiscoveredSparkle(object, time) {
    if (object.type !== "technology" || discovered.has(object.id)) return;
    const box = objectBounds(object);
    const spots = [[box.width - 3, 1], [1, 5], [box.width - 1, box.height - 8]];
    const frame = reducedMotion ? 0 : Math.floor((time + object.x * 211 + object.y * 97) / 720) % 4;
    if (frame === 3) return;
    const [dx, dy] = spots[frame];
    const x = Math.round(box.x + dx);
    const y = Math.round(box.y + dy);
    pixel("#fff6d8", x, y - 2, 1, 5);
    pixel("#fff6d8", x - 2, y, 5, 1);
    pixel("#ffffff", x, y, 1, 1);
  }

  function drawObjectOutline(object) {
    const { x, y, width, height } = objectBounds(object);
    context.fillStyle = "#450920";
    context.fillRect(x - 1, y - 1, width + 2, 1);
    context.fillRect(x - 1, y + height, width + 2, 1);
    context.fillRect(x - 1, y, 1, height);
    context.fillRect(x + width, y, 1, height);
    context.fillStyle = "#fff1eb";
    context.fillRect(x, y, width, 1);
    context.fillRect(x, y + height - 1, width, 1);
    context.fillRect(x, y, 1, height);
    context.fillRect(x + width - 1, y, 1, height);
  }

  function highlightedObject(time) {
    if (hoveredObject) return hoveredObject;
    if (tapHighlight && time - tapHighlight.at < 1600) return tapHighlight.object;
    return null;
  }

  // Name tags are drawn in screen pixels so the label stays sharp at every zoom level.
  function drawNameTag(object) {
    const label = object.type === "technology"
      ? (discovered.has(object.id) ? localized(object).name : "?")
      : text("garden.projectShed", "Shed");
    drawLabel(objectBounds(object), label);
  }

  function drawLabel(box, label) {
    const scale = metrics.dpr;
    const fontSize = Math.round(12 * scale);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.font = `700 ${fontSize}px "Lucida Console", Monaco, Consolas, monospace`;
    const padding = Math.round(5 * scale);
    const width = Math.ceil(context.measureText(label).width) + padding * 2;
    const height = fontSize + padding * 2 - Math.round(2 * scale);
    const centerX = (box.x + box.width / 2 - camera.x) * metrics.zoom * scale;
    const topY = (box.y - camera.y) * metrics.zoom * scale - height - Math.round(4 * scale);
    const x = Math.round(clamp(centerX - width / 2, 2, canvas.width - width - 2));
    const y = Math.round(Math.max(2, topY));
    context.fillStyle = "#450920";
    context.fillRect(x + Math.round(2 * scale), y + Math.round(2 * scale), width, height);
    context.fillRect(x, y, width, height);
    context.fillStyle = "#fff1eb";
    context.fillRect(x + scale, y + scale, width - 2 * scale, height - 2 * scale);
    context.fillStyle = "#450920";
    context.textBaseline = "middle";
    context.fillText(label, x + padding, y + height / 2 + scale);
    context.textBaseline = "alphabetic";
  }

  function drawWalkTarget(time) {
    if (!walkTarget || walkTarget.object) return;
    const px = walkTarget.x * TILE;
    const py = walkTarget.y * TILE;
    const lift = reducedMotion ? 0 : Math.round(Math.sin(time / 180));
    context.fillStyle = "rgb(69 9 32 / 35%)";
    context.fillRect(px + 4, py + 11, 8, 2);
    pixel("#450920", px + 7, py + 3 + lift, 2, 8);
    pixel("#450920", px + 5, py + 5 + lift, 6, 4);
    pixel("#ffa5ab", px + 7, py + 5 + lift, 2, 4);
    // Corner brackets frame the target tile so it stays visible beside the cursor.
    [[0, 0, 0, 0], [12, 0, 15, 0], [0, 15, 0, 12], [12, 15, 15, 12]].forEach(([hx, hy, vx, vy]) => {
      pixel("#fff1eb", px + hx, py + hy, 4, 1);
      pixel("#fff1eb", px + vx, py + vy, 1, 4);
    });
  }

  function drawButterfly(time, baseX, baseY, phase) {
    if (reducedMotion) return;
    const x = Math.round(baseX + Math.sin(time / 920 + phase) * 22 + Math.sin(time / 2300 + phase) * 10);
    const y = Math.round(baseY + Math.cos(time / 720 + phase) * 9);
    const open = Math.floor(time / 140 + phase * 3) % 2 === 0;
    const colors = [["#ffcad0", "#d37398"], ["#fff1c8", "#e7c576"], ["#cf99d3", "#8f5aa8"], ["#bfe3f2", "#6f9fc2"]][Math.round(phase) % 4];
    pixel("#513c50", x + 2, y + 1, 2, 5);
    if (open) {
      pixel(colors[0], x - 1, y - 1, 3, 3);
      pixel(colors[0], x + 4, y - 1, 3, 3);
      pixel(colors[1], x, y + 2, 2, 2);
      pixel(colors[1], x + 4, y + 2, 2, 2);
    } else {
      pixel(colors[0], x + 1, y - 1, 1, 4);
      pixel(colors[0], x + 4, y - 1, 1, 4);
    }
  }

  function drawGrassTufts(time) {
    grassTufts.forEach(([x, y, seed]) => {
      const px = x * TILE + 2 + seed % 9;
      const py = y * TILE + 9 + (seed >>> 5) % 4;
      const sway = reducedMotion ? 0 : Math.round(Math.sin(time / 760 + x * 0.55 + y * 0.35) * 1.2);
      pixel("#4e7944", px, py + 1, 1, 5);
      pixel("#5f8d4b", px + 2, py, 1, 6);
      pixel("#4e7944", px + 4, py + 2, 1, 4);
      pixel("#a8c471", px + 2 + sway, py - 1, 1, 2);
      pixel("#8fb862", px + sway, py, 1, 2);
      pixel("#8fb862", px + 4 + sway, py + 1, 1, 2);
    });
  }

  function drawFireflies(time) {
    if (reducedMotion) return;
    [[37, 19, 0], [43, 20, 1.7], [39, 24, 3.1], [42, 18, 4.4], [36, 22, 5.6]].forEach(([tx, ty, phase]) => {
      const glow = (Math.sin(time / 520 + phase * 2) + 1) / 2;
      if (glow < 0.2) return;
      const x = Math.round(tx * TILE + 8 + Math.sin(time / 1700 + phase) * 12);
      const y = Math.round(ty * TILE + 8 + Math.cos(time / 1300 + phase) * 7);
      context.fillStyle = `rgb(255 241 168 / ${Math.round(glow * 30)}%)`;
      context.fillRect(x - 2, y - 2, 5, 5);
      context.fillStyle = `rgb(255 246 196 / ${Math.round(40 + glow * 60)}%)`;
      context.fillRect(x, y, 1, 1);
    });
  }

  function drawPetals(time) {
    if (reducedMotion) return;
    // Petals drift down-right across the flower bed and orchard, then start again.
    [[34, 2, 0, 9], [40, 1, 2.3, 11], [3, 14, 4.1, 10], [9, 15, 1.2, 8]].forEach(([tx, ty, phase, distance]) => {
      const travel = ((time / 90 + phase * 40) % (distance * TILE));
      const x = Math.round(tx * TILE + travel * 0.6 + Math.sin(time / 600 + phase) * 4);
      const y = Math.round(ty * TILE + travel);
      pixel("#ffc6cc", x, y, 2, 1);
      pixel("#da627d", x + 1, y + 1, 1, 1);
    });
  }

  function drawForegroundGrass(playerX, playerY, time) {
    // A few blades in front of her feet when she stands on grass give the scene some depth.
    const cell = cellAt(Math.round(playerX), Math.round(playerY));
    if (cell !== "grass" && cell !== "orchard" && cell !== "flowerbed") return;
    const px = Math.round(playerX * TILE - 4);
    const py = Math.round(playerY * TILE - 8);
    const sway = reducedMotion ? 0 : Math.round(Math.sin(time / 760 + playerX) * 1);
    pixel("#4e7944", px + 3, py + 25, 1, 4);
    pixel("#5f8d4b", px + 6, py + 26, 1, 3);
    pixel("#4e7944", px + 18, py + 25, 1, 4);
    pixel("#5f8d4b", px + 21, py + 26, 1, 3);
    pixel("#8fb862", px + 3 + sway, py + 24, 1, 2);
    pixel("#8fb862", px + 18 + sway, py + 24, 1, 2);
  }

  // Round pixel crowns for the tree lines: green trees and pink sakura.
  function drawBlob(cx, cy, r, color) {
    for (let dy = -r; dy <= r; dy += 1) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      pixel(color, cx - half, cy + dy, half * 2, 1);
    }
  }

  function drawCrown(cx, cy, sakura, size = 1) {
    const r = Math.round(11 * size);
    const palette = sakura ? ["#b85a7c", "#ec9fb3", "#ffc4d0", "#fff0f3"] : ["#2a5a40", "#3c7650", "#5b965c", "#86bb6c"];
    drawBlob(cx + 2, cy + 3, r, "rgb(30 40 30 / 25%)");
    drawBlob(cx, cy, r, palette[0]);
    drawBlob(cx - 1, cy - 1, r - 2, palette[1]);
    drawBlob(cx - Math.round(r / 3), cy - Math.round(r / 3), Math.round(r / 2), palette[2]);
    pixel(palette[3], cx - Math.round(r / 2), cy - Math.round(r / 2), 3, 2);
    if (sakura) {
      pixel("#da627d", cx + 3, cy + 2, 2, 2);
      pixel("#da627d", cx - 5, cy + 4, 2, 2);
      pixel("#fff0f3", cx + 5, cy - 3, 2, 2);
    }
  }

  // Ground under the tree lines is darker, as if shaded by the canopy.
  function drawTreeLines() {
    const worldWidth = data.width * TILE;
    pixel("rgb(20 45 30 / 18%)", TILE, TILE, worldWidth - TILE * 2, 8);
  }

  function drawForegroundLayerContent() {
    const worldWidth = data.width * TILE;
    const bottom = data.height * TILE;
    // A dense tree line over the top fence (green with sakura), overlapping the first row.
    for (let x = 0, index = 0; x < worldWidth + 12; x += 20, index += 1) {
      drawCrown(x + (hash(index, 1) % 6), 9 + hash(index, 2) % 4, index % 3 === 1, 0.85 + (hash(index, 3) % 4) / 12);
    }
    // Bushes along the bottom fence; the player walks behind them on the last row.
    for (let x = 8, index = 0; x < worldWidth; x += 26, index += 1) {
      drawCrown(x + (hash(index, 4) % 9), bottom - 9 - hash(index, 5) % 3, index % 2 === 0, 0.8);
    }
    // Sakura trees leaning in over the side fences.
    [[18, 8], [18, 21], [worldWidth - 18, 7], [worldWidth - 18, 20]].forEach(([treeX, row], index) => {
      pixel("#5b3a30", treeX - 2, row * TILE, 4, 14);
      pixel("#7a4b3c", treeX - 1, row * TILE, 1, 14);
      drawCrown(treeX, row * TILE - 6, true, index % 2 ? 1 : 1.15);
    });
  }

  function drawLandmarks() {
    // Bench beside the shed.
    const benchX = 29 * TILE + 1;
    const benchY = 23 * TILE + 4;
    pixel("rgb(30 40 30 / 24%)", benchX + 1, benchY + 9, 15, 3);
    pixel("#8a5a3c", benchX, benchY + 2, 15, 3);
    pixel("#b88358", benchX, benchY + 2, 15, 1);
    pixel("#6b4532", benchX + 1, benchY + 5, 2, 5);
    pixel("#6b4532", benchX + 12, benchY + 5, 2, 5);
    // Scarecrow watching the seedling corner.
    const crowX = 24 * TILE + 3;
    const crowY = 16 * TILE - 6;
    pixel("rgb(30 40 30 / 24%)", crowX, crowY + 20, 12, 3);
    pixel("#8a5a3c", crowX + 5, crowY + 6, 2, 16);
    pixel("#8a5a3c", crowX, crowY + 9, 12, 2);
    pixel("#e8c98f", crowX + 3, crowY + 1, 6, 6);
    pixel("#a5525e", crowX + 2, crowY - 1, 8, 2);
    pixel("#450920", crowX + 4, crowY + 3, 1, 1);
    pixel("#450920", crowX + 7, crowY + 3, 1, 1);
    pixel("#da627d", crowX + 3, crowY + 7, 6, 5);
    // Dappled light under the orchard canopy.
    const orchard = data.zones.find((zone) => zone.id === "data-orchard")?.bounds;
    if (orchard) {
      for (let y = orchard.y; y < orchard.y + orchard.height; y += 1) {
        for (let x = orchard.x; x < orchard.x + orchard.width; x += 1) {
          const seed = hash(x, y, 21);
          if (seed % 4 === 0) pixel("rgb(255 240 200 / 13%)", x * TILE + seed % 8, y * TILE + (seed >>> 4) % 8, 7, 4);
          if (seed % 7 === 0) pixel("rgb(20 50 30 / 12%)", x * TILE + (seed >>> 3) % 9, y * TILE + (seed >>> 6) % 9, 6, 5);
        }
      }
    }
  }

  function drawPondLife(time) {
    const pond = { x: 38 * TILE, y: 19 * TILE, width: 5 * TILE, height: 5 * TILE };
    // Lily pads, one with a pink lotus.
    [[6, 10, false], [44, 30, true], [20, 58, false], [58, 66, false]].forEach(([dx, dy, lotus]) => {
      pixel("#3f8f57", pond.x + dx, pond.y + dy, 9, 6);
      pixel("#5fb46c", pond.x + dx + 1, pond.y + dy + 1, 6, 3);
      pixel("#46b8c4", pond.x + dx + 6, pond.y + dy, 3, 2);
      if (lotus) {
        pixel("#ffc6cc", pond.x + dx + 2, pond.y + dy - 3, 5, 4);
        pixel("#da627d", pond.x + dx + 3, pond.y + dy - 2, 3, 2);
      }
    });
    if (reducedMotion) {
      drawDuck(pond.x + 30, pond.y + 40, false);
      return;
    }
    // Ripples spread from two points.
    [[22, 24, 0], [52, 50, 1300]].forEach(([dx, dy, offset]) => {
      const age = (time + offset) % 2600 / 2600;
      const r = Math.round(2 + age * 9);
      context.fillStyle = `rgb(220 255 250 / ${Math.round((1 - age) * 55)}%)`;
      context.fillRect(pond.x + dx - r, pond.y + dy, r * 2, 1);
      context.fillRect(pond.x + dx - r + 2, pond.y + dy - 2, r * 2 - 4, 1);
      context.fillRect(pond.x + dx - r + 2, pond.y + dy + 2, r * 2 - 4, 1);
    });
    // A duck paddles slowly back and forth.
    const swim = (Math.sin(time / 5200) + 1) / 2;
    const previous = (Math.sin((time - 200) / 5200) + 1) / 2;
    drawDuck(pond.x + 8 + Math.round(swim * 50), pond.y + 36 + Math.round(Math.sin(time / 1900) * 6), swim < previous);
    // A dragonfly hovers by the reeds.
    const fx = 37 * TILE + 6 + Math.round(Math.sin(time / 700) * 8);
    const fy = 20 * TILE + Math.round(Math.cos(time / 430) * 5);
    pixel("#2f6f8f", fx, fy, 7, 1);
    const wing = Math.floor(time / 90) % 2 ? "rgb(220 245 255 / 80%)" : "rgb(220 245 255 / 45%)";
    pixel(wing, fx + 1, fy - 2, 2, 2);
    pixel(wing, fx + 4, fy - 2, 2, 2);
    pixel(wing, fx + 1, fy + 1, 2, 2);
    pixel(wing, fx + 4, fy + 1, 2, 2);
  }

  function drawDuck(x, y, faceLeft) {
    // `m` mirrors an x offset inside the 14 px wide sprite when the duck swims left.
    const m = (dx, width) => (faceLeft ? x + 14 - dx - width : x + dx);
    pixel("rgb(20 80 90 / 35%)", x - 1, y + 6, 15, 2);
    pixel("#fff8ec", m(0, 10), y + 2, 10, 5);
    pixel("#e8dcc8", m(1, 5), y + 5, 5, 2);
    pixel("#fff8ec", m(7, 4), y - 2, 4, 5);
    pixel("#f0a33a", m(11, 3), y, 3, 2);
    pixel("#2b2b2b", m(9, 1), y - 1, 1, 1);
  }

  function drawSignTag(zone) {
    const box = { x: zone.sign.x * TILE, y: zone.sign.y * TILE, width: TILE, height: TILE };
    drawLabel(box, text(zone.labelKey ?? "garden.zones.backend"));
  }

  const HINT_STEP_MS = 170;

  function nearestUndiscoveredRoute() {
    const remaining = technologies.filter((technology) => !discovered.has(technology.id));
    if (!remaining.length) return null;
    const besideOne = (x, y) => remaining.find((technology) => Math.abs(technology.x - x) + Math.abs(technology.y - y) === 1);
    const route = findPath((x, y) => Boolean(besideOne(x, y)));
    if (!route) return null;
    const end = route.length ? route[route.length - 1] : { x: player.x, y: player.y };
    return { points: [{ x: player.x, y: player.y }, ...route], target: besideOne(end.x, end.y) };
  }

  function showGardenMessage(message) {
    if (!achievementToast) return;
    if (toastTimer) windowRef.clearTimeout(toastTimer);
    achievementToast.textContent = message;
    achievementToast.classList.remove("is-appearing", "is-master");
    achievementToast.hidden = false;
    toastTimer = windowRef.setTimeout(() => {
      achievementToast.hidden = true;
      toastTimer = 0;
    }, 3500);
  }

  // Hint messages appear in a slim strip docked to the map edge farther from the cat's route,
  // so the strip never covers the cat. `focusY` is the tile row the visitor should be watching.
  function showMapMessage(message, focusY = player.y) {
    if (!mapMessage) {
      showGardenMessage(message);
      return;
    }
    windowRef.clearTimeout(mapMessageTimer);
    const rows = (canvas?.height ?? 448) / TILE;
    mapMessage.classList.toggle("is-bottom", focusY < rows / 2);
    mapMessage.textContent = message;
    mapMessage.hidden = false;
    mapMessageTimer = windowRef.setTimeout(() => { mapMessage.hidden = true; }, 4500);
  }

  function startHint() {
    const now = windowRef.performance?.now?.() ?? Date.now();
    const result = nearestUndiscoveredRoute();
    if (!result) {
      showMapMessage(text("garden.hintDone"));
      return;
    }
    const zone = data.zones.find((item) => item.id === result.target?.zoneId);
    const walkTime = (result.points.length - 1) * HINT_STEP_MS;
    hintCat = { points: result.points, startedAt: reducedMotion ? now - walkTime : now };
    const destinationY = result.points[result.points.length - 1].y;
    showMapMessage(format("garden.hintAnnounce", { zone: text(zone?.labelKey ?? "garden.zones.backend") }), destinationY);
    windowRef.clearTimeout(hintTimer);
    hintTimer = windowRef.setTimeout(() => {
      hintCat = null;
      if (!player.moving) draw();
    }, walkTime + 7000);
    if (reducedMotion) {
      draw(now);
      return;
    }
    const step = (time) => {
      hintFrameId = 0;
      if (!hintCat) return;
      if (!player.moving) draw(time);
      if (time - hintCat.startedAt < walkTime + 200) hintFrameId = windowRef.requestAnimationFrame(step);
    };
    if (!hintFrameId) hintFrameId = windowRef.requestAnimationFrame(step);
  }

  function drawHintCat(time) {
    if (!hintCat) return;
    const { points } = hintCat;
    const progress = Math.max(0, (time - hintCat.startedAt) / HINT_STEP_MS);
    const index = Math.min(points.length - 1, Math.floor(progress));
    const next = points[Math.min(points.length - 1, index + 1)];
    const current = points[index];
    const fraction = index >= points.length - 1 ? 0 : progress - index;
    const x = current.x + (next.x - current.x) * fraction;
    const y = current.y + (next.y - current.y) * fraction;
    const sitting = index >= points.length - 1;
    const faceLeft = next.x < current.x || (sitting && points.length > 1 && points[points.length - 1].x < points[points.length - 2].x);
    const px = Math.round(x * TILE) - 2;
    const py = Math.round(y * TILE) - 2;
    // `m` mirrors an x offset inside the 20 px sprite when the cat faces left.
    const m = (dx, width) => (faceLeft ? px + 20 - dx - width : px + dx);
    const line = "#7a3414";
    const fur = "#ff9f43";
    const stripe = "#d9772c";
    pixel("rgb(30 40 30 / 25%)", px + 2, py + 16, 17, 3);
    if (!sitting) {
      const stepUp = Math.floor(progress * 2) % 2;
      // Tail.
      pixel(line, m(0, 3), py + 3 + stepUp, 3, 7);
      pixel(fur, m(1, 1), py + 4 + stepUp, 1, 5);
      // Legs.
      pixel(line, m(4, 3), py + 13 - stepUp, 3, 4);
      pixel(line, m(13, 3), py + 12 + stepUp, 3, 5);
      pixel("#ffd9b3", m(4, 3), py + 16 - stepUp, 3, 1);
      pixel("#ffd9b3", m(13, 3), py + 16 + stepUp, 3, 1);
      // Body with stripes.
      pixel(line, m(2, 14), py + 7, 14, 7);
      pixel(fur, m(3, 12), py + 8, 12, 5);
      pixel(stripe, m(6, 1), py + 8, 1, 3);
      pixel(stripe, m(9, 1), py + 8, 1, 3);
      pixel("#ffe6cc", m(7, 6), py + 12, 6, 1);
      // Head, ears, face, collar.
      pixel(line, m(12, 8), py + 1, 8, 9);
      pixel(fur, m(13, 6), py + 3, 6, 6);
      pixel(line, m(12, 2), py, 2, 2);
      pixel(line, m(18, 2), py, 2, 2);
      pixel("#ffa5ab", m(13, 1), py + 2, 1, 1);
      pixel("#ffa5ab", m(18, 1), py + 2, 1, 1);
      pixel(stripe, m(15, 2), py + 3, 2, 1);
      pixel("#ffe6cc", m(16, 3), py + 6, 3, 3);
      pixel("#450920", m(17, 1), py + 5, 1, 1);
      pixel("#da627d", m(18, 1), py + 7, 1, 1);
      pixel("#da627d", m(12, 2), py + 9, 2, 2);
      pixel("#e8b94a", m(12, 1), py + 10, 1, 1);
      return;
    }
    // Sitting beside the plant with a "!" bubble and a swishing tail.
    const swish = reducedMotion ? 0 : Math.round(Math.sin(time / 260) * 1.5);
    pixel(line, m(1 + swish, 4), py + 11, 4, 6);
    pixel(fur, m(2 + swish, 2), py + 12, 2, 4);
    pixel(line, m(4, 11), py + 7, 11, 10);
    pixel(fur, m(5, 9), py + 8, 9, 8);
    pixel(stripe, m(7, 1), py + 9, 1, 3);
    pixel(stripe, m(12, 1), py + 9, 1, 3);
    pixel("#ffe6cc", m(8, 3), py + 11, 3, 5);
    pixel(line, m(5, 10), py, 10, 9);
    pixel(fur, m(6, 8), py + 2, 8, 6);
    pixel(line, m(5, 2), py - 2, 2, 3);
    pixel(line, m(13, 2), py - 2, 2, 3);
    pixel("#ffa5ab", m(6, 1), py, 1, 1);
    pixel("#ffa5ab", m(13, 1), py, 1, 1);
    pixel(stripe, m(9, 2), py + 2, 2, 1);
    pixel("#450920", m(7, 1), py + 4, 1, 2);
    pixel("#450920", m(12, 1), py + 4, 1, 2);
    pixel("#fff1eb", m(7, 1), py + 4, 1, 1);
    pixel("#fff1eb", m(12, 1), py + 4, 1, 1);
    pixel("#ffe6cc", m(8, 4), py + 6, 4, 2);
    pixel("#da627d", m(9, 2), py + 6, 2, 1);
    pixel("#da627d", m(5, 10), py + 8, 10, 1);
    pixel("#e8b94a", m(9, 2), py + 9, 2, 2);
    const bob = reducedMotion ? 0 : Math.round(Math.sin(time / 300));
    pixel("#450920", px + 6, py - 16 + bob, 9, 11);
    pixel("#fff1eb", px + 7, py - 15 + bob, 7, 9);
    pixel("#a53860", px + 10, py - 14 + bob, 1, 5);
    pixel("#a53860", px + 10, py - 8 + bob, 1, 1);
  }

  function buildTerrainLayer() {
    const layer = documentRef.createElement("canvas");
    layer.width = data.width * TILE;
    layer.height = data.height * TILE;
    const layerContext = layer.getContext?.("2d", { alpha: false });
    if (!layerContext) return null;
    context = layerContext;
    try {
      for (let y = 0; y < data.height; y += 1) {
        for (let x = 0; x < data.width; x += 1) {
          const cell = cellAt(x, y);
          const object = objectsByCell.get(x + "," + y);
          const zone = object && data.zones.find((item) => item.id === object.zoneId);
          drawTerrain(object ? zone?.terrain ?? "grass" : cell, x, y, 0);
        }
      }
      drawZoneStructures();
      drawLandmarks();
      drawTreeLines();
    } finally {
      context = screenContext;
    }
    return layer;
  }

  function buildForegroundLayer() {
    const layer = documentRef.createElement("canvas");
    layer.width = data.width * TILE;
    layer.height = data.height * TILE;
    const layerContext = layer.getContext?.("2d");
    if (!layerContext) return null;
    context = layerContext;
    try {
      drawForegroundLayerContent();
    } finally {
      context = screenContext;
    }
    return layer;
  }

  function drawAmbient(time) {
    if (reducedMotion) return;
    // Three leaves drift within short, repeatable routes so the scene stays quiet.
    [[5, 8, 0], [28, 11, 1.8], [42, 17, 3.6]].forEach(([tx, ty, phase]) => {
      const x = Math.round(tx * TILE + Math.sin(time / 1250 + phase) * 10);
      const y = Math.round(ty * TILE + (time / 220 + phase * 9) % 18);
      pixel("#b7a260", x, y, 4, 2);
      pixel("#697e49", x + 1, y + 2, 2, 2);
    });
    if (!discoverySparkle) return;
    const elapsed = time - discoverySparkle.at;
    if (elapsed >= 1000) { discoverySparkle = null; return; }
    const x = discoverySparkle.x * TILE + 8;
    const y = discoverySparkle.y * TILE + 4;
    const spread = Math.round(4 + elapsed / 110);
    [[-spread, -spread], [spread, -spread], [-spread, spread], [spread, spread]].forEach(([dx, dy]) => {
      pixel("#fff1c8", x + dx, y + dy, 3, 3);
      pixel("#da627d", x + dx + 1, y + dy - 2, 1, 7);
    });
  }

  function drawInteractionMarker(object, time) {
    const x = object.x * TILE + 4;
    const y = object.y * TILE - 15 - (reducedMotion ? 0 : Math.round(Math.sin(time / 280) * 2));
    pixel("#450920", x - 1, y - 1, 11, 12);
    pixel("#fff1eb", x, y, 9, 10);
    context.fillStyle = "#450920";
    context.font = "bold 8px monospace";
    context.fillText("E", x + 2, y + 8);
  }

  function drawSignArrow(direction, x, y) {
    context.fillStyle = "#450920";
    const arrows = {
      up: [[-1, 1], [0, 0], [1, 1], [0, 1], [0, 2]],
      down: [[-1, 1], [0, 2], [1, 1], [0, 0], [0, 1]],
      left: [[-2, 0], [-1, -1], [-1, 1], [0, 0], [1, 0]],
      right: [[2, 0], [1, -1], [1, 1], [0, 0], [-1, 0]]
    };
    (arrows[direction] ?? []).forEach(([dx, dy]) => context.fillRect(x + dx, y + dy, 2, 2));
  }

  function drawSign(zone) {
    const x = zone.sign.x;
    const y = zone.sign.y;
    const px = x * TILE;
    const py = y * TILE;
    const zoneTech = technologies.filter((technology) => technology.zoneId === zone.id);
    const found = zoneTech.length > 0 && zoneTech.every((technology) => discovered.has(technology.id));
    context.fillStyle = "#450920";
    context.fillRect(px + 7, py + 8, 2, 8);
    context.fillStyle = found ? "#DA627D" : "#A53860";
    context.fillRect(px + 1, py + 1, TILE - 2, 9);
    context.fillStyle = "#FFF1F2";
    context.fillRect(px + 3, py + 3, 4, 4);
    context.fillStyle = "#450920";
    context.fillRect(px + 8, py + 3, 5, 2);
    context.fillRect(px + 8, py + 6, 4, 2);
    if (!found) drawSignArrow(zone.sign.direction, px + 8, py + 13);
  }

  function drawPlayer(x, y, time) {
    const px = Math.round(x * TILE - 4);
    const py = Math.round(y * TILE - 8);
    const step = player.moving && !reducedMotion ? Math.round(Math.sin((time - player.movedAt) / 38) * 2) : 0;
    const breath = !player.moving && !reducedMotion ? Math.round(Math.sin(time / 650)) : 0;
    const blink = !reducedMotion && Math.floor(time / 3200) % 9 === 0 && time % 3200 < 120;
    const back = player.facing === "up";
    const eyeOffset = player.facing === "right" ? 2 : player.facing === "left" ? -1 : 0;
    context.fillStyle = "rgb(69 9 32 / 24%)";
    context.fillRect(px + 2, py + 26, 22, 3);
    // Shoes and legs.
    pixel("#450920", px + 7, py + 24 - step, 4, 5);
    pixel("#450920", px + 15, py + 24 + step, 4, 5);
    pixel("#DA627D", px + 7, py + 27 - step, 4, 2);
    pixel("#DA627D", px + 15, py + 27 + step, 4, 2);
    // Dress with outline, belt, hem and collar.
    pixel("#450920", px + 4, py + 18 + breath, 17, 9);
    pixel("#DA627D", px + 5, py + 19 + breath, 15, 7);
    pixel("#A53860", px + 5, py + 22 + breath, 15, 1);
    pixel("#BF4E6F", px + 5, py + 25 + breath, 15, 1);
    pixel("#FFA5AB", px + 7, py + 25 + breath, 1, 1);
    pixel("#FFA5AB", px + 12, py + 25 + breath, 1, 1);
    pixel("#FFA5AB", px + 17, py + 25 + breath, 1, 1);
    if (!back) pixel("#FFF1EB", px + 9, py + 19 + breath, 7, 2);
    // Arms (sleeve + hand), swinging while walking.
    pixel("#450920", px + 1, py + 19 + breath - step, 5, 7);
    pixel("#450920", px + 19, py + 19 + breath + step, 5, 7);
    pixel("#DA627D", px + 2, py + 20 + breath - step, 3, 3);
    pixel("#DA627D", px + 20, py + 20 + breath + step, 3, 3);
    pixel("#FFA5AB", px + 2, py + 23 + breath - step, 3, 2);
    pixel("#FFA5AB", px + 20, py + 23 + breath + step, 3, 2);
    // Long hair behind the shoulders, then a rounded head: outline, face, hair with highlight and a pink bow.
    pixel("#450920", px + 3, py + 9, 4, 12);
    pixel("#450920", px + 18, py + 9, 4, 12);
    pixel("#7a2947", px + 4, py + 11, 1, 8);
    pixel("#450920", px + 6, py + 1, 13, 18);
    pixel("#450920", px + 4, py + 3, 17, 14);
    if (back) {
      pixel("#5a1530", px + 5, py + 3, 15, 15);
      pixel("#7a2947", px + 8, py + 5, 8, 2);
    } else {
      pixel("#FFA5AB", px + 6, py + 7, 13, 11);
      pixel("#450920", px + 5, py + 3, 15, 5);
      pixel("#450920", px + 5, py + 7, 2, 9);
      pixel("#450920", px + 18, py + 7, 2, 7);
      pixel("#450920", px + 11 + eyeOffset, py + 7, 4, 2);
      pixel("#7a2947", px + 8, py + 4, 6, 1);
      context.fillStyle = "#450920";
      context.fillRect(px + 8 + eyeOffset, py + 11, 2, blink ? 1 : 3);
      context.fillRect(px + 14 + eyeOffset, py + 11, 2, blink ? 1 : 3);
      if (!blink) {
        pixel("#FFF1EB", px + 8 + eyeOffset, py + 11, 1, 1);
        pixel("#FFF1EB", px + 14 + eyeOffset, py + 11, 1, 1);
      }
      pixel("#F07C92", px + 7 + eyeOffset, py + 14, 2, 1);
      pixel("#F07C92", px + 16 + eyeOffset, py + 14, 2, 1);
      pixel("#A53860", px + 11 + eyeOffset, py + 15, 3, 1);
    }
    pixel("#A53860", px + 16, py, 7, 4);
    pixel("#450920", px + 19, py + 1, 1, 2);
    pixel("#FFA5AB", px + 17, py + 1, 1, 1);
    pixel("#FFA5AB", px + 21, py + 1, 1, 1);
  }

  function updateCamera(x, y) {
    const worldWidth = data.width * TILE;
    const worldHeight = data.height * TILE;
    camera.x = clamp((x + 0.5) * TILE - metrics.viewWidth / 2, 0, Math.max(0, worldWidth - metrics.viewWidth));
    camera.y = clamp((y + 0.5) * TILE - metrics.viewHeight / 2, 0, Math.max(0, worldHeight - metrics.viewHeight));
  }

  function draw(time = windowRef.performance?.now?.() ?? Date.now()) {
    if (game.hidden || !metrics.cssWidth || !metrics.cssHeight) return;
    const dpr = metrics.dpr;
    const zoom = metrics.zoom;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = "#71994f";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    const progress = player.moving ? clamp((time - player.movedAt) / WALK_MS, 0, 1) : 1;
    const playerX = player.fromX + (player.x - player.fromX) * progress;
    const playerY = player.fromY + (player.y - player.fromY) * progress;
    updateCamera(playerX, playerY);
    context.setTransform(dpr * zoom, 0, 0, dpr * zoom, -camera.x * dpr * zoom, -camera.y * dpr * zoom);
    const left = Math.max(0, Math.floor(camera.x / TILE));
    const top = Math.max(0, Math.floor(camera.y / TILE));
    const right = Math.min(data.width, Math.ceil((camera.x + metrics.viewWidth) / TILE));
    const bottom = Math.min(data.height, Math.ceil((camera.y + metrics.viewHeight) / TILE));
    if (!terrainLayer) terrainLayer = buildTerrainLayer();
    if (terrainLayer) {
      context.drawImage(terrainLayer, 0, 0);
      // Only the pond ripples change from frame to frame.
      waterCells.forEach(([x, y]) => {
        if (x >= left - 1 && x <= right && y >= top - 1 && y <= bottom) drawTerrain("water", x, y, time);
      });
    } else {
      for (let y = top; y < bottom; y += 1) {
        for (let x = left; x < right; x += 1) {
          const cell = cellAt(x, y);
          const object = objectsByCell.get(x + "," + y);
          const zone = object && data.zones.find((item) => item.id === object.zoneId);
          const terrain = object ? zone?.terrain ?? "grass" : cell;
          drawTerrain(terrain, x, y, time);
        }
      }
      drawZoneStructures();
      drawLandmarks();
      drawTreeLines();
    }
    drawPondLife(time);
    drawGrassTufts(time);
    data.objects.forEach((object) => drawObjectGlow(object, time));
    // Depth: objects on rows below the player are drawn after her, so she can walk behind trees and the shed.
    const playerRow = Math.round(playerY);
    const drawObject = (object) => {
      const px = object.x * TILE;
      const py = object.y * TILE;
      if (object.type === "technology") {
        drawCached(`plant|${object.id}|${discovered.has(object.id)}`, px - 24, py - 44, 64, 72, () => drawPlant(object, object.x, object.y));
      } else if (object.type === "project-shed") {
        drawCached("shed", px - 16, py - 20, 56, 44, () => drawShed(object.x, object.y));
      }
    };
    data.objects.filter((object) => object.y <= playerRow).forEach(drawObject);
    data.objects.forEach((object) => drawUndiscoveredSparkle(object, time));
    const highlighted = highlightedObject(time);
    if (highlighted) drawObjectOutline(highlighted);
    data.zones.forEach(drawSign);
    drawWalkTarget(time);
    if (!reducedMotion) {
      drawButterfly(time, 38 * TILE, 6 * TILE, 0);
      drawButterfly(time, 8 * TILE, 18 * TILE, 2);
      drawButterfly(time, 25 * TILE, 21 * TILE, 1);
      drawButterfly(time, 8 * TILE, 5 * TILE, 3);
    }
    drawAmbient(time);
    drawPetals(time);
    drawFireflies(time);
    drawHintCat(time);
    drawPlayer(playerX, playerY, time);
    drawForegroundGrass(playerX, playerY, time);
    data.objects.filter((object) => object.y > playerRow).forEach(drawObject);
    if (!foregroundLayer) foregroundLayer = buildForegroundLayer();
    if (foregroundLayer) context.drawImage(foregroundLayer, 0, 0);
    const nearby = data.objects.find((object) => Math.abs(object.x - player.x) + Math.abs(object.y - player.y) === 1);
    if (nearby) drawInteractionMarker(nearby, time);
    if (documentRef.documentElement?.dataset?.theme === "night") drawNightGarden(time);
    if (highlighted) drawNameTag(highlighted);
    else if (hoveredSign) drawSignTag(hoveredSign);
  }

  // Night: a blue dusk tint over the world, warm lantern and window glows, and fireflies all over the garden.
  const NIGHT_FIREFLIES = Array.from({ length: 22 }, (_, index) => [hash(index, 3, 31) % (data.width - 4) + 2, hash(index, 5, 37) % (data.height - 4) + 2, (hash(index, 7, 41) % 628) / 100]);
  function drawNightGarden(time) {
    context.fillStyle = "rgb(18 16 58 / 44%)";
    context.fillRect(0, 0, data.width * TILE, data.height * TILE);
    const greenhouse = data.zones.find((zone) => zone.id === "greenhouse")?.bounds;
    if (greenhouse) {
      const lx = (greenhouse.x + greenhouse.width) * TILE - 33;
      const ly = greenhouse.y * TILE + 17;
      context.fillStyle = "rgb(255 214 140 / 16%)";
      context.fillRect(lx - 20, ly - 16, 40, 40);
      context.fillStyle = "rgb(255 214 140 / 22%)";
      context.fillRect(lx - 10, ly - 8, 20, 22);
    }
    const shed = data.objects.find((object) => object.type === "project-shed");
    if (shed) {
      context.fillStyle = "rgb(255 220 150 / 30%)";
      context.fillRect(shed.x * TILE + 10, shed.y * TILE + 3, 10, 10);
    }
    NIGHT_FIREFLIES.forEach(([tx, ty, phase]) => {
      const glow = reducedMotion ? 0.8 : (Math.sin(time / 560 + phase * 3) + 1) / 2;
      if (glow < 0.15) return;
      const x = Math.round(tx * TILE + (reducedMotion ? 0 : Math.sin(time / 1700 + phase) * 14));
      const y = Math.round(ty * TILE + (reducedMotion ? 0 : Math.cos(time / 1300 + phase) * 9));
      context.fillStyle = `rgb(255 241 160 / ${Math.round(glow * 28)}%)`;
      context.fillRect(x - 3, y - 3, 7, 7);
      context.fillStyle = `rgb(255 248 200 / ${Math.round(50 + glow * 50)}%)`;
      context.fillRect(x, y, 2, 2);
    });
  }

  function refreshLocale() {
    renderCounter();
    renderJournal();
    renderList();
    if (interactionHint) interactionHint.textContent = text("garden.interactionHint");
    if (selectedId && objectsById.has(selectedId)) showObject(objectsById.get(selectedId), false);
    else {
      panelTitle.textContent = text("garden.panelInitialTitle");
      panelDescription.textContent = text("garden.panelInitialDescription");
      if (panelMeta) panelMeta.textContent = "";
      panelProjects.replaceChildren();
    }
    draw();
  }

  function updateReducedMotion(event) {
    reducedMotion = event.matches;
    if (!event.matches) { startScenery(); return; }
    stopScenery();
    if (frameId) windowRef.cancelAnimationFrame(frameId);
    frameId = 0;
    if (player.moving) completeMove();
  }

  function openJournal() {
    renderJournal();
    if (typeof journal?.showModal === "function") journal.showModal();
    else journal?.setAttribute("open", "");
  }

  function closeJournal() {
    if (typeof journal?.close === "function") journal.close();
    else journal?.removeAttribute("open");
    journalButton?.focus();
  }

  function resetProgress() {
    if (!windowRef.confirm(text("garden.resetConfirm"))) return;
    progressState.reset();
    hintCat = null;
    showNoNearby();
    renderCounter();
    renderJournal();
    draw();
  }

  function handleVisibilityChange() {
    if (documentRef.hidden) stopScenery();
    else startScenery();
  }

  // Set the interactive view only after the map and canvas are available.
  game.hidden = false;
  list.classList.add("visually-hidden");
  renderCounter();
  renderJournal();
  renderList();
  updateInteractionHint();
  canvas.addEventListener("click", handleCanvasClick);
  canvas.addEventListener("pointermove", handlePointerMove);
  canvas.addEventListener("pointerleave", handlePointerLeave);
  game.addEventListener("keydown", handleKeydown);
  documentRef.querySelectorAll("[data-move]").forEach((button) => {
    button.addEventListener("click", () => {
      const direction = DIRECTIONS[button.dataset.move];
      if (direction) movePlayer(direction.x, direction.y);
    });
  });
  documentRef.querySelector("#garden-inspect")?.addEventListener("click", inspectNearby);
  journalButton?.addEventListener("click", openJournal);
  journalClose?.addEventListener("click", closeJournal);
  resetButton?.addEventListener("click", resetProgress);
  hintButton?.addEventListener("click", startHint);
  documentRef.addEventListener?.("themechange", () => draw());
  documentRef.addEventListener("visibilitychange", handleVisibilityChange);
  const motionQuery = windowRef.matchMedia?.("(prefers-reduced-motion: reduce)");
  motionQuery?.addEventListener?.("change", updateReducedMotion);
  if (typeof windowRef.ResizeObserver === "function") {
    resizeObserver = new windowRef.ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);
  } else {
    windowRef.addEventListener("resize", resizeCanvas);
  }
  resizeCanvas();
  if (typeof windowRef.IntersectionObserver === "function") {
    visibilityObserver = new windowRef.IntersectionObserver((entries) => {
      sceneryVisible = entries.some((entry) => entry.isIntersecting);
      if (sceneryVisible) startScenery();
      else stopScenery();
    }, { rootMargin: "100px" });
    visibilityObserver.observe(canvas);
  } else {
    sceneryVisible = true;
    startScenery();
  }

  return {
    updateLocale: refreshLocale,
    getDiscoveredCount: () => discovered.size,
    destroy() {
      if (frameId) windowRef.cancelAnimationFrame(frameId);
      stopScenery();
      if (pathTimer) windowRef.clearTimeout(pathTimer);
      if (toastTimer) windowRef.clearTimeout(toastTimer);
      resizeObserver?.disconnect();
      visibilityObserver?.disconnect();
      motionQuery?.removeEventListener?.("change", updateReducedMotion);
      windowRef.removeEventListener("resize", resizeCanvas);
      documentRef.removeEventListener("visibilitychange", handleVisibilityChange);
    }
  };
}
