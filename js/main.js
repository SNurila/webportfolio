import { getActiveMessages, getMessage, initializeI18n, setLanguage } from "./i18n.js";
import { initializeGarden } from "./garden.js";
import { initializePetAnimation } from "./pet-animation.js";
import { initializePixelHeadings } from "./pixel-title.js";
import { renderArchitecture, renderGitLog, renderRoadmap, renderSubjects } from "./portfolio-sections.js";
import { initializeSakura } from "./sakura.js";
import { initializeTheme } from "./theme.js";
import { HIDDEN_COMMANDS, TERMINAL_COMMANDS, TerminalInputHistory, completeCommand, resolveCommand } from "./terminal.js";

const menu = document.querySelector("#primary-menu");
const languagePicker = document.querySelector("#language-picker");
const mobileNavigation = window.matchMedia("(max-width: 760px)");
const terminalLog = document.querySelector("#terminal-log");
const terminalInput = document.querySelector("#terminal-input");
const terminalWindow = document.querySelector(".terminal-window");
const terminalFeedback = document.querySelector("#terminal-feedback");
const neofetchPackages = document.querySelector("#neofetch-packages");
const featuredProjectGrid = document.querySelector("#featured-project-grid");
const petScene = document.querySelector("#pixel-scene");
const petPlayButton = document.querySelector("#pet-play-button");
const petPlayCaption = document.querySelector("#pet-play-caption");
const terminalHistory = new TerminalInputHistory();
const terminalEntries = [];
let terminalTheme = "dark";
let gardenController = null;
let petController = null;

const terminalCommandLabels = Object.freeze({
  help: "commandHelp",
  about: "commandAbout",
  projects: "commandProjects",
  courses: "commandCourses",
  education: "commandEducation",
  hobbies: "commandHobbies",
  contact: "commandContact",
  theme: "commandTheme",
  secret: "commandSecret",
  clear: "commandClear"
});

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

// The Education section (git log, subjects, roadmap board) and the stack layers, re-rendered on every language change.
function renderPortfolioSections() {
  const messages = getActiveMessages();
  if (!messages) return;
  renderGitLog(messages, { log: document.querySelector("#git-log") });
  renderRoadmap(messages, { board: document.querySelector("#roadmap-board") });
  renderSubjects(messages, { grid: document.querySelector("#subjects-grid"), summary: document.querySelector("#subjects-summary") });
  const packageCount = renderArchitecture(messages, {
    services: document.querySelector("#architecture-service-list"),
    layers: document.querySelector("#architecture-layers"),
    trace: document.querySelector("#architecture-trace"),
    learning: document.querySelector("#architecture-learning")
  });
  const packagesLabel = activeCopy("neofetch.fields.packages.value");
  if (neofetchPackages && typeof packagesLabel === "string") neofetchPackages.textContent = packagesLabel.replace("{count}", String(packageCount));
}

function renderFeaturedProjects() {
  if (!featuredProjectGrid) return;
  const projects = activeCopy("projects.items");
  if (!Array.isArray(projects)) return;

  const fragment = document.createDocumentFragment();
  projects.forEach((project, index) => {
    if (!project || typeof project.title !== "string" || typeof project.description !== "string" || !Array.isArray(project.technologies)) return;

    const card = document.createElement("article");
    card.className = "featured-project-card";
    if (typeof project.id === "string" && project.id) card.id = `project-${project.id}`;
    const number = document.createElement("p");
    number.className = "project-number";
    const label = activeCopy("projects.projectNumber");
    number.textContent = typeof label === "string" ? label.replace("{number}", String(index + 1).padStart(2, "0")) : `Project ${String(index + 1).padStart(2, "0")}`;
    const heading = document.createElement("h3");
    heading.textContent = project.title;
    const description = document.createElement("p");
    description.className = "project-description";
    description.textContent = project.description;
    const technologies = document.createElement("ul");
    technologies.className = "project-technology-list";
    project.technologies.forEach((technology) => {
      if (typeof technology !== "string" || !technology.trim()) return;
      const item = document.createElement("li");
      item.textContent = technology;
      technologies.append(item);
    });
    card.append(number, heading, description, technologies);
    fragment.append(card);
  });
  featuredProjectGrid.replaceChildren(fragment);
}

