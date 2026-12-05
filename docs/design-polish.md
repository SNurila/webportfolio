# Design polish — audit and plan

Date: 4 December 2026 · Tool: Claude Code (claude-opus-5-5) · Status: approved by the owner on 4 Dec 2026 ("fix all of them"); done through Round 5 · Session log: `docs/ai-transcripts/2026-12-04-design-polish.md` 

Scope: visual polish only. Texts, sections, concept (rose palette, monospace pixel style, console, walkable garden, library footer) stay as they are. Nothing graded for TSIS #01 is removed: KK/RU/EN parity, single page, accessibility, `npm test` assertions, documented FR/NFR/AC IDs, no dependencies or build step.

## How it was checked

- Local server on port 8767, Chrome. The desktop viewport was **1200×655**, because the screen can't fit a 1440×900 window. Phone screenshots used a real **390×844** viewport (an iframe, since Chrome can't shrink below 606 px).
- Played the garden as a first-time visitor: clicked a plant, the shed and an empty tile; used the arrow keys, E, the Discovery journal and the Close button. Ran "Throw the ball"; the caption went through all five states and the button turned back on afterwards.
- Console: no errors.
- `npm test` **not run**: Node.js is not installed on this machine (owner's decision: skip). As a stand-in, every change will be checked against the CSS/HTML/JS patterns that `tests/site.test.js` asserts. Several of those patterns pin exact values (footer 4:1 shape, `.garden-heading p` 17 px, privacy note sizes, d-pad 48 px, no CSS animation inside the cat SVG).
- Before screenshots: `docs/design-polish/before/` (desktop-01…10, phone-01…05).

## P0 — looks broken

| # | Issue | Evidence | Plan |
|---|---|---|---|
| P0-1 | **Garden: you can't tell what's interactive.** The 4 technology plants in the flower patch look the same as the decorative wildflowers around them. The backend/greenhouse plants are tiny. My first click as a new player hit an empty tile. | desktop-05, desktop-06 | Give each of the 20 plants and the shed a gentle pixel halo plus a slow 2-frame sparkle while undiscovered. A discovered plant keeps a small ✿ marker and stops sparkling. On hover/tap: a 1 px outline and a name tag above the plant, and the cursor becomes the flower "pointer". Decorative wildflowers are moved off the tiles next to plants so plants stand out. Reduced motion: halo and outline stay, sparkle doesn't move. |
| P0-2 | **Shed shows the raw id "project-shed"** as the panel title. | desktop-08 | Use the existing `garden.projectShed` translation (already in all three locales). No new text. |
| P0-3 | **Phone: the garden is 294×168 px**, tiles are about 6 px, so it's too small to tap plants accurately. | phone-04 | On ≤760 px, make the canvas taller (about 4:3) with a minimum tile size of about 12 px; the camera already follows the player. The d-pad stays. |
| P0-4 | **Phone, Kazakh: the page scrolls sideways** (429 px on a 390 px screen). The one-word heading "Технологияларыммен" doesn't fit at its font size. | measured | Shrink the section headings on small screens (`clamp`) and add `overflow-wrap: anywhere` / `hyphens: auto` to h2. Then re-check all 3 languages at 360/390 px. |
| P0-5 | **Phone footer: "Throw the ball" is 9 px text** and sits over the scene; the cat is about 30 px wide. | phone-05 | Move the button below the scene on phones (full-size 44 px target, 12–13 px text). The scene's 4:1 shape is pinned by a test and the README, so it stays. See the open question below. |

## P1 — cluttered or inconsistent

| # | Issue | Plan |
|---|---|---|
| P1-1 | **About 30 different font sizes**, and `styles.css` overrides itself in later "refresh" blocks (e.g. `.hero-copy h1` is set in 8 places). | Define a 6-step type scale as CSS variables (12 · 14 · 16 · 20 · 28 · display clamp) and point existing rules at it. Values that tests pin (17 px garden intro, 14 px privacy body) stay. Duplicate overrides get merged where safe; no visual redesign. |
| P1-2 | **Spacing is inconsistent**: the hero's left column has a large empty block above "KBTU · Information Systems"; there's a big gap under the project cards and before the stack. | Use one spacing scale (4/8/12/16/24/32/48/64). Align the hero copy to the top (or centre it with the console) and give sections the same vertical rhythm. |
| P1-3 | **Garden layout grows with the side panel.** Opening the shed makes the panel very tall and leaves a large empty area under the map and controls (desktop-09). Finding a plant also shifts the map about 30 px because the counter text gets longer (desktop-07). | Give the panel a max height with its own scroll that follows the map's height. Reserve the counter's height so the layout doesn't jump. |
| P1-4 | **"E — Inspect" label** sits on top of the bottom-left of the map and covers tiles. | Move it into the controls row beside "Inspect nearby", or as a small badge above the canvas frame. It stays a live hint. |
| P1-5 | **Competing effects**: text shadow on every h1/h2/h3, a grid plus scanline background, and nested borders (page → main → hero → card) all at once. | Keep the pixel identity but tone it down: text shadow on h1 only, a lighter background grid, one border fewer around the hero. |
| P1-6 | **Hover/focus states are uneven.** Some controls lift, some change colour, the canvas uses Chrome's default blue focus ring, and project cards lift on hover without being clickable. | One shared pattern: buttons get colour change + 2 px lift; links get an underline/colour; the focus ring is always the 3 px `--accent-bright` outline (including the canvas, journal, language options, d-pad, summary). Non-clickable cards don't lift. |
| P1-7 | **Colour palette**: there are many slightly different pinks (#FFC1C6, #FFB6BD, #ffb4bd, #ffb3bd, #FFF1F2, #fff1eb…) plus project-card tints (lilac, beige). | Reduce to the site's 4 brand colours + 2 light surfaces + 1 cream, all as tokens. Card tints become light versions of the brand colours. Text contrast checked to at least 4.5:1. |
| P1-8 | **Privacy text line breaks look ragged** (lines break before ~60 ch on desktop). | Use `text-wrap: pretty` and a consistent max-width of 65 ch; no copy change. |
| P1-9 | **Walking feels slow** and has no target: a far click is 4+ seconds with no marker. | Keep the speed (it's game logic) but show a small target marker on the clicked tile and fade it on arrival. |

## P2 — nice to have

| # | Item | Plan |
|---|---|---|
| P2-1 | **Garden atmosphere** (requested). | Layered depth: a back row of tall hedges/trees along the top fence, the existing middle ground, and a front row of grass tufts along the bottom edge drawn above the player. More varied flowers (tulip, daisy, lavender, bell) in the site palette. Soft warm light: a gentle radial tint and a short evening fade at the pond. Ambient life: swaying grass tufts, a few drifting petals, 3–4 butterflies, fireflies near the pond. Everything is drawn into a cached background layer, so only small sprites redraw. 10 fps scenery loop, only when visible (the existing IntersectionObserver + visibility checks), all off with reduced motion. |
| P2-2 | **Cat comes alive** (requested). | JS-driven poses on the existing SVG parts (no CSS animation in the SVG, as the test requires). Random idle behaviours between fetches: wander back and forth, stretch, sit and groom (paw lick), nap with a "z", chase a small butterfly, pounce. The next behaviour is picked with weights and doesn't repeat back to back. Click/tap the cat → small jump, heart/"mrrp" bubble and tail flick. The cat stays in the floor band of the scene, so it never covers footer text or the button. **"Throw the ball" stays exactly as is**: idle play pauses, the FSM runs, then idle resumes. Reduced motion: the cat sits calmly, and a tap gives only a static heart. Runs only when the footer is visible and the tab is visible. The cat gets an accessible button name; idle animation is `aria-hidden`. |
| P2-3 | **Custom cursor** (owner's request). | Two tiny pixel SVG cursors in the site palette, inline as data URIs (no files to load): **default = a cat paw** (#450920 pad outline, #FFA5AB beans), **pointer on clickable things = a 5-petal pixel flower** (#DA627D petals, cream centre). Text fields keep the normal text I-beam. Each has the browser's own cursor as a fallback. No effect on touch devices. Mock-up below. |
| P2-4 | Garden journal/achievement toast. | Same tokens and focus/hover rules; the toast slides in from the top of the canvas frame. |

### Cursor mock-up (16×16 pixels, scaled up)

```
default (cat paw)          pointer (flower)
. . # # . # # . . .        . . . # # . . . .
. # o o # o o # . .        . . # P P # . . .
. # o o # o o # . .        # # # P P # # # .
# # # . . . # # # .        # P P # c # P P #
# o o # # # # o o #        # P P c c c P P #
# o o # o o # o o #        . # # # c # # # .
. # # o o o o # # .        . . # P P # . . .
. . # o o o o # . .        . . # P P # . . .
. . . # # # # . . .        . . . # # . . . .
# = #450920  o = #FFA5AB   P = #DA627D  c = #FFF1C8
```

## Open question for the owner

- **Footer on phones.** The README and a test pin the footer scene at 4:1 so the whole library background stays visible. On a 390 px phone that makes the scene 98 px tall, so the cat is small. My plan keeps 4:1 and moves the button out of the scene. The alternative is a taller 2:1 crop on phones only, which needs a one-line README/test update. **Default: keep 4:1.**

## Rules applied to every change

- `prefers-reduced-motion`: the cat sits calmly, the garden doesn't animate (sparkle, sway, petals and fireflies are off; the static halo stays).
- Animations only run while visible (IntersectionObserver plus `visibilitychange`). Canvas scenery is capped at 10 fps with a cached static layer.
- Every new visible string or accessible name goes into en/ru/kk. No new dependencies.
- After each priority group: new desktop and phone screenshots in `docs/design-polish/after-p0|p1|p2/`, a console error check, and the item is marked done here with the decision made.

## Progress

| Group | Status |
|---|---|
| P0 | **done** — screenshots in `docs/design-polish/after-p0/`, no console errors, 103/103 static test patterns pass |
| P1 | **done** — screenshots in `docs/design-polish/after-p1/`, no console errors, 103/103 static test patterns pass |
| P2 | **done** — screenshots in `docs/design-polish/after-p2/`, no console errors, 103/103 static test patterns pass |

## Done log

### P0 (done)

- **P0-1 done.** Every interactive object now has a soft cream/pink ground glow (slow breathing, static with reduced motion). Undiscovered plants show a small twinkling 4-point star that hops between 3 spots (fixed with reduced motion). Hovering (mouse) or tapping (touch, 1.6 s) draws a two-tone pixel outline plus a sharp name tag: the plant's name once discovered, "?" before (so hovering doesn't spoil discovery), and the translated shed label. The cursor changes to a pointer over objects (it was a crosshair everywhere). Decorative wildflowers are no longer drawn in the 8 tiles around any object. Orchard canopies count as part of their tree for hover/tap. *Decision:* the "?" tag keeps the discovery game intact and needs no new text.
- **P0-2 done.** The shed panel uses `garden.projectShed` ("Project tool shed" / RU / KK). Verified in the browser.
- **P0-3 done.** ≤560 px: the canvas is square (max 70svh) and zoom is at least 0.82 (≈13 px tiles); the camera follows the player. At 390 px the canvas went from 294×168 to 294×294 with roughly twice the tile size.
- **P0-4 done.** All h1–h3 get `overflow-wrap:anywhere; hyphens:auto`, and the stack h2 uses `clamp(26px, 7.4vw, 37px)` ≤520 px. KK at 390 px: page width back to 390 (was 429). Also found and fixed during the check: the KK "Inspect nearby" button stuck out of the garden frame; it now wraps inside.
- **P0-5 done.** ≤760 px: "Throw the ball" sits under the 4:1 scene, centred, 44 px tall, 13 px text (was 9 px over the art). *Decision (owner default):* the 4:1 scene is kept.

### P1 (done)

- **P1-1 done.** Added a 6-step type scale (`--fs-xs` 12 · `--fs-sm` 14 · `--fs-md` 16 · `--fs-lg` 20 · `--fs-xl` section titles · `--fs-display` name) and mapped every heading, label, button and paragraph to it. The 8 competing `.hero-copy h1` sizes were removed; the name is now set once. All section h2s ("Explore my work…", "Featured projects", "Explore my tech stack") now share one size; before, the stack title was 1.5× the others. Pinned values (garden intro 17 px, privacy body 14 px) are unchanged. Tags went from 10 px to 12 px, card text from 12 to 14 px.
- **P1-2 done.** Added a spacing scale (`--space-1…8`, `--section-gap`). Sections are now 48–72 px apart (projects → stack was **2 px**). The hero copy aligns to the top with the console instead of floating mid-height. *Note:* the big empty area in the "before" screenshots was the scroll-in fade, not padding.
- **P1-3 done.** The garden notes panel takes the height of the map column and scrolls inside (`height:0; min-height:100%`), so opening the shed no longer stretches the section. The counter keeps room for 2 lines, so finding a plant doesn't move the map. ≤1040 px: the panel is max 26 rem tall and scrolls. Also: the shed's line under the title is hidden when it repeats the title.
- **P1-4 done.** "E — Inspect" moved from the map into the controls row (HTML), marked `aria-hidden` because the Inspect button already says the same. On desktop it keeps its space while hidden (no jump); on phones it takes no space.
- **P1-5 done.** Removed the scanline layer and lightened the grid; text shadow only on h1; removed the hero's inner border.
- **P1-6 done.** One focus ring for everything (`:focus-visible` 3 px `#A53860`, inset on the canvas/console, light inside the dark console and footer). One hover pattern for buttons (colour swap + 1 px lift, small press on click); "Back to top" gets an underline on hover. Project cards, stack categories and stack chips no longer react to hover, because they can't be clicked.
- **P1-7 done.** 20 near-duplicate creams (`#fff1f2`, `#fff1eb`…) now use `--cream`; the project-number lilac/beige became tints of `#DA627D`/`#A53860`. Small accent labels use the existing `#7a2947` (5.0–6.1:1) instead of `#A53860` (3.4–4.1:1, below AA for 12 px).
- **P1-8 done.** The privacy note and garden intro use normal wrapping; the note is capped at 65 ch.
- **P1-9 done.** Click/tap walking shows the target tile with cream corner brackets and a small bobbing pin (static with reduced motion); it clears on arrival or when cancelled. Walking speed is unchanged.

### P2 (done)

- **P2-1 done — livelier garden.** The static ground (tiles, beds, greenhouse, border trees, new tree shadows) is painted once into an offscreen layer and copied each frame; only pond ripples are redrawn. That makes room for: 6 wildflower shapes (daisy, tulip, bells, cluster, clover bud) in 6 colours instead of one shape; about 1 in 6 grass tiles with a tuft that sways; 4 butterflies with flapping wings in 4 colour pairs; pink petals drifting over the flower patch and orchard; fireflies glowing over the pond; grass blades in front of the player's feet for depth; and a soft warm-light and vignette overlay (CSS, `pointer-events:none`). The scenery still redraws at 10 fps, only while the map is on screen and the tab is visible. With reduced motion, tufts are still and butterflies, petals and fireflies are off. No new hedge row: the top row is walkable grass, and hedges there would hide where you can walk.
- **P2-2 done — lively footer cat.** `js/pet-animation.js` has a new `createIdleLife` controller. Between fetches it picks weighted random behaviours, never the same one twice in a row, each followed by a 2–4 s rest with tail swish and blinks: wander, stretch, groom (paw to face), nap (loaf pose, eyes shut, rising z's), chase a butterfly (follow, jump, butterfly escapes) and pounce (crouch, wiggle, leap). It moves only within the floor band right of the girl (57–78% of the scene width), so it never covers the button or text and always stays inside the footer art. Clicking or tapping the cat (a transparent 44 px "Pet the cat" button that follows it, keyboard-focusable, in EN/RU/KK) gives a hop, a heart and a tail flick, wakes it from a nap, and announces "The cat hops up and purrs." through the existing live region. It runs about 30 updates a second, only while the footer is visible, the tab is visible and the fetch machine is IDLE. **FR-15 is unchanged:** `PetFetchMachine` and its states are untouched. "Throw the ball" now starts the fetch from wherever the cat is, and idle life resumes after RETURNING. With reduced motion the cat sits still and petting shows a still heart for 1.2 s. The SVG gained `cat-head`, eye ids, `cat-heart`, `cat-zzz` and `cat-butterfly`; there is still no CSS animation inside the SVG.
- **P2-3 done — custom cursor.** A pixel cat paw (cream with pink beans, `#450920` outline) is the default cursor, and a pixel flower (rose petals, cream centre) appears on links, buttons, summaries, the garden when over a plant, and the cat. Both are 24 px inline SVG data URIs with system fallbacks, applied only for `(pointer: fine)`; text inputs keep the I-beam.
- **P2-4 done.** The journal intro, buttons and achievement toast now use the shared type scale and colour tokens.
- **Docs kept accurate:** README, `docs/design.md` and `docs/asset-licenses.md` (AST-23) now mention the idle cat, the petting button and the cursors.
- **Checked in Chrome:** plant discovery, the shed, the walk marker, the journal, Reset (with `confirm` stubbed), all 6 idle behaviours seen within 30 s, a single pet producing one heart, a full fetch from a wandered position, and phone 390 px (cat inside the footer, no horizontal scroll). Reduced motion was not emulated in the browser; that path was checked by reading the code. `npm test` was not run because Node isn't installed; the regex pattern checker passed.

## Round 2 (requested 4 Dec 2026, after P0–P2)

Requested by the owner.

- **Pixel name.** "Salamat Nurila" is drawn in an original 5×7 pixel font (`js/pixel-title.js`): dark `#450920` pixels with a pink `#DA627D` quarter-pixel drop shadow. The `<h1>` keeps its text for screen readers, search and copy, and the normal text heading shows without JS or for any missing glyph.
- **Removed from view:** the "KBTU · Information Systems" eyebrow (deleted) and the console intro ("Interactive portfolio / Explore my work from the console / Explore by choosing…"). The console's h2 is kept as a visually hidden heading so the heading order and the section label still work. The garden intro ("A walkable pixel garden / How to explore / Discover 20 technologies…") is hidden the same way; the keyboard and tap instructions remain in the canvas's hidden description.
- **Compact console:** the log is about 200–260 px tall instead of 370–430, rows are tighter, and the help list uses two columns on wide screens.
- **Featured-project hover restored.** The P1 overrides (no lift, no colour, beige/lilac tints replaced) were wrong for these cards and are removed; the original lift, accent border, shadow and label colours are back. The stack chip and category hovers are restored too.
- **Sakura background:** about 30 faint pixel petals drift diagonally behind all content on one fixed canvas (`js/sakura.js`). It runs at about 30 fps, pauses in hidden tabs, and is off with reduced motion. Contrast is unaffected because the petals sit behind the panels.
- **Garden notes smaller:** a 200–250 px column, 13–17 px type, and a height that fits the content (max 440 px, scrolls). The garden header is now one slim bar: counter, progress, achievements and buttons.
- **More beautiful garden:**
  - **Palette:** cooler greens, warmer paths, fallen sakura petals on the grass.
  - **Trees:** a round-crowned green and sakura tree line over the top fence, sakura trees leaning in from the sides, and bushes along the bottom. These sit on a foreground layer, so she walks behind them.
  - **Terrain:** grass creeping over the brick edges, cracked and mossy bricks, stones, wooden bed borders, a different soil tone in the seedling bed.
  - **Landmarks:** an irrigation line and watering can (backend), a lantern and glass reflections (greenhouse), different fruit on each orchard tree plus pink blossom once found, dappled light under the orchard, lily pads, a lotus, ripples, a duck and a dragonfly (pond), and a clearer shed with door, lit window and leaning tools, plus a bench and a scarecrow.
  - **Shadows and depth:** soft shadows under plants, the greenhouse and the shed; objects below the player are drawn after her.
  - **Plants:** four distinct flower shapes in the beds, so plants differ by shape and not only colour, and a "bloomed" look once discovered.
  - **Readability:** signposts show their zone name on hover.
  - **Performance:** static ground and the foreground are cached in offscreen canvases.
- **Owner's ideas implemented:**
  - Drifting pixel petals (the owner's top pick).
  - "Cat hint": an orange cat trots from the player to the nearest undiscovered plant and sits beside it with a "!", and the zone is announced in the toast.
  - The completion moment: finding all 20 plants adds "Type secret in the console" to the master achievement.
  - Growth stages: plants used in 2 or more featured projects are taller or carry more fruit, and the notes say "Projects using it: N". It is a count, so it reads as usage, not skill level (AC-04); the plant notes still show no project list, as the tests require.
- **Not implemented, and why:**
  - **Living graph paper, clouds, code-glyph rain:** alternatives to the petals; doing several at once would be noisy.
  - **Time-of-day tint:** it would make screenshots and grading depend on the clock.
  - **Splitting out "LLM APIs" and "AI and deployment tools" categories:** the tests and the brief fix the stack at exactly 7 categories, so this needs the owner's decision plus test and doc changes. *(Approved and done in Round 3.)*
- **Girl and cat:** more detail with the same silhouette, ids and pivots, so the fetch and idle animations work unchanged.
  - **Girl:** a dark outline, hair highlights and a pink bow, eye shine, blush, a white collar, belt and buckle, dress folds, a darker hem with a dot pattern, sleeve cuffs, shoe shine and a floor shadow.
  - **Cat:** a darker orange outline, tabby stripes on forehead, back and tail, an ear interior, a cream muzzle, a pink nose and mouth, whiskers, eye shine (hidden when the eyes close), toe lines, a pink collar with a gold bell and a floor shadow.
- **Checked in Chrome:**
  - Desktop and 390 px phone (no horizontal overflow).
  - Console: no errors.
  - Static test patterns: 103/103.
  - Hint cat walks and sits, sign label, Python notes "Projects using it: 3", a full fetch with the new art, and the idle nap with the new art.

## Round 3 (requested 4 Dec 2026)

Requests, and what changed:

| Request | Change |
| --- | --- |
| "Salamat Nurila" too broad | New proportional pixel font (`js/pixel-font.js`): narrow letters keep their real width with a 1-pixel gap, so the name is tighter. Sizes snap to multiples of 10 px for crisp pixels. |
| Air above and below the first screen | `.home-hero` gets more vertical padding and a bottom margin. |
| Pixelate all headings | Name, "Featured projects", "Explore my tech stack", the privacy heading and the journal title use the pixel font in EN, RU and KK. Each word is an `aria-hidden` masked image, the real text stays in a visually hidden span, and headings re-render on a language switch. |
| Cat hint off screen | The Cat hint button (with a tiny cat face) sits right under the garden notes, and hint messages show in a bubble at the top of the map instead of the bottom-right toast. |
| Keys and Inspect under the notes | The right column holds notes, then Cat hint, then the direction keys and Inspect. On phones the keys come first, under the map. |
| More detailed girl and cat in the game | Girl: rounded head, long hair, bow, eye shines, blinking, blush, collar, belt and hem dots, swinging arms. Hint cat: outline, stripes, ears, muzzle, collar and bell, and a sitting pose with a swishing tail. |
| Animated background | `js/sakura.js`: petals, a "living graph paper" grid lit near the cursor plus a scan line every 12 s, clouds and two cursor-shy butterflies behind the Tech stack. Page panels are slightly see-through so it shows. |
| Stack ideas, point 1 | Nine categories: "LLM APIs" (Anthropic, Gemini, Groq, Llama 3.3 70B) and "AI and deployment tools" (Bolt, Vercel) in all three locales. The tests now expect 9, and `docs/design.md` was updated. |
| Day and Night, with fireflies | A header toggle (`js/theme.js`, labelled in EN/RU/KK) starts from the system colour preference and is not stored (changed on 5 Dec 2026: every load now starts in day). Night: plum surfaces, light text, fireflies and faint code glyphs in the background, and a dusk tint, lantern glow and fireflies in the garden. The terminal keeps its own colours. |

Checks:
- No console errors.
- The test-pattern checker passes (103/103).
- Phone at 390 px has no horizontal overflow.
- KK headings render and re-render on switch.
- Reduced motion hides the background canvas and holds the garden fireflies still. This was not emulated in the browser.

Screenshots: `docs/design-polish/after-round3/`.

## Round 4 (requested 4 Dec 2026)

| Request | Change |
| --- | --- |
| Background hard to see; add trees and leaves | `js/sakura.js` now draws on three canvases. The "air" layer sits above the content (below the header) with larger pixel petals and green leaves that spin, flutter, ride gusts and drift away from the cursor. The grid layer stays behind the content. A swaying pixel sakura tree drops petals beside the Tech stack heading. |
| Tree branch in the first block | An inline pixel sakura branch hangs from the top-right of the hero, swaying through a CSS transform, with seven CSS petals falling from it. |
| Clouds jerky when scrolling | Clouds, the tree and the butterflies are drawn on a canvas inside the Tech stack section, so they scroll with the page. Before, a fixed canvas re-read the section position every 250 ms. All motion uses fractional positions every frame. |
| Smoother animations overall | The background runs every display frame, the footer cat's idle loop runs every frame (was capped at 30 fps), and the garden scenery runs at about 30 fps (was 10). |
| Girl reads while the cat naps | New `girl-reading` group in `assets/pixel-play.svg`: she sits with an open book (a page turns every few seconds) and the ball rests beside her. Naps last 9–13 s. All fetch ids and pivots are unchanged. |
| Place the privacy block | The privacy note is now a bordered card in the footer beside a "Back to top" button and the signature. It stacks on phones. Text unchanged. |
| Christmas tree; snow accumulates | An original pixel Christmas tree with twinkling lights, a star and gifts stands in the footer library. Snow slowly builds up as a thin floor layer and as caps on the tree tiers over about 2–2.5 minutes, only while the footer is on screen. Under reduced motion it shows as already settled. This reverses the earlier "no snow piles" decision at the owner's request; tests, AGENTS.md and docs are updated. |
| Favicon | A simple 16×16 pixel sakura blossom on the plum tile, replacing the "SN" text mark. |
| Performance | Removed the header's `backdrop-filter: blur(18px)`, which re-blurred the animated background every frame. The grid canvas renders at CSS resolution and repaints only while something changes. The sky canvas draws only while visible. Garden plants and the shed are cached as sprites (about 1,130 → 916 fillRect calls per frame). |

Measured in Chrome (rAF is capped at 30 fps for the automated tab): no long animation frames in the hero, garden or footer. Script time per second: about 5 ms (hero), 59 ms (garden, background included) and 10 ms (footer). Console clean. Phone at 390 px has no horizontal overflow.

Screenshots: `docs/design-polish/after-round4/`.

**Fix (Round 4):** in night mode the footer library background was hidden behind a white sheet. The page's `color-scheme: dark` was inherited by the `<object>` that embeds `assets/pixel-play.svg` (a light-scheme document), and Chrome paints an opaque backdrop behind embedded documents whose colour scheme doesn't match. `.footer-art .pixel-scene { color-scheme: light; }` fixes it. Checked in both themes; screenshot `after-round4/desktop-footer-night-fixed.jpg`.

**Tweak (Round 4):** the hero branch is bigger (`clamp(240px, 36vw, 520px)`, 250 px on phones, previously at most 340 px). The branch art now sits behind the terminal so it doesn't cover the title bar; its falling petals stay in front. Screenshot `after-round4/desktop-hero-bigger-branch.jpg`.

**Tweak (Round 4): new hero branch.** The owner found the pixel branch "ugly" and shared a realistic sakura illustration as a style reference. The branch is now an original vector drawing (`assets/sakura-branch.svg`, about 180 KB, loaded as an image): a tapered bark limb with side twigs, 84 notched five-petal blossoms with a soft pink gradient, a darker centre and stamens, and 41 buds. Nothing is traced from the reference (AST-29). It sways as one composited image (no per-frame repaint), and the CSS petals are now soft and rounded. The hero has extra top padding so the whole branch shows above the console on desktop, and in its own band above the name on narrow screens. Also fixed: at 760–1100 px the console help list now uses one column (it was wrapping words mid-letter).

**Docs and diagrams (Round 4).** `component.puml` / `use-case.puml` now include the theme controller, animated background, pixel headings, Cat hint, idle life with the reading girl, Christmas tree and snow build-up, and the favicon. The hand-maintained `component.svg` / `use-case.svg` previews match. Both wireframes were regenerated for the current layout. Also updated: the README architecture and checks, `docs/design.md` file map, `assets/README.md`, and asset register entries AST-29 and AST-30. PlantUML was not rendered here (no PlantUML/Graphviz installed), so the `.puml` syntax is unvalidated.

## Round 5 — 404 page and `about --site` (4 December 2026)

The owner picked ideas 6 and 10 from the proposal list.

- **404 page.** `404.html` + `css/not-found.css` + `js/not-found.js` + `assets/lost-garden.svg`. A fake console prints `cd <missing path>: no such file or directory` with a blinking cursor, then a large 404, "This path isn't in the garden", and the girl (with a question mark) and the cat beside a 404 signpost where the garden path stops. The sakura branch and falling petals sit on top. It has two buttons: back to the garden, and the tech stack. It is translated into EN/RU/KK (`notFound` keys) by the same rule as the main page (`?lang=`, then the saved language, then English; nothing is written), and the buttons keep `?lang=`. It is `noindex` and not linked from the site. AGENTS.md now records it as the host's not-found page, not a portfolio route. Reduced motion stops the sway, petals and cursor.
- **`about --site`.** A hidden console command (also `site`; case and extra spaces are ignored) prints seven lines on how the site is built: static HTML/CSS/vanilla JS, no build; JSON locales with only the language stored; the canvas garden with a 48×28 map and breadth-first route finding; the cat's finite-state machine; one shared animation loop with reduced-motion handling; and the allowlisted console. Every fact matches the code. `about` now ends with a small tip line pointing to it. The help list and the tested `TERMINAL_COMMANDS` are unchanged; it is listed in `HIDDEN_COMMANDS`.
- **Tests:** the HTML-file list now expects `404.html`; new tests cover the hidden command and its locale parity, the 404 markup, its `notFound` keys and its storage-free script. Diagrams: `component.puml` and `use-case.puml` include the 404 page and `about --site`.
- Checked in Chrome: 404 in EN and RU (title, `lang` and links translated), and `about` → tip → `About   --SITE` on the main page. The console was clean. The pattern checker passed 106/106, and the new tests' assertions were checked in Python; `npm test` was not run (no Node).
