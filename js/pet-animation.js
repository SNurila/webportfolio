export const PET_STATES = Object.freeze({
  IDLE: "IDLE",
  THROWING: "THROWING",
  CHASING: "CHASING",
  CATCHING: "CATCHING",
  RETURNING: "RETURNING"
});

const STAGE_DURATIONS = Object.freeze({
  [PET_STATES.THROWING]: 520,
  [PET_STATES.CHASING]: 1050,
  [PET_STATES.CATCHING]: 1400,
  [PET_STATES.RETURNING]: 900
});

export class PetFetchMachine {
  constructor({
    requestFrame,
    cancelFrame,
    now,
    reducedMotion = false,
    onPrepare = () => {},
    onRelease = () => {},
    onCatch = () => {},
    onStateChange = () => {},
    onFrame = () => {},
    onFinish = () => {}
  } = {}) {
    this.requestFrame = requestFrame ?? ((callback) => globalThis.requestAnimationFrame(callback));
    this.cancelFrame = cancelFrame ?? ((id) => globalThis.cancelAnimationFrame(id));
    this.now = now ?? (() => globalThis.performance?.now?.() ?? Date.now());
    this.reducedMotion = reducedMotion;
    this.onPrepare = onPrepare;
    this.onRelease = onRelease;
    this.onCatch = onCatch;
    this.onStateChange = onStateChange;
    this.onFrame = onFrame;
    this.onFinish = onFinish;
    this.state = PET_STATES.IDLE;
    this.stateStartedAt = 0;
    this.frameId = null;
    this.destroyed = false;
    this.tick = this.tick.bind(this);
  }

  start() {
    if (this.destroyed || this.state !== PET_STATES.IDLE) return false;
    this.onPrepare();
    this.enter(PET_STATES.THROWING, this.now());
    this.onFrame(this.state, 0, 0, this.reducedMotion);
    this.frameId = this.requestFrame(this.tick);
    return true;
  }

  enter(nextState, timestamp) {
    const previousState = this.state;
    this.state = nextState;
    this.stateStartedAt = timestamp;
    this.onStateChange(nextState, previousState);
    if (nextState === PET_STATES.CATCHING) this.onCatch();
    if (nextState === PET_STATES.IDLE) this.onFinish();
  }

  durationFor(state) {
    if (this.reducedMotion) return state === PET_STATES.CATCHING ? 1000 : 1;
    return STAGE_DURATIONS[state] ?? 0;
  }

  tick(timestamp) {
    this.frameId = null;
    if (this.destroyed || this.state === PET_STATES.IDLE) return;

    const elapsed = Math.max(0, timestamp - this.stateStartedAt);
    const duration = this.durationFor(this.state);
    const progress = Math.min(1, elapsed / duration);
    this.onFrame(this.state, this.reducedMotion ? 1 : progress, elapsed, this.reducedMotion);

    if (elapsed >= duration) {
      const completed = this.state;
      const next = {
        [PET_STATES.THROWING]: PET_STATES.CHASING,
        [PET_STATES.CHASING]: PET_STATES.CATCHING,
        [PET_STATES.CATCHING]: PET_STATES.RETURNING,
        [PET_STATES.RETURNING]: PET_STATES.IDLE
      }[completed];
      if (completed === PET_STATES.THROWING) this.onRelease();
      this.enter(next, timestamp);
      this.onFrame(next, 0, 0, this.reducedMotion);
      if (this.state === PET_STATES.IDLE) return;
    }

    this.frameId = this.requestFrame(this.tick);
  }

