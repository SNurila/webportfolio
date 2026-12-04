// Animated background, drawn by one requestAnimationFrame loop into three canvases (all aria-hidden, no pointer events):
//  • air   – fixed, above the page content: drifting sakura petals and leaves by day, fireflies by night.
//            Sparse and small so text stays readable; petals drift away from the cursor.
//  • grid  – fixed, behind the content: "living graph paper" (cells near the cursor glow and fade, a soft scan line
//            every 12 s) and, at night, faint rising code glyphs. It repaints only while something is changing.
//  • sky   – inside the Tech stack section, so it scrolls with the page: soft pixel clouds, a swaying sakura tree
//            that drops petals, and two butterflies that veer away from the cursor. Drawn only while on screen.
// Motion uses fractional positions every display frame, so it glides instead of stepping. Everything is off for
// prefers-reduced-motion and paused while the tab is hidden.

const PETAL = [".#.#.", "#####", "#####", ".###.", "..#.."];
const LEAF = ["...##", "..###", ".###.", "###..", "#...."];
const PETAL_TONES = [["#ffb7c5", "#e8799a"], ["#ffd0d8", "#f19ab0"], ["#fff1eb", "#f3b5c2"], ["#f7a1b5", "#d65f80"]];
const LEAF_TONES = [["#8cc07a", "#5e9150"], ["#a5cf86", "#6f9e5a"]];
const GLYPHS = ["py", "js", "{}", "</>", "sql", "git", "=>", "λ", "[]", "fn"];
const GRID = 32;

function sprite(documentRef, rows, light, dark) {
  // Pre-render a tiny two-tone pixel sprite once; drawing it later is a single drawImage call.
  const canvas = documentRef.createElement("canvas");
  canvas.width = rows[0].length;
  canvas.height = rows.length;
  const context = canvas.getContext("2d");
  rows.forEach((row, y) => [...row].forEach((bit, x) => {
    if (bit !== "#") return;
    context.fillStyle = y >= rows.length - 2 || x === 0 ? dark : light;
    context.fillRect(x, y, 1, 1);
  }));
  return canvas;
}

