---
name: search-ai-library
description: Searches AI library (https://oradixx.github.io/AI-library/), a curated catalog of about 1,000 AI tools in French and English, sorted by shelf and by access cost (agents, local models, APIs and free or student offers, hosting, dev tools, design, skills, reading). Use it when the user asks for a tool for a need, a free alternative, a student offer, a skill, an MCP server or something to read about AI, or says "search the library", "what do I have on…", "find me a tool for…", « cherche dans la library », « trouve-moi un outil pour… ».
---

# Search AI library

The library is public and static. Three files are enough:

- `https://oradixx.github.io/AI-library/llms-full.txt`: compact index, one line per tool, grouped by shelf then chapter
  (name, tagline, prices, link, slug). About 40,000 tokens. Lines starting with `[Annuaire]` are directories.
- `https://oradixx.github.io/AI-library/data/outils.json`: full entries, written in French (description, use cases, offer,
  licence, tags). Too big to read whole: filter it.
- `https://oradixx.github.io/AI-library/data/en.json`: English text for each entry (`outils.<slug>`: name, tagline,
  description, offer, use cases), plus English labels for shelves, chapters and tags. Use it when answering in English.

If the AI-library repository is open locally, read `data/outils.json` and `data/en.json` directly instead of downloading them.

## Fields that change the answer

- `statut: "Écarté"`: set aside by the curator. Do not present it unless asked.
- `annuaire: true`: a directory, list or overview that points to other tools, not a tool itself. Say so, and prefer
  the tools it lists when the user wants something to use.
- `offre_fin: "YYYY-MM-DD"`: the `offre` text is a time-limited deal. If the date has passed, ignore that offer.
- `integrations: ["skill", "mcp", "plugin"]`: the tool also ships an agent skill, an MCP server or an agent plugin
  (Claude Code, Codex, Hermes…). Mention it when the user works with an agent; install links are in `liens`.
  In `llms-full.txt` these lines end with `[Agent : …]`.
- `famille: "<slug>"`: the entry is a plan, offer, extension or variant of the parent product with that slug.
- `tarif`: Gratuit (free), Open source, Étudiant (student), Crédits (free credits), Essai (trial), Freemium, Payant (paid).

## Method

1. Turn the need into keywords in French and English (entries are in French, names often in English), and note the
   constraints: price, platform, shelf.
2. Search the full entries broadly, ignoring accents:

   ```sh
   curl -s https://oradixx.github.io/AI-library/data/outils.json -o /tmp/ai-library.json
   python3 - /tmp/ai-library.json "word1|word2" <<'EOF'
   import datetime, json, re, sys, unicodedata
   n = lambda s: unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode().lower()
   pat, today = re.compile(n(sys.argv[2])), datetime.date.today().isoformat()
   for o in json.load(open(sys.argv[1])):
       if o.get("statut") == "Écarté":
           continue
       text = " ".join(str(o.get(k, "")) for k in ("nom", "theme", "description", "accroche", "usage", "offre", "tags"))
       if pat.search(n(text)):
           kind = ("DIRECTORY " if o.get("annuaire") else "") + (f'[{"/".join(o["integrations"])}] ' if o.get("integrations") else "")
           expired = " (offer expired)" if o.get("offre_fin", "9999") < today else ""
           print(f'{kind}{o["slug"]} | {o["nom"]} | {o["theme"]} | {", ".join(o.get("tarif", []))}{expired} | {o.get("accroche", "")}')
   EOF
   ```

   With `jq`: `jq -r '.[] | select(.statut != "Écarté") | select((.nom+" "+.description+" "+.accroche) | test("word1|word2"; "i")) | "\(.slug) | \(.nom) | \(.tarif|join(", "))"' /tmp/ai-library.json`.
3. If keywords give nothing clear, read the relevant chapter in `llms-full.txt`: the shelf and chapter layout often
   surfaces what keywords miss.
4. For the 3 to 8 best candidates, read the full entry (`select(.slug == "…")`): `offre` gives the real limits (quotas,
   card required, conditions), `usage` the concrete use cases. For an English answer, take the text from `en.json`.

## Answer

- A short list, most relevant first: name, one sentence on why it fits, price and the limit that matters, official link
  (`url`) and the entry `https://oradixx.github.io/AI-library/#outil=<slug>`. Add `?lang=en` before `#` for the English site.
- Answer in the user's language.
- Say what is missing if nothing really fits, rather than forcing a result.
- Use cases and taglines were drafted with AI, and free offers change often: advise checking the official site before
  relying on a quota.