  destroy() {
    this.destroyed = true;
    if (this.frameId !== null) this.cancelFrame(this.frameId);
    this.frameId = null;
  }
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function mix(start, end, amount) {
  return start + (end - start) * amount;
}

function rotatePoint(x, y, originX, originY, degrees) {
  const radians = degrees * Math.PI / 180;
  const dx = x - originX;
  const dy = y - originY;
  return {
    x: originX + Math.cos(radians) * dx - Math.sin(radians) * dy,
    y: originY + Math.sin(radians) * dx + Math.cos(radians) * dy
  };
}

function createSceneRenderer(svgDocument, figure) {
  const svg = svgDocument.documentElement;
  const byId = (id) => svgDocument.getElementById(id);
  const girl = byId("pet-girl");
  const girlArm = byId("girl-arm");
  const heldBall = byId("held-ball");
  const flyingBall = byId("flying-ball");
  const cat = byId("cat-runner");
  const catBody = byId("cat-body");
  const catTail = byId("cat-tail");
  // Optional parts for the idle behaviours; the fetch animation works without them.
  const catHead = byId("cat-head");
  const eyes = [byId("cat-eye-left"), byId("cat-eye-right")].filter(Boolean);
  const eyeShines = [byId("cat-eye-shine-left"), byId("cat-eye-shine-right")].filter(Boolean);
  const heart = byId("cat-heart");
  const sleepMarks = byId("cat-zzz");
  const butterfly = byId("cat-butterfly");
  const wings = [byId("cat-butterfly-wing-a"), byId("cat-butterfly-wing-b")];
  const girlStanding = byId("girl-standing");
  const girlReading = byId("girl-reading");
  const bookPage = byId("girl-book-page");
  const legs = [
    [byId("cat-leg-front-far"), 31, 88],
    [byId("cat-leg-front-near"), 51, 88],
    [byId("cat-leg-back-far"), 105, 89],
    [byId("cat-leg-back-near"), 125, 89]
  ];
  const requiredElements = [svg, girl, girlArm, heldBall, flyingBall, cat, catBody, catTail, ...legs.map(([element]) => element)];
  if (requiredElements.some((element) => !element)) return null;

  const viewBox = svg.viewBox.baseVal;
  const worldWidth = viewBox.width || 2048;
  const worldHeight = viewBox.height || 512;
  const scene = { catWidth: 156, armAngle: 0, ballVisible: true, ballCaught: false, catchContactPending: false };

  function layout() {
    const footerWidth = figure?.getBoundingClientRect?.().width ?? 0;
    const worldScale = footerWidth > 0 ? footerWidth / worldWidth : 1;
    const chaseDistanceInPixels = clamp(footerWidth * 0.12, 46, 220);
    scene.baseline = worldHeight * 0.84;
    scene.girlX = worldWidth * 0.34;
    scene.girlY = scene.baseline - 180;
    scene.homeX = worldWidth * 0.64;
    scene.catStartX = clamp(scene.idleX ?? scene.homeX, worldWidth * 0.575, worldWidth * 0.78);
    scene.catCatchX = scene.catStartX - chaseDistanceInPixels / worldScale;
    scene.catY = scene.baseline - 124;
  }

  function drawBall(element, centerX, centerY) {
    element.setAttribute("transform", `translate(${Math.round(centerX - 10)} ${Math.round(centerY - 10)})`);
  }

  // `pose` (optional) is used by the idle behaviours: lift, bodyY, headX, headY, headTilt, tail, legs[4], eyesClosed.
  function setCat(positionX, positionY, faceRight, running, runAmount, catchAmount = 0, pose = null) {
    const drawY = positionY - (pose?.lift ?? 0);
    const direction = faceRight ? `translate(${scene.catWidth} 0) scale(-1 1)` : "";
    cat.setAttribute("transform", `translate(${Math.round(positionX)} ${Math.round(drawY)}) ${direction}`.trim());
    const phase = runAmount * Math.PI * 5;
    const bob = running ? Math.abs(Math.sin(phase)) * 3 : 0;
    catBody.setAttribute("transform", `translate(0 ${Math.round(-bob + (pose?.bodyY ?? 0))})`);
    const tailAngle = pose?.tail ?? (running ? Math.sin(phase) * 9 : 0);
    catTail.setAttribute("transform", `rotate(${Math.round(tailAngle)} 136 58)`);

    legs.forEach(([element, pivotX, pivotY], index) => {
      const offset = index === 0 || index === 3 ? 0 : Math.PI;
      let angle = running ? Math.round(Math.sin(phase + offset) * 26) : 0;
      if (pose?.legs) angle = Math.round(pose.legs[index] ?? 0);
      if (catchAmount > 0 && index === 1) angle = Math.round(68 * catchAmount);
      element.setAttribute("transform", `rotate(${angle} ${pivotX} ${pivotY})`);
    });
    catHead?.setAttribute("transform", pose
      ? `translate(${Math.round(pose.headX ?? 0)} ${Math.round((pose.headY ?? 0) - bob)}) rotate(${Math.round(pose.headTilt ?? 0)} 60 70)`
      : `translate(0 ${Math.round(-bob)})`);
    eyes.forEach((eye) => {
      eye.setAttribute("y", pose?.eyesClosed ? "45" : "40");
      eye.setAttribute("height", pose?.eyesClosed ? "2" : "8");
    });
    eyeShines.forEach((shine) => shine.setAttribute("visibility", pose?.eyesClosed ? "hidden" : "visible"));
    scene.catX = positionX;
    scene.catDrawY = drawY;
    scene.onCatMove?.();
  }

  // While the cat naps the girl sits down with a book; `reading.page` briefly shows a turning page.
  function setReading(reading) {
    if (!girlStanding || !girlReading) return;
    girlStanding.setAttribute("visibility", reading ? "hidden" : "visible");
    girlReading.setAttribute("visibility", reading ? "visible" : "hidden");
    bookPage?.setAttribute("visibility", reading?.page ? "visible" : "hidden");
  }

  function setExtras({ heartAt = null, sleepAt = null, butterflyAt = null, wingsOpen = true, reading = null } = {}) {
    setReading(reading);
    const place = (element, at) => {
      if (!element) return;
      element.setAttribute("visibility", at ? "visible" : "hidden");
      if (at) element.setAttribute("transform", `translate(${Math.round(at.x)} ${Math.round(at.y)})`);
    };
    place(heart, heartAt);
    place(sleepMarks, sleepAt);
    place(butterfly, butterflyAt);
    if (butterflyAt) {
      wings[0]?.setAttribute("x", wingsOpen ? "0" : "6");
      wings[0]?.setAttribute("width", wingsOpen ? "10" : "4");
      wings[1]?.setAttribute("width", wingsOpen ? "10" : "4");
    }
  }

  function setIdle() {
    girl.setAttribute("transform", `translate(${Math.round(scene.girlX)} ${Math.round(scene.girlY)})`);
    girlArm.setAttribute("transform", "rotate(0 121 98)");
    heldBall.setAttribute("visibility", scene.ballVisible ? "visible" : "hidden");
    flyingBall.setAttribute("visibility", "hidden");
    setCat(scene.catStartX, scene.catY, false, false, 0);
  }

  function prepare() {
    layout();
    scene.ballVisible = true;
    scene.ballCaught = false;
    scene.catchContactPending = false;
    heldBall.setAttribute("visibility", "visible");
    flyingBall.setAttribute("visibility", "hidden");
    setIdle();
  }

  function release() {
    const angle = -108;
    scene.armAngle = angle;
    girlArm.setAttribute("transform", `rotate(${angle} 121 98)`);
    heldBall.setAttribute("visibility", "hidden");
    flyingBall.setAttribute("visibility", "visible");
    const held = rotatePoint(156, 129, 121, 98, angle);
    scene.ballStartX = scene.girlX + held.x;
    scene.ballStartY = scene.girlY + held.y;
    scene.ballEndX = scene.catCatchX + 38;
    scene.ballEndY = scene.catY + 61;
    scene.ballVisible = false;
    drawBall(flyingBall, scene.ballStartX, scene.ballStartY);
  }

  function catchBall() {
    scene.catchContactPending = true;
  }

  function update(state, progress, elapsed, reducedMotion) {
    const flyX = mix(scene.ballStartX ?? scene.girlX + 156, scene.ballEndX ?? scene.catCatchX + 38, progress);
    const flyY = mix(scene.ballStartY ?? scene.girlY + 129, scene.ballEndY ?? scene.catY + 61, progress) - Math.sin(Math.PI * progress) * worldHeight * 0.15;
    const runAmount = elapsed / 210;

    if (state === PET_STATES.THROWING) {
      const angle = -108 * progress;
      girlArm.setAttribute("transform", `rotate(${angle.toFixed(2)} 121 98)`);
      heldBall.setAttribute("visibility", scene.ballVisible ? "visible" : "hidden");
      flyingBall.setAttribute("visibility", "hidden");
      setCat(scene.catStartX, scene.catY, false, false, 0);
    } else if (state === PET_STATES.CHASING) {
      flyingBall.setAttribute("visibility", "visible");
      drawBall(flyingBall, flyX, flyY);
      const x = mix(scene.catStartX, scene.catCatchX, progress);
      setCat(x, scene.catY, false, !reducedMotion, runAmount, 0);
    } else if (state === PET_STATES.CATCHING) {
      if (scene.catchContactPending && progress >= 0.14) {
        scene.ballCaught = true;
        scene.catchContactPending = false;
      }
      const hasReachedContact = scene.ballCaught || (reducedMotion && progress >= 1);
      flyingBall.setAttribute("visibility", hasReachedContact ? "hidden" : "visible");
      if (!hasReachedContact) drawBall(flyingBall, scene.ballEndX, scene.ballEndY);
      else {
        scene.ballVisible = false;
        scene.ballCaught = true;
      }
      const pounce = reducedMotion ? 0 : progress < 0.12 ? Math.sin((progress / 0.12) * Math.PI) * 25 : 0;
      const catchPose = progress < 0.045 ? 0 : progress < 0.19 ? (progress - 0.045) / 0.145 : progress < 0.25 ? 1 : progress < 0.286 ? 1 - ((progress - 0.25) / 0.036) : 0;
      setCat(scene.catCatchX, scene.catY - pounce, false, false, 0, catchPose);
    } else if (state === PET_STATES.RETURNING) {
      girlArm.setAttribute("transform", `rotate(${(-108 * (1 - progress)).toFixed(2)} 121 98)`);
      heldBall.setAttribute("visibility", "hidden");
      flyingBall.setAttribute("visibility", "hidden");
      const x = mix(scene.catCatchX, scene.catStartX, progress);
      setCat(x, scene.catY, true, !reducedMotion, runAmount, 0);
    } else {
      setIdle();
    }
  }

  layout();
  setIdle();
  return {
    prepare, release, catchBall, update, setCat, setExtras, worldWidth,
    hasIdleParts: Boolean(catHead && heart && sleepMarks && butterfly),
    reset() {
      scene.ballVisible = true;
      setIdle();
    },
    resize: () => { layout(); setIdle(); }, scene
  };
}

const IDLE_BEHAVIOURS = Object.freeze([
  ["wander", 3], ["stretch", 1.5], ["groom", 2], ["nap", 1], ["butterfly", 1.5], ["pounce", 1.5]
]);

const ease = (amount) => 0.5 - Math.cos(Math.PI * clamp(amount, 0, 1)) / 2;
// 0 → 1 over the first `edge` of a behaviour, 1 → 0 over the last `edge`.
const envelope = (progress, edge) => Math.min(ease(progress / edge), ease((1 - progress) / edge));

/*
 * Random idle life for the cat between fetches: wander, stretch, groom, nap, chase a butterfly, pounce.
 * It only runs while the fetch machine is IDLE, the footer is on screen and motion is allowed.
 * Petting (the cat button) gives a hop, a heart and a tail flick; with reduced motion only a still heart.
 */
function createIdleLife({ renderer, machine, figure, reducedMotionQuery, random = Math.random }) {
  const scene = renderer.scene;
  const minX = renderer.worldWidth * 0.575;
  const maxX = renderer.worldWidth * 0.78;
  const state = { x: scene.catStartX, face: false, behaviour: "rest", data: {}, startedAt: 0, duration: 2500, last: "rest", reaction: null };
  let frameId = 0;
  let visible = true;
  let reducedMotion = reducedMotionQuery?.matches ?? false;
  let staticHeartTimer = 0;

  const between = (low, high) => low + random() * (high - low);

  function choose(now) {
    if (state.behaviour !== "rest") {
      start("rest", now, { duration: between(1800, 4200) });
      return;
    }
    const options = IDLE_BEHAVIOURS.filter(([name]) => name !== state.last);
    let roll = random() * options.reduce((sum, [, weight]) => sum + weight, 0);
    const [name] = options.find(([, weight]) => (roll -= weight) <= 0) ?? options[0];
    start(name, now);
  }

  function start(name, now, data = {}) {
    if (name !== "rest") state.last = name;
    state.behaviour = name;
    state.startedAt = now;
    state.data = { fromX: state.x, ...data };
    if (name === "wander") {
      let target = between(minX, maxX);
      if (Math.abs(target - state.x) < 120) target = state.x > (minX + maxX) / 2 ? minX + 40 : maxX - 40;
      state.data.target = target;
      state.duration = Math.abs(target - state.x) / 0.11;
      state.face = target > state.x;
    } else if (name === "pounce") {
      const room = state.face ? maxX - state.x : state.x - minX;
      if (room < 80) state.face = !state.face;
      state.duration = 1600;
    } else if (name === "butterfly") {
      state.data.fromRight = state.x < (minX + maxX) / 2;
      state.duration = 5200;
    } else {
      state.duration = data.duration ?? { stretch: 2400, groom: 3000, nap: between(9000, 13000) }[name] ?? 2500;
    }
  }

  function poseFor(now) {
    const t = now - state.startedAt;
    const p = clamp(t / state.duration, 0, 1);
    const blink = t % 3400 < 130;
    const result = { running: false, runAmount: 0, pose: { tail: Math.sin(now / 650) * 6, eyesClosed: blink }, extras: {} };
    const data = state.data;
    if (state.behaviour === "wander") {
      state.x = mix(data.fromX, data.target, ease(p));
      result.running = true;
      result.runAmount = t / 330;
      result.pose = null;
    } else if (state.behaviour === "stretch") {
      const e = envelope(p, 0.3);
      result.pose = { legs: [34 * e, 38 * e, 0, 0], bodyY: 5 * e, headX: -5 * e, headY: 12 * e, headTilt: -8 * e, tail: -24 * e, eyesClosed: e > 0.6 };
    } else if (state.behaviour === "groom") {
      const e = envelope(p, 0.15);
      result.pose = { legs: [0, (128 + Math.sin(t / 110) * 10) * e, 0, 0], headY: 4 * e, headTilt: 10 * e + Math.sin(t / 220) * 3 * e, tail: Math.sin(t / 500) * 8, eyesClosed: e > 0.5 };
    } else if (state.behaviour === "nap") {
      const k = envelope(p, 0.1);
      result.pose = { lift: -18 * k, legs: [80 * k, 80 * k, -80 * k, -80 * k], bodyY: 2 * k, headY: 8 * k, headTilt: 6 * k, tail: 48 * k, eyesClosed: k > 0.4 };
      if (k > 0.4) result.extras.reading = { page: t % 2800 > 2550 };
      if (k > 0.95) {
        const rise = (t / 45) % 34;
        result.extras.sleepAt = { x: state.x + (state.face ? 120 : 10), y: scene.catY - 18 - rise };
      }
    } else if (state.behaviour === "pounce") {
      const crouch = p < 0.45 ? ease(p / 0.15) : p < 0.8 ? 0 : ease((p - 0.8) / 0.2) * 0.4 * (1 - p) * 5;
      const jump = p >= 0.45 && p < 0.8 ? (p - 0.45) / 0.35 : p >= 0.8 ? 1 : 0;
      const direction = state.face ? 1 : -1;
      state.x = clamp(data.fromX + direction * 80 * ease(jump), minX, maxX);
      const air = p >= 0.45 && p < 0.8 ? Math.sin(Math.PI * jump) : 0;
      result.pose = { lift: air * 46 - crouch * 6, bodyY: crouch * 5, headY: crouch * 4, tail: Math.sin(t / 45) * 10 * crouch - 20 * air, legs: [40 * air, 46 * air, -30 * air, -34 * air] };
    } else if (state.behaviour === "butterfly") {
      const fromRight = data.fromRight;
      const startX = fromRight ? maxX + 200 : minX - 40;
      const endX = fromRight ? minX - 60 : maxX + 180;
      const bx = mix(startX, endX, p) + Math.sin(t / 340) * 26;
      const escape = p > 0.72 ? (p - 0.72) / 0.28 : 0;
      const by = scene.catY - 46 + Math.sin(t / 230) * 18 - escape * 230;
      result.extras.butterflyAt = { x: bx, y: by };
      result.extras.wingsOpen = Math.floor(t / 120) % 2 === 0;
      const goal = clamp(bx - 60, minX, maxX);
      const pounceAt = p > 0.62 && p < 0.78 ? (p - 0.62) / 0.16 : 0;
      if (Math.abs(goal - state.x) > 10 && !pounceAt) {
        state.face = goal > state.x;
        state.x += clamp(goal - state.x, -4.2, 4.2);
        result.running = true;
        result.runAmount = t / 300;
        result.pose = null;
      } else {
        const air = Math.sin(Math.PI * pounceAt);
        result.pose = { lift: air * 52, legs: [-60 * air, -70 * air, 20 * air, 20 * air], headY: -6 * air, headTilt: -14 * air, tail: -30 * air + Math.sin(t / 180) * 6, eyesClosed: false };
      }
    }
    return result;
  }

  function render(now) {
    if (state.reaction && now - state.reaction.at > 900) state.reaction = null;
    const frame = poseFor(now);
    if (state.reaction) {
      const r = clamp((now - state.reaction.at) / 900, 0, 1);
      const hop = Math.sin(Math.PI * clamp(r / 0.55, 0, 1)) * 34;
      frame.running = false;
      frame.pose = { ...(frame.pose ?? {}), lift: (frame.pose?.lift ?? 0) + hop, tail: Math.sin(r * Math.PI * 6) * 22, eyesClosed: r > 0.3 && r < 0.8 };
      frame.extras.heartAt = { x: state.x + 64, y: scene.catY - 34 - r * 44 };
      if (state.behaviour === "nap") start("rest", now, { duration: 2200 });
    }
    renderer.setCat(state.x, scene.catY, state.face, frame.running, frame.runAmount, 0, frame.pose);
    renderer.setExtras(frame.extras);
  }

  function loop(now) {
    frameId = 0;
    if (!canAnimate()) return;
    if (now - state.startedAt >= state.duration) choose(now);
    // Every display frame, for smooth motion (only a few SVG attributes change per frame).
    render(now);
    frameId = globalThis.requestAnimationFrame(loop);
  }

  function canAnimate() {
    return renderer.hasIdleParts && !reducedMotion && visible && !globalThis.document?.hidden && machine.state === PET_STATES.IDLE;
  }

  function run() {
    if (frameId || !canAnimate()) return;
    frameId = globalThis.requestAnimationFrame(loop);
  }

  function halt() {
    if (frameId) globalThis.cancelAnimationFrame(frameId);
    frameId = 0;
  }

  function sitStill() {
    halt();
    state.behaviour = "rest";
    state.reaction = null;
    renderer.setExtras();
    renderer.setCat(state.x, scene.catY, state.face, false, 0, 0, null);
  }

  const observer = "IntersectionObserver" in globalThis && figure
    ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) run(); else halt();
    })
    : null;
  observer?.observe(figure);
  const handleVisibility = () => (globalThis.document?.hidden ? halt() : run());
  globalThis.document?.addEventListener?.("visibilitychange", handleVisibility);
  const handleMotion = (event) => {
    reducedMotion = event.matches;
    if (reducedMotion) sitStill(); else run();
  };
  reducedMotionQuery?.addEventListener?.("change", handleMotion);

  run();
  return {
    // Before a fetch: the fetch starts from wherever the cat is now and the idle extras are cleared.
    beforeFetch() {
      halt();
      state.reaction = null;
      renderer.setExtras();
      scene.idleX = state.x;
    },
    afterFetch(now = globalThis.performance?.now?.() ?? Date.now()) {
      state.x = scene.catStartX;
      state.face = false;
      start("rest", now, { duration: between(1800, 3000) });
      run();
    },
    react(now = globalThis.performance?.now?.() ?? Date.now()) {
      if (machine.state !== PET_STATES.IDLE || !renderer.hasIdleParts) return;
      if (reducedMotion || !canAnimate()) {
        renderer.setExtras({ heartAt: { x: state.x + 64, y: scene.catY - 58 } });
        globalThis.clearTimeout(staticHeartTimer);
        staticHeartTimer = globalThis.setTimeout(() => renderer.setExtras(), 1200);
        return;
      }
      state.reaction = { at: now };
    },
    destroy() {
      halt();
      observer?.disconnect();
      globalThis.document?.removeEventListener?.("visibilitychange", handleVisibility);
      reducedMotionQuery?.removeEventListener?.("change", handleMotion);
    }
  };
}

