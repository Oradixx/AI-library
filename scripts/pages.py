"""Génère une petite page de partage par outil : outil/<slug>/index.html.

Chaque page porte la fiche complète (lisible par les moteurs et les aperçus sur X, Slack, etc.),
puis redirige un visiteur humain vers la fiche dans la bibliothèque (#outil=<slug>). Écrit aussi sitemap.xml.
Usage : python3 scripts/pages.py

Génère aussi la version pour les agents : llms.txt, llms-full.txt (une ligne par outil)
et skills/search-ai-library.zip (la skill à télécharger depuis agents.html).
"""
import html
import io
import json
import re
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://oradixx.github.io/AI-library/"


def retirer_promotion(e, aujourdhui):
    """Même règle que retirerPromotion dans app.js, avant les familles, le JSON-LD et les exports."""
    fin = e.get("offre_fin")
    if not fin or fin >= aujourdhui:
        return
    tarifs = [t for t in (e.get("tarif") or []) if t in ("Payant", "Freemium", "Open source")]
    tarifs = e.get("tarif_apres", tarifs)
    e["tarif"] = tarifs
    e["offre"] = ""
    e["liens"] = [l for l in e.get("liens", []) if not re.match(r"(offre|s'inscrire)\b", l["label"], re.I)]
    if any(t != "Open source" for t in tarifs):
        e["accroche"] = re.split(r"(?<=[.!?])\s+", e.get("description", ""), maxsplit=1)[0]
    else:
        jour = datetime.strptime(fin, "%Y-%m-%d")
        mois = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split()
        date = f"{jour.day} {mois[jour.month - 1]} {jour.year}"
        e.update(offre_echue=True, accroche=f"La date limite du {date} est passée.", description="", usage=[])


def libelles(e):
    source = e.get("tarif") or []
    tarifs = [t for t in source if t != "Open source"]
    if not tarifs:
        tarifs.append("Offre à revérifier" if e.get("offre_echue") else "Tarif à vérifier")
    if "Open source" in source:
        tarifs.append("Open source")
    return tarifs


DATA = json.loads((ROOT / "data/outils.json").read_text())
_AUJOURDHUI = datetime.now(timezone.utc).date().isoformat()
for _e in DATA:
    retirer_promotion(_e, _AUJOURDHUI)
RAYONS = json.loads((ROOT / "data/rayons.json").read_text())
MEDIAS = json.loads((ROOT / "data/medias.json").read_text()) if (ROOT / "data/medias.json").exists() else {}

# Vraie page de fiche : lisible par les moteurs et les aperçus (contenu, canonical sur elle-même, JSON-LD).
# Un visiteur humain est renvoyé aussitôt vers la fiche dans la bibliothèque, comme avant ; les robots lisent la page.
PAGE = """<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titre} — AI library</title>
<meta name="description" content="{desc}">
{robots}<link rel="canonical" href="{url}">
<meta property="og:type" content="{ogtype}">
<meta property="og:site_name" content="AI library">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="{titre}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{image}">
<meta name="twitter:card" content="{card}">
<meta name="theme-color" content="#2b1d16">
<link rel="icon" href="../../favicon.svg" type="image/svg+xml">
<script type="application/ld+json">{jsonld}</script>
<script>if (!/bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|quora|whatsapp|telegram|discord|lighthouse/i.test(navigator.userAgent)) location.replace("{fiche}");</script>
<style>body{{max-width:44rem;margin:0 auto;padding:24px 16px 48px;background:#2b1d16;color:#efe7da;font:17px/1.55 system-ui,sans-serif}}a{{color:#e9c46a}}h1{{margin:.2em 0;font-size:2rem;line-height:1.2}}.ou{{color:#cbbba5}}.pill{{display:inline-block;margin:0 6px 6px 0;padding:2px 10px;border:1px solid rgba(233,196,106,.4);border-radius:99px;font-size:.9rem}}h2{{margin-top:1.6em;font-size:1.15rem}}</style>
</head><body>
<p><a href="{fiche}">← Voir dans la bibliothèque AI library</a></p>
<p class="ou">{ou}</p>
<h1>{titre}</h1>
{accroche}<p>{pills}</p>
{corps}
<p><a href="{fiche}">Ouvrir la fiche dans la bibliothèque</a></p>
</body></html>
"""


