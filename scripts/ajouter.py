"""Ajoute ou met à jour des fiches en une seule commande, en français et en anglais, sans rien oublier.

Usage :
  python3 scripts/ajouter.py FICHIER.json --nouveau-lot | --lot N [--essai]

FICHIER.json : une liste de fiches. Chaque fiche contient les champs français de data/outils.json et un bloc "en" :
  {"nom": "…", "theme": "…", "url": "https://…", "tarif": ["Gratuit"], "accroche": "…", "description": "…",
   "usage": ["…"], "offre": "…", "tags": ["…"], "source": "Signets X", "post": "https://x.com/…",
   "licence": "MIT", "liens": [{"label": "Dépôt GitHub", "url": "…"}], "statut": "Noté",
   "famille": "slug-parent" | null, "annuaire": true | false, "offre_fin": "AAAA-MM-JJ",
   "integrations": ["skill", "mcp", "plugin"] | [],
   "en": {"nom"?: "…", "accroche": "…", "description": "…", "offre": "…", "usage": ["…"], "liens"?: ["label"]},
   "tags_en": {"tag nouveau": "new tag"}}
  Mise à jour d'une fiche existante : {"maj": "slug", …champs à changer…, "en": {…}} ; "en" est obligatoire dès qu'un
  champ traduit (nom, accroche, description, offre, usage, liens) change.

Contrôles (rien n'est écrit s'il reste une erreur) :
- thème connu (avec suggestion), tarifs connus, 1 à 6 tags, accroche, description et cas d'usage présents ;
- version anglaise complète et cohérente (mêmes listes, mêmes chiffres : scripts/traduction.py) ;
- tags ramenés à leur forme habituelle (« agents » → « agent ») ; un tag jamais vu demande sa traduction dans "tags_en" ;
- doublons : même adresse ou même nom qu'une fiche existante = erreur ("doublon_ok": true pour passer outre) ;
- fiche parente : si une fiche du même site ou du même nom existe, "famille" doit être donné (slug ou null) ;
- annuaire : si le texte parle de liste, d'annuaire ou de sélection, "annuaire" doit être donné (true ou false) ;
- intégrations pour agents : si le texte parle de MCP, de skill ou de plugin, "integrations" doit être donné : ce que
  l'outil fournit pour se brancher à un agent (skill, mcp, plugin), ou [] s'il n'en fournit pas. Inutile pour une fiche
  qui est elle-même une skill ou un serveur MCP (rayon Skills, thème des connecteurs MCP) ;
- offre datée (« jusqu'au … ») sans "offre_fin" : avertissement.
Ensuite : écrit data/outils.json et data/en.json, régénère les pages (scripts/pages.py) et lance scripts/verifier_donnees.py.
Lot (« Nouveautés » montre le plus grand) : --nouveau-lot pour un nouvel import (signets du jour…), --lot N pour compléter
un lot existant (un site ajouté à la demande va dans le lot en cours). Il faut choisir : sans l'un ni l'autre, rien ne part.
Une mise à jour seule ("maj") n'a pas besoin de lot.
"""
import difflib, json, re, subprocess, sys, unicodedata
from pathlib import Path
from urllib.parse import urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import traduction as T  # noqa: E402

RACINE = T.RACINE
TARIFS = {"Gratuit", "Open source", "Freemium", "Payant", "Crédits", "Étudiant", "Essai"}
STATUTS = {"Noté", "À tester", "À lire", "Écarté", ""}
SITES_PARTAGES = {"github.com", "x.com", "twitter.com", "huggingface.co", "youtube.com", "medium.com", "arxiv.org",
                  "marketplace.visualstudio.com", "docs.google.com", "substack.com", "vercel.app", "npmjs.com", "pypi.org"}
INTEGS = {"skill", "mcp", "plugin"}
MOTS_INTEG = re.compile(r"\b(mcp|skills?|plugins?)\b", re.I)
MOTS_ANNUAIRE = re.compile(r"\b(annuaire|liste|listes|sélection|répertoire|recense|catalogue|panorama|awesome|curated)\b", re.I)


def simple(s):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower())


def slugifier(nom):
    s = unicodedata.normalize("NFD", nom).encode("ascii", "ignore").decode().lower()
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s)).strip("-")[:60]


def adresse(u):
    p = urlparse(u or "")
    return p.netloc.lower().removeprefix("www."), p.path.rstrip("/").lower()


def forme_tag(t):
    """Forme de comparaison : sans tirets ni espaces, sans le « s » final d'un mot de plus de 3 lettres (css, ios restent)."""
    f = re.sub(r"[-_ ]", "", t.lower())
    return f[:-1] if len(f) > 3 and f.endswith("s") else f


