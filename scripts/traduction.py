"""Traduction anglaise du catalogue : data/en.json.

Le français reste la source et l'identifiant partout (thèmes, tarifs, hash, classes CSS) ; data/en.json ne contient que
des libellés d'affichage, chargés seulement quand le site est en anglais. Toute valeur absente retombe sur le français.

Format de data/en.json :
  {"rayons": {nom fr: nom en}, "themes": {thème fr: thème en}, "tags": {tag fr: tag en},
   "outils": {slug: {"_src": empreinte, "nom"?, "accroche", "description", "offre", "usage": [...], "liens"?: [labels]}}}
  "_src" est l'empreinte des champs français traduits : si la fiche change, la traduction est signalée périmée.

Usage :
  python3 scripts/traduction.py exporter DOSSIER [--taille 40]   lots à traduire (fiches absentes ou périmées)
  python3 scripts/traduction.py fusionner DOSSIER [--accepter slug,slug]   valide les lots traduits (*.en.json) et les fusionne
  python3 scripts/traduction.py etat                            compte les fiches traduites, absentes, périmées
"""
import hashlib, json, re, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
OUTILS, EN = RACINE / "data/outils.json", RACINE / "data/en.json"
CHAMPS = ("nom", "accroche", "description", "offre", "usage")


def source(it):
    """Champs français à traduire pour une fiche (liens : seulement les libellés)."""
    s = {k: it.get(k) or ("" if k != "usage" else []) for k in CHAMPS}
    if it.get("liens"):
        s["liens"] = [l.get("label", "") for l in it["liens"]]
    return s


def empreinte(it, src=None):
    """Empreinte des champs français ; src : la source exportée (la fiche a pu changer entre l'export et la fusion)."""
    return hashlib.sha1(json.dumps(src or source(it), ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:10]


def charger_en():
    return json.loads(EN.read_text()) if EN.exists() else {"rayons": {}, "themes": {}, "tags": {}, "outils": {}}


def ecrire_en(en):
    en["outils"] = dict(sorted(en["outils"].items()))
    EN.write_text(json.dumps(en, ensure_ascii=False, indent=1) + "\n")


def chiffres(t, fr=True):
    """Nombres d'un texte, sans séparateurs de milliers (espace en français, virgule en anglais) ; décimales en point."""
    t = re.sub(r"(?<=\d)[ \u00a0\u202f](?=\d{3}(?!\d))" if fr else r"(?<=\d),(?=\d{3}(?!\d))", "", t or "")
    return sorted(x.replace(",", ".") for x in re.findall(r"\d+(?:[.,]\d+)?", t))


def textes(v):
    if isinstance(v, str):
        yield v
    elif isinstance(v, (list, dict)):
        for x in (v.values() if isinstance(v, dict) else v):
            yield from textes(x)


def nettoyer(v):
    """Certains modèles tronquent ’ “ ” en caractères de contrôle (0x19, 0x1C, 0x1D) : on les rétablit, en droits."""
    if isinstance(v, list):
        return [nettoyer(x) for x in v]
    if isinstance(v, dict):
        return {k: nettoyer(x) for k, x in v.items()}
    if isinstance(v, str):
        return v.translate({0x18: "'", 0x19: "'", 0x1C: '"', 0x1D: '"', 0x2018: "'", 0x2019: "'", 0x201C: '"', 0x201D: '"'}).strip()
    return v


def valider(slug, fr, tr):
    """Erreurs d'une traduction : mêmes clés, rien de vidé, même nombre d'usages et de liens, mêmes chiffres."""
    err = []
    for k, v in fr.items():
        if k == "nom":
            continue  # le nom n'est traduit que s'il est en français : absent = inchangé
        if k not in tr:
            err.append(f"{slug}: champ {k} absent")
            continue
        if isinstance(v, list):
            if not isinstance(tr[k], list) or len(tr[k]) != len(v) or any(a and not b for a, b in zip(v, tr[k])):
                err.append(f"{slug}: {k} doit garder {len(v)} éléments non vides")
        elif bool(v) != bool(tr[k]):
            err.append(f"{slug}: {k} vidé ou ajouté")
        elif k in ("offre", "description", "accroche") and chiffres(v) != chiffres(tr[k], False):
            err.append(f"{slug}: chiffres différents dans {k} : {chiffres(v)} → {chiffres(tr[k], False)}")
    if any(re.search(r"[\x00-\x1f\x7f-\x9f]", x) for x in textes(tr)):
        err.append(f"{slug}: caractère de contrôle")
    extra = set(tr) - set(fr) - {"nom"}
    if extra:
        err.append(f"{slug}: champs inattendus {sorted(extra)}")
    return err


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    cmd = sys.argv[1]
    items = {it["slug"]: it for it in json.loads(OUTILS.read_text())}
    en = charger_en()
    if cmd == "etat":
        absentes = [s for s in items if s not in en["outils"]]
        perimees = [s for s in items if s in en["outils"] and en["outils"][s].get("_src") != empreinte(items[s])]
        print(f"{len(items) - len(absentes) - len(perimees)} traduites, {len(absentes)} absentes, {len(perimees)} périmées")
        return
    dossier = Path(sys.argv[2])
    dossier.mkdir(parents=True, exist_ok=True)
    if cmd == "exporter":
        taille = int(sys.argv[sys.argv.index("--taille") + 1]) if "--taille" in sys.argv else 40
        a_faire = [s for s, it in items.items() if en["outils"].get(s, {}).get("_src") != empreinte(it)]
        for n in range(0, len(a_faire), taille):
            lot = {s: source(items[s]) for s in a_faire[n:n + taille]}
            (dossier / f"lot-{n // taille + 1:03d}.fr.json").write_text(json.dumps(lot, ensure_ascii=False, indent=1) + "\n")
        print(f"{len(a_faire)} fiches en {-(-len(a_faire) // taille)} lots dans {dossier}")
    elif cmd == "fusionner":
        erreurs, ok = [], 0
        accepter = set(sys.argv[sys.argv.index("--accepter") + 1].split(",")) if "--accepter" in sys.argv else set()
        for f in sorted(dossier.glob("lot-*.en.json")):
            fr_lot = json.loads(f.with_name(f.name.replace(".en.json", ".fr.json")).read_text())
            try:
                tr_lot = json.loads(f.read_text())
            except json.JSONDecodeError as e:
                erreurs.append(f"{f.name}: JSON invalide ({e})")
                continue
            if set(tr_lot) != set(fr_lot):
                erreurs.append(f"{f.name}: slugs différents ({sorted(set(fr_lot) ^ set(tr_lot))[:5]})")
            for slug, tr in tr_lot.items():
                if slug not in fr_lot or slug not in items:
                    continue
                tr = nettoyer(tr)
                # --accepter : fiches relues à la main dont seule l'alerte de chiffres est fausse (nombre écrit en lettres, 24 h/24 → 24/7)
                e = [x for x in valider(slug, fr_lot[slug], tr) if not (slug in accepter and ": chiffres différents" in x)]
                if e:
                    erreurs += e
                    continue
                if tr.get("nom") in ("", fr_lot[slug]["nom"]):
                    tr.pop("nom", None)
                en["outils"][slug] = {"_src": empreinte(None, fr_lot[slug]), **tr}
                ok += 1
        ecrire_en(en)
        print(f"{ok} fiches fusionnées, {len(erreurs)} erreurs")
        for e in erreurs:
            print(" ", e)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
