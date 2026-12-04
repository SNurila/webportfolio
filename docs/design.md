# Portfolio design and architecture

**Project:** KBTU Information Systems personal portfolio
**Updated:** 4 December 2026
**Status:** Single-page local implementation; Vercel deployment and final content/translation review are outstanding. The TSIS brief specifies InfinityFree, so instructor acceptance of the student-requested Vercel target is pending.

## Design direction

The page uses the approved #FFA5AB, #DA627D, #A53860 and #450920 palette, with pink page surfaces, a quiet grid texture, crisp outlined panels and a locally available fixed-width system font. The console keeps that existing font unchanged. Controls use brighter rose fills with dark-rose hover states for contrast against the page. The header language selector is a native disclosure with locally styled locale buttons, a selected check, visible keyboard focus, Escape/outside-click dismissal and the same local JSON switching behavior. The desktop home pairs Salamat’s name, Almaty/SWE/language introduction and local interactive console, followed by three featured project cards. The tech-stack section presents a walkable garden with 20 plant discoveries, distinct original farmland, flower patch, orchard, greenhouse, pond and shed scenery, a larger walking character, high-contrast zone labels, a progress bar and discovery journal. Category totals live in the journal rather than a separate strip below the map. The same technology details remain in semantic text for screen readers and appear visibly if the canvas is unavailable; no visible list toggle is shown. The original pixel-art girl and four-paw orange cat appear in front of the licensed library background at the footer. Sparse falling snow crosses the scene and slowly accumulates as a thin layer on the floor and on an original pixel Christmas tree with twinkling lights (only while the footer is on screen); reduced-motion mode holds snowflakes still and shows the snow already settled. The girl has one resting arm and one ball-holding arm; the latter raises during the visitor-triggered throw. A visitor-activated button starts an IDLE → THROWING → CHASING → CATCHING → RETURNING → IDLE state machine; the ball follows a parabolic path and disappears when caught, the cat jumps and sits for one second, then runs home. The fetch does not autoplay or overlap, and reduced-motion mode snaps the travel poses while preserving the catch pause. A localized live region announces the current state. Between fetches the cat has random idle behaviours (wander, stretch, groom, nap with sleepy marks, chase a butterfly, pounce) driven by JavaScript only while the footer is visible; a localized "Pet the cat" button over the cat triggers a hop and heart. Reduced motion keeps the cat seated. The hero name and the section, privacy and journal headings are drawn in an original proportional pixel font covering Latin, Russian and Kazakh (js/pixel-title.js, js/pixel-font.js) with the real heading text kept for assistive technology; the console intro and garden instructions are visually hidden headings, and the console is compact. An animated background (js/sakura.js, off for reduced motion and paused when hidden) shows pixel petals and leaves drifting above the content, grid cells that light up near the cursor with an occasional soft scan line, and, inside the Tech stack section, soft clouds, a swaying sakura tree and two cursor-shy butterflies. An original vector sakura branch (assets/sakura-branch.svg) sways at the top of the hero above the console, with a few CSS petals falling from it. While the footer cat naps, the girl sits and reads a book. The privacy note is a card in the footer beside Back to top. A header Day/Night toggle (js/theme.js) starts from the system colour preference and is not stored. Night uses deep plum surfaces with light pink text, fireflies and faint rising code glyphs in the background, and a dusk tint, lantern glow and fireflies in the garden. The garden notes, Cat hint button, direction keys and Inspect button sit together beside the map (under it on phones), and hint messages appear in a bubble on the map. The stack lists nine categories, with LLM APIs and AI and deployment tools split out. The garden has a sakura/green tree line, softened path edges, bed borders, an irrigation line and watering can, a greenhouse lantern and glass reflections, a duck, lily pads and a dragonfly on the pond, a bench and scarecrow by the shed, depth sorting so the player walks behind trees, signpost labels on hover, plants that grow larger when used by two or more featured projects ("Projects using it: N" in the notes, a usage count rather than a skill level), a "Cat hint" button that sends an orange cat to the nearest undiscovered plant, and a completion message pointing to the console's secret command. The site uses a pixel cat-paw cursor and a pixel flower cursor on clickable elements (fine pointers only, system cursor fallback).

The grouped-card reference informed only the independently authored technology layout. The pixel-pet foreground and interaction are original SVG/CSS/JavaScript work. The library backdrop is the one non-original image asset; it is stored locally and published under the recorded MIT license and attribution. No VS Code Pets code, pet sprites, logo, font or animation is reused. There is no cube, 3D scene, WebGL, external component or runtime library.

## Sitemap

