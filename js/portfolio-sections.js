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

// Each column has its own look: Done cards carry a "merged" stamp, In progress cards a striped progress bar,
// Backlog cards a dashed outline and a TODO stamp. Cards are numbered like issues across the whole board.
export function renderRoadmap(messages, { board, documentRef = document } = {}) {
  const columns = read(messages, "journey.columns");
  if (!board || !Array.isArray(columns)) return;
  const fragment = documentRef.createDocumentFragment();
  let issue = 0;
  columns.forEach((column) => {
    if (!column || typeof column.title !== "string" || !Array.isArray(column.cards)) return;
    const section = element(documentRef, "section", `roadmap-column roadmap-column--${column.id}`);
    const heading = element(documentRef, "h4", "roadmap-column-title", column.title);
    heading.append(element(documentRef, "span", "roadmap-count", String(column.cards.length)));
    section.append(heading);
    const list = element(documentRef, "ul", "roadmap-cards");
    column.cards.forEach((card) => {
      if (!card || typeof card.title !== "string") return;
      issue += 1;
      const item = element(documentRef, "li", "roadmap-card");
      const meta = element(documentRef, "div", "roadmap-card-meta");
      meta.append(
        element(documentRef, "span", "roadmap-issue", `#${issue}`),
        element(documentRef, "span", `label-chip label-chip--${column.id}`, column.label)
      );
      if (typeof column.stamp === "string" && column.stamp) meta.append(element(documentRef, "span", "roadmap-stamp", column.stamp));
      item.append(
        meta,
        element(documentRef, "strong", "roadmap-card-title", card.title),
        element(documentRef, "p", "roadmap-card-note", card.note)
      );
      if (typeof card.ref === "string" && card.ref) {
        const kind = card.ref.startsWith("tag") ? "tag" : "branch";
        item.append(element(documentRef, "code", `roadmap-card-ref roadmap-card-ref--${kind}`, card.ref));
      } else if (column.id === "extracurricular") {
        const progress = element(documentRef, "span", "roadmap-progress");
        progress.setAttribute("aria-hidden", "true");
        item.append(progress);
      }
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

// Completed subjects as a tree: the semesters are nodes on a horizontal rail. Selecting one releases a branch
// with that semester's subjects as leaf nodes in a horizontal row; selecting it again folds the branch away.
// The newest semester starts open. The choice lives in page memory only and survives a language switch.
// Subject names have short, neutral summaries; codes, credits and grades stay off the site.
let activeSubjectTerm = null; // null = newest semester, -1 = all folded

export function renderSubjects(messages, { grid, summary, documentRef = document } = {}) {
  const copy = read(messages, "journey.subjects");
  if (!grid || !copy || !Array.isArray(copy.terms)) return;
  const terms = copy.terms
    .filter((term) => term && typeof term.term === "string" && Array.isArray(term.subjects))
    .map((term) => ({
      ...term,
      subjects: term.subjects
        .filter((subject) => subject && typeof subject.name === "string" && subject.name.trim() && typeof subject.description === "string" && subject.description.trim())
        .map((subject) => ({ name: subject.name.trim(), description: subject.description.trim() }))
    }));
  const count = terms.reduce((total, term) => total + term.subjects.length, 0);
  if (summary) summary.textContent = format(copy.summary, { count });
  if (!terms.length) return grid.replaceChildren();

  const tree = element(documentRef, "div", "subjects-tree");
  tree.style.setProperty("--n", String(terms.length));
  const rail = element(documentRef, "ol", "subjects-rail");
  const branch = element(documentRef, "div", "subjects-branch");
  branch.id = "subjects-branch";
  branch.setAttribute("role", "region");
  const inner = element(documentRef, "div", "subjects-branch-inner");
  const leaves = element(documentRef, "ul", "subjects-leaves");
  inner.append(leaves);
  branch.append(inner);
  const reducedMotion = () => Boolean(documentRef.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  let swapTimer = 0;

  const buttons = terms.map((term, index) => {
    const [years, season] = term.term.includes(" · ") ? term.term.split(" · ") : ["", term.term];
    const item = element(documentRef, "li", "subjects-rail-item");
    const button = element(documentRef, "button", "subjects-node");
    button.type = "button";
    button.setAttribute("aria-controls", branch.id);
    const dot = element(documentRef, "span", "subjects-node-dot", String(term.subjects.length));
    dot.setAttribute("aria-hidden", "true");
    button.append(
      dot,
      element(documentRef, "span", "subjects-node-season", season),
      element(documentRef, "span", "subjects-node-years", years),
      element(documentRef, "span", "visually-hidden", `, ${format(copy.passed, { count: term.subjects.length })}`)
    );
    button.addEventListener("click", () => {
      const current = activeSubjectTerm === null ? terms.length - 1 : activeSubjectTerm;
      activeSubjectTerm = current === index ? -1 : index;
      show(true);
    });
    item.append(button);
    rail.append(item);
    return button;
  });

  function fill(term) {
    branch.setAttribute("aria-label", term.term);
    leaves.classList.remove("is-leaving");
    leaves.replaceChildren(...term.subjects.map((subject, index) => {
      const leaf = element(documentRef, "li", "subjects-leaf");
      leaf.style.setProperty("--i", String(index));
      const card = element(documentRef, "div", "subjects-leaf-card");
      card.append(
        element(documentRef, "span", "subjects-leaf-name", subject.name),
        element(documentRef, "p", "subjects-leaf-description", subject.description)
      );
      leaf.append(card);
      return leaf;
    }));
  }

  // Folding shrinks the branch while its leaves gather back; switching fades the old leaves out first,
  // then releases the new ones; the connector glides to the selected node. Instant under reduced motion.
  function show(animate) {
    const active = activeSubjectTerm === null ? terms.length - 1 : activeSubjectTerm;
    const term = terms[active];
    buttons.forEach((button, index) => button.setAttribute("aria-expanded", String(index === active)));
    clearTimeout(swapTimer);
    const wasOpen = !branch.classList.contains("is-folded") && leaves.children.length > 0;
    if (!term) {
      branch.classList.add("is-folded");
      branch.toggleAttribute("inert", true);
      leaves.classList.add("is-leaving");
      return;
    }
    tree.style.setProperty("--active", String(active));
    branch.toggleAttribute("inert", false);
    branch.classList.remove("is-folded");
    if (!animate || !wasOpen || reducedMotion()) {
      fill(term);
      return;
    }
    leaves.classList.add("is-leaving");
    swapTimer = setTimeout(() => fill(term), 220);
  }

  tree.append(rail, branch);
  grid.replaceChildren(tree);
  show(false);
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
