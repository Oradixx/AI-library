# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Primary: people curious about AI tools**, French speakers who arrive from a shared link (`outil/<slug>/` preview on X, Slack…) or from the home page. They want to browse a theme, find a tool for a need, or check whether something has a free or student offer. When needs conflict, this visitor's browsing and discovery come first.
- **Secondary: the owner**, who curates the library and uses it to find again a tool saved months ago (search, price filters, direct links).
- Used on phone (often from a link opened in an X or Slack app) and on desktop.

## Product Purpose
A public French library of about 760 AI-related tools: agents, models, APIs and offers, hosting, build tools, design, skills, and reading material. It turns scattered bookmarks and notes into a catalog that can be browsed by theme, searched, and filtered by price. Success: a visitor opens a shelf, understands at a glance what is there, and leaves with a tool worth trying and the right link to it.

## Positioning
A hand-picked, organized catalog in French, not an exhaustive directory. Its tone is neutral: it presents tools and their offers factually. The owner's personal verdicts (`statut`: Noté, À tester, À lire, Écarté) are working metadata that stays in the background; rejected tools are hidden by default. What it offers that a neighboring directory lacks: sorting by real access cost (free, open source, student, credits, trial…) and French write-ups with concrete use cases.

## Operating Context
- Collection: X bookmarks (newest first), articles they cite, and notes. Each import adds a batch of entries to `data/outils.json`.
- Proposals from visitors go through a GitHub issue template (`.github/ISSUE_TEMPLATE/outil.yml`, "Proposer un outil").
- A monthly GitHub Action (`verifier.yml`) checks links, fetches images and logos (`scripts/enrich.py`) and regenerates share pages (`scripts/pages.py`).
- Hosted on GitHub Pages: https://oradixx.github.io/AI-library/