export function initializeSakura({ windowRef = window, documentRef = document } = {}) {
  const motionQuery = windowRef.matchMedia?.("(prefers-reduced-motion: reduce)");
  const makeCanvas = (className) => {
    const canvas = documentRef.createElement("canvas");
    canvas.className = className;
    canvas.setAttribute("aria-hidden", "true");
    return canvas;
  };
  const air = makeCanvas("sakura-layer sakura-air");
  const grid = makeCanvas("sakura-layer sakura-grid");
  const airContext = air.getContext?.("2d");
  const gridContext = grid.getContext?.("2d");
  if (!airContext || !gridContext) return null;
  documentRef.body.append(grid, air);

  const stackSection = documentRef.getElementById("tech-stack");
  const sky = stackSection ? makeCanvas("stack-sky") : null;
  const skyContext = sky?.getContext("2d") ?? null;
  if (sky) stackSection.prepend(sky);

  const petalSprites = PETAL_TONES.map(([light, dark]) => sprite(documentRef, PETAL, light, dark));
  const leafSprites = LEAF_TONES.map(([light, dark]) => sprite(documentRef, LEAF, light, dark));
  const random = (low, high) => low + Math.random() * (high - low);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const isNight = () => documentRef.documentElement.dataset.theme === "night";

  let width = 0;
  let height = 0;
  let scale = 1;
  let frameId = 0;
  let lastTime = 0;
  let gridDirty = true;
  let skyVisible = false;
  let skyWidth = 0;
  let skyHeight = 0;
  let skyScale = 1;
  let treeBaseY = 0;
  const pointer = { x: -9999, y: -9999, moved: false };
  const litCells = new Map();
  const flakes = [];
  const fireflies = [];
  const glyphs = [];
  const clouds = [];
  const butterflies = [];
  const treePetals = [];

  function makeFlake(anywhere) {
    const leaf = Math.random() < 0.22;
    return {
      x: random(-60, width), y: anywhere ? random(-20, height) : random(-80, -20),
      image: leaf ? pick(leafSprites) : pick(petalSprites), unit: leaf ? random(1.6, 2.2) : random(1.5, 2.4),
      fall: random(22, 42), drift: random(10, 26), sway: random(0, 6.3), swaySpeed: random(0.5, 1.1),
      spin: random(0, 6.3), spinSpeed: random(0.8, 2.2) * (Math.random() < 0.5 ? -1 : 1), flip: random(0, 6.3), push: 0
    };
  }

  function seed() {
    const count = Math.round(Math.min(26, Math.max(10, width / 60)));
    flakes.length = 0;
    for (let i = 0; i < count; i += 1) flakes.push(makeFlake(true));
    fireflies.length = 0;
    for (let i = 0; i < Math.round(count * 0.8); i += 1) fireflies.push({ x: random(0, width), y: random(0, height), phase: random(0, 6.3), speed: random(0.35, 0.8), drift: random(0, 6.3) });
    glyphs.length = 0;
    for (let i = 0; i < 14; i += 1) glyphs.push({ x: random(0, width), y: random(0, height), text: GLYPHS[i % GLYPHS.length], rise: random(8, 16) });
  }

  function resizeFixed() {
    scale = Math.min(2, windowRef.devicePixelRatio || 1);
    width = windowRef.innerWidth;
    height = windowRef.innerHeight;
    air.width = Math.round(width * scale);
    air.height = Math.round(height * scale);
    // The grid is straight 1 px cells, so it is drawn at CSS resolution (a quarter of the pixels on retina screens).
    grid.width = width;
    grid.height = height;
    gridDirty = true;
    seed();
  }

  function resizeSky() {
    if (!sky) return;
    const heading = stackSection.querySelector(".section-heading");
    const headingBottom = heading ? heading.offsetTop + heading.offsetHeight : 160;
    skyScale = Math.min(2, windowRef.devicePixelRatio || 1);
    skyWidth = stackSection.clientWidth;
    skyHeight = Math.round(headingBottom + 60);
    treeBaseY = headingBottom + 18;
    sky.style.height = `${skyHeight}px`;
    sky.width = Math.round(skyWidth * skyScale);
    sky.height = Math.round(skyHeight * skyScale);
    if (!clouds.length) {
      for (let i = 0; i < 4; i += 1) clouds.push({ x: random(-100, skyWidth), y: random(6, Math.max(20, headingBottom - 70)), size: random(3, 5), speed: random(5, 11) });
      for (let i = 0; i < 2; i += 1) butterflies.push({ x: random(120, skyWidth * 0.6), y: random(30, headingBottom), vx: random(-18, 18), vy: random(-8, 8), phase: random(0, 6.3), color: i ? ["#cf99d3", "#8f5aa8"] : ["#ffcad0", "#d37398"] });
    }
  }

  /* ---------- air: petals, leaves, fireflies ---------- */
  function drawAir(seconds, time, night) {
    const context = airContext;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, air.width, air.height);
    context.imageSmoothingEnabled = false;
    if (night) {
      const s = scale;
      fireflies.forEach((fly) => {
        fly.drift += seconds * fly.speed;
        fly.x += Math.cos(fly.drift) * 12 * seconds;
        fly.y += Math.sin(fly.drift * 1.3) * 9 * seconds;
        if (fly.x < -10) fly.x = width + 10;
        if (fly.x > width + 10) fly.x = -10;
        if (fly.y < -10) fly.y = height + 10;
        if (fly.y > height + 10) fly.y = -10;
        const glow = (Math.sin(time / 650 * fly.speed * 2 + fly.phase) + 1) / 2;
        if (glow < 0.08) return;
        const x = fly.x * s;
        const y = fly.y * s;
        context.fillStyle = `rgb(255 232 140 / ${(glow * 0.16).toFixed(3)})`;
        context.fillRect(x - 6 * s, y - 6 * s, 13 * s, 13 * s);
        context.fillStyle = `rgb(255 236 150 / ${(glow * 0.32).toFixed(3)})`;
        context.fillRect(x - 3 * s, y - 3 * s, 7 * s, 7 * s);
        context.fillStyle = `rgb(255 250 210 / ${(0.55 + glow * 0.45).toFixed(3)})`;
        context.fillRect(x - s, y - s, 3 * s, 3 * s);
      });
      return;
    }
    const gust = Math.sin(time / 5200) * 0.5 + Math.sin(time / 2300) * 0.25;
    flakes.forEach((flake, index) => {
      // Petals drift away from the cursor, then settle back into the breeze.
      const dx = flake.x - pointer.x;
      const dy = flake.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 90 && distance > 0.1) flake.push = Math.max(-80, Math.min(80, flake.push + (90 - distance) * 3 * seconds * Math.sign(dx || 1)));
      flake.push *= 1 - Math.min(1, seconds * 1.6);
      flake.y += flake.fall * seconds;
      flake.x += (flake.drift * (1 + gust) + Math.sin(time / 1000 * flake.swaySpeed + flake.sway) * 18 + flake.push) * seconds;
      flake.spin += flake.spinSpeed * seconds;
      flake.flip += seconds * 2.4;
      if (flake.y > height + 20 || flake.x > width + 30 || flake.x < -80) flakes[index] = makeFlake(false);
      // Rotate and "flutter" (squash horizontally) each petal around its centre.
      const unit = flake.unit * scale;
      const cos = Math.cos(flake.spin);
      const sin = Math.sin(flake.spin);
      const flutter = 0.35 + 0.65 * Math.abs(Math.cos(flake.flip));
      context.setTransform(cos * unit * flutter, sin * unit * flutter, -sin * unit, cos * unit, flake.x * scale, flake.y * scale);
      context.drawImage(flake.image, -2.5, -2.5);
    });
    context.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* ---------- grid: living graph paper and night glyphs ---------- */
  function drawGrid(seconds, time, night) {
    const scanCycle = time % 12000;
    const scanning = scanCycle < 3200;
    if (pointer.moved) {
      pointer.moved = false;
      const cx = Math.floor(pointer.x / GRID);
      const cy = Math.floor(pointer.y / GRID);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) litCells.set(`${cx + dx},${cy + dy}`, { at: time, strength: dx === 0 && dy === 0 ? 1 : 0.5 });
      }
    }
    // Nothing changing: leave the last (cleared) frame alone instead of repainting it.
    if (!gridDirty && !litCells.size && !scanning && !night) return;
    gridDirty = litCells.size > 0 || scanning || night;
    const context = gridContext;
    context.clearRect(0, 0, width, height);
    litCells.forEach((cell, key) => {
      const age = (time - cell.at) / 1300;
      if (age >= 1) { litCells.delete(key); return; }
      const [x, y] = key.split(",").map(Number);
      const alpha = (1 - age) * (1 - age) * cell.strength * (night ? 0.14 : 0.2);
      context.fillStyle = night ? `rgb(255 165 171 / ${alpha.toFixed(3)})` : `rgb(165 56 96 / ${alpha.toFixed(3)})`;
      context.fillRect(x * GRID + 1, y * GRID + 1, GRID - 1, GRID - 1);
    });
    if (scanning) {
      const y = (scanCycle / 3200) * (height + 120) - 60;
      const gradient = context.createLinearGradient(0, y - 50, 0, y + 6);
      gradient.addColorStop(0, "rgb(255 255 255 / 0)");
      gradient.addColorStop(1, night ? "rgb(255 165 171 / 0.1)" : "rgb(255 241 235 / 0.35)");
      context.fillStyle = gradient;
      context.fillRect(0, y - 50, width, 56);
    }
    if (night) {
      context.font = "13px \"Lucida Console\", Monaco, Consolas, monospace";
      context.fillStyle = "rgb(255 165 171 / 0.1)";
      glyphs.forEach((glyph) => {
        glyph.y -= glyph.rise * seconds;
        if (glyph.y < -20) { glyph.y = height + 20; glyph.x = random(0, width); }
        context.fillText(glyph.text, glyph.x + Math.sin(time / 1600 + glyph.x) * 6, glyph.y);
      });
    }
  }

  /* ---------- sky: clouds, swaying tree, butterflies (Tech stack only) ---------- */
  function drawCloud(context, x, y, u, night) {
    context.fillStyle = night ? "rgb(255 210 225 / 0.045)" : "rgb(255 255 255 / 0.62)";
    context.fillRect(x, y + u * 2, u * 14, u * 3);
    context.fillRect(x + u * 2, y + u, u * 6, u);
    context.fillRect(x + u * 4, y, u * 4, u);
    context.fillRect(x + u * 8, y + u, u * 4, u);
    context.fillStyle = night ? "rgb(255 210 225 / 0.03)" : "rgb(255 214 222 / 0.7)";
    context.fillRect(x + u, y + u * 4, u * 12, u);
  }

  function drawTree(context, time, night) {
    if (skyWidth < 700) return;
    const baseX = skyWidth - 150;
    const baseY = treeBaseY;
    const sway = Math.sin(time / 1900) * 3 + Math.sin(time / 830) * 1.2;
    context.fillStyle = night ? "#3b2030" : "#6b3a2e";
    context.fillRect(baseX - 5, baseY - 58, 10, 58);
    context.fillRect(baseX - 22, baseY - 70, 6, 22);
    context.fillRect(baseX - 18, baseY - 52, 16, 6);
    context.fillRect(baseX + 6, baseY - 66, 6, 20);
    context.fillStyle = night ? "#2a1622" : "#4e2a22";
    context.fillRect(baseX + 2, baseY - 58, 3, 58);
    // Blossom clumps, each leaning with the breeze (higher clumps move more).
    const clumps = [[-46, -92, 30], [-14, -112, 36], [24, -100, 32], [46, -78, 24], [-34, -70, 24], [8, -80, 28], [-2, -130, 22]];
    clumps.forEach(([dx, dy, r], index) => {
      const lean = sway * (1 + -dy / 90) + Math.sin(time / 700 + index) * 0.6;
      const x = baseX + dx + lean;
      const y = baseY + dy;
      context.fillStyle = night ? "#6d3550" : "#f19ab0";
      context.fillRect(x - r, y - r * 0.55, r * 2, r * 1.2);
      context.fillRect(x - r * 0.7, y - r * 0.8, r * 1.4, r * 1.7);
      context.fillStyle = night ? "#8a4565" : "#ffc1cf";
      context.fillRect(x - r * 0.8, y - r * 0.6, r * 1.3, r * 0.8);
      context.fillStyle = night ? "#a35a7d" : "#fff0f3";
      context.fillRect(x - r * 0.45, y - r * 0.55, r * 0.5, r * 0.3);
    });
    // Petals let go of the crown now and then.
    if (Math.random() < 0.05 && treePetals.length < 14) treePetals.push({ x: baseX + random(-60, 60), y: baseY - random(80, 130), vx: random(-26, -8), vy: random(14, 26), spin: random(0, 6), image: pick(petalSprites) });
  }

  function drawSky(seconds, time, night) {
    if (!skyContext || !skyVisible) return;
    const context = skyContext;
    context.setTransform(skyScale, 0, 0, skyScale, 0, 0);
    context.clearRect(0, 0, skyWidth, skyHeight);
    context.imageSmoothingEnabled = false;
    clouds.forEach((cloud) => {
      cloud.x += cloud.speed * seconds;
      if (cloud.x > skyWidth + 40) cloud.x = -cloud.size * 48;
      drawCloud(context, cloud.x, cloud.y, cloud.size * 3, night);
    });
    drawTree(context, time, night);
    for (let i = treePetals.length - 1; i >= 0; i -= 1) {
      const petal = treePetals[i];
      petal.x += (petal.vx + Math.sin(time / 500 + i) * 10) * seconds;
      petal.y += petal.vy * seconds;
      petal.spin += seconds * 2;
      if (petal.y > skyHeight) { treePetals.splice(i, 1); continue; }
      context.save();
      context.translate(petal.x, petal.y);
      context.rotate(petal.spin);
      context.scale(1.8 * (0.35 + 0.65 * Math.abs(Math.cos(petal.spin * 1.3))), 1.8);
      context.drawImage(petal.image, -2.5, -2.5);
      context.restore();
    }
    if (night) return;
    const rect = sky.getBoundingClientRect();
    const px = pointer.x - rect.left;
    const py = pointer.y - rect.top;
    butterflies.forEach((fly) => {
      fly.phase += seconds;
      fly.vx += Math.sin(fly.phase * 1.3) * 14 * seconds;
      fly.vy += Math.cos(fly.phase * 1.7) * 14 * seconds;
      const dx = fly.x - px;
      const dy = fly.y - py;
      const distance = Math.hypot(dx, dy);
      if (distance < 130 && distance > 0) {
        fly.vx += (dx / distance) * 200 * seconds;
        fly.vy += (dy / distance) * 200 * seconds;
      }
      const speed = Math.hypot(fly.vx, fly.vy);
      if (speed > 55) { fly.vx *= 55 / speed; fly.vy *= 55 / speed; }
      fly.x += fly.vx * seconds;
      fly.y += fly.vy * seconds;
      const maxY = skyHeight - 70;
      if (fly.x < 20 || fly.x > skyWidth - 20) fly.vx *= -1;
      if (fly.y < 16 || fly.y > maxY) fly.vy *= -1;
      fly.x = Math.min(skyWidth - 20, Math.max(20, fly.x));
      fly.y = Math.min(maxY, Math.max(16, fly.y));
      const flap = Math.abs(Math.sin(time / 90 + fly.phase * 3));
      const x = fly.x;
      const y = fly.y + Math.sin(time / 260 + fly.phase) * 2;
      context.fillStyle = "#513c50";
      context.fillRect(x - 1, y - 3, 2, 8);
      context.fillStyle = fly.color[0];
      context.fillRect(x - 1 - 5 * flap, y - 4, 5 * flap, 5);
      context.fillRect(x + 1, y - 4, 5 * flap, 5);
      context.fillStyle = fly.color[1];
      context.fillRect(x - 1 - 3.5 * flap, y + 1, 3.5 * flap, 3);
      context.fillRect(x + 1, y + 1, 3.5 * flap, 3);
    });
  }

  function loop(time) {
    const seconds = Math.min(0.05, (time - (lastTime || time)) / 1000);
    lastTime = time;
    const night = isNight();
    drawGrid(seconds, time, night);
    drawAir(seconds, time, night);
    drawSky(seconds, time, night);
    frameId = windowRef.requestAnimationFrame(loop);
  }

  function clearAll() {
    airContext.setTransform(1, 0, 0, 1, 0, 0);
    airContext.clearRect(0, 0, air.width, air.height);
    gridContext.clearRect(0, 0, grid.width, grid.height);
    skyContext?.setTransform(1, 0, 0, 1, 0, 0);
    skyContext?.clearRect(0, 0, sky.width, sky.height);
  }

  function start() {
    if (frameId || motionQuery?.matches || documentRef.hidden) return;
    lastTime = 0;
    frameId = windowRef.requestAnimationFrame(loop);
  }

  function stop() {
    if (frameId) windowRef.cancelAnimationFrame(frameId);
    frameId = 0;
  }

  function applyMotionPreference() {
    const reduced = Boolean(motionQuery?.matches);
    [air, grid, sky].forEach((canvas) => { if (canvas) canvas.hidden = reduced; });
    if (reduced) { stop(); clearAll(); } else start();
  }

  resizeFixed();
  resizeSky();
  windowRef.addEventListener("resize", () => { resizeFixed(); resizeSky(); }, { passive: true });
  if (sky && typeof windowRef.ResizeObserver === "function") new windowRef.ResizeObserver(resizeSky).observe(stackSection);
  if (sky && typeof windowRef.IntersectionObserver === "function") {
    new windowRef.IntersectionObserver(([entry]) => {
      skyVisible = entry.isIntersecting;
      if (!skyVisible) {
        skyContext.setTransform(1, 0, 0, 1, 0, 0);
        skyContext.clearRect(0, 0, sky.width, sky.height);
      }
    }).observe(sky);
  } else skyVisible = true;
  windowRef.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.moved = true;
  }, { passive: true });
  documentRef.documentElement.addEventListener("pointerleave", () => { pointer.x = -9999; pointer.y = -9999; });
  documentRef.addEventListener("visibilitychange", () => (documentRef.hidden ? stop() : start()));
  documentRef.addEventListener("themechange", () => { gridDirty = true; });
  motionQuery?.addEventListener?.("change", applyMotionPreference);
  applyMotionPreference();
  return { start, stop };
}