function terminalCopy(path) {
  const value = activeCopy(`terminal.responses.${path}`);
  return typeof value === "string" || Array.isArray(value) ? value : "";
}

function appendTerminalLine(container, className, value) {
  const line = document.createElement("p");
  line.className = className;
  line.textContent = value;
  container.append(line);
  return line;
}

function appendTerminalResponse(container, response) {
  const lines = Array.isArray(response) ? response : [response];
  lines.forEach((line) => {
    if (typeof line === "string" && line.trim()) appendTerminalLine(container, "terminal-response", line);
  });
}

function appendTerminalHelp(container) {
  const list = document.createElement("dl");
  list.className = "terminal-help-list";
  TERMINAL_COMMANDS.forEach((command) => {
    const description = activeCopy(`terminal.${terminalCommandLabels[command]}`);
    if (typeof description !== "string") return;
    const row = document.createElement("div");
    const name = document.createElement("dt");
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.terminalCommand = command;
    button.textContent = command;
    name.append(button);
    const detail = document.createElement("dd");
    detail.textContent = description;
    row.append(name, detail);
    list.append(row);
  });
  container.append(list);
}

function appendContactLinks(container) {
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
    container.append(link);
  });
}

function renderTerminal(scrollToEnd = false) {
  if (!terminalLog) return;
  const fragment = document.createDocumentFragment();
  terminalEntries.forEach(({ entered, command, responseKey }) => {
    const entry = document.createElement("div");
    entry.className = "terminal-entry";
    const prompt = activeCopy("terminal.prompt");
    appendTerminalLine(entry, "terminal-command-line", `${typeof prompt === "string" ? prompt : "$"} ${entered}`);
    appendTerminalResponse(entry, terminalCopy(responseKey));
    if (command === "help") appendTerminalHelp(entry);
    if (command === "about") {
      const tip = activeCopy("terminal.siteHint");
      if (typeof tip === "string") appendTerminalLine(entry, "terminal-response terminal-tip", tip);
    }
    if (command === "contact") appendContactLinks(entry);
    fragment.append(entry);
  });
  terminalLog.replaceChildren(fragment);
  if (scrollToEnd) terminalLog.scrollTop = terminalLog.scrollHeight;
}

function refreshTerminal() {
  renderTerminal();
  const hint = activeCopy("terminal.keyboardHint");
  if (terminalFeedback && typeof hint === "string") terminalFeedback.textContent = hint;
}

function runTerminalCommand(rawCommand) {
  if (!terminalLog || !getActiveMessages()) return;

  const entered = rawCommand.trim();
  if (!entered) return;
  terminalHistory.record(entered);
  const command = resolveCommand(entered);
  if (command === "clear") {
    terminalEntries.length = 0;
    renderTerminal();
  } else {
    const known = TERMINAL_COMMANDS.includes(command) || HIDDEN_COMMANDS.includes(command);
    let responseKey = known ? command : "unknown";
    if (command === "theme") {
      terminalTheme = terminalTheme === "dark" ? "rose" : "dark";
      terminalWindow.dataset.consoleTheme = terminalTheme;
      responseKey = terminalTheme === "rose" ? "themeRose" : "themeDark";
    }
    terminalEntries.push({ entered, command, responseKey });
    if (terminalEntries.length > 20) terminalEntries.shift();
    renderTerminal(true);
  }
  const hint = activeCopy("terminal.keyboardHint");
  if (terminalFeedback && typeof hint === "string") terminalFeedback.textContent = hint;
}

document.querySelector("#terminal-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  runTerminalCommand(terminalInput?.value ?? "");
  if (terminalInput) terminalInput.value = "";
});