## Capabilities and Constraints
- **Library model (keep):** 8 *rayons* (Agents, Modèles, API et offres, Héberger, Construire, Design, Skills, Lire et apprendre) defined in `data/rayons.json`, each a book standing on a shelf, each grouping sub-themes. Every tool has its own page in `outil/<slug>/` and a direct link `#outil=<slug>`.
- **Chapters (themes):** reorganized on 2026-12-02 after a full audit: 52 chapters of 8 to 34 fiches, named by use rather than by platform or source (no more « Mac : applications », « Catalogue des 1 116 skills », duplicate benchmark themes or 59-fiche API theme). Articles and guides found in tool rayons moved to « Lire et apprendre » (Méthodes, Cours, Retours d'expérience, Études et alertes). Sorting rules for the big splits: Cockpits locaux (agents on your machine) vs Agents cloud (remote VMs, tickets); API des grands labos et clouds vs Plateformes d'inférence et agrégateurs vs Accès API gratuits et quotas; Skills by domain of use. Old chapter names keep working through `data/alias-themes.json` (old name → new chapter, "" = rayon summary); a link to a chapter now in another rayon opens that rayon.
- **Filters:** search; price chips (Gratuit, Étudiant, Open source, Crédits offerts = Crédits + Essai, Freemium, Payant); with several prices selected, one section per price, rarest first; more filters (provenance, sort, show rejected). The personal `statut` is no longer a visible filter. Filter state lives in the URL hash.
- **Home:** 3 *coups de cœur* per rayon (`"coeur": true`).
- **Families (`famille`):** a subscription, offer, extension or variant tied to one product carries `"famille": "<parent slug>"` (e.g. Claude Pro → `claude-ai`, Copilot CLI → `github-copilot-free`). In a displayed list (one chapter, the rayon « Tout » view chapter by chapter, search results, Nouveautés) the child is hidden when its parent is in the same list, and the parent row says « + N déclinaisons ». The child shows on its own when its parent is absent from that list (price filter, another chapter) or when the search query scores it above the parent (« claude pro »). The parent fiche lists its children; the child fiche links back. Rules: one level only, parent never Écarté (checked by `verifier_donnees.py`). Attached: offers, plans, plugins, extensions, versions, official vendor skills, doc pages and feature notes of one product (80 fiches on 2026-12-02: Hermes plugins, Jev SDK and versions, OpenCode Zen/Go, Python and Docker VS Code extensions, oMLX versions, Playwright MCP…). Plugins of a product move into the product's chapter so they fold under it. Never attached: community skills, articles and comparisons, independent products from the same vendor (Claude Code is not under Claude, Cloudflare products stay separate).
- **Shortcuts:** « Coups de cœur », « Nouveautés », « Proposer un outil ». « Nouveautés » shows the highest `lot` (import batch number) in `data/outils.json`: lot 1 = initial catalog, lot 2 = the bookmarks of commit `8a30266`, lot 3 = the bookmarks and additions of 2026-11-22, lot 4 = the bookmarks of 2026-11-25, lot 5 = the bookmarks of 2026-11-27, lot 6 = the bookmarks of 2026-11-28, lot 7 = the last30days trend watch of 2026-11-29 (source « Veille last30days »), lot 8 = the second trend watch and the « Benchmarks de référence » theme (2026-11-29), lot 9 = the bookmarks of 2026-11-29 (afternoon), lot 10 = the tools of the ADE map and of the uncensored APIs chart (2026-11-30), lot 11 = the bookmarks of 2026-12-01 plus the « Assistants IA grand public » theme (renamed « Assistants IA et abonnements » on 2026-12-02, when the « Abonnements IA et offres grand public » theme was merged into it) and the always-on assistants Instinct, Orchid, Fo, lot 12 = the bookmarks of 2026-12-01 (evening) and the « IA non censurée (abliterated) » theme, lot 13 = the theme-by-theme web search for missing major tools (2026-12-01, source « Recherche des incontournables »), lot 14 = the Chroma Awards pack tools (2026-12-03; offers kept only while valid, dated with `offre_fin`), lot 15 = the bookmarks of 2026-12-02 and 2026-12-03, lot 16 = sites suggested by the owner (Quad Chat, cheapllm.shop, LLMTR, Free-LLM) and their equivalents (2026-12-03). Each new import must use the next lot number; `scripts/ajouter.py` takes it automatically and enforces both languages, known theme and prices, canonical tags, duplicate checks and an explicit parent (`famille`) and directory (`annuaire`) decision, plus the agent integrations (`integrations`) when the text mentions MCP, skills or plugins. Lot 16 also holds Runcrate (2026-12-04).
- **Technical:** static site, no build step, no framework: `index.html`, `style.css`, `app.js`, JSON data, Python standard-library scripts. Must stay fast and readable on phone and desktop.
- **Language:** French is the source and the identifier everywhere (themes, prices, hash); an English version (FR | EN toggle, `?lang=en`) shows labels and fiche texts from `data/en.json`. Every new or edited fiche gets its English text in the same step.
- **Agent integrations (`integrations`):** a tool that also ships a skill, an MCP server or an agent plugin lists them (`["skill", "mcp", "plugin"]`); the row shows a dashed « MCP · Skill » mark, the fiche shows one pill per integration, search matches them and `llms-full.txt` adds `[Agent : …]`. Not used for fiches that are themselves a skill or an MCP server (Skills shelf, MCP connectors theme).
- **Directories (`annuaire`):** a fiche whose main value is pointing to other tools, providers or models carries `"annuaire": true`: it keeps the theme of its subject, shows an « Annuaire » label, sorts after tools and is never offered as an alternative or comparison to a tool.
- **Agent skill:** `skills/search-ai-library/` (named `chercher-library` before 2026-12-04), in English, installable with `npx skills add Oradixx/AI-library --skill search-ai-library -g` or as a zip from `agents.html`.

## Brand Commitments
- Name: « AI library », with no subtitle under the title.
- The library metaphor (shelf, books standing for themes) is binding. The visual world (« Reliure toilée ») is recorded in `DESIGN.md`.
- `docs/IDEES-DESIGN.md` records wanted directions and rejected attempts with reasons; read it before visual work.

## Evidence on Hand
- `data/outils.json`: about 862 entries with description, accroche, usage, offre, licence, tags, tarif; 24 coups de cœur.
- `data/medias.json`: link status, share images and logos.
- Use cases and accroches were drafted with AI from notes and are flagged on the site as to be checked. There are no testimonials, audience numbers or partnerships; do not invent any.

## Product Principles
1. The visitor browsing comes first: a shelf must read at a glance, then lead to a tool and its link in few steps.
2. Factual and neutral: describe the tool and its real cost; keep personal verdicts in the background.
3. Access cost is first-class information, never buried.
4. Static and fast: anything that needs a build step or framework is out.
5. The library metaphor carries structure (rayons, books, fiches), not decoration for its own sake.

## Accessibility & Inclusion
No formal standard; careful good practice (readable contrast, keyboard use, labelled controls, respect for reduced motion).
