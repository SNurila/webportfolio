# Salamat Nurila — personal portfolio

A static, single-page portfolio for a KBTU Information Systems student. The site uses semantic HTML, CSS, vanilla JavaScript modules and three local JSON locale files. Its rose palette, unchanged fixed-width system typography, responsive hero/console composition, selected project cards, explorable 20-technology garden and screen-wide library scene frame the portfolio. The girl's ball toss starts only when visitors activate its button; between tosses the cat has quiet idle behaviours and reacts when petted. There is no build step, runtime dependency, backend, authentication, database, analytics or tracking code. The current student-requested deployment target is Vercel static hosting.

**Project state:** the local implementation is available at the repository root. Vercel deployment, translation review and final content-owner review have not been recorded. The supplied TSIS assignment brief specifies InfinityFree; using Vercel is a host change requested by the student and should be confirmed with the instructor before submission.

## Run locally

Use Python 3 from the repository root. The locale JSON files and JavaScript modules need an HTTP origin; opening the HTML as a `file:` URL is not supported.

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000/>. The header links to Home, Projects and Tech stack. The homepage pairs the student name and role with the local console and three project summaries. The console opens with `help`: choose a listed command or type `about`, `projects`, `courses`, `education`, `hobbies`, `contact`, `theme`, `secret` or `clear`. `about` ends with a tip for the hidden `about --site` command, which explains in a few lines how the site is built. Use `about` for location, study focus and language details. Up/Down recalls commands typed during this page visit, Tab completes command names and Enter runs them. `clear` empties the transcript; `theme` changes only the console colors. Input and history stay in page memory and are never executed or sent. Use arrow keys/WASD, the on-screen D-pad or click/tap an open map tile to walk the garden. A technology note shows only its name, zone and discovery status; it has no “Projects using this technology” section. The separate project shed lists project names and tools without prose descriptions. The Discovery journal records discoveries and category totals during this page visit; Reset progress asks before clearing the in-memory discoveries. Exploration rewards describe visitor activity, not the student's proficiency. The separate semantic text version lists technology names and related projects for screen-reader users, and appears visibly if the garden canvas cannot initialize.

Select English, Русский or Қазақша from the header. If browser storage is available, the site remembers only the selected locale as `portfolio.locale`. A supported `?lang=en`, `?lang=ru` or `?lang=kk` URL value takes priority.

## Architecture