terminalLog?.addEventListener("click", (event) => {
  const commandButton = event.target.closest("[data-terminal-command]");
  if (!commandButton || !terminalLog.contains(commandButton)) return;
  runTerminalCommand(commandButton.dataset.terminalCommand ?? "");
  terminalInput?.focus({ preventScroll: true });
});

terminalInput?.addEventListener("keydown", (event) => {
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    const value = event.key === "ArrowUp" ? terminalHistory.previous(terminalInput.value) : terminalHistory.next();
    if (value !== null) {
      terminalInput.value = value;
      terminalInput.setSelectionRange(value.length, value.length);
    }
  } else if (event.key === "Tab" && !event.shiftKey) {
    if (!terminalInput.value.trim()) return;
    event.preventDefault();
    const completion = completeCommand(terminalInput.value);
    terminalInput.value = completion.value;
    const key = completion.matches.length ? "matches" : "noMatch";
    const message = activeCopy(`terminal.${key}`);
    if (terminalFeedback && typeof message === "string") {
      terminalFeedback.textContent = message.replace("{commands}", completion.matches.join(", "));
    }
  } else if (event.key === "Escape") {
    terminalInput.value = "";
    terminalHistory.resetNavigation();
    refreshTerminal();
  }
});

terminalInput?.addEventListener("input", () => {
  terminalHistory.resetNavigation();
  const hint = activeCopy("terminal.keyboardHint");
  if (terminalFeedback && typeof hint === "string") terminalFeedback.textContent = hint;
});

if (languagePicker) {
  languagePicker.querySelectorAll("[data-locale-choice]").forEach((button) => {
    button.addEventListener("click", async () => {
      const changed = await setLanguage(button.dataset.localeChoice);
      if (!changed) return;
      languagePicker.open = false;
      languagePicker.querySelector("summary")?.focus({ preventScroll: true });
      renderFeaturedProjects();
      renderPortfolioSections();
      refreshTerminal();
      gardenController?.updateLocale();
      petController?.updateLocale();
    });
  });

  languagePicker.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && languagePicker.open) {
      languagePicker.open = false;
      languagePicker.querySelector("summary")?.focus({ preventScroll: true });
    }
  });

  document.addEventListener("click", (event) => {
    if (languagePicker.open && !languagePicker.contains(event.target)) languagePicker.open = false;
  });
}

const languageState = await initializeI18n();
if (languageState.loaded) renderFeaturedProjects();
if (languageState.loaded) renderPortfolioSections();
if (terminalLog && languageState.loaded) {
  terminalEntries.push({ entered: "help", command: "help", responseKey: "help" });
  renderTerminal();
}
if (petScene && petPlayButton && petPlayCaption) {
  const mountPet = () => {
    if (petController || !petScene.contentDocument?.documentElement) return;
    petController = initializePetAnimation({
      svgDocument: petScene.contentDocument,
      figure: petScene.closest(".footer-art"),
      button: petPlayButton,
      catButton: document.getElementById("pet-cat-button"),
      caption: petPlayCaption,
      messagesProvider: getActiveMessages,
      reducedMotionQuery: window.matchMedia("(prefers-reduced-motion: reduce)")
    });
  };
  petScene.addEventListener("load", mountPet);
  mountPet();
}
if (languageState.loaded) gardenController = await initializeGarden({ messagesProvider: getActiveMessages });

function initializeScrollReveals() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || !("IntersectionObserver" in window)) return;

  const revealTargets = document.querySelectorAll(".projects-section, .journey-section, .stack-section, .site-footer .footer-inner");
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
initializePixelHeadings(["home-title", "projects-title", "journey-title", "stack-title", "stack-layers-title", "privacy-title", "garden-journal-title"].map((id) => document.getElementById(id)));
initializeTheme({ button: document.getElementById("theme-toggle") });
initializeSakura();
// The footer tree twinkles and its snow builds up only while the footer scene is on screen.
const footerArt = document.querySelector(".footer-art");
if (footerArt && "IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => footerArt.classList.toggle("is-in-view", entry.isIntersecting)).observe(footerArt);
} else footerArt?.classList.add("is-in-view");
