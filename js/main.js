import { getActiveMessages, getMessage, initializeI18n, setLanguage } from "./i18n.js";
import { initializeGarden } from "./garden.js";

const menu = document.querySelector("#primary-menu");
const languageSelect = document.querySelector("#language-select");
const mobileNavigation = window.matchMedia("(max-width: 760px)");
const terminalLog = document.querySelector("#terminal-log");
const terminalInput = document.querySelector("#terminal-input");
const stackGrid = document.querySelector("#stack-grid");
const petScene = document.querySelector(".footer-art");
const petPlayButton = document.querySelector("#pet-play-button");
const petPlayCaption = document.querySelector("#pet-play-caption");
let lastTerminalCommand = "";
let gardenController = null;

const commandAliases = {
  whoami: "about",
  learning: "courses",
  subjects: "courses",
  interests: "hobbies"
};

function applyMenuLayout() {
  if (menu) menu.open = !mobileNavigation.matches;
}

if (menu) {
  applyMenuLayout();
  mobileNavigation.addEventListener("change", applyMenuLayout);

  menu.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open && mobileNavigation.matches) {
      menu.open = false;
      menu.querySelector("summary")?.focus();
    }
  });

  menu.querySelectorAll(".nav-list a[href^=\"#\"]").forEach((link) => {
    link.addEventListener("click", () => {
      if (mobileNavigation.matches) menu.open = false;
    });
  });
}

function activeCopy(path) {
  return getMessage(getActiveMessages(), path);
}

function renderStack() {
  if (!stackGrid) return;
  const categories = activeCopy("stack.categories");
  if (!Array.isArray(categories)) return;

  const fragment = document.createDocumentFragment();
  categories.forEach((category) => {
    if (!category || typeof category.title !== "string" || typeof category.description !== "string" || !Array.isArray(category.tools)) return;

    const card = document.createElement("article");
    card.className = "stack-category";

    const heading = document.createElement("h3");
    heading.textContent = category.title;
    card.append(heading);

    const description = document.createElement("p");
    description.textContent = category.description;
    card.append(description);

    const tools = document.createElement("ul");
    tools.className = "stack-items";
    category.tools.forEach((tool) => {
      if (typeof tool !== "string") return;
      const item = document.createElement("li");
      item.className = "stack-item";
      const symbol = document.createElement("span");
      symbol.className = "stack-glyph";
      symbol.setAttribute("aria-hidden", "true");
      symbol.textContent = "›";
      const label = document.createElement("span");
      label.textContent = tool;
      item.append(symbol, label);
      tools.append(item);
    });
    card.append(tools);
    fragment.append(card);
  });

  stackGrid.replaceChildren(fragment);
}

function terminalCopy(path) {
  const value = activeCopy(`terminal.responses.${path}`);
  return typeof value === "string" || Array.isArray(value) ? value : "";
}

function appendTerminalLine(className, value) {
  const line = document.createElement("p");
  line.className = className;
  line.textContent = value;
  terminalLog.append(line);
  return line;
}

function appendTerminalResponse(response, className = "terminal-response") {
  const lines = Array.isArray(response) ? response : [response];
  lines.forEach((line) => {
    if (typeof line === "string" && line.trim()) appendTerminalLine(className, line);
  });
}

function setTerminalIdle() {
  if (!terminalLog) return;
  const initialMessage = activeCopy("terminal.initial");
  if (typeof initialMessage !== "string" || !initialMessage) return;
  terminalLog.replaceChildren();
  appendTerminalLine("terminal-response", initialMessage);
}

function appendContactLinks() {
  const messages = getActiveMessages();
  const links = [
    ["https://www.linkedin.com/in/nurila-salamat-277689340/", "terminal.linkedin"],
    ["https://github.com/SNurila", "terminal.github"]
  ];
  links.forEach(([href, labelPath]) => {
    const label = getMessage(messages, labelPath);
    if (typeof label !== "string") return;
    const link = document.createElement("a");
    link.className = "terminal-result-link";
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    terminalLog.append(link);
  });
}

function refreshTerminal() {
  if (!terminalLog) return;
  if (lastTerminalCommand) runTerminalCommand(lastTerminalCommand, false);
  else setTerminalIdle();
}

function runTerminalCommand(rawCommand, remember = true) {
  if (!terminalLog || !getActiveMessages()) return;

  const entered = rawCommand.trim().toLowerCase();
  if (!entered || entered === "clear") {
    lastTerminalCommand = "";
    setTerminalIdle();
    return;
  }

  const command = commandAliases[entered] ?? entered;
  if (remember) lastTerminalCommand = command;
  terminalLog.replaceChildren();
  const promptLine = appendTerminalLine("terminal-command-line", `nurila@portfolio:~$ ${entered}`);
  promptLine.setAttribute("aria-hidden", "true");

  const supportedCommands = new Set(["help", "about", "projects", "courses", "education", "hobbies", "contact"]);
  if (!supportedCommands.has(command)) {
    appendTerminalResponse(terminalCopy("unknown"));
    return;
  }

  appendTerminalResponse(terminalCopy(command));
  if (command === "contact") appendContactLinks();
}

function initializePetPlay() {
  if (!petScene || !petPlayButton || !petPlayCaption) return;
  const petImage = petScene.querySelector(".pixel-scene");
  const localScenePath = petImage?.getAttribute("src")?.split(/[?#]/, 1)[0];

  petPlayButton.addEventListener("click", () => {
    petPlayButton.disabled = true;
    petPlayCaption.textContent = activeCopy("footer.animationPlaying") ?? "The girl throws the ball. The smaller orange cat jumps up and catches it!";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion && petImage && localScenePath) {
      petImage.src = `${localScenePath}?replay=${Date.now()}`;
    }
    window.setTimeout(() => {
      petPlayButton.disabled = false;
      petPlayCaption.textContent = "";
    }, reducedMotion ? 200 : 2200);
  });
}

document.querySelector("#terminal-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  runTerminalCommand(terminalInput?.value ?? "");
  if (terminalInput) terminalInput.value = "";
});

document.querySelectorAll(".command-chip[data-command]").forEach((button) => {
  button.addEventListener("click", () => runTerminalCommand(button.dataset.command ?? ""));
});

document.querySelector("#terminal-clear")?.addEventListener("click", () => {
  lastTerminalCommand = "";
  setTerminalIdle();
  terminalInput?.focus({ preventScroll: true });
});

if (languageSelect) {
  languageSelect.addEventListener("change", async (event) => {
    const changed = await setLanguage(event.currentTarget.value);
    if (changed) {
      renderStack();
      refreshTerminal();
      gardenController?.updateLocale();
    }
  });
}

const languageState = await initializeI18n();
if (languageState.loaded) renderStack();
if (terminalLog) setTerminalIdle();
initializePetPlay();
if (languageState.loaded) gardenController = await initializeGarden({ messagesProvider: getActiveMessages });

function initializeScrollReveals() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || !("IntersectionObserver" in window)) return;

  const revealTargets = document.querySelectorAll(".stack-section, .site-footer .footer-inner");
  revealTargets.forEach((target) => target.setAttribute("data-reveal", ""));
  document.documentElement.classList.add("motion-ready");

  const observer = new IntersectionObserver((entries, activeObserver) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      activeObserver.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

  revealTargets.forEach((target) => observer.observe(target));
}

initializeScrollReveals();
