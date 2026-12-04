export const TERMINAL_COMMANDS = Object.freeze([
  "help", "about", "projects", "courses", "education", "hobbies", "contact", "theme", "secret", "clear"
]);

// Commands that work but are not listed in help (the about response points to "about --site").
export const HIDDEN_COMMANDS = Object.freeze(["site"]);

export const commandAliases = Object.freeze({
  "about --site": "site",
  whoami: "about",
  learning: "courses",
  subjects: "courses",
  interests: "hobbies"
});

export function resolveCommand(value) {
  const entered = value.trim().toLowerCase().replace(/\s+/g, " ");
  return commandAliases[entered] ?? entered;
}

export function completeCommand(value) {
  const prefix = value.trim().toLowerCase();
  if (!prefix || /\s/.test(prefix)) return { value, matches: [] };

  const matches = TERMINAL_COMMANDS.filter((command) => command.startsWith(prefix));
  if (matches.length === 0) return { value, matches };
  if (matches.length === 1) return { value: matches[0], matches };

  let common = matches[0];
  for (const match of matches.slice(1)) {
    while (!match.startsWith(common)) common = common.slice(0, -1);
  }
  return { value: common, matches };
}

export class TerminalInputHistory {
  constructor(limit = 30) {
    this.limit = limit;
    this.entries = [];
    this.cursor = null;
    this.draft = "";
  }

  record(value) {
    const command = value.trim();
    if (!command) return;
    if (this.entries.at(-1) !== command) this.entries.push(command);
    if (this.entries.length > this.limit) this.entries.shift();
    this.resetNavigation();
  }

  previous(currentValue) {
    if (this.entries.length === 0) return null;
    if (this.cursor === null) {
      this.draft = currentValue;
      this.cursor = this.entries.length - 1;
    } else {
      this.cursor = Math.max(0, this.cursor - 1);
    }
    return this.entries[this.cursor];
  }

  next() {
    if (this.cursor === null) return null;
    if (this.cursor < this.entries.length - 1) {
      this.cursor += 1;
      return this.entries[this.cursor];
    }
    this.cursor = null;
    return this.draft;
  }

  resetNavigation() {
    this.cursor = null;
    this.draft = "";
  }
}
