# Salamat Nurila — personal portfolio

A static, single-page portfolio for a KBTU Information Systems student. The site uses semantic HTML, CSS, vanilla JavaScript modules and three local JSON locale files. Its rose palette, unchanged fixed-width system typography, responsive hero/console composition, selected project cards, explorable 20-technology garden and screen-wide library scene frame the portfolio. The girl and cat animation starts only when visitors activate its button. There is no build step, runtime dependency, backend, authentication, database, analytics or tracking code.

**Project state:** the local implementation is available at the repository root. Public deployment, translation review and final content-owner review have not been recorded.

## Run locally

Use Python 3 from the repository root. The locale JSON files and JavaScript modules need an HTTP origin; opening the HTML as a `file:` URL is not supported.

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000/>. The header links to Home, Projects and Tech stack. The homepage pairs the student introduction with the local console and shows three project summaries from the supplied project context. The console opens with `help`: choose a listed command or type `about`, `projects`, `courses`, `education`, `hobbies`, `contact`, `theme`, `secret` or `clear`. Up/Down recalls commands typed during this page visit, Tab completes command names and Enter runs them. `clear` empties the transcript; `theme` changes only the console colors. Input and history stay in page memory and are never executed or sent. Use arrow keys/WASD, the on-screen D-pad or click/tap an open map tile to walk the garden. Stand beside a plant and press E or use Inspect to see its description and related projects; the tool shed lists all project/tool pairings. The Discovery journal records discoveries and category totals during this page visit; Reset progress asks before clearing the in-memory discoveries. Exploration rewards describe visitor activity, not the student's proficiency. The same 20 items remain in a semantic text version for screen-reader users, and appear visibly if the garden canvas cannot initialize.

Select English, Русский or Қазақша from the header. If browser storage is available, the site remembers only the selected locale as `portfolio.locale`. A supported `?lang=en`, `?lang=ru` or `?lang=kk` URL value takes priority.

## Architecture

- `index.html` is the only portfolio page. It contains the introduction, local command console, featured project cards, categorized stack and privacy footer. Public profile links are available through the console’s `contact` command.
- `css/styles.css` contains the shared visual system, responsive layout, focus states, hover feedback, brief entrance/reveal motion and reduced-motion behavior. The console keeps the existing system monospace font.
- `js/main.js` handles the native disclosure menu, renders localized project cards and the stack catalog, displays fixed console responses, and initializes the garden and pet interaction after locale setup. `js/terminal.js` holds the allowlist, Tab completion and page-memory command history. Rendered content uses DOM APIs and `textContent`.
- `js/pet-animation.js` controls the footer fetch interaction with an IDLE → THROWING → CHASING → CATCHING → RETURNING → IDLE finite-state machine. The girl stays idle until activation, the cat has four animated paws, the ball hides at the catch, the cat sits for one second and returns. Only one sequence can run at a time; reduced motion skips travel animation.
- `js/garden.js` draws original tile terrain, zone structures, plants and small ambient effects with canvas rectangles. It handles camera and character motion, controls, discovery cards, journal and a translated screen-reader text alternative that becomes visible if the canvas is unavailable. `js/garden-state.js` holds collision, pathfinding and in-memory discovery/achievement rules. Discovery state resets on reload; it is not written to storage.
- `js/i18n.js` validates and applies local JSON translations, accessible names, metadata, the document language and the optional locale preference. The header uses a keyboard-operable, locally styled language disclosure; changing language updates the page, status message and garden without reloading.
- `locales/en.json`, `locales/ru.json` and `locales/kk.json` are parallel content sources. They hold console responses, featured project summaries, garden names/descriptions/project summaries, animation status text and the technology catalog separately from presentation.
- `data/stack.json` defines the 16×16 tile size, 48×28 garden map, zones, 20 interactive technologies, project shed and tool-to-project relationships.
- `assets/` contains the original initials favicon and static girl/cat foreground sprites, plus the locally licensed VS Code Pets library background. JavaScript animates the original SVG characters only on user activation; CSS adds decorative falling snow, with motion disabled for reduced-motion preferences. The scene keeps the complete background at its native 4:1 ratio; its MIT notice and attribution are in `assets/licenses/` and `docs/asset-licenses.md`.
- `.agents/skills/` contains two MIT-licensed development guidance packages. They are not website libraries and must not be uploaded.
- `docs/` contains planning, design, privacy, licensing and diagram records. `docs/content-inventory.md` and `docs/private-todos.md` are local-only planning files ignored by Git; do not publish or deploy them.
- `tests/site.test.js` uses Node's built-in test runner; no npm package installation is required.

Language preference resolution is valid URL locale, saved preference, then English. A missing or invalid locale keeps the last complete language active. If storage is blocked, in-memory language switching still works. Locale selection does not reload the page.

The console is a local portfolio index. It does not run a shell or evaluate code. Although the stack notes prior CRM measurement and cookie-capture work, this portfolio does not implement those integrations, load analytics, set tracking cookies or collect visitor data.

## Checks and current limits

Run the repository checks with:

```sh
npm test
node --check js/main.js
node --check js/i18n.js
node --check js/garden.js
node --check js/garden-state.js
node --check js/pet-animation.js
```

On 3 December 2026, `npm test` passed 19 tests, including garden reachability, collision, duplicate-discovery, achievement/reset, and pet-state checks. Chrome loaded the local page and exposed the garden controls and localized content in its accessibility tree; the native browser controller did not complete a visual scroll to the garden or a mobile viewport check. JavaScript syntax and diff checks should be rerun after the final edit. Screen-reader use, other browsers, public hosting and human EN/RU/KK terminology review remain unverified.

## Deploy to InfinityFree

Deployment is a target, not a completed step. Upload `index.html` and only the `css/`, `js/`, `locales/`, `data/` and approved `assets/` directories to the account's `htdocs` folder; `data/stack.json` is required by the garden. Keep relative paths together. Do not upload `.git/`, `.agents/`, tests, private inventories or `docs/private-todos.md`. No build command is required. After deployment, verify the three locales, console commands, profile links, keyboard access, reduced-motion behavior and mobile layout over HTTPS.

## Content and release limits

The public site uses student-provided facts: Almaty location; KBTU Information Systems; Kazakh, Russian and English; Aktobe No. 61 Secondary Comprehensive School; supplied coursework, project summaries, technology contexts, interests and professional profiles. Academic scores, student identifiers, contact details beyond the approved profile links, and private documents are excluded. Hobbies are Formula 1, art and music. Future plans and extracurricular details remain unpublished until supplied. The Parkinson's project entry reflects the student's supplied stack context; public source links and third-party data/assets are not included. No proficiency ratings, statistics, certificate or outcome claim has been invented.
