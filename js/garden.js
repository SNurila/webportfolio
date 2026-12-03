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
  const zoneList = documentRef.querySelector("#garden-zones");
  const progressTrack = documentRef.querySelector("#garden-progress-track");
  const progressFill = documentRef.querySelector("#garden-progress-fill");
  const achievementCount = documentRef.querySelector("#garden-achievement-count");
  const journalButton = documentRef.querySelector("#garden-journal-button");
  const journal = documentRef.querySelector("#garden-journal");
  const journalClose = documentRef.querySelector("#garden-journal-close");
  const journalSummary = documentRef.querySelector("#garden-journal-summary");
  const journalContent = documentRef.querySelector("#garden-journal-content");
  const expandButton = documentRef.querySelector("#garden-expand-button");
  const expandedCounter = documentRef.querySelector("#garden-expanded-counter");
  const collapseButton = documentRef.querySelector("#garden-collapse-button");
  const resetButton = documentRef.querySelector("#garden-reset-button");
  const achievementToast = documentRef.querySelector("#garden-achievement-toast");
  const interactionHint = documentRef.querySelector("#garden-interaction-hint");
  const panelMeta = documentRef.querySelector("#garden-panel-meta");
  const panelStamp = documentRef.querySelector("#garden-panel-stamp");

  if (!canvas || !game || !list || !listContent || !counter || !panel || !panelTitle || !panelDescription || !panelProjects || !zoneList) return null;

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

  const context = canvas.getContext("2d", { alpha: false });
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
  let expanded = false;
  let discoverySparkle = null;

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
    return value && typeof value === "object" ? value : { name: object.id, description: "", summary: "" };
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
    if (expandedCounter) expandedCounter.textContent = format("garden.counter", { found: discovered.size, total: technologies.length });
  }

  function renderZones() {
    const fragment = documentRef.createDocumentFragment();
    data.zones.forEach((zone) => {
      const zoneTech = technologies.filter((technology) => technology.zoneId === zone.id);
      const found = zoneTech.filter((technology) => discovered.has(technology.id)).length;
      const item = makeElement(documentRef, "li", "", "");
      item.dataset.pending = String(found < zoneTech.length);
      const marker = makeElement(documentRef, "span", "zone-marker", "");
      marker.setAttribute("aria-hidden", "true");
      item.append(marker, makeElement(documentRef, "span", "zone-name", text(zone.labelKey, zone.id)));
      if (zoneTech.length) item.append(makeElement(documentRef, "span", "zone-count", format("garden.foundInZone", { found, total: zoneTech.length })));
      fragment.append(item);
    });
    zoneList.replaceChildren(fragment);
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
    achievementToast.textContent = `${text("garden.achievementUnlocked")} ✦ ${ids.map((id) => text(`garden.achievements.${id}`)).join(" · ")}`;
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
    }, 3000);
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
      item.append(makeElement(documentRef, "p", "", copy.description));
      const projectNames = projectsFor(technology.id).map((project) => localized(project).name);
      const projectText = projectNames.length
        ? text("garden.projectsLabel") + ": " + projectNames.join(" · ")
        : text("garden.noProjects");
      item.append(makeElement(documentRef, "p", "fallback-projects", projectText));
      items.append(item);
    });
    listContent.replaceChildren(items);
  }

  function addProjectCard(project) {
    const copy = localized(project);
    const item = makeElement(documentRef, "li", "", "");
    item.append(makeElement(documentRef, "strong", "", copy.name));
    item.append(makeElement(documentRef, "p", "", copy.summary));
    appendToolTags(item, project.tools);
    return item;
  }

  function showTechnology(technology) {
    const copy = localized(technology);
    panelTitle.textContent = copy.name;
    panelDescription.textContent = copy.description;
    if (panelMeta) panelMeta.textContent = `${text(data.zones.find((zone) => zone.id === technology.zoneId)?.labelKey ?? "garden.zones.backend")} · ${text("garden.discoveredStatus")}`;
    if (panelStamp) panelStamp.textContent = technology.zoneId === "data-orchard" ? "♣" : technology.zoneId === "database-pond" ? "◈" : "✿";
    const content = documentRef.createDocumentFragment();
    content.append(makeElement(documentRef, "h5", "garden-projects-heading", text("garden.projectsLabel")));
    const relatedProjects = projectsFor(technology.id);
    if (!relatedProjects.length) {
      content.append(makeElement(documentRef, "p", "garden-project-none", text("garden.noProjects")));
    } else {
      const projectList = makeElement(documentRef, "ul", "garden-project-list", "");
      relatedProjects.forEach((project) => {
        const projectCopy = localized(project);
        const item = makeElement(documentRef, "li", "", "");
        item.append(makeElement(documentRef, "strong", "", projectCopy.name));
        item.append(makeElement(documentRef, "span", "", projectCopy.summary));
        appendToolTags(item, project.tools);
        projectList.append(item);
      });
      content.append(projectList);
    }
    panelProjects.replaceChildren(content);
  }

  function showProjectShed(shed) {
    const copy = localized(shed);
    panelTitle.textContent = copy.name;
    panelDescription.textContent = copy.description;
    if (panelMeta) panelMeta.textContent = text("garden.zones.shed");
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
      renderZones();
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
    return beginPath(findPath((targetX, targetY) => targetX === x && targetY === y));
  }

  function walkToObject(object) {
    const route = findPath((x, y) => Math.abs(object.x - x) + Math.abs(object.y - y) === 1);
    return beginPath(route, object);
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
    } else if (pathTarget) {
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

  function handleCanvasClick(event) {
    if (!metrics.zoom) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / metrics.zoom + camera.x) / TILE);
    const y = Math.floor(((event.clientY - rect.top) / metrics.zoom + camera.y) / TILE);
    const object = objectsByCell.get(x + "," + y);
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
    const zoom = clamp(rect.width / (data.width * TILE), 0.45, 1.5);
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
    if (time - lastSceneryFrame >= 100 && !player.moving) {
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

  function drawTerrain(type, x, y, time) {
    const px = x * TILE;
    const py = y * TILE;
    const seed = hash(x, y);
    const grass = ["#71994f", "#789f55", "#80a65b", "#6f9651"][seed % 4];
    const bases = {
      grass, orchard: seed % 3 ? "#648c4d" : "#6d9652", path: "#b69a72",
      fence: "#574036", water: "#3bb9bd", soil: "#815842", greenhouse: "#92b6a5", flowerbed: "#638d58"
    };
    fillTile(bases[type] ?? grass, x, y);
    if (type === "grass" || type === "orchard" || type === "flowerbed") {
      pixel(seed % 2 ? "#a8c471" : "#4e7944", px + 2 + seed % 9, py + 2 + (seed >>> 4) % 9, 2, 3);
      if (seed % 5 === 0) pixel("#bdd284", px + 11, py + 10, 2, 2);
      if (type === "flowerbed" && seed % 3 === 0) drawWildflower(x, y);
      if (type === "orchard" && seed % 11 === 0) drawWildflower(x, y);
      if (type === "grass" && seed % 17 === 0) drawWildflower(x, y);
      if ((type === "grass" || type === "orchard") && seed % 41 === 0) {
        pixel("#eee1bb", px + 3, py + 8, 5, 2);
        pixel("#ae6a64", px + 4, py + 5, 3, 3);
      }
    } else if (type === "path") {
      pixel("#d5bb8c", px + 1, py + 1, 8 + seed % 5, 4);
      pixel("#8e7b67", px + 1, py + 5, 10, 1);
      pixel("#e2c89b", px + 5, py + 9, 10, 4);
      pixel("#8e7b67", px + 5, py + 13, 10, 1);
      pixel("#755c4b", px + seed % 13, py + 7, 2, 2);
    } else if (type === "soil") {
      pixel("#a77555", px + 1, py + 3, 14, 2);
      pixel("#654637", px + 1, py + 12, 14, 2);
      if (seed % 4 === 0) {
        pixel("#4d7d49", px + 7, py + 8, 2, 5);
        pixel("#72a35a", px + 4, py + 7, 4, 2);
        pixel("#72a35a", px + 9, py + 6, 3, 2);
      }
    } else if (type === "greenhouse") {
      pixel("#b8d8c1", px + 1, py + 2, 14, 1);
      pixel("#d4eee1", px + 2, py + 3, 2, 9);
      pixel("#547f75", px + 11, py + 2, 2, 13);
      pixel("#5f8f73", px + 6, py + 11, 3, 3);
    } else if (type === "water") {
      pixel("#257e8e", px, py, 16, 2);
      const shift = reducedMotion ? 0 : Math.floor(time / 470) % 5;
      pixel("#9de9dc", px + 2 + (seed + shift) % 7, py + 6, 5, 2);
      if (seed % 4 === 0) {
        pixel("#3f9157", px + 4, py + 9, 7, 4);
        pixel("#82b96d", px + 4, py + 9, 5, 2);
      }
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
    const variation = (x + y) % 4;
    const petal = ["#FFA5AB", "#E8C870", "#FFF1F2", "#C99DE1"][variation];
    context.fillStyle = "#527c49";
    context.fillRect(px + 7, py + 8, 2, 6);
    context.fillRect(px + 5, py + 10, 3, 2);
    context.fillRect(px + 8, py + 11, 3, 2);
    context.fillStyle = petal;
    context.fillRect(px + 6, py + 3, 3, 3);
    context.fillRect(px + 10, py + 6, 3, 3);
    context.fillRect(px + 3, py + 6, 3, 3);
    context.fillRect(px + 6, py + 9, 3, 3);
    context.fillStyle = "#fff0a8";
    context.fillRect(px + 7, py + 6, 3, 3);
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

  function drawZoneStructures() {
    const backend = data.zones.find((zone) => zone.id === "backend-bed")?.bounds;
    if (backend) {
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
    if (technology.zoneId === "data-orchard") {
      pixel("#48382e", px + 5, py + 5, 8, 13);
      pixel("#8b6249", px + 7, py + 4, 4, 13);
      pixel("#2f563a", px - 5, py - 16, 27, 21);
      pixel("#4e8a4d", px - 7, py - 10, 31, 12);
      pixel("#79aa5d", px - 2, py - 18, 20, 9);
      pixel("#91bb63", px + 1, py - 14, 8, 4);
      pixel(discoveredNow ? "#ffa5ab" : "#edc570", px + 1, py - 6, 4, 4);
      pixel(discoveredNow ? "#ffa5ab" : "#edc570", px + 13, py - 10, 4, 4);
      return;
    }
    if (technology.zoneId === "greenhouse") {
      pixel("#684d40", px + 1, py + 8, 14, 7);
      pixel("#b87460", px + 3, py + 9, 10, 4);
      pixel("#356d51", px + 7, py + 2, 2, 9);
      pixel("#63a666", px + 3, py + 2, 5, 4);
      pixel("#74b471", px + 9, py + 1, 5, 5);
      if (discoveredNow) pixel("#ffa5ab", px + 6, py - 1, 4, 4);
      return;
    }
    if (technology.zoneId === "database-pond") {
      pixel("#48604b", px + 7, py + 5, 3, 11);
      pixel("#70ac6e", px + 2, py + 3, 6, 4);
      pixel("#70ac6e", px + 9, py + 1, 5, 5);
      pixel(discoveredNow ? "#ffb3bd" : "#e7c678", px + 5, py - 2, 5, 6);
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
    context.fillStyle = "#527c49";
    context.fillRect(px + 7, py + 7, 2, 8);
    context.fillRect(px + 4, py + 10, 4, 2);
    context.fillRect(px + 8, py + 8, 4, 2);
    const blossom = discoveredNow ? "#DA627D" : technology.zoneId === "backend-bed" ? "#e7c273" : "#C85D78";
    context.fillStyle = blossom;
    context.fillRect(px + 6, py + 1, 4, 4);
    context.fillRect(px + 2, py + 4, 4, 4);
    context.fillRect(px + 10, py + 4, 4, 4);
    context.fillRect(px + 6, py + 8, 4, 4);
    context.fillStyle = discoveredNow ? "#FFF0A8" : "#FFF1F2";
    context.fillRect(px + 6, py + 4, 4, 4);
  }

  function drawShed(x, y) {
    const px = x * TILE;
    const py = y * TILE;
    pixel("#44302f", px, py + 3, 16, 13);
    pixel("#9e6b4d", px + 2, py + 5, 12, 10);
    pixel("#623c3a", px - 2, py + 2, 20, 4);
    pixel("#b87a58", px + 2, py - 2, 12, 5);
    pixel("#d7a675", px + 5, py + 7, 6, 8);
    pixel("#4b3134", px + 7, py + 9, 2, 6);
    pixel("#e6c894", px + 3, py + 6, 2, 2);
  }

  function drawBorderTree(x, y) {
    const px = x * TILE;
    const py = y * TILE;
    pixel("#3b302f", px + 5, py - 5, 7, 20);
    pixel("#9b7050", px + 7, py - 5, 3, 19);
    pixel("#254837", px - 10, py - 29, 37, 24);
    pixel("#3f7546", px - 12, py - 22, 40, 16);
    pixel("#628d4d", px - 4, py - 32, 26, 14);
    pixel("#8caf5b", px + 1, py - 28, 12, 5);
    pixel("#a1b865", px + 14, py - 19, 6, 5);
  }

  function drawButterfly(time, baseX, baseY, phase) {
    if (reducedMotion) return;
    const x = Math.round(baseX + Math.sin(time / 920 + phase) * 13);
    const y = Math.round(baseY + Math.cos(time / 720 + phase) * 8);
    pixel("#513c50", x + 2, y + 1, 2, 5);
    pixel("#ffcad0", x, y, 2, 3);
    pixel("#e7c576", x + 4, y, 2, 3);
    pixel("#d37398", x, y + 3, 2, 2);
    pixel("#cf99d3", x + 4, y + 3, 2, 2);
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
    context.fillStyle = "rgb(69 9 32 / 24%)";
    context.fillRect(px + 2, py + 26, 22, 3);
    context.fillStyle = "#450920";
    context.fillRect(px + 5, py + 3, 14, 7);
    context.fillRect(px + 3, py + 7, 3, 11);
    context.fillRect(px + 17, py + 6, 4, 8);
    context.fillStyle = "#FFA5AB";
    context.fillRect(px + 6, py + 8, 12, 11);
    context.fillStyle = "#450920";
    if (player.facing !== "up") {
      const eyeOffset = player.facing === "right" ? 2 : player.facing === "left" ? -1 : 0;
      context.fillRect(px + 8 + eyeOffset, py + 12, 2, blink ? 1 : 2);
      context.fillRect(px + 14 + eyeOffset, py + 12, 2, blink ? 1 : 2);
    }
    context.fillStyle = "#A53860";
    context.fillRect(px + 10, py + 16, 5, 2);
    context.fillStyle = "#DA627D";
    context.fillRect(px + 5, py + 19 + breath, 15, 7);
    context.fillRect(px + 2, py + 20 + breath - step, 4, 5);
    context.fillRect(px + 19, py + 20 + breath + step, 4, 5);
    context.fillStyle = "#450920";
    context.fillRect(px + 7, py + 26 - step, 4, 3);
    context.fillRect(px + 15, py + 26 + step, 4, 3);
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
    [[3, 1], [14, 1], [32, 1], [45, 1], [2, 27], [14, 27], [32, 27], [45, 27]].forEach(([x, y]) => drawBorderTree(x, y));
    data.objects.forEach((object) => {
      if (object.type === "technology") drawPlant(object, object.x, object.y);
      else if (object.type === "project-shed") drawShed(object.x, object.y);
    });
    data.zones.forEach(drawSign);
    if (!reducedMotion) {
      drawButterfly(time, 38 * TILE, 6 * TILE, 0);
      drawButterfly(time, 8 * TILE, 18 * TILE, 2);
    }
    drawAmbient(time);
    drawPlayer(playerX, playerY, time);
    const nearby = data.objects.find((object) => Math.abs(object.x - player.x) + Math.abs(object.y - player.y) === 1);
    if (nearby) drawInteractionMarker(nearby, time);
  }

  function refreshLocale() {
    renderCounter();
    renderZones();
    renderJournal();
    renderList();
    if (expanded && expandButton) expandButton.textContent = text("garden.collapseButton");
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

  function setExpanded(next) {
    expanded = next;
    game.classList.toggle("is-expanded", expanded);
    documentRef.body.classList.toggle("garden-is-expanded", expanded);
    if (expandButton) {
      expandButton.setAttribute("aria-expanded", String(expanded));
      expandButton.textContent = text(expanded ? "garden.collapseButton" : "garden.expandButton");
    }
    windowRef.requestAnimationFrame(resizeCanvas);
    if (expanded) canvas.focus({ preventScroll: true });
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
    showNoNearby();
    renderCounter();
    renderZones();
    renderJournal();
    draw();
  }

  function handleDocumentKeydown(event) {
    if (event.key === "Escape" && expanded) setExpanded(false);
  }

  function handleVisibilityChange() {
    if (documentRef.hidden) stopScenery();
    else startScenery();
  }

  // Set the interactive view only after the map and canvas are available.
  game.hidden = false;
  list.classList.add("visually-hidden");
  renderCounter();
  renderZones();
  renderJournal();
  renderList();
  updateInteractionHint();
  canvas.addEventListener("click", handleCanvasClick);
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
  expandButton?.addEventListener("click", () => setExpanded(!expanded));
  collapseButton?.addEventListener("click", () => setExpanded(false));
  resetButton?.addEventListener("click", resetProgress);
  documentRef.addEventListener("keydown", handleDocumentKeydown);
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
      documentRef.removeEventListener("keydown", handleDocumentKeydown);
      documentRef.removeEventListener("visibilitychange", handleVisibilityChange);
      documentRef.body.classList.remove("garden-is-expanded");
    }
  };
}
