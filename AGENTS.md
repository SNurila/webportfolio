# Repository guidance

## Scope and current state

This is a single-page static portfolio for a KBTU Information Systems student. Keep it deployable to Vercel as a static site with semantic HTML5, CSS3, vanilla JavaScript and local JSON translations. Use the Vercel Hobby plan only for personal, non-commercial use and do not enable paid features. The page contains a home introduction with a `neofetch` profile card, local fixed-command console, featured projects, an Education section (a `git log` of the education path with achievements as release tags, a completed-subjects tree drawn without a window: the four semesters are pixel-flower nodes on a rail, and selecting one releases its subject names as a horizontal branch of leaves, plus a Done / In progress / Backlog roadmap board of numbered issue-style cards with a distinct look per column (merged stamp, striped WIP bar, dashed TODO) of achievements, extracurricular activities and future plans), interactive pixel garden for 20 technologies, semantic garden text alternative, a pixel "Tech stack" heading over the full 45-tool stack drawn as an architecture diagram (Frontend / Backend / Data & ML / DevOps layers plus a "learning next" line; the student's projects are services, and selecting one highlights its tools and the connections between the layers it touches), a Contacts window with the GitHub and LinkedIn profile links under the stack (requested 5 December 2026), local contact command, privacy statement and a viewport-wide pixel-art footer with falling snow. The visual system uses #FFA5AB, #DA627D, #A53860 and #450920 with sharp system monospace typography and outlined panels. The garden is drawn from original canvas rectangles and local JSON; it uses no borrowed game art or sounds. The footer foreground is original art; its library background has a separate license record. Snow falls over the footer scene. On 4 December 2026 the owner asked for snow to accumulate: a thin snow layer builds up on the floor and on the Christmas tree while the footer is on screen (static under reduced motion); do not add separate snow-pile drifts.

The owner explicitly changed the site structure to one page. Do not restore the Projects, Learning, About or Education HTML routes; expose those details through the console instead. Do not add a cube, 3D/WebGL interaction, backend, login, database, visitor analytics/tracking, paid API, framework, package dependency or build requirement. Technology references to analytics, CRM integrations or cookie capture describe student-provided work context only; never implement those integrations on this portfolio. The owner deployed the site to Vercel Hobby at https://nurilasalamat.vercel.app/ (live on 5 December 2026); the owner completed the hosted launch checks (three languages, console commands, links, phone layout, deployed file list) that day. The original TSIS brief specifies InfinityFree, so document that Vercel is a student-requested host change and instructor acceptance must be confirmed before submission.

## Content and privacy rules

- Publish only facts supplied by the student. Do not infer proficiency levels, dates, awards, experience, outcomes, career commitments or third-party consent.
- On 5 December 2026 the owner approved publishing two results: IELTS 6.5 and UNT 135 (ЕНТ/ҰБТ). They appear only in the Education section. The owner supplied completed subject names from the transcript and requested short descriptions: publish names with concise, neutral summaries, never grades, GPA, course codes or credits. Do not present summaries as official syllabus text or as proficiency claims. Never put any other academic score (including GPA), student IDs, personal email, home address, phone, credentials, transcript details or unreviewed documents in website files, public commits, reports or screenshots.
- Do not publish information about another person or any source data from health-related projects.
- Keep unresolved personal details in ignored local `docs/private-todos.md`. Keep `docs/content-inventory.md` local and out of Git/deployment. A hidden UI element is not private.
- Use original assets or assets whose source and license/permission are recorded in `docs/asset-licenses.md`. Ordinary external links are not permission to copy content.
- External profile links must use `rel="noopener noreferrer"`; do not add visitor-submitted data collection.
- Keep the security headers in `vercel.json` (strict same-origin CSP without `unsafe-inline`/`unsafe-eval`, HSTS, nosniff, same-origin framing for the footer `<object>` SVG, referrer and permissions policies). Do not add inline scripts, inline styles, `style` attributes or event-handler attributes; add an external origin to the CSP only with an approved reason.
- Use `.vercelignore` to exclude `docs/`, tests, repository guidance, private files and non-runtime license records from Vercel deployments. Review the deployment file list before release; `.gitignore` alone does not protect files from static hosting.
- The website may describe previously used analytics/CRM tools as supplied portfolio content; it must not load analytics scripts, capture UTM/yclid values, set tracking cookies or send visitor data.

## Coding and design conventions

- Use lowercase filenames, UTF-8 and relative internal paths.
- Use semantic landmarks, one `h1`, ordered headings, descriptive links, keyboard-visible focus and controls with at least 44 px target size where practical.
- Keep styles in `css/styles.css`, behavior in focused ES modules under `js/`, and all interface copy in all three locale files.
- Keep localized console content, Education content and the stack architecture (layers and services) separate from presentation in `locales/*.json`. Keep the garden map/project relationships in `data/stack.json` and its translated copy in the matching locale files.
- Build translated content with DOM APIs and `textContent`; do not inject locale data through `innerHTML`.
- Validate all locale structures before switching. If a locale is missing or incomplete, keep the last complete language active.
- Store only the selected locale (`portfolio.locale`) in `localStorage`. Keep garden discoveries in memory only; do not persist progress. Guard storage access and keep navigation usable if storage is disabled.
- Respect `prefers-reduced-motion`; garden movement becomes one tile per input when reduced motion is active. Use a sharp system monospace font stack; do not load remote fonts, icon kits or runtime libraries.
- Keep motion smooth, brief and reversible; ensure scroll reveals and status effects become static under reduced-motion.
- The console may handle only a fixed allowlist of local content commands. Do not run shell commands, evaluate input, send it to a server or save command history.

## Commands

```sh
python3 -m http.server 8000
npm test
node --check js/main.js
node --check js/portfolio-sections.js
node --check js/i18n.js
node --check js/garden.js
```

Open <http://localhost:8000/> for local use. Node.js 20+ is needed only for `npm test`; the website has no runtime dependencies and needs no build. For deployment, connect the GitHub repository to Vercel using the Other framework preset, project root (`.`) as the output directory, and an overridden, blank Build Command. Leave Install Command at its default; the root `package.json` is test-only and declares no dependencies. Keep the Vercel deployment file exclusions in `.vercelignore`.

## Acceptance criteria for changes

- Only `index.html` is a portfolio HTML route. No visible navigation or console response points to removed subpages. `404.html` (added at the owner's request on 4 December 2026) is the host's not-found page, not a route: it is never linked from the site, is `noindex`, reads the locale the same way as the main page without writing storage, and links back to `/`.
- All visible strings, metadata, image alternative text and accessible names have matching EN/RU/KK locale keys; garden technology/project entries, stack data and console results are complete in each locale.
- Language switching updates visible copy and `<html lang>`, honors valid URL locale selection, and remembers the choice only when browser storage works.
- The interface reflows from 360 to 1920 CSS px without horizontal overflow; navigation and controls work with keyboard and touch. The garden supports arrows/WASD, mobile D-pad, click/tap walking, adjacent inspection and a semantic text alternative. It has no visible “View as list” control; that text is visible if canvas setup fails.
- Preserve visible focus, semantic landmarks, reduced-motion behavior, UTF-8, static-host compatibility and graceful translation fallback.
- Run `npm test` after relevant code changes and report browser/manual checks separately. Do not infer mobile or cross-browser verification from source inspection.
- Do not stage or upload the private inventory/TODO, secrets, unsupported claims or unlicensed assets.
