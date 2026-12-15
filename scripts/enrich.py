"""Enrichit data/outils.json : statut des liens, image de partage et logo.

Écrit data/medias.json : {slug: {"url": url contrôlée, "status": code HTTP ou 0, "image": url, "logo": url, "verifie": "AAAA-MM-JJ"}}.
Pas d'image pour les skills, sauf les coups de cœur. Les lectures gardent l'image de leur page.
Bibliothèque standard uniquement. Usage : python3 scripts/enrich.py [--tout] [--jours N]
Par défaut, réutilise les succès de moins de 14 jours pour la même URL et le même besoin en médias.
--tout revérifie tous les liens, y compris les succès récents.
"""
import argparse
import concurrent.futures as cf
import datetime as dt
import html
import http.client
import json
import re
import urllib.parse as up
import urllib.request as ur
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "data/outils.json").read_text())
RAYONS = json.loads((ROOT / "data/rayons.json").read_text())
SANS_IMAGE = {t for r in RAYONS if r["nom"] == "Skills" for t in r["themes"]}
UA = {"User-Agent": "Mozilla/5.0 (AI-library link checker; +https://github.com/Oradixx/AI-library)"}
TODAY = dt.date.today()
TIMEOUT = 8
MAX_PAGE = 400_000
CHUNK = 16 * 1024
GH = re.compile(r"https://github\.com/([^/#?]+)(?:/([^/#?]+))?")
FIN_HEAD = re.compile(b"</head>", re.I)
IMG_RES = [(re.compile(r'<meta[^>]+(?:property|name)=["\']%s["\'][^>]*content=["\']([^"\']+)' % re.escape(p), re.I),
            re.compile(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\']%s["\']' % re.escape(p), re.I))
           for p in ("og:image", "twitter:image", "og:image:url")]
LINK_RE = re.compile(r'<link[^>]+>', re.I)
REL_RE = re.compile(r'rel=["\'][^"\']*(apple-touch-icon|icon)[^"\']*["\']', re.I)
HREF_RE = re.compile(r'href=["\']([^"\']+)', re.I)


def meta(page, base):
    """Cherche og:image / twitter:image et l'icône dans le HTML."""
    def absu(u):
        try:
            return up.urljoin(base, html.unescape(u.strip()))
        except ValueError:  # URL mal formée dans les métadonnées du site
            return ""
    img = ""
    for a, b in IMG_RES:
        m = a.search(page) or b.search(page)
        if m:
            img = absu(m.group(1))
            break
    icon = ""
    for m in LINK_RE.finditer(page):
        tag = m.group(0)
        if REL_RE.search(tag):
            h = HREF_RE.search(tag)
            if h:
                icon = absu(h.group(1))
                if "apple-touch-icon" in tag.lower():
                    break
    return img, icon


def read_head(r, base=""):
    """Lit au plus 400 Ko, en incluant les métadonnées tardives si nécessaire."""
    buf = bytearray()
    while len(buf) < MAX_PAGE:
        chunk = r.read(min(CHUNK, MAX_PAGE - len(buf)))
        if not chunk:
            break
        debut = max(0, len(buf) - len(b"</head>") + 1)
        buf.extend(chunk)
        fin = FIN_HEAD.search(buf, debut)
        if fin:
            # Certains sites diffusent leurs métadonnées après </head>.
            head = buf[:fin.end()].decode("utf-8", "ignore")
            if base and not meta(head, base)[0]:
                buf.extend(r.read(MAX_PAGE - len(buf)))
            else:
                del buf[fin.end():]
            break
    return buf.decode("utf-8", "ignore")


def entetes(url, timeout):
    """Certains sites refusent HEAD. Dans ce cas, ouvrir GET sans lire le corps."""
    try:
        return ur.urlopen(ur.Request(url, headers=UA, method="HEAD"), timeout=timeout)
    except ur.HTTPError as err:
        if err.code not in (400, 403, 404, 405, 410, 501):
            raise
        err.close()
        return ur.urlopen(ur.Request(url, headers=UA), timeout=timeout)