```text
/index.html
  ├── #home          Identity, introduction, console
  ├── #featured-projects  Three localized project summaries
  ├── #tech-stack    Interactive 20-item garden, discovery journal, accessible text alternative and nine stack categories
  └── footer         Privacy statement and full-width interactive pixel pets

Local console commands (no separate route):
  help / about / projects / courses / education / hobbies / contact / clear
```

The earlier Projects, Learning, About and Education HTML pages have been removed at the student's request. The console now returns those details in place. The only page navigation is a set of in-page anchors; a custom language picker remains in the shared header.

## Page and component structure

| Component | Content and behavior |
| --- | --- |
| Header | Brand initials, anchor navigation to Home/Projects/Tech stack, language selector and native mobile disclosure |
| Hero | Student name, role, tagline and action links beside the interactive console; location, study focus and spoken languages are available through the console `about` command |
| Local console | Scrollable transcript, clickable help command list, keyboard input with Up/Down history and Tab completion, `clear` command and profile links for `contact`; styling preserves its existing monospace typeface |
| Featured projects | Three evidence-based summaries from supplied coursework/project context, translated in all three local JSON files and rendered with DOM APIs |
| Tech garden | A 48×28 top-down tile map, rendered as 16×16 original pixel tiles on canvas; 20 plants, seven zones/signposts, collision, pathfinding, follow camera, keyboard/D-pad/click movement, skill notes with name/zone/discovery status only, progress bar, journal, rewards and reset; the separate tool shed lists project names and tools |
| Garden text alternative | Semantic technology names and related project names for the same 20 technologies; screen-reader accessible and visible if canvas setup fails; compact controls help stays screen-reader accessible |
| Full stack catalog | Seven data-driven cards with localized category headings and skill/tool labels only; the CRM category is omitted at the student's request |
| Footer | Privacy statement, page signature and viewport-wide 4:1 library scene with the entire licensed background image visible, original falling snow that slowly accumulates on the floor, an original twinkling Christmas tree, an original girl, four-paw cat, finite-state fetch interaction and localized button/live status; no visible caption or contact panel |

The HTML provides semantic header, nav, main, section and footer landmarks with one `h1`. Console input is resolved through a fixed command allowlist, normalized to lowercase and rendered using DOM APIs and `textContent`. It cannot execute shell commands or arbitrary code. A capped command history and transcript are held only in page memory and disappear on reload; neither is sent or persisted.

## Navigation mechanism

The desktop header links to `#home`, `#featured-projects` and `#tech-stack`. At widths up to 760 px, the native `<details>/<summary>` menu discloses those links. JavaScript closes it when an anchor is selected, closes it on Escape and restores focus to the summary. The language picker uses a second native disclosure and real buttons; selecting a language updates the site, selected check and summary label, then returns focus to the summary. Escape or an outside click closes the picker. If JavaScript is unavailable, the page language remains English and the anchor navigation remains usable. The page has no internal HTML route propagation.

Console commands are the content access path: fixed commands add local descriptions to the transcript. The initial `help` response lists the approved commands as clickable text. Up/Down recalls session commands, Tab completes matching names, `clear` empties the transcript, and `theme` changes only the terminal surface for the current page visit. `secret` shows a harmless note about the footer cat. The `contact` command adds only the supplied LinkedIn and GitHub external links; there is no footer contact block. The technology catalog is not exposed as a console command. Those links open in a new tab with `rel="noopener noreferrer"`.

## Multilingual content architecture

The English HTML is a readable baseline. Stable `data-i18n`, `data-i18n-aria-label`, `data-i18n-content`, `data-i18n-alt` and `data-i18n-placeholder` attributes identify UI copy, metadata and accessible names (the embedded SVG object uses an `aria-label`). `locales/en.json`, `locales/ru.json` and `locales/kk.json` share one schema for interface strings, project cards, console responses, garden technology names and semantic-fallback project labels, animation status and stack categories. Each garden skill note shows only the technology name, zone and discovery status; it has no project-use section. The visible project shed lists project names and tool tags; the semantic text alternative separately lists technology/project names for assistive technology. Stack category entries contain headings and tool names without explanatory paragraphs; the prior CRM category is excluded from all runtime locales. The DevOps card lists Docker, Docker Compose, Git, GitHub and Vercel. `data/stack.json` stores map geometry, zone/technology identifiers and project-to-technology relationships. Technical product names remain as their established names; category labels, command labels, metadata and accessible names are localized.