PAR_SLUG = {e["slug"]: e for e in DATA}
ENFANTS = {}
for _e in DATA:
    if _e.get("famille") in PAR_SLUG and _e.get("statut") != "Écarté":
        ENFANTS.setdefault(_e["famille"], []).append(_e)


INTEG = {"skill": "Skill", "mcp": "Serveur MCP", "plugin": "Plugin"}  # intégrations pour agents (champ integrations)

def corps(e):
    """Contenu lisible de la fiche : famille, description, cas d'usage, offre, déclinaisons, liens."""
    h = html.escape
    out = []
    p = PAR_SLUG.get(e.get("famille") or "")
    if p:
        out.append(f'<p>Fait partie de <a href="../{h(p["slug"])}/">{h(p["nom"])}</a>.</p>')
    if e.get("description") and e["description"] != e.get("accroche"):
        out.append(f"<h2>À quoi ça sert</h2><p>{h(e['description'])}</p>")
    if e.get("usage"):
        out.append("<h2>Cas d'usage</h2><ul>" + "".join(f"<li>{h(u)}</li>" for u in e["usage"]) + "</ul>")
    if e.get("offre"):
        out.append(f"<h2>Offre et points d'attention</h2><p>{h(e['offre'])}</p>")
    kids = sorted(ENFANTS.get(e["slug"], []), key=lambda k: k["nom"].lower())
    if kids:
        out.append("<h2>Offres, extensions et déclinaisons</h2><ul>" + "".join(
            f'<li><a href="../{h(k["slug"])}/">{h(k["nom"])}</a> — {h(k.get("accroche") or "")}</li>' for k in kids) + "</ul>")
    liens = [(e.get("url"), "Site officiel"), (e.get("post") if e.get("post") != e.get("url") else "", "Post X")]
    liens += [(l.get("url"), l.get("label")) for l in e.get("liens", [])]
    liens = [(u, t) for u, t in liens if u and u.startswith("http")]
    if liens:
        out.append("<h2>Liens</h2><ul>" + "".join(f'<li><a href="{h(u)}" rel="noopener">{h(t)}</a></li>' for u, t in liens) + "</ul>")
    return "\n".join(out)


def jsonld(e, url, lecture):
    d = {"@context": "https://schema.org", "@type": "Article" if lecture else "SoftwareApplication",
         "name" if not lecture else "headline": e["nom"], "description": e.get("description") or e.get("accroche") or "",
         "url": url, "inLanguage": "fr"}
    if not lecture:
        d["applicationCategory"] = e.get("theme", "")
        if e.get("url"):
            d["sameAs"] = e["url"]
        if "Gratuit" in (e.get("tarif") or []):
            d["offers"] = {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}
        if e.get("licence"):
            d["license"] = e["licence"]
    # « </ » ne doit pas fermer la balise script.
    return json.dumps(d, ensure_ascii=False).replace("</", "<\\/")


LLMS = """# AI library

> Bibliothèque française d'environ {n} outils IA : agents, modèles, API et offres gratuites ou étudiantes, hébergement,
> outils pour construire, design, skills et lectures. Chaque outil a une fiche : description, cas d'usage, offre réelle
> (quotas, conditions), licence (dont Open source), tarifs et conditions (Gratuit, Étudiant, Crédits, Essai, Freemium, Payant).

Les cas d'usage ont été rédigés avec une IA et les offres gratuites changent souvent : vérifier sur le site officiel.
Fiche d'un outil pour un humain : {base}#outil=<slug>.

## Données

- [Index compact]({base}llms-full.txt) : une ligne par outil, rangé par rayon et par thème (environ 40 000 tokens).
- [Fiches complètes]({base}data/outils.json) : JSON, un objet par outil (slug, nom, theme, url, liens, tarif, description,
  accroche, usage, offre, licence, tags, famille = slug du produit parent d'une offre ou extension, annuaire = true pour une liste
  ou un annuaire qui renvoie vers d'autres outils, integrations = liste parmi skill, mcp, plugin : ce que l'outil fournit pour
  se brancher à un agent IA, en plus de son produit principal, offre_fin = date AAAA-MM-JJ après laquelle l'offre ne vaut plus). Gros fichier : le filtrer plutôt que le lire en entier.
- [Version anglaise]({base}data/en.json) : textes anglais de chaque fiche (outils.<slug>) et libellés des rayons, thèmes et tags.
- [Rayons et thèmes]({base}data/rayons.json)

## Rayons

{rayons}

## Pour les agents

- Skill search-ai-library : méthode de recherche dans la bibliothèque. Installation :
  `npx skills add Oradixx/AI-library --skill search-ai-library -g`, ou [le zip]({base}skills/search-ai-library.zip)
  pour claude.ai. Mode d'emploi : {base}agents.html
"""


