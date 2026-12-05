# KBTU Personal Portfolio — Prioritized Backlog

**Updated:** 5 December 2026
**Status:** Single-page local redesign, `neofetch` profile card, Education section (git log, completed subjects, roadmap board), walkable tech garden, architecture-layer stack, Contacts window and screen-wide interactive pixel pet scene are implemented locally. Content and translation review remain open; verification, deployment and release evidence are outstanding.
**Planning basis:** [Requirements baseline](requirements.md).
**Team assumption:** Individual student project, as stated in the assignment brief.

## 1. Product goal

Deliver an original, truthful, privacy-conscious portfolio for a KBTU Information Systems student. Visitors can explore approved education, learning, skills/projects and interests in English, Russian or Kazakh on desktop and mobile. The student-requested release target is static Vercel hosting under the free Hobby plan for personal, non-commercial use, with no paid features. The supplied TSIS brief specifies InfinityFree, so instructor acceptance of Vercel remains a release dependency. The implementation is not yet recorded as deployed or teacher-approved.

## 2. MoSCoW priorities and status

| Priority | Backlog item | Related requirements/stories | Iteration | Current status and exit evidence |
| --- | --- | --- | --- | --- |
| **Must** | **PBI-01 — Requirements baseline.** Maintain scope, FR/NFR, stories, acceptance criteria, traceability and DoD. | All FR/NFR, US-01–US-12 | I1 | **Draft baseline present.** Teacher checkpoint/feedback remains unrecorded; see `docs/requirements.md`. |
| **Must** | **PBI-02 — Verified content inventory and privacy review.** Classify content and record sources, claims, assets and human review. | FR-01–FR-07, NFR-04, NFR-12; US-01–US-06 | I1 | **Inventory drafted; review open.** Supplied content is separated into public, private and omitted items. Student wording, project contribution, external destinations and all translations still need review. |
| **Must** | **PBI-03 — Design package.** Sitemap, 1440/390 low-fidelity wireframes, diagrams, architecture and design trade-offs. | FR-08–FR-11, NFR-01–NFR-03, NFR-07; US-07–US-10 | I1 | **Updated 5 Dec 2026 for the current single page.** PlantUML sources and SVG previews describe the `neofetch` hero, console, Education renderers, garden, architecture-layer stack, Contacts window, locale/theme controllers and footer; the desktop/mobile wireframes were redrawn to match. They are not browser screenshots. |
| **Must** | **PBI-04 — Portfolio structure and content.** Implement approved information using semantic HTML, CSS and vanilla JS. | FR-01–FR-07, FR-11–FR-12; US-01–US-06, US-08 | I1 | **Single-page redesign implemented locally.** The console returns projects, coursework, education, hobbies and contact details. The Education section shows achievements, extracurricular activities and future plans (supplied 5 Dec 2026) plus completed subject names; the stack section has the interactive garden, screen-reader text alternative and the architecture-layer diagram; a Contacts window links GitHub and LinkedIn. The visible “View as list” control is removed; semantic text remains available and appears if canvas setup fails. The CRM category is omitted at the student's request. On 5 Dec 2026 the student removed the onlineurok.kz and effy.kz projects and the piano activity. |
| **Must** | **PBI-05 — Three complete locales.** JSON locale files, selector, metadata and human-reviewed EN/RU/KK content. | FR-08–FR-10, FR-13, NFR-07, NFR-09; US-07 | I1 | **Technical behavior implemented.** All three JSON files have matching structure and include the garden; human translation/terminology approval and hosted check remain open. |
| **Must** | **PBI-06 — GitHub and AI-workflow evidence.** Meaningful commits, repository guidance and required prompt/tool/review evidence. | NFR-05, NFR-07, NFR-12 | I1–I2 | **Partially present.** README and AGENTS.md exist; project-local design skills and lock file are present. The 4 December 2026 design-polish Claude Code session is exported to `docs/ai-transcripts/2026-12-04-design-polish.md` with its audit and decisions in `docs/design-polish.md`. A complete AI evidence log for the other sessions is not recorded here. |
| **Must** | **PBI-07 — Quality, security and usability.** Execute required tests, link each AC to actual results, and complete manual/browser/accessibility checks. | All NFR; AC-01–AC-31 | I2 | **Latest recorded automated suite run: 5 Dec 2026, `npm test` 23/23.** JavaScript syntax, locale/map JSON parsing and consistency, SVG XML parsing and `git diff --check` are recorded as passing. Headless Chrome screenshots at 1440 px (day/night) and 360/390 px (KK/RU) showed no horizontal page overflow. Real-phone, screen-reader, other-browser, console-error, performance and deployed behavior checks remain open. Locale switching/fallback is automated. |
| **Must** | **PBI-08 — Independent code review.** Review scope, security, accessibility and maintainability; document dispositions with evidence. | NFR-03–NFR-07, NFR-10, NFR-12 | I2 | **Not recorded as started.** Require real review findings and evidence; do not fabricate suggestions or reviewers. |
| **Must** | **PBI-09 — Vercel deployment and launch checks.** Confirm the host change is accepted for TSIS, publish the static site to a Vercel-provided HTTPS URL on the free Hobby plan, and verify the public site. Review the `.vercelignore` file manifest before release. | NFR-05, NFR-08, NFR-10, NFR-11; AC-17, AC-20, AC-22, AC-23 | I2 | **Not deployed.** Instructor acceptance of the InfinityFree-to-Vercel change is pending. Need public URL, commit/release reference, launch date, hosted checks and any host limitations. |
| **Must** | **PBI-10 — Submission package and reflection.** Prepare report, source/diagram links, evidence, demo and reflection. | Requirements DoD | I2 | **Outstanding.** Prepare after verification and deployment evidence exist. |
| **Should** | **PBI-11 — Performance and refinement.** Measure payload/LCP and correct observed usability issues. | NFR-02, NFR-06, NFR-10 | I2 | **Visual refinements implemented; measurements outstanding.** Record device, network/tool and result before claiming performance targets. |
| **Must** | **PBI-12 — Accessible motion and interaction polish.** Use purposeful CSS feedback/entrance motion and honor reduced-motion. | NFR-02, NFR-03, NFR-14 | I1/I2 | **Implemented locally.** Console output, responsive D-pad, smooth one-tile garden movement, discovery changes and original footer art use local CSS/vanilla JS; reduced motion disables interpolation and footer animation. The removed cube remains out of scope. |
| **Must** | **PBI-16 — Interactive tech garden and project shed.** Draw a 16×16 tile world from local map JSON; support collision, camera, keyboard/mobile/click movement, translated plant inspection and discovery count. | FR-13, NFR-13–NFR-14; US-11 | I2 | **Implemented locally.** 20 technology plants across seven zones, signs, project shed and bloom-on-discovery are present. Plant notes contain only the technology name, zone and discovery status; project names and tools appear only in the separate shed (and semantic text alternative). Visual/device testing remains outstanding. |
| **Must** | **PBI-17 — Accessible garden text alternative.** Provide localized technology names and related project names as semantic text with live discovery announcements; show it when canvas setup fails. | FR-14, NFR-14; US-11 | I2 | **Implemented locally.** The semantic list contains names and project associations without prose descriptions, is screen-reader accessible and visible on canvas failure. The visible toggle was removed per student request; assistive-technology verification remains open. |
| **Must** | **PBI-18 — Full-width interactive pixel pets.** Give the original footer girl and cat a localized click/tap/keyboard ball toss/catch interaction over a compact library scene; make the cat smaller, keep it screen-wide and honor reduced motion. | FR-15, NFR-01, NFR-03; US-12; AC-30, AC-32 | I2 | **Implemented locally.** Original foreground SVG and finite-state JavaScript play a user-triggered throw, chase, catch and return over the locally stored, licensed 4:1 library background. Falling snow has no snow piles; no visible caption, translated live status or saved visitor state is used. Visual/device review remains outstanding. |
| **Must** | **PBI-19 — Garden readability and visual polish.** Add original flowers, enlarge the garden player and interface text, raise contrast, remove the visible list toggle, and make the footer a compact library scene. | NFR-03, NFR-15; US-13; AC-28, AC-33 | I2 | **Implemented locally.** Canvas flowers/player, larger labels, accessible no-toggle fallback and shorter library footer are authored in local code/SVG; browser and assistive-technology review remains open. |
| **Must** | **PBI-20 — Education section.** Show the education path, achievements, completed subjects, extracurricular activities and future plans in an IT idiom (git log with release tags, a flower-node subjects tree, Done / In progress / Backlog board) in all three locales. | FR-02, FR-03, FR-05, FR-06, NFR-04, NFR-12; US-02, US-04, US-05 | I2 | **Implemented locally (5 Dec 2026).** IELTS 6.5 and UNT 135 are published with the student's approval; subject names with concise, general summaries (no grades, GPA, codes or credits), enforced by a test. Open: the student should confirm whether one 2025–2026 Fall subject is missing from the supplied screenshot and whether current-semester subjects should appear as in progress. |
| **Must** | **PBI-21 — Hero profile card, architecture stack and Contacts.** Add the `neofetch` card (dark in both themes) with View projects/GitHub under it; replace the stack catalog with four architecture layers (45 tools) and project services that trace tools across layers; add a GitHub/LinkedIn Contacts window. | FR-01, FR-04, FR-07, FR-12, NFR-03; US-01, US-03, US-06 | I2 | **Implemented locally (5 Dec 2026).** Services are buttons with `aria-pressed`; the selection is kept in memory only. Open: decide whether connector lines should light only between layers a service actually uses. |
| **Could** | **PBI-13 — Additional language.** Consider only after all required locales and evidence are complete. | FR-08–FR-10, NFR-09 | I2, stretch | **Not selected.** English, Russian and Kazakh remain the full current language set. |
| **Won't (current scope)** | **PBI-14 — Backend, authentication or private gallery.** Revisit only with a documented need and threat model. | Out of scope | Not planned | **Excluded.** No public requirement justifies the added hosting/security burden. |
| **Won't (current scope)** | **PBI-15 — Server-backed contact form, analytics, tracking or paid domain/hosting.** Use an approved external professional contact route. | FR-07, NFR-04, NFR-11 | Not planned | **Excluded.** The site links to the supplied LinkedIn and GitHub profiles without collecting a message. |