At startup, `js/i18n.js` loads the English dictionary and checks required page keys. It compares the selected JSON structure with English before applying it. The stack catalog, garden panel and semantic text alternative are built from the active locale with DOM APIs and `textContent`; changing locale rebuilds the catalog, console response, open garden panel, zone labels, text alternative and pixel scene alternative text. The canvas signs use icon-like arrows rather than tiny embedded labels. The page's `lang` attribute and metadata are updated. If a locale is missing or incomplete, the previous complete language remains active. UTF-8 supports Russian and Kazakh characters.

## LocalStorage and fallback behavior

The site stores one value: `portfolio.locale` with `en`, `ru` or `kk`. Garden discoveries, player position, console input, visitor identity, project preferences and contact data remain in memory and are not persisted. Storage reads and writes are guarded. A valid `?lang=` value takes priority over stored preference; when storage is blocked, the current selection and URL still work for the session. English is the default when neither source has a supported locale. The URL updates with `history.replaceState` without a reload.

The page includes no analytics or tracking script and does not capture UTM/yclid values or set tracking cookies. The student-requested CRM category and its measurement tools are omitted from the public catalog and runtime data. The hosting provider and external profile sites may process requests under their own policies; the privacy wording should be checked against actual host behavior before launch.

## Vercel deployment architecture