def ecrire(fichier, contenu):
    """Conserve le fichier et sa date si le contenu est identique."""
    if fichier.is_symlink() or fichier.parent.is_symlink():
        raise ValueError(f"Lien symbolique interdit pour {fichier}")
    if isinstance(contenu, str):
        contenu = contenu.encode()
    if fichier.exists():
        ancien = fichier.read_bytes()
        if ancien == contenu:
            return
        if fichier.name == "index.html" and not page_generee(fichier, ancien):
            raise ValueError(f"Fichier étranger à la génération : {fichier}")
    fichier.write_bytes(contenu)


def llms():
    actifs = [e for e in DATA if e.get("statut") != "Écarté"]
    rayons = "\n".join(f"- {r['nom']} : {', '.join(r['themes'])}" for r in RAYONS)
    ecrire(ROOT / "llms.txt", LLMS.format(n=len(actifs), base=BASE, rayons=rayons))
    lignes = [f"# AI library : index complet ({len(actifs)} outils)", "",
              "Format : Nom — accroche. Tarifs. Lien officiel. (slug, fiche complète dans data/outils.json)",
              "[Annuaire] : liste ou annuaire qui renvoie vers d'autres outils, ce n'est pas un outil en soi.",
              "[Agent : …] : l'outil fournit aussi une skill, un serveur MCP ou un plugin pour les agents IA.", ""]
    for r in RAYONS:
        lignes.append(f"## {r['nom']}")
        for t in r["themes"]:
            outils = sorted((e for e in actifs if e["theme"] == t), key=lambda e: e["nom"].lower())
            if not outils:
                continue
            lignes += ["", f"### {t}", ""]
            for e in outils:
                accroche = (e.get("accroche") or e.get("description") or "").rstrip(".")
                tarif = ", ".join(libelles(e))
                lien = f" {e['url']}" if e.get("url") else ""
                fam = f" Déclinaison de {PAR_SLUG[e['famille']]['nom']}." if e.get("famille") in PAR_SLUG else ""
                ann = "[Annuaire] " if e.get("annuaire") else ""
                ag = f" [Agent : {', '.join(INTEG[k] for k in e['integrations'])}]" if e.get("integrations") else ""
                lignes.append(f"- {ann}{e['nom']} — {accroche}. {tarif}.{fam}{ag}{lien} ({e['slug']})")
        lignes.append("")
    ecrire(ROOT / "llms-full.txt", "\n".join(lignes))


def skill_zip():
    # Date fixe : le zip ne change que si la skill change, sans commit inutile de l'Action.
    src = ROOT / "skills/search-ai-library"
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(src.rglob("*")):
            if f.is_file():
                info = zipfile.ZipInfo(f"search-ai-library/{f.relative_to(src)}", (2026, 1, 1, 0, 0, 0))
                info.compress_type = zipfile.ZIP_DEFLATED
                z.writestr(info, f.read_bytes())
    ecrire(ROOT / "skills/search-ai-library.zip", buf.getvalue())


def sitemap():
    """sitemap.xml : accueil, page agents et fiches non écartées (à déclarer dans Search Console)."""
    urls = [BASE, BASE + "agents.html"] + [f"{BASE}outil/{e['slug']}/" for e in DATA if e.get("statut") != "Écarté"]
    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    xml += [f"  <url><loc>{html.escape(u)}</loc></url>" for u in urls]
    xml.append("</urlset>")
    ecrire(ROOT / "sitemap.xml", "\n".join(xml) + "\n")