## 3. Two Agile development iterations

The iterations are outcome-based. Calendar dates, teacher feedback and approvals are recorded only when real evidence exists.

### Iteration 1 — Baseline, content and first local version

**Goal:** produce an agreed requirements baseline, content/privacy plan, reviewable design, and usable multilingual local site.

**Delivered artifacts:** requirements and MoSCoW backlog; content inventory and privacy/license plans; sitemap and architecture; one static page with a `neofetch` profile card, local content console, Education section, interactive floral tech garden with a screen-reader text alternative, architecture-layer stack, Contacts window and compact screen-wide library pet fetch interaction; responsive CSS; three JSON locales; language persistence/fallback; README and repository instructions; automated checks.

**Open I1 exit items:** owner and human translation reviews; project contribution/link review; meaningful source-control and AI-workflow evidence. Future plans and extracurricular details were supplied on 5 Dec 2026, and the diagrams and wireframes were redrawn the same day. Therefore I1 is substantially delivered, not fully closed.

### Iteration 2 — Verification, release and submission evidence

**Goal:** verify the prototype against every acceptance criterion, correct defects, publish the approved files, and assemble truthful evidence.

**Planned sequence:**

1. Complete PBI-02 content, translation and rights reviews; resolve content dependencies or record a real scope decision.
2. Extend the test/traceability record to the required at least 12 executed tests; complete keyboard/accessibility, mobile, cross-browser and independent usability reviews.
3. Record security and performance observations; conduct an independent code review and document actual finding dispositions.
4. Confirm instructor acceptance of Vercel for this TSIS submission. Deploy only approved static files to Vercel Hobby, verify `.vercelignore` exclusions and the HTTPS site, locale behavior, links and mobile layout. If Vercel is not accepted, use the assignment-required InfinityFree host.
5. Assemble report, AI evidence, demo, screenshots and 400–600 word reflection after evidence is available.