- `index.html` is the only portfolio page. It contains the header (navigation, Day/Night toggle, language), the introduction, local command console, featured project cards, the garden, the nine-category stack and the footer (privacy card beside Back to top, then the library scene). Public profile links are available through the console’s `contact` command.
- `css/styles.css` contains the shared visual system, responsive layout, focus states, hover feedback, brief entrance/reveal motion and reduced-motion behavior. The console keeps the existing system monospace font.
- `js/main.js` handles the native disclosure menu, renders localized project cards and the stack catalog, displays fixed console responses, and initializes the garden and pet interaction after locale setup. `js/terminal.js` holds the allowlist, Tab completion and page-memory command history. Rendered content uses DOM APIs and `textContent`.
- `js/pixel-title.js` and `js/pixel-font.js` draw the name and the section headings (EN/RU/KK) in an original proportional pixel font while keeping the real heading text for assistive technology.
- `js/sakura.js` draws the animated background with one animation loop and three canvases: pixel petals and leaves float above the content (they drift away from the cursor), a grid behind the content lights up near the cursor and gets an occasional scan line, and a canvas inside the Tech stack section holds clouds, a swaying sakura tree and two cursor-shy butterflies. At night it shows fireflies and faint rising code glyphs instead of petals. It is disabled for reduced motion and paused while the tab is hidden.
- `404.html` is the not-found page that hosts such as Vercel serve for unknown URLs: a lost-in-the-garden scene (`assets/lost-garden.svg`, built from the site's own girl and cat sprites) with a fake `cd: no such file or directory` console line. `js/not-found.js` translates it from the `notFound` locale keys using the same language rule as the main page (it stores nothing), and `css/not-found.css` styles it. It is `noindex`, not linked from the site, and uses root-absolute paths so it works at any depth. `python3 -m http.server` does not serve it for missing URLs; open `/404.html` to preview it.
- `assets/sakura-branch.svg` is an original vector sakura branch at the top of the hero, generated from Bézier limbs and five-petal blossoms. It sways as one composited image, and a few CSS petals fall from it.
- `js/theme.js` adds the Day/Night toggle. It starts from the system colour preference and is not stored; the site still stores only the language.
- `js/pet-animation.js` controls the footer fetch interaction with an IDLE → THROWING → CHASING → CATCHING → RETURNING → IDLE finite-state machine. The girl stays idle until activation, the cat has four animated paws, the ball hides at the catch, the cat sits for one second and returns. Only one sequence can run at a time; reduced motion skips travel animation. Between fetches, while the footer is on screen and motion is allowed, the cat picks random idle behaviours (wander, stretch, groom, nap, chase a butterfly, pounce) within the floor area. A transparent, translated "Pet the cat" button follows it; activating it gives a hop, a heart and a tail flick, and announces a translated reaction. While the cat naps, the girl sits down and reads a book. With reduced motion the cat sits still and petting shows a still heart.
- `js/garden.js` draws original tile terrain, zone structures, plants and small ambient effects with canvas rectangles (plants and the shed are cached as sprites per discovery state). A Cat hint sends a small cat to the nearest undiscovered plant and shows a message bubble on the map; at night the garden gets a dusk tint, lantern glow and fireflies. It handles camera and character motion, controls, discovery cards, journal and a translated screen-reader text alternative that becomes visible if the canvas is unavailable. `js/garden-state.js` holds collision, pathfinding and in-memory discovery/achievement rules. Discovery state resets on reload; it is not written to storage.
- `js/i18n.js` validates and applies local JSON translations, accessible names, metadata, the document language and the optional locale preference. The header uses a keyboard-operable, locally styled language disclosure; changing language updates the page, status message and garden without reloading.
- `locales/en.json`, `locales/ru.json` and `locales/kk.json` are parallel content sources. They hold console responses, featured project summaries, garden technology names, semantic-fallback project labels, animation status text and the technology catalog separately from presentation.
- `data/stack.json` defines the 16×16 tile size, 48×28 garden map, zones, 20 interactive technologies, project shed and tool-to-project relationships.
- `assets/` contains the original pixel sakura favicon and girl/cat foreground sprites, plus the locally licensed VS Code Pets library background. JavaScript animates the original SVG characters only on user activation; CSS adds falling snow and a thin layer that slowly accumulates on the floor and on an original twinkling Christmas tree (static for reduced-motion preferences). The scene keeps the complete background at its native 4:1 ratio; its MIT notice and attribution are in `assets/licenses/` and `docs/asset-licenses.md`.
- `.agents/skills/` contains two MIT-licensed development guidance packages. They are not website libraries and must not be uploaded.
- `.vercelignore` excludes documentation, tests, agent instructions and non-runtime license files from the Vercel deployment. It keeps the MIT notice required by the library background with the deployed asset. Review the deployment file list before release; private files must never be included in the public output.
- `docs/` contains planning, design, privacy, licensing and diagram records. `docs/content-inventory.md` and `docs/private-todos.md` are local-only planning files ignored by Git; do not publish or deploy them.
- `tests/site.test.js` uses Node's built-in test runner; no npm package installation is required.

Language preference resolution is valid URL locale, saved preference, then English. A missing or invalid locale keeps the last complete language active. If storage is blocked, in-memory language switching still works. Locale selection does not reload the page.

The console is a local portfolio index. It does not run a shell or evaluate code. The previously supplied CRM measurement category is omitted from the public technology catalog at the student's request. This portfolio does not implement CRM integrations, load analytics, set tracking cookies or collect visitor data.

## Checks and current limits

Run the repository checks with:

```sh
npm test
node --check js/main.js
node --check js/i18n.js
node --check js/garden.js
node --check js/garden-state.js
node --check js/pet-animation.js
node --check js/theme.js
node --check js/sakura.js
node --check js/pixel-title.js
node --check js/pixel-font.js
```

On 4 December 2026, `npm test` passed 20 tests, including garden reachability, collision, duplicate-discovery, achievement/reset, skill-note content and pet-state checks. Chrome loaded the local page during desktop review; a current post-snowfall-removal footer review, mobile viewport review and screen-reader session are not recorded. Run the syntax and repository checks above after changes; the current recorded results are in §13 of `docs/requirements.md`. Other browsers, public hosting and human EN/RU/KK terminology review remain unverified.

## Deploy to Vercel

Deployment is a target, not a completed step. This static HTML/CSS/JavaScript site needs no build step and has no application dependencies. The root `package.json` exists only to run local tests and declares no dependencies; Vercel may still detect an install command from it, which is not needed by the site. Use the Vercel Hobby plan only while the site is personal and non-commercial; review current plan terms and avoid enabling paid features. The Vercel Hobby plan is described for personal, non-commercial use in [Vercel's plan documentation](https://vercel.com/docs/plans/hobby).

1. Review the public repository contents and confirm no private inventory, TODO, resume, credentials or unsupported claims are tracked.
2. In the Vercel dashboard, create a project and import the GitHub repository `SNurila/webportfolio`.
3. Set the Framework Preset to **Other** and Root Directory to `.`. This repository has no `public/` directory, so Vercel's Other preset serves the project root; set Output Directory to `.` if the dashboard asks for it. Turn on the Build Command override and leave the command blank to skip building. Leave Install Command at its default; if Vercel detects the test-only `package.json`, it has no dependencies to install. See [Vercel build configuration](https://vercel.com/docs/builds/configure-a-build) and [Git repository deployments](https://vercel.com/docs/git).
4. Create a preview deployment and check its URL. Verify it contains the runtime site files (`index.html`, `css/`, `js/`, `locales/`, `data/` and approved `assets/`), including `assets/licenses/vscode-pets-MIT-LICENSE.txt`, and excludes `docs/`, tests, agent guidance and non-runtime license records as configured in [`.vercelignore`](.vercelignore). The ignore file filters deployment files; `.gitignore` alone is not a deployment privacy boundary. See [Vercel's `.vercelignore` documentation](https://vercel.com/docs/deployments/vercel-ignore).
5. Confirm the production branch in Vercel, then push the reviewed change to that branch. Git-connected deployments create new deployments when commits are pushed; verify the resulting `vercel.app` HTTPS URL, all three locales, console commands, profile links, keyboard access, reduced-motion behavior and mobile layout. No custom domain or paid service is required.

Vercel's [Privacy Notice](https://vercel.com/legal/privacy-notice) describes processing of website traffic and service-generated information. The portfolio itself does not install analytics, but its privacy statement must not imply that the hosting provider processes no technical request data. Review provider behavior and the notice before launch. Deployment and instructor acceptance of the host change remain outstanding.

## Content and release limits

The public site uses student-provided facts: Almaty location; KBTU Information Systems; Kazakh, Russian and English; Aktobe No. 61 Secondary Comprehensive School; supplied coursework, project summaries, technology contexts, interests and professional profiles. Academic scores, student identifiers, contact details beyond the approved profile links, and private documents are excluded. Hobbies are Formula 1, art and music. Future plans and extracurricular details remain unpublished until supplied. The Parkinson's project entry reflects the student's supplied stack context; public source links and third-party data/assets are not included. No proficiency ratings, statistics, certificate or outcome claim has been invented.