def main():
    args = sys.argv[1:]
    if not args or args[0].startswith("-"):
        sys.exit(__doc__)
    essai = "--essai" in args
    entree = json.loads(Path(args[0]).read_text())
    data = json.loads(T.OUTILS.read_text())
    en = T.charger_en()
    rayons = json.loads((RACINE / "data/rayons.json").read_text())
    themes = [t for r in rayons for t in r["themes"]]
    themes_agent = {t for r in rayons if r["nom"] == "Skills" for t in r["themes"]} | {"Connecteurs, MCP et intégrations"}
    par_slug = {e["slug"]: e for e in data}
    dernier = max(e.get("lot", 1) for e in data)
    lot = int(args[args.index("--lot") + 1]) if "--lot" in args else dernier + 1 if "--nouveau-lot" in args else None
    if lot is None and any("maj" not in f for f in entree):
        sys.exit(f"Choisis le lot : --nouveau-lot (lot {dernier + 1}) pour un nouvel import, ou --lot {dernier} pour compléter le lot en cours.")
    # Tags habituels : la forme la plus employée de chaque tag (« agent » plutôt que « agents »).
    compte = {}
    for e in data:
        for t in e.get("tags", []):
            compte[t] = compte.get(t, 0) + 1
    habituel = {}
    for t, n in sorted(compte.items(), key=lambda x: -x[1]):
        habituel.setdefault(forme_tag(t), t)

    erreurs, avert, nouvelles, majs = [], [], [], []
    tags_lot = {k: v for f in entree for k, v in f.get("tags_en", {}).items()}  # un tag traduit une fois vaut pour tout le fichier
    for i, f in enumerate(entree):
        f = dict(f)
        maj = f.pop("maj", None)
        if maj and maj not in par_slug:
            erreurs.append(f"fiche {i + 1} : « maj » vise un slug inconnu ({maj})")
            continue
        base = dict(par_slug[maj]) if maj else {}
        trad, tags_en, doublon_ok = f.pop("en", None), f.pop("tags_en", {}), f.pop("doublon_ok", False)
        it = {**base, **f}
        it.setdefault("slug", slugifier(it.get("nom", "")))
        qui = it["slug"] or f"fiche {i + 1}"
        err = lambda m: erreurs.append(f"{qui} : {m}")

        # Champs obligatoires et valeurs connues
        for k in ("nom", "accroche", "description"):
            if not (it.get(k) or "").strip():
                err(f"{k} manquant")
        if not it.get("usage"):
            err("usage manquant (1 à 3 cas concrets)")
        if it.get("theme") not in themes:
            proches = difflib.get_close_matches(it.get("theme") or "", themes, 3, 0.4)
            err(f"thème inconnu « {it.get('theme')} »" + (f" ; voulais-tu : {' | '.join(proches)} ?" if proches else ""))
        if not isinstance(it.get("tarif_apres", []), list) or (it.get("tarif_apres") and not it.get("offre_fin")):
            err("tarif_apres exige une liste et une date offre_fin")
            continue
        for t in it.get("tarif", []) + it.get("tarif_apres", []):
            if t not in TARIFS:
                err(f"tarif inconnu « {t} » (connus : {', '.join(sorted(TARIFS))})")
        if it.get("statut", "Noté") not in STATUTS:
            err(f"statut inconnu « {it['statut']} »")
        if it.get("url") and not it["url"].startswith(("http://", "https://")):
            err("url doit commencer par http(s)://")
        if not it.get("url") and not it.get("post"):
            avert.append(f"{qui} : ni url ni post")
        if it.get("offre_fin") and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", it["offre_fin"]):
            err("offre_fin doit être une date AAAA-MM-JJ")
        if it.get("offre") and not it.get("offre_fin") and re.search(r"jusqu'au|until|avant le \d", it["offre"], re.I):
            avert.append(f"{qui} : l'offre semble datée ; ajoute \"offre_fin\" pour qu'elle disparaisse seule à la fin")

        # Tags : forme habituelle, traduction des tags nouveaux
        tags = []
        for t0 in it.get("tags", []):
            t = habituel.get(forme_tag(t0), t0.strip().lower())
            if t != t0:
                print(f"{qui} : tag « {t0} » → « {t} »")
            if t not in tags:
                tags.append(t)
            if t not in compte and t not in en["tags"] and t not in tags_lot:
                err(f"tag nouveau « {t} » : donne sa traduction dans \"tags_en\" (même texte si identique en anglais)")
        if not 1 <= len(tags) <= 6:
            err("il faut de 1 à 6 tags")
        it["tags"] = tags

        if not maj:
            if it["slug"] in par_slug or any(n[0]["slug"] == it["slug"] for n in nouvelles):
                err("slug déjà pris : donne un \"slug\" différent ou utilise \"maj\" pour mettre à jour")
            # Doublons et fiche parente
            a = adresse(it.get("url"))
            memes = [e for e in data if (it.get("url") and adresse(e.get("url")) == a) or simple(e["nom"]) == simple(it["nom"])]
            if memes and not doublon_ok:
                err(f"existe peut-être déjà : {', '.join(e['slug'] for e in memes)} (\"maj\" pour la compléter, \"doublon_ok\": true si c'est autre chose)")
            if "famille" not in f:
                site = a[0] if a[0] not in SITES_PARTAGES else None
                cands = [e for e in data if not e.get("famille") and e.get("statut") != "Écarté" and (
                    (site and adresse(e.get("url"))[0] == site) or
                    (len(simple(e["nom"])) >= 4 and simple(it["nom"]).startswith(simple(e["nom"]))))]
                if cands:
                    err(f"fiche parente possible : {', '.join(e['slug'] for e in cands[:5])} → \"famille\": \"<slug>\" si c'est une offre, "
                        "une extension ou une déclinaison de ce produit, sinon \"famille\": null")
        if it.get("famille"):
            p = par_slug.get(it["famille"])
            if not p:
                err(f"famille « {it['famille']} » inconnue")
            elif p.get("famille") or p.get("statut") == "Écarté":
                err(f"famille « {it['famille']} » est elle-même une déclinaison ou est écartée : vise le produit principal")
        elif "famille" in it:
            it.pop("famille")
        # Ces deux questions se posent pour une fiche nouvelle ou dont le texte change, pas pour une mise à jour d'un autre champ.
        texte_change = not maj or any(base.get(k) != it.get(k) for k in ("accroche", "description"))
        if texte_change and "annuaire" not in it and MOTS_ANNUAIRE.search(it.get("accroche", "") + " " + it.get("description", "")[:200]):
            err("le texte parle de liste ou d'annuaire : précise \"annuaire\": true (fiche qui renvoie vers d'autres outils) ou false")
        if it.get("annuaire") is False:
            it.pop("annuaire")
        nature = it.get("theme") in themes_agent  # la fiche est elle-même une skill ou un serveur MCP
        if "integrations" in it:
            ig = it["integrations"]
            if not isinstance(ig, list) or set(ig) - INTEGS:
                err(f"integrations doit être une liste parmi {', '.join(sorted(INTEGS))} (ou [])")
            elif not ig or nature:
                it.pop("integrations")
            else:
                it["integrations"] = [k for k in ("skill", "mcp", "plugin") if k in ig]
        elif texte_change and not nature and MOTS_INTEG.search(it.get("accroche", "") + " " + it.get("description", "")):
            err("le texte parle de MCP, de skill ou de plugin : précise \"integrations\" (ex. [\"mcp\", \"skill\"]) ou [] si l'outil n'en fournit pas")

        # Version anglaise
        src = T.source(it)
        change = not maj or T.source(base) != src
        if change:
            if not trad:
                err("bloc \"en\" manquant : la version anglaise est obligatoire")
            else:
                trad = T.nettoyer(trad)
                for m in T.valider(qui, src, trad):
                    erreurs.append(m)
        it.setdefault("statut", "Noté")
        it.setdefault("coeur", False)
        if not maj:
            it.setdefault("lot", lot)
            for k in ("offre", "licence", "source", "post"):
                it.setdefault(k, "")
        (majs if maj else nouvelles).append((it, trad if change else None, tags_en))

    for m in avert:
        print("avertissement :", m)
    if erreurs:
        print(f"\n{len(erreurs)} erreur(s), rien n'a été écrit :")
        for m in erreurs:
            print(" ", m)
        sys.exit(1)
    if essai:
        print(f"Essai réussi : {len(nouvelles)} fiche(s) nouvelle(s) (lot {lot}), {len(majs)} mise(s) à jour. Rien n'a été écrit.")
        return

    for it, trad, tags_en in majs + nouvelles:
        if it["slug"] in par_slug:
            par_slug[it["slug"]].clear()
            par_slug[it["slug"]].update(it)
        else:
            data.append(it)
        if trad:
            if trad.get("nom") in ("", it["nom"]):
                trad.pop("nom", None)
            en["outils"][it["slug"]] = {"_src": T.empreinte(it), **trad}
        en["tags"].update(tags_en)
    T.OUTILS.write_text(json.dumps(data, ensure_ascii=False, indent=1))
    T.ecrire_en(en)
    print(f"{len(nouvelles)} fiche(s) ajoutée(s)" + (f" (lot {lot})" if nouvelles else "") + f", {len(majs)} mise(s) à jour, en français et en anglais.")
    subprocess.run([sys.executable, str(RACINE / "scripts/pages.py")], check=True)
    sys.exit(subprocess.run([sys.executable, str(RACINE / "scripts/verifier_donnees.py")]).returncode)


if __name__ == "__main__":
    main()
