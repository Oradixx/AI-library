"""Contrôle le catalogue avant toute publication : une fiche mal formée ne doit jamais casser le site.

Usage : python3 scripts/verifier_donnees.py   (code de sortie 1 s'il y a une erreur)
Erreurs bloquantes : thème inconnu, slug manquant ou en double, nom vide, tarif inconnu, url non http(s), lot non entier,
famille (produit parent) inconnue, écartée ou elle-même déclinaison, annuaire qui n'est pas un booléen,
integrations qui n'est pas une liste de valeurs parmi skill, mcp, plugin.
Avertissements : licence écrite sous une variante, fiche sans lien, offre datée expirée (offre_fin passée).
data/en.json : clé (rayon, thème, slug) inconnue ou fiche sans version anglaise = erreur ; version anglaise périmée,
tag français sans libellé anglais, tags en double ou fiche sans tag = avertissement.
"""
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARIFS = {"Gratuit", "Open source", "Freemium", "Payant", "Étudiant", "Crédits", "Essai"}
STATUTS = {"", "Noté", "À lire", "À tester", "Écarté"}
# Variantes de licences à écrire sous leur identifiant SPDX.
LICENCES = {"Apache 2.0": "Apache-2.0", "AGPL": "AGPL-3.0", "AGPL v3": "AGPL-3.0", "GPL v3": "GPL-3.0", "GPLv3": "GPL-3.0"}


def verifier(outils, rayons):
    themes = {t for r in rayons for t in r["themes"]}
    erreurs, avert, vus = [], [], set()
    for i, it in enumerate(outils):
        qui = it.get("slug") or f"#{i}"
        if not it.get("slug"):
            erreurs.append(f"{qui} : slug manquant")
        elif it["slug"] in vus:
            erreurs.append(f"{qui} : slug en double")
        elif not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", it["slug"]):
            erreurs.append(f"{qui} : slug invalide (minuscules, chiffres et tirets)")
        vus.add(it.get("slug"))
        if not (it.get("nom") or "").strip():
            erreurs.append(f"{qui} : nom vide")
        if it.get("theme") not in themes:
            erreurs.append(f"{qui} : thème inconnu « {it.get('theme')} »")
        for t in it.get("tarif", []):
            if t not in TARIFS:
                erreurs.append(f"{qui} : tarif inconnu « {t} »")
        if it.get("statut", "") not in STATUTS:
            erreurs.append(f"{qui} : statut inconnu « {it.get('statut')} »")
        for champ in ("url", "post", "image_post"):
            if it.get(champ) and not re.match(r"https?://", it[champ]):
                erreurs.append(f"{qui} : {champ} n'est pas une adresse http(s)")
        for l in it.get("liens", []):
            if not l.get("label") or not re.match(r"https?://", l.get("url", "")):
                erreurs.append(f"{qui} : lien supplémentaire incomplet")
        if "annuaire" in it and not isinstance(it["annuaire"], bool):
            erreurs.append(f"{qui} : annuaire doit valoir true ou false")
        ig = it.get("integrations")
        if ig is not None and (not isinstance(ig, list) or not ig or len(set(ig)) != len(ig) or set(ig) - {"skill", "mcp", "plugin"}):
            erreurs.append(f"{qui} : integrations doit être une liste non vide de valeurs distinctes parmi skill, mcp, plugin")
        fin = it.get("offre_fin")
        apres = it.get("tarif_apres", [])
        if not isinstance(apres, list) or any(t not in TARIFS for t in apres) or (apres and not fin):
            erreurs.append(f"{qui} : tarif_apres exige une liste de tarifs connus et une date offre_fin")
        if fin and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(fin)):
            erreurs.append(f"{qui} : offre_fin « {fin} » n'est pas une date AAAA-MM-JJ")
        elif fin and str(fin) < datetime.now(timezone.utc).date().isoformat():
            avert.append(f"{qui} : offre expirée le {fin} → vérifier le tarif et les textes FR/EN avant de retirer ou renouveler l'offre datée")
        if not isinstance(it.get("lot", 1), int):
            erreurs.append(f"{qui} : lot non entier")
        if it.get("licence") in LICENCES:
            avert.append(f"{qui} : licence « {it['licence']} » → écrire « {LICENCES[it['licence']]} »")
        if not it.get("url") and not it.get("post"):
            avert.append(f"{qui} : ni url ni post")
    # Famille : le produit parent existe, n'est ni la fiche elle-même, ni une déclinaison, ni écarté.
    par_slug = {it.get("slug"): it for it in outils}
    for it in outils:
        f = it.get("famille")
        if not f:
            continue
        p = par_slug.get(f)
        if not p:
            erreurs.append(f"{it.get('slug')} : famille « {f} » inconnue")
        elif f == it.get("slug"):
            erreurs.append(f"{f} : famille pointe sur elle-même")
        elif p.get("famille"):
            erreurs.append(f"{it.get('slug')} : famille « {f} » est elle-même une déclinaison (pas de chaîne)")
        elif p.get("statut") == "Écarté":
            erreurs.append(f"{it.get('slug')} : famille « {f} » est écartée")
    return erreurs, avert


