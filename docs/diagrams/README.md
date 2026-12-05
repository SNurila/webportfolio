# Diagram and wireframe artifacts

`use-case.puml` and `component.puml` are the editable PlantUML sources for the current single-page implementation (updated 5 December 2026). They show:

- Home/Projects/Education/Tech stack anchor navigation and the fixed local console (no stack command).
- The hero `neofetch` profile card, dark in both themes, with View projects and GitHub links under it.
- The Education renderers in `js/portfolio-sections.js`: a `git log` with achievements as release tags, a completed-subjects tree of pixel-flower semester nodes that release their subject names as a horizontal branch (names only) and a Done / In progress / Backlog roadmap board of numbered issue-style cards (merged stamp, striped WIP bar, dashed TODO).
- The canvas garden and its semantic screen-reader text alternative (no visible list toggle). A plant's Garden Notes state contains only the technology name, zone and discovery status; project names and tool tags appear only in the separate project shed.
- The architecture-layer stack: four layers (Frontend, Backend, Data & ML, DevOps) with 45 tools and a “Learning next” line. The student's projects are services; selecting one highlights its tools and the connections between the layers it touches. The selection is kept in page memory only.
- The Contacts window with the GitHub and LinkedIn cards, also reachable through the console `contact` command.
- Locale-only preference storage, the Day/Night theme controller (every load starts in day; not stored), the animated background canvases, pixel headings, the Cat hint and the footer interaction (IDLE → THROWING → CHASING → CATCHING → RETURNING → IDLE, idle cat life, snow that slowly settles on the floor and an original Christmas tree).
- The GitHub-to-Vercel static deployment path and the `.vercelignore` release filter. Vercel Hobby is planned for personal, non-commercial use; deployment is not recorded, and the TSIS brief's InfinityFree requirement means instructor acceptance of the host change is still pending.

The low-fidelity SVGs `wireframe-desktop-1440.svg` and `wireframe-mobile-390.svg` show the current order: header (with Education link and Day/Night toggle), hero with the pixel name, `neofetch` card and links beside the console, featured projects, Education (git log, the completed-subjects flower tree with the newest semester's branch of leaves open, the issue-card roadmap board), the garden, the pixel “Tech stack” heading with services and four layers, the Contacts window, and the footer with the privacy card beside Back to top above the library scene. They were redrawn on 5 December 2026 to match the layout. They are design diagrams, not browser screenshots or responsive verification evidence.

`component.svg` and `use-case.svg` are compact visual summaries that accompany the diagrams. The `.puml` files remain the editable source of truth. The previews are hand-maintained SVGs and are not generated or validated by a PlantUML renderer in this workspace.