def redirection(neuf):
    cible = f"{BASE}outil/{neuf}/"
    return (f'<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Fiche déplacée — AI library</title>'
            f'<link rel="canonical" href="{cible}"><meta http-equiv="refresh" content="0; url={cible}"></head>'
            f'<body><p><a href="{cible}">La fiche a été fusionnée : ouvrir la nouvelle fiche</a></p></body></html>\n')


def page_generee(fichier, contenu):
    """Reconnaît les sorties déjà publiées sans ajouter de marqueur au HTML."""
    slug = fichier.parent.name
    page = contenu.decode("utf-8", errors="replace")
    if (f'<link rel="canonical" href="{BASE}outil/{slug}/">' in page
            and f'location.replace("{BASE}#outil={slug}");</script>' in page
            and '<meta property="og:site_name" content="AI library">' in page):
        return True
    cible = re.search(r'<link rel="canonical" href="' + re.escape(BASE) + r'outil/([a-z0-9-]+)/">', page)
    return bool(cible and page == redirection(cible[1]))


def nettoyer(out, attendus):
    for d in out.iterdir():
        if d.name in attendus or d.is_symlink() or not d.is_dir():
            continue
        f = d / "index.html"
        if not f.is_symlink() and f.is_file() and page_generee(f, f.read_bytes()):
            f.unlink()
            if not any(d.iterdir()):
                d.rmdir()


def main():
    out = ROOT / "outil"
    if out.is_symlink():
        raise ValueError(f"Lien symbolique interdit pour {out}")
    out.mkdir(exist_ok=True)
    attendus = set()

    def fiche(slug, contenu):
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug):
            raise ValueError(f"Slug invalide : {slug}")
        attendus.add(slug)
        d = out / slug
        d.mkdir(exist_ok=True)
        ecrire(d / "index.html", contenu)

    rayon_de = {t: r["nom"] for r in RAYONS for t in r["themes"]}
    h = html.escape
    for e in DATA:
        img = (MEDIAS.get(e["slug"]) or {}).get("image") or e.get("image_post") or ""
        if e.get("offre_echue"):
            img = ""
        url = f"{BASE}outil/{e['slug']}/"
        rayon = rayon_de.get(e.get("theme"), "")
        lecture = bool(e.get("article")) or rayon == "Lire et apprendre"
        pills = ["Annuaire"] * bool(e.get("annuaire")) + libelles(e) + [INTEG[k] for k in e.get("integrations", [])] + ([e["licence"]] if e.get("licence") else [])
        page = PAGE.format(
            titre=h(e["nom"]),
            desc=h(e.get("accroche") or e.get("description") or "Fiche de la bibliothèque AI library"),
            url=url,
            fiche=f"{BASE}#outil={e['slug']}",
            robots='<meta name="robots" content="noindex">\n' if e.get("statut") == "Écarté" else "",
            ogtype="article" if lecture else "website",
            image=h(img or BASE + "og.jpg"),
            card="summary_large_image",
            jsonld=jsonld(e, url, lecture),
            ou=h(f"{rayon} › {e.get('theme', '')}"),
            accroche=f"<p><strong>{h(e['accroche'])}</strong></p>\n" if e.get("accroche") else "",
            pills="".join(f'<span class="pill">{h(p)}</span>' for p in pills),
            corps=corps(e),
        )
        fiche(e["slug"], page)
    # Fiches fusionnées : l'ancienne adresse de partage renvoie vers la fiche gardée.
    alias = json.loads((ROOT / "data/alias.json").read_text()) if (ROOT / "data/alias.json").exists() else {}
    for vieux, neuf in alias.items():
        fiche(vieux, redirection(neuf))
    nettoyer(out, attendus)
    sitemap()
    print(f"{len(DATA)} pages de partage générées dans outil/")
    llms()
    skill_zip()
    print("llms.txt, llms-full.txt et skills/search-ai-library.zip générés")


if __name__ == "__main__":
    main()
