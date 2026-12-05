# KBTU Personal Portfolio — Requirements Baseline

**Status:** Student-approved requirements baseline with a student-requested deployment-target change to Vercel. The site is live at [https://nurilasalamat.vercel.app/](https://nurilasalamat.vercel.app/) (5 December 2026). Teacher checkpoint feedback and acceptance of the host change have not been supplied. Implementation status is summarized in §13.
**Project:** KBTU Software Engineering TSIS #01 — Vibe-Coded Personal Website
**Product:** Original multilingual portfolio for an Information Systems student at KBTU
**Repository:** [https://github.com/SNurila/webportfolio](https://github.com/SNurila/webportfolio), which is also the Vibe Coding Platform repository link: Claude Code worked directly in this repository, so there is no separate platform project. The code is all rights reserved (see `LICENSE`).

## 1. Source and interpretation

This baseline separates the supplied assignment brief from the student's project choices:

- **Assignment brief:** the supplied *Lesson 14 - Software Engineering - TSIS 01* deck calls for an original, truthful personal website; Kazakh, Russian and English; desktop and mobile support; a free InfinityFree subdomain; privacy-conscious personal content; and a traceable process covering requirements, design, implementation, tests, review and launch. Its Task 1 minimums are 8 functional requirements, 6 non-functional requirements and 6 user stories.
- **Student request:** this project baseline uses the stronger requested minimums of 10 functional requirements, 8 non-functional requirements and 8 user stories. The initial implementation choices were HTML5, CSS3, vanilla JavaScript, JSON localization, GitHub and InfinityFree. On 4 December 2026 the student changed the intended hosting target to Vercel; see the deployment change below. Paid services, a backend and authentication are excluded unless a real requirement later makes one necessary.
- **Current boundary:** on 3 December 2026, the student explicitly changed the information architecture to a single-page site. The Projects, Learning, About and Education routes are removed; the local console returns those details on command, and the technology stack appears as its own section with a 20-technology pixel garden, semantic text alternative and categorized catalog. The student later removed the footer contact panel; public profile links remain available through the console `contact` command, and the footer keeps the privacy statement. FR-15 is a localized ball-toss interaction for the original full-width pixel pets, inspired by broad VS Code Pets behavior; the girl throws a ball, the smaller quadrupedal cat runs, hops to catch it, sits for one second and returns, and the button replays the local SVG choreography. No upstream pet code or sprites are used; the separate library background is locally stored and licensed as recorded in `docs/asset-licenses.md`. These are approved scope refinements, not teacher feedback. The student has also removed the visible garden “View as list” toggle while keeping a screen-reader-accessible semantic list and a visible fallback when canvas initialization fails. The student requested larger garden text and player art, added flowers and stronger contrast, plus a shorter full-width library backdrop behind the footer pets with no visible caption. Falling snow is included in the footer scene; the requested snow piles were removed, and on 4 December 2026 the owner asked for gradual snow accumulation on the floor plus a Christmas tree. On 4 December 2026 the student changed the intended static host from InfinityFree to Vercel Hobby; this is a student-requested scope change, not teacher approval. The supplied assignment brief still specifies InfinityFree, so confirm Vercel is accepted before submission. The site remains local and is not recorded as deployed. On 5 December 2026 the student supplied achievements (olympiad prize places; UNT 135 and IELTS 6.5, approved for publication), extracurricular activities and future plans, and completed subject names from the transcript. These now appear in a visible Education section (git log, completed-subjects flower tree, roadmap board of issue cards) linked from the header. The same day the student added a `neofetch` profile card to the hero, replaced the categorized stack with an architecture-layer diagram whose services are the student's projects, added a GitHub/LinkedIn Contacts window under the stack, and removed the onlineurok.kz and effy.kz projects and the piano activity.

## 2. Product summary and target audience

The site lets visitors understand the student's academic focus, learning, work and interests through an original, easy-to-scan single-page portfolio. Visitors can use Home/Projects/Education/Tech stack anchors and a fixed local console to retrieve projects, subjects, education, hobbies and public contact links. The Education section, the architecture-layer stack and the Contacts window are visible on the page without using the console. See `docs/design.md` for the approved single-page structure.

| Audience | Goals |
| --- | --- |
| KBTU students, faculty and academic contacts | Understand the student's program, completed learning and extracurricular interests. |
| Internship, project and early-career reviewers | Quickly review approved skills, projects, evidence and future career interests. |
| General visitors | Learn who the student is and find a deliberately chosen public contact route. |

These are planning assumptions about likely portfolio visitors, not claims about specific known reviewers.

## 3. User goals

Visitors should be able to:

1. Understand the student's introduction and academic identity from the home section.
2. Review KBTU, the major, previous high school and completed subjects using accurate, owner-approved information.
3. Explore technical skills, projects, hobbies, achievements and extracurricular activities.
4. Understand future study or career plans.
5. Find an approved contact or professional link and understand what personal information is not being collected.
6. Choose English, Russian or Kazakh and use the same essential content in that language.
7. Navigate the portfolio on desktop or mobile without losing their place or encountering inaccessible controls.

## 4. Scope

### In scope

- Home/introduction; KBTU education, major and previous high school; completed subjects; skills and projects; hobbies, achievements and extracurricular activities; future career plans; contact and a short privacy statement.
- Complete English, Russian and Kazakh versions of essential content, interface labels and page metadata.
- HTML5, CSS3, vanilla JavaScript and JSON content, with content kept separate from page structure and presentation where practical.
- Responsive presentation, accessible navigation and privacy-conscious public content.
- GitHub source control and Vercel static hosting on a Vercel-provided HTTPS URL, using the free Hobby plan only for personal non-commercial use and without enabling paid features. This student-requested host differs from the InfinityFree requirement in the supplied assignment brief; instructor acceptance remains pending.
- Project evidence called for by the assignment: design artifacts, traceability, testing, AI-use/review records, deployment evidence and reflection. These are separate deliverables tracked in `docs/backlog.md`; several remain outstanding.

### Out of scope for this baseline

- Backend, database, authentication, member-only content or private galleries.
- A server-backed contact form, analytics, advertising, tracking cookies or third-party embeds that collect visitor data.
- Paid hosting/features, paid website builders, paid subscriptions or a purchased domain. A custom domain is not required; Vercel Hobby use must remain within its personal, non-commercial terms.
- Publishing grades, transcripts, certificates, identity documents, home address, phone number, account credentials or sensitive/private photographs.
- Invented personal history, achievements, project claims, translations presented as reviewed, or teacher feedback.

## 5. Content, privacy and truthfulness rules

| Classification | Examples and handling |
| --- | --- |
| **Public candidates, after owner review** | Supplied introduction/name, KBTU and major, previous school, subject names, skills, project summaries, hobbies and supplied professional profile links. Each still needs final wording/destination review before a public release. |
| **Private; do not publish** | Home address, personal phone number, grades, transcripts, identity documents, passwords, private photos and sensitive personal details. Do not put secrets in source control. |
| **Omitted until supplied and approved** | Project contribution/link evidence, any score other than the approved IELTS 6.5 and UNT 135, current-semester subjects, photos, certificates, licenses and any teacher feedback. Do not ship authoring placeholders or fabricated facts. |

The student owns the accuracy review for personal claims and translations. Before publishing another person's name, image or other personal information, obtain their permission. Every image, icon, certificate or external item must have an identified source, owner and license/permission record before use. Contact should use only a route the student chooses to publish; the brief does not authorize inventing or exposing an address or phone number.

## 6. Constraints, assumptions and risks

### Constraints

- The published site must be original and the student remains responsible for all submitted requirements, design choices, claims and code.
- Three required languages: English (`en`), Russian (`ru`) and Kazakh (`kk`). The locale tags and correct document-language metadata must be applied consistently.
- The experience must work on desktop and mobile; UTF-8 is required for Cyrillic and Kazakh characters.
- Static front-end technology: HTML5, CSS3, vanilla JavaScript and JSON. Repository hosting: GitHub. Current deployment target: Vercel static hosting through the Hobby plan, with no paid features, build step or custom domain. The supplied assignment brief specifies InfinityFree, so the host change needs instructor acceptance before the TSIS submission. Vercel's Hobby plan is intended for personal, non-commercial use; reassess before using the site commercially. [Vercel Hobby plan](https://vercel.com/docs/plans/hobby).
- No backend or authentication is planned; add either only if a verified need emerges and its security and maintenance cost can be justified.
- Personal content has since been supplied in chat and a resume. Some items remain unreviewed, private or intentionally omitted as detailed in the local content inventory. Teacher feedback has not been supplied.

### Assumptions and design decisions now resolved

- One static page with Home/Projects/Education/Tech stack anchors, a local content console, a Contacts window and a privacy footer is the current information architecture; see `docs/design.md`.
- The visitor selects the displayed language explicitly; no automatic machine translation is treated as complete localization.
- The student supplied LinkedIn and GitHub profile URLs; they appear in the Contacts window under the stack and in the console `contact` command; there is no contact form. Confirm account control, destination and public contact settings before deployment. Do not add an email or phone route unless separately chosen by the student.
- Tests that load JSON will be run in a suitable local web-server or hosted context, rather than relying on opening a file directly from disk.

### Risks and responses

| Risk | Effect | Planned response |
| --- | --- | --- |
| Personal details are missing or unverified | Empty sections, false claims or late rework | Keep content owner-supplied; mark unknowns as pending in the private content inventory; publish only after approval. |
| The Vercel host differs from the assignment's InfinityFree instruction | The submission may not satisfy a required deployment criterion even if the site works | Ask the instructor to accept the Vercel change before final submission; if the original host is mandatory, deploy the same static files to InfinityFree instead. Do not record approval before receiving it. |
| One locale is incomplete or misleading | The site fails the multilingual requirement | Track locale key parity and review each translation in context before release. |
| Scope expands near submission | Core content, tests or evidence remain unfinished | Protect MUST items first; defer optional languages and motion; use the two iterations and MoSCoW list in `docs/backlog.md`. |
| Free-host limitations or JSON path/configuration issues | Local behavior differs from the public site | Keep the site static and lightweight; verify every locale and essential asset on the actual HTTPS subdomain. Record any host limitation. |
| Copyright or consent issue | Content must be removed and may harm others | Record each asset's source/owner/license and obtain consent before publishing third-party personal content. |
| Generated text or code includes invented facts, insecure patterns or unused dependencies | Credibility, privacy or maintenance problems | Inspect all generated material, remove unsupported claims and secrets, and independently review findings before accepting them. |
| Teacher checkpoint feedback is not yet available | Cannot accurately record checkpoint changes | Leave feedback fields pending; record only feedback actually received and the resulting decision. |

## 7. Functional requirements

All content in FR-01 through FR-07 is conditional on accurate information being supplied and approved by the student. Missing facts must not be filled with invented content.

| ID | Requirement | Priority |
| --- | --- | --- |
| **FR-01** | The home section shall present a concise student introduction and portfolio identity. | Must |
| **FR-02** | The education section shall present KBTU, the student's major and previous high school. | Must |
| **FR-03** | The site shall present completed subjects or selected learning with accurate descriptions. | Must |
| **FR-04** | The site shall present technical skills and project/evidence entries; any included external links shall be reviewed as safe and relevant. | Must |
| **FR-05** | The site shall include hobbies/interests, achievements and extracurricular activities. | Must |
| **FR-06** | The site shall include future study or career plans. | Must |
| **FR-07** | The site shall provide a professional contact method through a fixed local console command and display a short privacy statement. | Must |
| **FR-08** | Visitors shall be able to select English, Russian or Kazakh on the portfolio page. | Must |
| **FR-09** | Changing locale shall update all essential user-facing copy and page metadata to the chosen language, including navigation and controls. | Must |
| **FR-10** | Localized text shall be stored in JSON separately from presentation, with a consistent content structure across the three locales. | Must |
| **FR-11** | Visitors shall be able to navigate to Home, Projects, Education and Tech stack anchors and retrieve project, education, coursework, hobby and contact information through fixed console commands. | Must |
| **FR-12** | Project and professional links shall have clear descriptive labels and shall open the intended reviewed destination when activated. | Should |
| **FR-13** | The Tech Stack section shall include a walkable, tile-based garden with 20 supplied technologies, skill notes limited to technology name, zone and discovery status, a separate project shed, zone signposts and a discovery count that reflects visitor exploration only. | Must |
| **FR-14** | The same garden technology names and related project names shall remain available as semantic text to assistive technology and as a visible fallback when canvas initialization fails; no visible list toggle is required. | Must |
| **FR-15** | The footer shall provide a localized, keyboard/touch-accessible control to replay the original pixel-art girl throwing a ball for the smaller cat to catch, without storing visitor state. | Must |

## 8. Non-functional requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| **NFR-01** | The layout shall adapt from 360 CSS px through tablet to 1920 CSS px without loss of essential content or horizontal page scrolling. | Must |
| **NFR-02** | Core visitor tasks—find education, projects, language selection and contact—shall be understandable without instructions; navigation labels shall describe their destinations. | Must |
| **NFR-03** | All essential navigation and controls shall be keyboard operable, show a visible focus state, use semantic landmarks/headings, provide meaningful alternative text for informative images and maintain readable text contrast (target at least 4.5:1 for normal text). | Must |
| **NFR-04** | The site shall minimize personal data: no visitor account, collection, tracking or publication of restricted personal information is in scope. | Must |
| **NFR-05** | The static site shall contain no credentials or secrets, avoid unnecessary executable dependencies, and use HTTPS in production. Authentication is excluded unless the scope is formally changed. | Must |
| **NFR-06** | The initial page payload shall target at most 2 MB and the page shall target Largest Contentful Paint (LCP) of 4 seconds or less in a documented mobile performance run; record the tool, conditions and result. | Should |
| **NFR-07** | Locale files shall use the same required keys and stable structure; presentation styles and content shall remain maintainable without duplicating the page for each language. | Must |
| **NFR-08** | Essential layout, navigation, locale selection and content shall work in current stable desktop Chrome, Firefox, Safari and Edge, plus mobile Safari and Chrome at verification time. | Must |
| **NFR-09** | English, Russian and Kazakh versions shall be complete and meaning-consistent; page language metadata and UTF-8 rendering shall match the selected locale. | Must |
| **NFR-10** | The deployed site shall fail gracefully when a non-essential image or external link is unavailable, and shall have no broken essential navigation paths or missing required content assets. | Must |
| **NFR-11** | Hosting and deployment shall use Vercel's Hobby plan for a static personal, non-commercial site on a Vercel-provided HTTPS URL, with no paid features, custom domain, backend or build requirement. Instructor acceptance of this change from the supplied InfinityFree assignment target remains a release dependency. | Must |
| **NFR-12** | Every biographical, academic, achievement, project and teacher-feedback claim shall be supplied or confirmed by its source/owner; assets shall have a documented source and permission/license basis. | Must |
| **NFR-13** | The garden shall use original canvas rectangles and local JSON only, without external game assets, sound, engine, runtime dependency, server, tracking or progress storage. | Must |
| **NFR-14** | Garden controls shall support keyboard and touch, expose a semantic text alternative and live discovery announcements, and honor reduced motion with one-tile movement. | Must |
| **NFR-15** | The garden shall use readable high-contrast labels and instructions, a player sprite larger than the 16×16 tile plants, and original decorative flowers. The footer pet scene shall use a responsive 4:1 viewport-wide frame that keeps the full locally stored, licensed library background visible behind original foreground art, with no visible caption. | Should |

## 9. User stories

| ID | User story | Related requirements | Acceptance criteria |
| --- | --- | --- | --- |
| **US-01** | As a first-time visitor, I want a concise introduction so that I can understand whose portfolio I am viewing. | FR-01 | AC-01 |
| **US-02** | As an academic contact, I want to see KBTU, the major, previous high school and completed subjects so that I can understand the student's education. | FR-02, FR-03 | AC-02, AC-03 |
| **US-03** | As a project or internship reviewer, I want to see skills and projects with safe evidence links so that I can assess relevant experience. | FR-04, FR-12 | AC-04, AC-12 |
| **US-04** | As a visitor, I want to see interests, achievements and extracurricular activities so that I can understand the student's broader experience. | FR-05 | AC-05 |
| **US-05** | As a career mentor, I want to understand the student's future plans so that I can see their intended direction. | FR-06 | AC-06 |
| **US-06** | As a visitor, I want a contact route and a clear privacy statement so that I can make contact without assuming the site collects my information. | FR-07 | AC-07 |
| **US-07** | As an English-, Russian- or Kazakh-speaking visitor, I want to change the display language so that I can read the same essential portfolio content comfortably. | FR-08, FR-09, FR-10, NFR-09 | AC-08, AC-09, AC-10, AC-21 |
| **US-08** | As a visitor, I want clear section navigation so that I can find information and return to the introduction quickly. | FR-11 | AC-11 |
| **US-09** | As a mobile visitor, I want a responsive page with usable controls so that I can browse on a phone or tablet. | NFR-01, NFR-02, NFR-08 | AC-13, AC-15, AC-20 |
| **US-10** | As a keyboard or assistive-technology user, I want accessible controls and meaningful structure so that I can use the portfolio without a mouse. | NFR-03 | AC-14 |
| **US-11** | As a visitor, I want to explore the supplied technologies in the garden, with a text alternative available to assistive technology, so that I can discover relevant tools and projects at my own pace. | FR-13, FR-14, NFR-13, NFR-14 | AC-25–AC-31 |
| **US-13** | As a garden visitor, I want colorful flowers, a larger character and readable high-contrast text so that I can understand and enjoy the garden. | NFR-15 | AC-33 |
| **US-12** | As a visitor, I want to play a short fetch interaction with the portfolio’s pixel pets so that the footer feels lively and responsive. | FR-15, NFR-03 | AC-32 |

## 10. Acceptance criteria

Each criterion has a unique AC ID and uses Given/When/Then. A test method/result column is intentionally not prefilled: the assignment's testing task requires actual test evidence and results after implementation.

| ID | Given | When | Then |
| --- | --- | --- | --- |
| **AC-01** | The student has supplied and approved an introduction | A visitor opens the home section | The section presents that approved introduction and identifies the portfolio; it contains no invented biography or author-facing placeholder. |
| **AC-02** | The student has supplied and approved education details | A visitor enters `education` in the console | KBTU, the major and previous high school appear as supplied; no student identifier or academic result is shown. |
| **AC-03** | The student has confirmed completed subjects and descriptions | A visitor opens a semester in the completed-subjects tree or enters `courses` in the console | Each published subject matches the supplied information, and no unconfirmed course, grade, GPA, course code or credit is shown. |
| **AC-04** | The student has supplied approved skills and project details | A visitor reads the Tech stack architecture layers, selects a service or enters `projects` in the console | The site presents the supplied entries and does not claim unsupported proficiency, ownership, outcomes or statistics. |
| **AC-05** | The student has supplied approved interests, achievements and activities | A visitor opens those sections | The approved items are visible and no unconfirmed award or activity is presented as fact. |
| **AC-06** | The student has supplied an approved future direction | A visitor reads the roadmap board's Backlog column | The section states the student's supplied plan without claiming a commitment the student did not make. |
| **AC-07** | The student has approved a public contact route and privacy wording | A visitor reads the Contacts window and privacy footer or enters `contact` in each locale | The Contacts window and contact command expose the approved route and the footer provides a short privacy statement; no phone number, address or unapproved contact detail appears. |
| **AC-08** | Any portfolio page is open | A visitor selects English, Russian or Kazakh | The selected locale becomes active and the visitor can continue on the same page. |
| **AC-09** | A supported locale is selected | The locale update completes | Essential content, navigation, controls and page metadata use that locale; no essential string remains untranslated. |
| **AC-10** | The three locale JSON files are available for review | Their content structures are compared | All required keys exist in each file with matching data types/structure and no locale relies on a missing key. |
| **AC-11** | The visitor is on the portfolio page | The visitor activates an anchor or enters a supported content command | The intended section scrolls into view or the requested local information appears in the console; no removed page route is offered. |
| **AC-12** | An approved project or professional link is displayed | A visitor activates its descriptive link | It resolves to the reviewed intended destination and does not expose unrelated private data. |
| **AC-13** | The single-page site is viewed at 360, 390, 768, 1440 and 1920 CSS px widths | The visitor views the hero, console, stack cards and footer | Content reflows, controls remain usable, and the page has no horizontal scrolling that hides essential content. |
| **AC-14** | A visitor uses keyboard-only navigation and an accessibility inspection | The visitor reaches each essential control and content region | Controls work without a mouse, focus is visible, headings/landmarks are meaningful, informative images have appropriate alt text, and normal-text contrast meets the 4.5:1 target. |
| **AC-15** | A first-time tester receives the task to find education, a project and contact | The tester uses anchors and console commands without coaching | Each task can be completed using descriptive labels, and observations or any confusion are recorded for correction. |
| **AC-16** | The proposed release and its source are inspected | A privacy/content review is performed | No home address, phone number, grades, private documents, credentials, unapproved personal photo or tracking behavior is found. |
| **AC-17** | The release files and published site are inspected | A security/configuration review is performed | No secret or unnecessary dependency is present; no backend/login is implied; the Vercel deployment file list excludes planning docs, tests and agent files; the production URL uses HTTPS. |
| **AC-18** | A production-like mobile performance run is available | The initial payload and LCP are measured | The recorded initial payload is at most 2 MB and LCP is at most 4 seconds, or a defect and correction/known limitation are recorded. |
| **AC-19** | Locale source files and content structure are available | A maintainability review compares them | Required locale keys and structure match, and content can be reviewed without editing presentation styles. |
| **AC-20** | Current stable desktop Chrome, Firefox, Safari and Edge, plus mobile Safari and Chrome are available | Core navigation, locale selection and content are exercised | No high-severity issue prevents an essential task in any tested browser; browser/device versions and defects are recorded. |
| **AC-21** | English, Russian and Kazakh content has been reviewed | A visitor switches among all three locales | The required content remains complete and meaning-consistent, UTF-8 characters render correctly, and document language metadata matches each selected locale. |
| **AC-22** | The public HTTPS site is deployed | Every required section, local asset and essential navigation path is checked | All essential paths and required assets work; non-essential media/link failures do not block the page and any known limitation is recorded. |
| **AC-23** | Hosting and billing configuration are ready for release | The release is deployed | The public site uses a Vercel-provided HTTPS URL on the Hobby plan for personal, non-commercial use, without paid features or a purchased domain; instructor acceptance of the host change is recorded before submission. |
| **AC-24** | Personal claims, feedback and third-party assets are ready for review | The student checks source and public content | Each claim/feedback item has real source confirmation, each external asset has an identified source and permission/license basis, and no unsupported feedback or biography has been added. |
| **AC-25** | The local garden map and all three locale files are available | The application loads the map and renders the garden | A rectangular 16×16-tile map contains 20 unique technology IDs, valid zone references and valid project references, and all 20 have localized names in EN/RU/KK. |
| **AC-26** | The garden is open on desktop or a touch device | The visitor uses arrows/WASD, the on-screen D-pad or taps/clicks an open tile or plant | The character moves only through walkable cells; tapping a plant walks to an adjacent tile and opens its panel; water/fences block movement. |
| **AC-27** | The character is beside a technology plant or project shed | The visitor presses E or activates Inspect | A plant note shows only its translated name, zone and discovery status; the separate shed lists project names and tools; each technology increments discovery once and changes its plant appearance. |
| **AC-28** | The JavaScript game is initialized, or canvas setup fails | A screen-reader user navigates the semantic text alternative, or a visible fallback is needed | The same 20 technology names and project associations are available as semantic text; the list becomes visible if the canvas is unavailable, and discoveries are announced through a polite live region. |
| **AC-29** | A technology note, semantic list, project shed or zone labels are available | The visitor changes EN/RU/KK | Technology names, note zone/status labels, semantic list, shed project/tool labels, zone labels and controls update to the complete selected locale without losing current discovery state. |
| **AC-30** | The visitor has enabled `prefers-reduced-motion` | The visitor moves the garden character or activates the footer play control | Garden movement advances one tile per input without interpolation; footer character and toy animations remain static. |
| **AC-31** | The visitor explores technologies and changes locale | The visitor reloads or leaves the page | Only the selected locale may be saved as `portfolio.locale`; position and discoveries stay in page memory and are not transmitted or persisted. |
| **AC-32** | Standard motion is enabled and the footer pet scene is available | The visitor activates the localized “Throw the ball” button by pointer, touch or keyboard | The girl throws a pixel ball, the smaller cat hops and catches it, then the local SVG sequence can be replayed; a polite translated status clears after the interaction, with no visible caption, saved visitor state or external request. |
| **AC-33** | The garden is shown at desktop and phone widths | A visitor reads the garden labels and finds the player and the flowers | Labels are readable with at least 4.5:1 contrast, the player is larger than a 16×16 plant, and the decorative flowers are original drawings. |
## 11. Requirements-to-acceptance-criteria mapping

| Requirement | Acceptance criterion(s) |
| --- | --- |
| FR-01 | AC-01 |
| FR-02 | AC-02 |
| FR-03 | AC-03 |
| FR-04 | AC-04 |
| FR-05 | AC-05 |
| FR-06 | AC-06 |
| FR-07 | AC-07 |
| FR-08 | AC-08 |
| FR-09 | AC-09 |
| FR-10 | AC-10 |
| FR-11 | AC-11 |
| FR-12 | AC-12 |
| FR-13 | AC-25–AC-27, AC-29 |
| FR-14 | AC-28 |
| NFR-15 | AC-33 |
| FR-15 | AC-30, AC-32 |
| NFR-01 | AC-13 |
| NFR-02 | AC-15 |
| NFR-03 | AC-14 |
| NFR-04 | AC-16 |
| NFR-05 | AC-17 |
| NFR-06 | AC-18 |
| NFR-07 | AC-19 |
| NFR-08 | AC-20 |
| NFR-09 | AC-21 |
| NFR-10 | AC-22 |
| NFR-11 | AC-23 |
| NFR-12 | AC-24 |
| NFR-13 | AC-25, AC-31 |
| NFR-14 | AC-26–AC-30 |

## 12. Definition of Done

The project is done when all applicable items below are true and the evidence is ready for submission:

- The original site contains all required portfolio sections with accurate, student-approved information and no authoring placeholders or fabricated facts.
- English, Russian and Kazakh cover all essential content, navigation, controls and metadata; UTF-8 text and document language are correct.
- Responsive, keyboard-accessible navigation and controls work on desktop and mobile, and the required browser checks have been recorded.
- Privacy and asset/source review is complete; no restricted personal data, credentials, unapproved images or unsupported claims are published.
- Every acceptance criterion has a linked test, actual result, evidence reference and defect disposition in the implementation-phase traceability record.
- At least 12 required tests are executed, including navigation, three-language switching, garden map/content parity, responsive layouts, links, accessibility, browser compatibility, error handling and deployed-site checks; manual testing with at least one other person is recorded.
- Meaningful GitHub commits, README and repository instructions, design artifacts, AI-use evidence and code-review decisions are documented as required by the assignment.
- The HTTPS site is deployed to Vercel Hobby for personal, non-commercial use; the public URL, final commit, launch date, screenshots and hosting limitations are recorded. Instructor acceptance of the deviation from the assignment's InfinityFree host requirement is documented before submission.
- The assignment report, AI evidence, demo details and 400–600 word reflection are prepared; the student can explain the code, design, AI-assisted decisions, security choices and known limitations.
- Teacher feedback is recorded only if and when it is actually received; checkpoint approval is not inferred from completing this baseline.

## 13. Current implementation and evidence status

This section records the local implementation state; it does not change the requirement targets or claim the assignment is complete.

| Area | Current state | Remaining evidence or action |
| --- | --- | --- |
| Page structure and navigation | One static page, section anchors, fixed console commands, interactive garden and full-width pixel pet fetch scene are implemented locally. | Verify commands, game/pet controls, responsive layout and anchors on the target host and with an independent visitor. |
| Localization | EN/RU/KK JSON files cover the UI, garden technologies, projects and selector; missing/invalid locale and storage fallbacks are handled in code. | Human review of wording/terminology in all three languages; hosted behavior check. |
| Personal content | Supplied education, achievements, completed subject names, extracurricular activities, future plans, skills, five console project descriptions, eight project names and revised interests are on the page and in the console. | Confirm final personal wording, school localization, project contribution and public links. Confirm whether one 2025–2026 Fall subject is missing from the supplied screenshot and whether current-semester subjects should be shown. |
| Privacy and permissions | Public runtime source includes only the approved IELTS 6.5 and UNT 135 results and excludes GPA, grades, course codes, credits, student identifiers, personal email, home address, phone and private documents. The previously supplied CRM/measurement category is omitted from the public catalog; the site does not implement tracking. | Compare actual hosted requests/storage and provider behavior; complete source/permission review. |
| Responsive/accessibility | CSS breakpoints, keyboard affordances and reduced-motion behavior are implemented. | Manual visual checks at 360–1920 px, assistive-technology review and cross-browser evidence remain incomplete. |
| Automated checks | The most recent recorded suite run is 5 Dec 2026: `npm test` 24/24, including the `vercel.json` security-header check. JavaScript syntax, locale/map JSON parsing and consistency, SVG XML parsing and `git diff --check` were also recorded as passing in the local workspace. The suite includes checks that technology discovery notes contain no project-use section, that published subjects contain no codes, grades or credits, and that architecture layers and services match across locales. | Link each test and manual check to acceptance criteria; mobile, cross-browser and deployment evidence remains open. |
| Manual/browser checks | On 5 Dec 2026 headless Chrome screenshots were reviewed at 1440 px (day and night) and at 360/390 px (Kazakh/Russian) with no horizontal page overflow. On 5 Dec 2026 the owner checked the live URL: all three languages, console commands, links and the phone layout. No screen-reader or other-browser session is recorded. | Visually review future changes at desktop/mobile sizes; complete screen-reader, other-browser, console-error and usability checks. |
| Version control/deployment/submission | Deployed to Vercel Hobby at https://nurilasalamat.vercel.app/; on 5 Dec 2026 the URL served HTTPS 200 and `/docs/design.md` returned 404. `.vercelignore` excludes planning, test and agent files; On 5 Dec 2026 the owner completed the hosted launch checks (three languages, console commands, links, phone layout, full deployed file list). `vercel.json` sets security headers (CSP, HSTS, nosniff, frame, referrer and permissions policies), confirmed live on 5 Dec 2026 with no CSP violations in headless Chrome. | AI-use evidence so far: the redacted 4 Dec 2026 design-polish session log in `docs/ai-transcripts/` and its audit in `docs/design-polish.md`. Meaningful commit/evidence log for the remaining sessions, instructor acceptance of the host change and submission report/reflection are not recorded as complete. |

Treat an acceptance criterion as **verified** only after its defined method and evidence have been recorded. Requirements with missing personal information remain gated; do not satisfy them with generated filler.