def main():
    outils = json.loads((ROOT / "data/outils.json").read_text(encoding="utf-8"))
    rayons = json.loads((ROOT / "data/rayons.json").read_text(encoding="utf-8"))
    erreurs, avert = verifier(outils, rayons)
    alias_f = ROOT / "data/alias.json"
    slugs = {it.get("slug") for it in outils}
    for vieux, neuf in (json.loads(alias_f.read_text(encoding="utf-8")) if alias_f.exists() else {}).items():
        if neuf not in slugs:
            erreurs.append(f"alias {vieux} → {neuf} : fiche cible inconnue")
        if vieux in slugs:
            erreurs.append(f"alias {vieux} : ce slug existe encore dans le catalogue")
    themes = {t for r in rayons for t in r["themes"]}
    at = ROOT / "data/alias-themes.json"
    for vieux, neuf in (json.loads(at.read_text(encoding="utf-8")) if at.exists() else {}).items():
        if neuf and neuf not in themes:
            erreurs.append(f"alias de thème {vieux} → {neuf} : thème cible inconnu")
    # Traduction anglaise : une clé inconnue est une erreur ; une fiche non traduite ou périmée retombe sur le français.
    en_f = ROOT / "data/en.json"
    if en_f.exists():
        en = json.loads(en_f.read_text(encoding="utf-8"))
        noms = {r["nom"] for r in rayons}
        for cle, connus in (("rayons", noms), ("themes", themes), ("outils", slugs)):
            for k in en.get(cle, {}):
                if k not in connus:
                    erreurs.append(f"en.json {cle} : « {k} » inconnu")
        sys.path.insert(0, str(ROOT / "scripts"))
        from traduction import empreinte
        par_slug = {it.get("slug"): it for it in outils}
        manque = sorted(s for s in slugs if s not in en.get("outils", {}))
        vieilles = sorted(s for s in slugs if s in en.get("outils", {}) and en["outils"][s].get("_src") != empreinte(par_slug[s]))
        absentes, perimees = len(manque), len(vieilles)
        for s in manque:
            erreurs.append(f"{s} : pas de version anglaise (ajouter avec scripts/ajouter.py, ou scripts/traduction.py)")
        for s in vieilles:
            avert.append(f"{s} : version anglaise périmée, le français a changé depuis")
        # Tags : un tag en dehors de l'ASCII (donc français) doit avoir son libellé anglais ; pas de variantes d'un même tag.
        tags = {}
        for it in outils:
            for t in it.get("tags", []):
                tags[t] = tags.get(t, 0) + 1
        for it in outils:
            if not it.get("tags") and it.get("statut") != "Écarté":
                avert.append(f"{it.get('slug')} : aucun tag")
        for t in sorted(tags):
            if re.search(r"[^\x00-\x7f]", t) and t not in en.get("tags", {}):
                avert.append(f"tag « {t} » : pas de libellé anglais dans data/en.json")
        formes = {}
        for t in tags:
            f = re.sub(r"[-_ ]", "", t.lower())
            formes.setdefault(f[:-1] if len(f) > 3 and f.endswith("s") else f, []).append(t)
        for v in formes.values():
            if len(v) > 1:
                avert.append(f"tags en double : {' / '.join(sorted(v))} → garder une seule forme")
        print(f"Traduction anglaise : {len(slugs) - absentes - perimees} fiches à jour, {absentes} absentes, {perimees} périmées"
              " (python3 scripts/traduction.py).")
    for a in avert:
        print("avertissement :", a)
    for e in erreurs:
        print("ERREUR :", e)
    print(f"{len(outils)} fiches, {len(erreurs)} erreur(s), {len(avert)} avertissement(s).")
    sys.exit(1 if erreurs else 0)


if __name__ == "__main__":
    main()