The GitHub repository is the source of truth; a Vercel project imports it and serves the static site from the repository root. Connect `SNurila/webportfolio` in the Vercel dashboard, select the **Other** framework preset and set Root Directory to `.`. There is no `public/` directory, so the preset serves the project root; set Output Directory to `.` if the dashboard asks. Enable the Build Command override and leave the command empty to skip compilation. The root `package.json` is only for local tests and declares no dependencies; Vercel may detect an install command, but the site has no application install requirement. No environment variables, backend or custom domain are needed. [Vercel build configuration](https://vercel.com/docs/builds/configure-a-build) and [Git deployments](https://vercel.com/docs/git).

The repository's [`.vercelignore`](../.vercelignore) keeps `docs/`, `tests/`, `.agents/`, repository instructions and non-runtime license records out of the Vercel deployment upload. The required MIT notice for the library background remains alongside that deployed asset at `assets/licenses/vscode-pets-MIT-LICENSE.txt`. Review the included-file list during preview before promoting a production deployment; `.gitignore` alone does not exclude static files from hosting. Vercel Hobby is the no-cost target only while the site is personal and non-commercial; do not enable paid features. Vercel's [Privacy Notice](https://vercel.com/legal/privacy-notice) describes website traffic and service-generated data, so deployment does not change the privacy note into a claim that no provider processes technical requests.

Deployment has not been performed. The supplied assignment brief explicitly names InfinityFree. The Vercel target is a student-requested change, and instructor acceptance must be recorded before TSIS submission; if the instructor requires the originally specified host, deploy the same static files to InfinityFree.

## Responsive and accessibility behavior

The layout uses fluid gutters and breakpoints at 1040, 760, 520 and 360 px. On narrow screens, the hero stacks the introduction above the console; the garden becomes one column, the D-pad and inspect control remain touch-sized, zone labels wrap at the available width, and the compact library pet animation spans the viewport. Tool chips wrap, command controls maintain practical 44 px targets and the console output can scroll without widening the page. The intended range is 360–1920 CSS px; source rules alone do not prove the absence of overflow at every width.

The markup includes a skip link, labelled language select, live console output and discovery counter, focusable canvas, labelled controls, semantic headings and keyboard-visible focus. A semantic text alternative offers all game content to screen readers while the canvas is active and becomes visible automatically if canvas initialization fails; garden progress controls are hidden when the canvas fails. The visible “View as list” control was removed at the student’s request. The player can walk with arrows/WASD, D-pad or click/tap; E or Inspect opens an adjacent object, and tapping an object finds a path to it before opening. A nearby indicator shows E, and a translated hint explains it. Plant appearance changes on discovery, not skill level. The journal groups found and unknown technologies, category totals and exploration rewards; reset needs confirmation. Scroll reveals use IntersectionObserver as progressive enhancement. `prefers-reduced-motion` disables ambient butterflies/leaves/ripples and smooth movement; the garden advances one tile per keypress. The footer holds snowflakes static, and keeps its user-activated sequence and catch pause while snapping character travel instead of interpolating it. Screen-reader, contrast-tool, usability and broad cross-browser verification remain pending.

## Architectural decisions and trade-offs

| ID | Decision | Alternative | Benefit | Trade-off |
| --- | --- | --- | --- | --- |
| ADR-01 | One static HTML page with anchor sections and console-based content access | Five separate page routes | Matches the requested experience, avoids broken/deep routes on static hosting, keeps console central | Long page; visitors need command labels or anchors to locate information |
| ADR-02 | JSON dictionaries hold localized console responses and stack category data | Hard-coded locale branches in JavaScript or duplicated pages | Content stays reviewable apart from layout, three locale schemas can be compared | Larger JSON files and an additional data-rendering step |
| ADR-03 | Native `<details>/<summary>` for mobile navigation with small JS enhancement | Custom modal or JS-only menu | Built-in disclosure and keyboard behavior; navigation remains visible if JS fails | Native styling differs slightly among browsers |
| ADR-04 | Store only selected locale with URL and English fallback | Cookies/server preference or no persistence | Works on static hosting and minimizes stored visitor data | Browser storage may be blocked or cleared; locale query may appear in copied URLs |
| ADR-05 | Data-driven outlined stack cards with text labels | Remote logo/icon service or copied technology badges | Recreates the supplied grouped-card direction using original assets and no dependencies | No official product logos; dense categories require responsive wrapping |
| ADR-06 | Fixed local command map and safe text-node output | Static content links, remote terminal service or unrestricted shell | Projects and education are directly discoverable through the requested console without a backend | Command responses can become long; output is scrollable and command names are English |
| ADR-07 | No analytics, tracking or UTM/yclid capture in this portfolio; omit the prior CRM category from the public catalog | Show CRM measurement tools or reuse their integrations at runtime | Honors the student's content choice and keeps the public portfolio from collecting or transmitting visitor data | Other technical skills remain in the categorized catalog; the excluded category is not rendered |
| ADR-08 | Brief one-shot section reveal and a small original SVG pixel animation | Continuous scroll-linked movement or page transitions | Adds motion without a dependency and respects reduced motion | Browsers without IntersectionObserver show sections immediately; the art stays static when motion is reduced |
| ADR-09 | Use a locally available fixed-width system font with antialiasing disabled where supported and a subtle block shadow on headings | Download and bundle a bitmap or Minecraft font | Gives the page an original pixel-inspired treatment without a remote asset or redistributed font | Exact glyphs vary by operating system; this is not a bitmap or Minecraft font |
| ADR-10 | Draw the garden from original colored canvas rectangles and a local JSON tile map | Copy a commercial game's sprites/textures or add an external game engine | Keeps the game static-host compatible, original and dependency-free while preserving collision and camera behavior | More custom drawing logic and no sound/asset library; exact visual polish depends on manual browser review |
| ADR-11 | Keep discoveries and rewards in memory and provide a semantic text alternative without a visible list toggle | Persist progress or add another visible control | Avoids extra visitor state and keeps stack details available to assistive technology | Discoveries reset after reload; a visible list appears only as a canvas-failure fallback |
| ADR-12 | Trigger the original SVG girl/cat fetch sequence only from the button and use one finite-state controller | Copy extension pet sprites or run a continuous animation | Coordinates the arm, ball and cat without overlapping throws or autoplay | The simple five-state interaction is less varied than a full pet simulator; reduced motion skips travel |
| ADR-13 | Use the locally stored, MIT-attributed VS Code Pets library background behind original foreground sprites | Draw a new generic room | Keeps the user-selected library scene visible at its full 4:1 ratio | Adds one licensed third-party image, notice and attribution record; source AI provenance is incomplete |
| ADR-14 | Keep pathfinding, collision and exploration rewards in `js/garden-state.js`, separate from canvas drawing | Keep all rules embedded in the renderer | Deterministic movement and progress rules can be tested without a browser or network | Adds a small ES module and explicit state-to-view synchronization |
| ADR-15 | Use Vercel Git integration with the Hobby plan as the current static deployment target; serve the root without a build, and exclude non-runtime files with `.vercelignore` | InfinityFree upload via FTP, or a generated `public/`/`dist/` folder | Git-linked preview/production flow, HTTPS URL and no build/dependency requirement; ignore rules keep planning and test files out | The supplied TSIS brief specifies InfinityFree, so instructor acceptance is needed; Hobby is limited to personal non-commercial use; Vercel still processes technical request data |

## Requirements-to-component mapping

| Requirement area | Component | Status and note |
| --- | --- | --- |
| FR-01 introduction | Hero copy | Student-supplied intro and KBTU identity |
| FR-02 education | Console `education` | KBTU, Information Systems and Aktobe school are present |
| FR-03 completed subjects | Console `courses` | Six supplied subjects; no grades shown |
| FR-04 skills/projects | Garden, text fallback, full stack catalog and console `projects` | Supplied tools and summaries; no proficiency levels, statistics or unreviewed project links |
| FR-13 tech exploration | `js/garden.js`, `js/garden-state.js`, `data/stack.json`, translated list/panel | 20 plants, pathfinding, name/zone/discovery-only skill notes, journal, rewards, progress, signs, bloom-on-discovery and separate project shed; memory-only state |
| FR-14 accessible alternative | Semantic garden list, visually hidden while canvas works and visible on canvas failure | Same 20 items are readable without a visible list toggle |
| FR-15 pet interaction | Footer “Throw the ball” button and original pixel scene | Replays the local girl-and-cat toss/catch sequence, translated live status, no saved state |
| FR-05 hobbies/achievements/activities | Console `hobbies`; private planning TODO | Formula 1, art and music are present; score claims and unsupplied activities remain unpublished |
| FR-06 future plans | Not shown | Student input still required; no placeholder is published |
| FR-07 contact/privacy | Footer privacy statement and console `contact` command | Public profile links appear only after an explicit local command; no form or personal email |
| FR-08–FR-10 localization | Header selector, JSON locales and `js/i18n.js` | Complete key/schema checks are automated; human language review remains open |
| FR-11 navigation | Anchor navigation and fixed console commands | Single-page structure; removed routes have no links |
| FR-12 reviewed links | Contact command | LinkedIn/GitHub only, both with safe new-tab attributes |
| NFR-01–NFR-03 responsive/accessibility | `css/styles.css`, semantic HTML, `js/main.js` | Safeguards exist; broad manual verification remains outstanding |
| NFR-04–NFR-05 privacy/security | Static files, locale-only localStorage, memory-only garden state | No backend or tracking runtime; host privacy review remains open |
| NFR-13–NFR-15 game/accessibility/readability | Canvas renderer, screen-reader text alternative, larger high-contrast UI, flowers and reduced-motion movement | Original rectangles, keyboard and touch controls; browser/accessibility review remains open |
| NFR-06 performance | No external runtime assets | Payload/LCP not measured |
| NFR-07/NFR-09 locale maintainability | `locales/*.json`, `js/i18n.js` | Parallel locale schema, content separated from presentation |
| NFR-08/NFR-10 browser/static behavior | One static route and relative assets | Local testing is required; no deployment claim |
| NFR-11 free static hosting | Root-served HTML/CSS/JS/JSON and `.vercelignore` | Vercel Hobby static deployment is not recorded; instructor acceptance of the host change remains pending |
| NFR-12 source/rights | Content inventory and asset register | Claims are student-supplied; project contribution and translations still require review |

## Repository structure

```text
index.html, 404.html (host not-found page)
css/styles.css, css/not-found.css
js/main.js, js/i18n.js, js/garden.js, js/garden-state.js, js/pet-animation.js, js/terminal.js
js/theme.js, js/sakura.js, js/pixel-title.js, js/pixel-font.js, js/not-found.js
locales/en.json, locales/ru.json, locales/kk.json
data/stack.json
assets/favicon.svg, assets/pixel-play.svg, assets/sakura-branch.svg, assets/lost-garden.svg, assets/README.md
docs/requirements.md, docs/backlog.md, docs/content-inventory.md
docs/privacy-ethics.md, docs/asset-licenses.md, docs/design.md
docs/diagrams/*.puml and low-fidelity SVG wireframes
tests/site.test.js
README.md, AGENTS.md, package.json, .gitignore, .vercelignore
```

The content inventory and private TODO are local-only files ignored by Git and excluded from Vercel output. Deploy the root static site with `index.html`, `css/`, `js/`, `locales/`, `data/` and approved `assets/`; `data/stack.json` is required for the garden. The Vercel upload excludes `.agents/`, `.git/`, `tests/`, `docs/` and non-runtime licenses via `.vercelignore`, but retains the MIT notice shipped with the licensed library background; inspect the final deployment manifest.

## Diagrams, wireframes and reuse

The editable architecture sources are [use-case.puml](diagrams/use-case.puml) and [component.puml](diagrams/component.puml). The desktop and mobile SVGs are low-fidelity planning artifacts; update them when the current hero/console/stack composition changes. See [diagrams/README.md](diagrams/README.md) for status.

The portfolio uses no third-party UI component, logo, font or runtime library. Header, console, stack cards, grid texture, glyphs, pixel heading font, favicon, sakura branch, animated background, Christmas tree and animated pixel characters are original local work (AST-16, AST-23, AST-29, AST-30). The footer places the girl-and-cat animation over a locally stored 4:1 VS Code Pets library background, with the image's full composition visible. Its source, pinned file revision, MIT notice and attribution are recorded in [the asset register](asset-licenses.md) and `assets/licenses/`. No other reference code, words or images are copied.
