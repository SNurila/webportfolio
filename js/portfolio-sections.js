// IT-themed views of the student's path and stack: a git log with release tags and open branches,
// a Done / In progress / Backlog roadmap board, and the full stack written as a package.json.
// Everything is built with DOM APIs and textContent from the active locale; nothing is stored.

function read(messages, path) {
  return path.split(".").reduce((value, key) => value?.[key], messages);
}

function element(documentRef, tag, className, text) {
  const node = documentRef.createElement(tag);
  if (className) node.className = className;
  if (typeof text === "string") node.textContent = text;
  return node;
}

export function renderGitLog(messages, { log, documentRef = document } = {}) {
  const commits = read(messages, "journey.commits");
  if (log && Array.isArray(commits)) {
    const fragment = documentRef.createDocumentFragment();
    commits.forEach((commit) => {
      if (!commit || typeof commit.message !== "string") return;
      const item = element(documentRef, "li", "git-commit");
      item.append(element(documentRef, "code", "git-hash", commit.hash));
      const body = element(documentRef, "span", "git-commit-body");
      (Array.isArray(commit.refs) ? commit.refs : []).forEach((ref) => {
        if (typeof ref !== "string" || !ref) return;
        const kind = ref.startsWith("tag:") ? "tag" : "head";
        body.append(element(documentRef, "span", `git-ref git-ref--${kind}`, ref));
      });
      body.append(element(documentRef, "span", "git-message", commit.message));
      item.append(body);
      fragment.append(item);
    });
    log.replaceChildren(fragment);
  }
}

export function renderRoadmap(messages, { board, documentRef = document } = {}) {
  const columns = read(messages, "journey.columns");
  if (!board || !Array.isArray(columns)) return;
  const fragment = documentRef.createDocumentFragment();
  columns.forEach((column) => {
    if (!column || typeof column.title !== "string" || !Array.isArray(column.cards)) return;
    const section = element(documentRef, "section", `roadmap-column roadmap-column--${column.id}`);
    const heading = element(documentRef, "h4", "roadmap-column-title", column.title);
    heading.append(element(documentRef, "span", "roadmap-count", String(column.cards.length)));
    section.append(heading);
    const list = element(documentRef, "ul", "roadmap-cards");
    column.cards.forEach((card) => {
      if (!card || typeof card.title !== "string") return;
      const item = element(documentRef, "li", "roadmap-card");
      item.append(
        element(documentRef, "span", `label-chip label-chip--${column.id}`, column.label),
        element(documentRef, "strong", "roadmap-card-title", card.title),
        element(documentRef, "p", "roadmap-card-note", card.note)
      );
      if (typeof card.ref === "string" && card.ref) item.append(element(documentRef, "code", "roadmap-card-ref", card.ref));
      list.append(item);
    });
    section.append(list);
    fragment.append(section);
  });
  board.replaceChildren(fragment);
}

function format(template, values) {
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, String(value)), template);
}

// Completed subjects as a passing test run: one block per semester, a check per subject, then a summary.
// Only subject names are published; codes, credits and grades stay off the site.
export function renderSubjects(messages, { grid, summary, documentRef = document } = {}) {
  const copy = read(messages, "journey.subjects");
  if (!grid || !copy || !Array.isArray(copy.terms)) return;
  let count = 0;
  const fragment = documentRef.createDocumentFragment();
  copy.terms.forEach((term) => {
    if (!term || !Array.isArray(term.subjects)) return;
    const block = element(documentRef, "section", "subjects-term");
    const heading = element(documentRef, "h4", "subjects-term-title");
    heading.append(element(documentRef, "span", "subjects-pass", copy.pass), ` ${term.term}`);
    const list = element(documentRef, "ul", "subjects-list");
    term.subjects.forEach((subject) => {
      if (typeof subject !== "string" || !subject.trim()) return;
      count += 1;
      list.append(element(documentRef, "li", "subjects-item", subject));
    });
    block.append(heading, list);
    fragment.append(block);
  });
  grid.replaceChildren(fragment);
  if (summary) summary.textContent = format(copy.summary, { count });
}

// The stack as a system diagram: four layers (Frontend, Backend, Data & ML, DevOps) with the student's projects
// as services that cut across them. Selecting a service highlights its tools in each layer it touches and
// lights the connections between those layers. The selection lives in page memory only.
let selectedService = null;

export function renderArchitecture(messages, { services, layers, trace, learning, documentRef = document } = {}) {
  const arch = read(messages, "stack.architecture");
  if (!layers || !arch || !Array.isArray(arch.layers)) return 0;
  const serviceName = (service) => (service.project === "site" ? arch.siteName : read(messages, `garden.projects.${service.project}.name`) ?? service.project);
  let total = 0;

  const layerItems = arch.layers.map((layer, index) => {
    const item = element(documentRef, "li", `architecture-layer architecture-layer--${layer.id}`);
    item.dataset.layer = layer.id;
    const label = element(documentRef, "h4", "architecture-layer-title");
    label.append(element(documentRef, "span", "architecture-layer-index", `L${index + 1}`), element(documentRef, "span", "", layer.title));
    const tools = element(documentRef, "ul", "architecture-tools");
    layer.tools.forEach((tool) => {
      total += 1;
      const chip = element(documentRef, "li", "architecture-tool", tool);
      chip.dataset.tool = tool;
      tools.append(chip);
    });
    item.append(label, tools);
    return item;
  });
  const fragment = documentRef.createDocumentFragment();
  layerItems.forEach((item, index) => {
    fragment.append(item);
    if (index < layerItems.length - 1) {
      const link = element(documentRef, "li", "architecture-link");
      link.setAttribute("aria-hidden", "true");
      link.dataset.between = String(index);
      fragment.append(link);
    }
  });
  layers.replaceChildren(fragment);

  if (learning && Array.isArray(arch.learning)) {
    total += arch.learning.length;
    learning.replaceChildren(element(documentRef, "strong", "architecture-learning-title", `${arch.learningTitle}:`), ` ${arch.learning.join(" · ")}`);
  }

  const apply = () => {
    const service = (arch.services ?? []).find((item) => item.project === selectedService);
    layers.classList.toggle("has-trace", Boolean(service));
    const touched = [];
    layerItems.forEach((item, index) => {
      let hits = 0;
      item.querySelectorAll(".architecture-tool").forEach((chip) => {
        const used = Boolean(service?.tools.includes(chip.dataset.tool));
        chip.classList.toggle("is-used", used);
        if (used) hits += 1;
      });
      item.classList.toggle("is-touched", hits > 0);
      if (hits) touched.push(index);
    });
    const first = Math.min(...touched);
    const last = Math.max(...touched);
    layers.querySelectorAll(".architecture-link").forEach((link) => {
      const between = Number(link.dataset.between);
      link.classList.toggle("is-active", touched.length > 1 && between >= first && between < last);
    });
    services?.querySelectorAll("[data-service]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.service === selectedService)));
    if (trace) {
      trace.textContent = service
        ? format(arch.trace, { service: serviceName(service), layers: touched.map((index) => arch.layers[index].title).join(" · ") })
        : arch.idle;
    }
  };

  if (services && Array.isArray(arch.services)) {
    const buttons = arch.services.map((service) => {
      const button = element(documentRef, "button", "architecture-service", serviceName(service));
      button.type = "button";
      button.dataset.service = service.project;
      button.addEventListener("click", () => {
        selectedService = selectedService === service.project ? null : service.project;
        apply();
      });
      return button;
    });
    services.replaceChildren(...buttons);
  }
  apply();
  return total;
}