export function initializePetAnimation({ svgDocument, figure, button, catButton, caption, messagesProvider, reducedMotionQuery }) {
  const renderer = createSceneRenderer(svgDocument, figure);
  if (!renderer) return null;

  // Keep the invisible "pet the cat" button over the cat wherever it walks (the scene is a 4:1 SVG filling the figure).
  if (catButton) {
    renderer.scene.onCatMove = () => {
      const { catX, catDrawY } = renderer.scene;
      catButton.style.left = `${((catX + 78) / renderer.worldWidth * 100).toFixed(2)}%`;
      catButton.style.top = `${((catDrawY + 60) / 512 * 100).toFixed(2)}%`;
    };
    renderer.scene.onCatMove();
  }

  const messages = () => messagesProvider?.()?.footer?.states ?? {};
  const machine = new PetFetchMachine({
    reducedMotion: reducedMotionQuery?.matches ?? false,
    onPrepare: renderer.prepare,
    onRelease: renderer.release,
    onCatch: renderer.catchBall,
    onStateChange: (state) => {
      button.disabled = state !== PET_STATES.IDLE;
      const status = messages()[state];
      if (typeof status === "string") caption.textContent = status;
    },
    onFrame: renderer.update,
    onFinish: () => {
      renderer.reset();
      idleLife?.afterFetch();
    }
  });
  const idleLife = createIdleLife({ renderer, machine, figure, reducedMotionQuery });

  button.addEventListener("click", () => {
    if (machine.state !== PET_STATES.IDLE) return;
    idleLife.beforeFetch();
    machine.start();
  });
  catButton?.addEventListener("click", () => {
    idleLife.react();
    const reaction = messagesProvider?.()?.footer?.petReaction;
    if (typeof reaction === "string") caption.textContent = reaction;
  });
  const handleResize = () => {
    if (machine.state === PET_STATES.IDLE) renderer.resize();
  };
  globalThis.addEventListener?.("resize", handleResize, { passive: true });
  reducedMotionQuery?.addEventListener?.("change", (event) => {
    machine.reducedMotion = event.matches;
  });

  return {
    machine,
    updateLocale() {
      const status = messages()[machine.state];
      if (typeof status === "string" && machine.state !== PET_STATES.IDLE) caption.textContent = status;
    },
    destroy() {
      machine.destroy();
      idleLife.destroy();
      globalThis.removeEventListener?.("resize", handleResize);
    }
  };
}
