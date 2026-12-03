# Salamat Nurila — personal portfolio

A static, single-page portfolio for a KBTU Information Systems student. The site uses semantic HTML, CSS, vanilla JavaScript modules and three local JSON locale files. Its pink-only rose palette, blocky fixed-width system typography, brighter rose controls, interactive local console, flower-filled 20-technology garden and screen-wide 4:1 library scene frame the portfolio. The full background stays visible at its native aspect ratio; original pixel characters animate in front. There is no build step, runtime dependency, backend, authentication, database, analytics or tracking code.

**Project state:** the local implementation is available at the repository root. Public deployment, translation review and final content-owner review have not been recorded.

## Run locally

Use Python 3 from the repository root. The locale JSON files and JavaScript modules need an HTTP origin; opening the HTML as a `file:` URL is not supported.

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000/>. The header links to Home and Tech stack. Use arrow keys/WASD, the on-screen D-pad or click/tap an open map tile to walk the garden. Stand beside a plant and press E or use Inspect to see its description and related projects; the tool shed lists all project/tool pairings. The same 20 items remain in a semantic text version for screen-reader users, and appear visibly if the garden canvas cannot initialize. In the console, try `help`, `about`, `projects`, `courses`, `education`, `hobbies` or `contact`; `clear` resets the output. The stack remains in its own section and is not a console command. The console accepts a fixed local command list and does not execute, send or store typed input. Project and study information is returned there; the technology catalog is also visible below the console.

Select English, Русский or Қазақша from the header. If browser storage is available, the site remembers only the selected locale as `portfolio.locale`. A supported `?lang=en`, `?lang=ru` or `?lang=kk` URL value takes priority.

## Architecture

- `index.html` is the only portfolio page. It contains the introduction, local command console, categorized stack and privacy footer. Public profile links are available through the console’s `contact` command.
- `css/styles.css` contains the shared visual system, responsive layout, focus states, hover feedback, brief entrance/reveal motion and reduced-motion behavior.
- `js/main.js` handles the native disclosure menu, renders the localized catalog and fixed console commands, and initializes the garden after locale setup. All output is created with DOM APIs and `textContent`.
- `js/garden.js` draws the tile world with canvas rectangles, collision and camera logic, keyboard/D-pad/click movement, plant discovery, the project shed, and a translated screen-reader text alternative that becomes visible if the canvas is unavailable. Discovery state is memory-only and resets on reload; it is not written to storage.
- `js/i18n.js` validates and applies local JSON translations, accessible names, metadata, the document language and the optional locale preference.
- `locales/en.json`, `locales/ru.json` and `locales/kk.json` are parallel content sources. They hold console responses, garden names/descriptions/project summaries and the technology catalog separately from presentation.
- `data/stack.json` defines the 16×16 tile size, 48×28 garden map, zones, 20 interactive technologies, project shed and tool-to-project relationships.
- `assets/` contains the original initials favicon and animated girl/cat foreground, plus the locally licensed VS Code Pets library background. The footer displays the complete background at its native 4:1 ratio and ends flush with the footer bottom. Its MIT notice and attribution are in `assets/licenses/` and `docs/asset-licenses.md`.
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
```

On 3 December 2026, `npm test` passed all 14 tests. JavaScript syntax checks for `main.js`, `i18n.js` and `garden.js`, locale/map JSON parsing, SVG XML parsing and `git diff --check` also passed after the ball toss/catch update. An earlier Safari visual/accessibility-tree review covered the previous garden and text alternative. The current garden flowers, larger character, readability refinements and synchronized footer animation have not received a browser visual review. Automated tests cover language switching/fallback and the pet scene’s asset, replay and locale wiring; manual animation, mobile layout, screen-reader use, other browsers, public hosting and human EN/RU/KK terminology review remain unverified.

## Deploy to InfinityFree

Deployment is a target, not a completed step. Upload `index.html` and only the `css/`, `js/`, `locales/`, `data/` and approved `assets/` directories to the account's `htdocs` folder; `data/stack.json` is required by the garden. Keep relative paths together. Do not upload `.git/`, `.agents/`, tests, private inventories or `docs/private-todos.md`. No build command is required. After deployment, verify the three locales, console commands, profile links, keyboard access, reduced-motion behavior and mobile layout over HTTPS.

## Content and release limits

The public site uses student-provided facts: Almaty location; KBTU Information Systems; Kazakh, Russian and English; Aktobe No. 61 Secondary Comprehensive School; supplied coursework, project summaries, technology contexts, interests and professional profiles. Academic scores, student identifiers, contact details beyond the approved profile links, and private documents are excluded. Hobbies are Formula 1, art and music. Future plans and extracurricular details remain unpublished until supplied. The Parkinson's project entry reflects the student's supplied stack context; public source links and third-party data/assets are not included. No proficiency ratings, statistics, certificate or outcome claim has been invented.