def favicon(base):
    url = up.urljoin(base, "/favicon.ico")
    try:
        with entetes(url, 4) as r:
            mime = r.headers.get("Content-Type", "").lower().split(";")[0]
            if r.status == 200 and mime == "application/octet-stream":
                with ur.urlopen(ur.Request(url, headers=UA), timeout=4) as icon:
                    return url if icon.read(4) == bytes.fromhex("00000100") else ""
            if r.status == 200 and mime.startswith("image/"):
                return url
    except ur.HTTPError as err:
        err.close()
    except (OSError, http.client.HTTPException, ValueError):
        pass
    return ""


def sans_image(e):
    return e["theme"] in SANS_IMAGE and not e.get("coeur")


def one(e):
    url = e["url"]
    out = {"url": url, "verifie": TODAY.isoformat()}
    ignorer_medias = sans_image(e)
    if ignorer_medias:
        out["sans_image"] = True
    gh = GH.match(url)
    page = ""
    for _ in range(2):  # un second essai pour les délais dépassés
        try:
            if gh or ignorer_medias:
                with entetes(url, TIMEOUT) as r:
                    out["status"] = r.status
            else:
                with ur.urlopen(ur.Request(url, headers=UA), timeout=TIMEOUT) as r:
                    out["status"] = r.status
                    final = r.geturl()
                    if "html" in r.headers.get("Content-Type", "").lower():
                        page = read_head(r, final)
            break
        except ur.HTTPError as err:
            out["status"] = err.code
            err.close()
            break
        except (OSError, http.client.HTTPException, ValueError):
            out["status"] = 0
    if gh and not ignorer_medias:
        owner, repo = gh.groups()
        out["logo"] = f"https://github.com/{owner}.png?size=64"
        if repo:
            out["image"] = f"https://opengraph.githubassets.com/1/{owner}/{repo}"
    elif page:
        img, icon = meta(page, final)
        icon = icon or favicon(final)
        if icon:
            out["logo"] = icon
        if img:
            out["image"] = img
    return e["slug"], out


def recent(old, e, jours):
    # Une entrée antérieure à la mémorisation de l'URL doit être vérifiée une fois.
    if not isinstance(old, dict) or old.get("url") != e["url"] or old.get("sans_image", False) != sans_image(e):
        return False
    try:
        age = (TODAY - dt.date.fromisoformat(old.get("verifie", ""))).days
    except (TypeError, ValueError):
        return False
    status = old.get("status")
    return 0 <= age < jours and isinstance(status, int) and 200 <= status < 400


def ecrire(fichier, texte):
    if fichier.is_symlink() or fichier.parent.is_symlink():
        raise ValueError(f"Lien symbolique interdit pour {fichier}")
    if not fichier.exists() or fichier.read_bytes() != texte.encode():
        fichier.write_text(texte, encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tout", action="store_true", help="revérifie tous les liens")
    ap.add_argument("--jours", type=int, default=14, help="réutilise les succès de moins de N jours (défaut 14)")
    args = ap.parse_args()
    if args.jours < 0:
        ap.error("--jours doit être positif ou nul")
    fichier = ROOT / "data/medias.json"
    anciens = json.loads(fichier.read_text()) if fichier.exists() else {}
    liens = [e for e in DATA if (e.get("url") or "").startswith(("http://", "https://"))]
    a_verifier = [e for e in liens if args.tout or not recent(anciens.get(e["slug"]), e, args.jours)]
    with cf.ThreadPoolExecutor(max_workers=16) as pool:
        for slug, out in pool.map(one, a_verifier):
            old = anciens.get(slug)
            # Au premier passage, les anciennes entrées sont identifiées par leur slug.
            if (isinstance(old, dict) and old.get("url", out["url"]) == out["url"]
                    and not out.get("sans_image") and (out["status"] in (0, 408, 429) or out["status"] >= 500)):
                for key in ("image", "logo"):
                    if old.get(key):
                        out.setdefault(key, old[key])
            anciens[slug] = out
    res = {e["slug"]: anciens[e["slug"]] for e in liens}  # ordre du catalogue, sans les liens retirés
    ecrire(fichier, json.dumps(res, ensure_ascii=False, indent=1))
    morts = sorted(s for s, o in res.items() if not 200 <= o["status"] < 400)
    ecrire(ROOT / "data/liens-en-echec.txt", "\n".join(morts) + "\n")
    print(f"{len(a_verifier)} liens sondés, {len(res) - len(a_verifier)} en cache, "
          f"{sum('image' in o for o in res.values())} images, {len(morts)} liens en échec")


if __name__ == "__main__":
    main()
