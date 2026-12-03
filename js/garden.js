import { getMessage } from "./i18n.js";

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
  const panel = documentRef.querySelector("#garden-panel");
  const panelTitle = documentRef.querySelector("#garden-panel-title");
  const panelDescription = documentRef.querySelector("#garden-panel-description");
  const panelProjects = documentRef.querySelector("#garden-panel-projects");
  const zoneList = documentRef.querySelector("#garden-zones");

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
    list.classList.remove("visually-hidden");
    return null;
  }

  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    renderCatalogFallback(documentRef, listContent, messagesProvider?.());
    game.hidden = true;
    list.classList.remove("visually-hidden");
    return null;
  }

  const technologies = data.objects.filter((object) => object.type === "technology");
  const objectsByCell = new Map(data.objects.map((object) => [object.x + "," + object.y, object]));
  const objectsById = new Map(data.objects.map((object) => [object.id, object]));
  const signsByCell = new Set(data.zones.map((zone) => zone.sign.x + "," + zone.sign.y));
  const discovered = new Set();
  let reducedMotion = windowRef.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  let player = { x: data.start.x, y: data.start.y, fromX: data.start.x, fromY: data.start.y, movedAt: 0, moving: false };
  let camera = { x: 0, y: 0 };
  let metrics = { cssWidth: 0, cssHeight: 0, dpr: 1, zoom: 1, viewWidth: 0, viewHeight: 0 };
  let selectedId = "";
  let pathQueue = [];
  let pathTarget = null;
  let pendingClick = null;
  let frameId = 0;
  let pathTimer = 0;
  let resizeObserver = null;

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
    const heading = makeElement(documentRef, "h5", "garden-projects-heading", text("garden.toolsLabel"));
    const projectList = makeElement(documentRef, "ul", "garden-shed-projects", "");
    data.projects.forEach((project) => projectList.append(addProjectCard(project)));
    panelProjects.replaceChildren(heading, projectList);
  }

  function showObject(object, countDiscovery = true) {
    selectedId = object.id;
    if (object.type === "technology") {
      let newDiscovery = false;
      if (countDiscovery && !discovered.has(object.id)) {
        discovered.add(object.id);
        newDiscovery = true;
      }
      showTechnology(object);
      renderCounter(newDiscovery ? localized(object).name : "");
      renderZones();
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
    panelProjects.replaceChildren();
  }

  function cellAt(x, y) {
    return data.map[y]?.[x] ?? "fence";
  }

  function walkable(x, y) {
    const cell = cellAt(x, y);
    return !cell.startsWith("plant:") && !cell.startsWith("object:") && cell !== "water" && cell !== "fence" && !signsByCell.has(x + "," + y);
  }

  function cancelPath() {
    pathQueue = [];
    pathTarget = null;
    pendingClick = null;
    if (pathTimer) windowRef.clearTimeout(pathTimer);
    pathTimer = 0;
  }

  function findPath(goal) {
    const start = { x: player.x, y: player.y };
    const startKey = start.x + "," + start.y;
    const queue = [start];
    const previous = new Map([[startKey, null]]);
    let found = null;
    for (let index = 0; index < queue.length; index += 1) {
      const point = queue[index];
      if (goal(point.x, point.y)) { found = point; break; }
      Object.values(DIRECTIONS).forEach(({ x: dx, y: dy }) => {
        const x = point.x + dx;
        const y = point.y + dy;
        const key = x + "," + y;
        if (previous.has(key) || !walkable(x, y)) return;
        previous.set(key, point.x + "," + point.y);
        queue.push({ x, y });
      });
    }
    if (!found) return null;
    const route = [];
    let key = found.x + "," + found.y;
    while (key !== startKey) {
      const [x, y] = key.split(",").map(Number);
      route.push({ x, y });
      key = previous.get(key);
      if (!key) return null;
    }
    return route.reverse();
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

  function fillTile(color, x, y) {
    context.fillStyle = color;
    context.fillRect(x * TILE, y * TILE, TILE, TILE);
  }

  function drawTerrain(type, x, y) {
    const colors = {
      grass: "#83ad72", path: "#e5bd76", fence: "#450920", water: "#559ba5",
      soil: "#a66f5b", greenhouse: "#afc787", flowerbed: "#dc9aa5", orchard: "#91bd70"
    };
    fillTile(colors[type] ?? colors.grass, x, y);
    const seed = (x * 17 + y * 31) % 7;
    if (type === "grass" || type === "orchard") {
      context.fillStyle = seed % 2 ? "#638f5b" : "#b7d38d";
      context.fillRect(x * TILE + (seed % 9) + 2, y * TILE + ((seed * 3) % 10) + 2, 2, 2);
    } else if (type === "path") {
      context.fillStyle = "#bd914c";
      context.fillRect(x * TILE + (seed % 10) + 2, y * TILE + ((seed * 5) % 9) + 3, 2, 2);
    } else if (type === "soil" || type === "flowerbed") {
      context.fillStyle = type === "soil" ? "#80503f" : "#bd6e82";
      context.fillRect(x * TILE + 2, y * TILE + TILE - 4, TILE - 4, 2);
    } else if (type === "water") {
      context.fillStyle = seed % 2 ? "#b1e2d6" : "#377d8a";
      context.fillRect(x * TILE + 2 + (seed % 5), y * TILE + 4 + (seed % 7), 5, 2);
    } else if (type === "fence") {
      context.fillStyle = "#f0c887";
      context.fillRect(x * TILE + 1, y * TILE + 5, TILE - 2, 3);
      context.fillRect(x * TILE + 2, y * TILE + 2, 3, TILE - 2);
      context.fillRect(x * TILE + TILE - 5, y * TILE + 2, 3, TILE - 2);
    } else if (type === "greenhouse") {
      context.fillStyle = "#e2efb6";
      context.fillRect(x * TILE + 3, y * TILE + 3, 2, 10);
      context.fillRect(x * TILE + 11, y * TILE + 3, 2, 10);
    }
    if ((type === "grass" || type === "orchard") && (x * 13 + y * 7) % 29 === 0) drawWildflower(x, y);
    if (type === "flowerbed" && (x * 13 + y * 7) % 11 === 0) drawWildflower(x, y);
  }

  function drawWildflower(x, y) {
    const px = x * TILE;
    const py = y * TILE;
    const variation = (x + y) % 3;
    const petal = ["#FFB6BD", "#DA627D", "#FFF1F2"][variation];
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

  function drawPlant(technology, x, y) {
    const discoveredNow = discovered.has(technology.id);
    const px = x * TILE;
    const py = y * TILE;
    if (technology.zoneId === "data-orchard") {
      context.fillStyle = "#67483b";
      context.fillRect(px + 7, py + 8, 3, 7);
      context.fillStyle = discoveredNow ? "#da627d" : "#56865b";
      context.fillRect(px + 3, py + 2, 10, 7);
      context.fillRect(px + 1, py + 4, 14, 4);
      context.fillStyle = discoveredNow ? "#ffa5ab" : "#7ca66c";
      context.fillRect(px + 4, py + 3, 3, 3);
      context.fillRect(px + 10, py + 5, 3, 2);
      return;
    }
    context.fillStyle = "#527c49";
    context.fillRect(px + 7, py + 7, 2, 8);
    context.fillRect(px + 4, py + 10, 4, 2);
    context.fillRect(px + 8, py + 8, 4, 2);
    const blossom = discoveredNow ? "#DA627D" : technology.zoneId === "seedling-corner" ? "#A53860" : "#C85D78";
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
    context.fillStyle = "#450920";
    context.fillRect(px + 2, py + 4, 12, 11);
    context.fillStyle = "#da627d";
    context.fillRect(px + 1, py + 2, 14, 4);
    context.fillRect(px + 3, py, 10, 3);
    context.fillStyle = "#fff1f2";
    context.fillRect(px + 5, py + 7, 3, 3);
    context.fillStyle = "#ffa5ab";
    context.fillRect(px + 9, py + 9, 3, 6);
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

  function drawPlayer(x, y) {
    const px = Math.round(x * TILE - 4);
    const py = Math.round(y * TILE - 8);
    context.fillStyle = "rgb(69 9 32 / 24%)";
    context.fillRect(px + 2, py + 26, 22, 3);
    context.fillStyle = "#450920";
    context.fillRect(px + 5, py + 3, 14, 7);
    context.fillRect(px + 3, py + 7, 3, 11);
    context.fillRect(px + 17, py + 6, 4, 8);
    context.fillStyle = "#FFA5AB";
    context.fillRect(px + 6, py + 8, 12, 11);
    context.fillStyle = "#450920";
    context.fillRect(px + 8, py + 12, 2, 2);
    context.fillRect(px + 14, py + 12, 2, 2);
    context.fillStyle = "#A53860";
    context.fillRect(px + 10, py + 16, 5, 2);
    context.fillStyle = "#DA627D";
    context.fillRect(px + 5, py + 19, 15, 7);
    context.fillRect(px + 2, py + 20, 4, 5);
    context.fillRect(px + 19, py + 20, 4, 5);
    context.fillStyle = "#450920";
    context.fillRect(px + 7, py + 26, 4, 3);
    context.fillRect(px + 15, py + 26, 4, 3);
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
    context.fillStyle = "#83ad72";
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
        const terrain = cell.startsWith("plant:") || cell.startsWith("object:") ? "grass" : cell;
        drawTerrain(terrain, x, y);
        if (object?.type === "technology") drawPlant(object, x, y);
        else if (object?.type === "project-shed") drawShed(x, y);
      }
    }
    data.zones.forEach(drawSign);
    drawPlayer(playerX, playerY);
  }

  function refreshLocale() {
    renderCounter();
    renderZones();
    renderList();
    if (selectedId && objectsById.has(selectedId)) showObject(objectsById.get(selectedId), false);
    else {
      panelTitle.textContent = text("garden.panelInitialTitle");
      panelDescription.textContent = text("garden.panelInitialDescription");
      panelProjects.replaceChildren();
    }
    draw();
  }

  function updateReducedMotion(event) {
    reducedMotion = event.matches;
    if (!event.matches) return;
    if (frameId) windowRef.cancelAnimationFrame(frameId);
    frameId = 0;
    if (player.moving) completeMove();
  }

  // Set the interactive view only after the map and canvas are available.
  game.hidden = false;
  list.classList.add("visually-hidden");
  renderCounter();
  renderZones();
  renderList();
  canvas.addEventListener("click", handleCanvasClick);
  game.addEventListener("keydown", handleKeydown);
  documentRef.querySelectorAll("[data-move]").forEach((button) => {
    button.addEventListener("click", () => {
      const direction = DIRECTIONS[button.dataset.move];
      if (direction) movePlayer(direction.x, direction.y);
    });
  });
  documentRef.querySelector("#garden-inspect")?.addEventListener("click", inspectNearby);
  const motionQuery = windowRef.matchMedia?.("(prefers-reduced-motion: reduce)");
  motionQuery?.addEventListener?.("change", updateReducedMotion);
  if (typeof windowRef.ResizeObserver === "function") {
    resizeObserver = new windowRef.ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);
  } else {
    windowRef.addEventListener("resize", resizeCanvas);
  }
  resizeCanvas();

  return {
    updateLocale: refreshLocale,
    getDiscoveredCount: () => discovered.size,
    destroy() {
      if (frameId) windowRef.cancelAnimationFrame(frameId);
      if (pathTimer) windowRef.clearTimeout(pathTimer);
      resizeObserver?.disconnect();
      motionQuery?.removeEventListener?.("change", updateReducedMotion);
      windowRef.removeEventListener("resize", resizeCanvas);
    }
  };
}
