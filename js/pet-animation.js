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
    scene.catStartX = worldWidth * 0.64;
    scene.catCatchX = scene.catStartX - chaseDistanceInPixels / worldScale;
    scene.catY = scene.baseline - 124;
  }

  function drawBall(element, centerX, centerY) {
    element.setAttribute("transform", `translate(${Math.round(centerX - 10)} ${Math.round(centerY - 10)})`);
  }

  function setCat(positionX, positionY, faceRight, running, runAmount, catchAmount = 0) {
    const direction = faceRight ? `translate(${scene.catWidth} 0) scale(-1 1)` : "";
    cat.setAttribute("transform", `translate(${Math.round(positionX)} ${Math.round(positionY)}) ${direction}`.trim());
    const phase = runAmount * Math.PI * 5;
    const bob = running ? Math.abs(Math.sin(phase)) * 3 : 0;
    catBody.setAttribute("transform", `translate(0 ${Math.round(-bob)})`);
    catTail.setAttribute("transform", `rotate(${running ? Math.round(Math.sin(phase) * 9) : 0} 136 58)`);

    legs.forEach(([element, pivotX, pivotY], index) => {
      const offset = index === 0 || index === 3 ? 0 : Math.PI;
      let angle = running ? Math.round(Math.sin(phase + offset) * 26) : 0;
      if (catchAmount > 0 && index === 1) angle = Math.round(68 * catchAmount);
      element.setAttribute("transform", `rotate(${angle} ${pivotX} ${pivotY})`);
    });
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
    prepare, release, catchBall, update,
    reset() {
      scene.ballVisible = true;
      setIdle();
    },
    resize: () => { layout(); setIdle(); }, scene
  };
}

export function initializePetAnimation({ svgDocument, figure, button, caption, messagesProvider, reducedMotionQuery }) {
  const renderer = createSceneRenderer(svgDocument, figure);
  if (!renderer) return null;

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
    onFinish: () => renderer.reset()
  });

  button.addEventListener("click", () => machine.start());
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
      globalThis.removeEventListener?.("resize", handleResize);
    }
  };
}