**I2 exit criteria:** each applicable acceptance criterion has a method, result and evidence reference; required manual/testing work is recorded; defects have dispositions; instructor acceptance of the Vercel host change is recorded (or InfinityFree is used instead); the public HTTPS deployment works in required languages; submission files include the required evidence and no credentials/private planning data.

## 4. Dependencies and release gates

- A content gap remains omitted until the student supplies an accurate fact or explicitly agrees to scope it out; generated copy cannot fill it.
- Locale code parity does not mean translation accuracy. A competent human must review all three language versions.
- A project link requires destination, contribution, license and privacy review. A publicly visible repository does not itself permit asset/code reuse.
- Deployment depends on a ready Vercel account/project, instructor acceptance of the host change and an approved public content set. Use Hobby only for personal, non-commercial use. Review deployed files and hosting limitations instead of implying a successful launch. If the instructor requires the host named in the brief, retain InfinityFree as the release target.
- Teacher checkpoint notes depend on actual teacher feedback. Leave approval and reviewer fields unfilled until received.
- The public repository, submission attachments and hosted file set each need a separate privacy check; `docs/content-inventory.md` and `docs/private-todos.md` are local-only.

## 5. Working agreement

- Keep FR, NFR, US, AC and PBI IDs stable. A scope change must update the requirement, acceptance criteria, story, mapping and implementation notes together.
- Mark items complete only when their exit evidence exists. Implementation alone does not prove translation, accessibility, hosting or teacher approval.
- Review the MoSCoW order after real instructor feedback or new risk evidence; protect privacy, core content, language support, required verification and a no-cost deployment ahead of optional polish.
- Preserve a clear distinction between source-backed facts, student-reported facts, editorial draft wording and unverified claims.
