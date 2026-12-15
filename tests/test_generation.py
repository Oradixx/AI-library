"""Tests hors ligne : python3 -m unittest discover -s tests -p test_generation.py"""
import datetime as dt
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

from scripts import enrich, pages


class Reponse(io.BytesIO):
    status = 200

    def __init__(self, contenu=b"", mime="text/html"):
        super().__init__(contenu)
        self.headers = {"Content-Type": mime}

    def geturl(self):
        return "https://final.test/page/"


class Generation(unittest.TestCase):
    def setUp(self):
        dossier = tempfile.TemporaryDirectory()
        self.addCleanup(dossier.cleanup)
        self.root = Path(dossier.name)
        (self.root / "data").mkdir()
        (self.root / "skills").mkdir()
        self.fiche = dict(slug="test", nom="Test", theme="Web", url="https://site.test/")
        self.enterContext(patch.multiple(pages, ROOT=self.root, DATA=[self.fiche], MEDIAS={}))
        self.enterContext(patch.multiple(enrich, ROOT=self.root, DATA=[self.fiche], SANS_IMAGE={"Skills"}))
        self.http = self.enterContext(patch.object(enrich.ur, "urlopen"))
        self.enterContext(patch("builtins.print"))

    def test_pages_et_nettoyage(self):
        alias = self.root / "data/alias.json"
        alias.write_text('{"ancien":"test", "retire":"test"}')
        pages.DATA.append(dict(self.fiche, slug="supprime"))
        pages.main()
        out = self.root / "outil"
        ancienne = out / "ancien/index.html"
        self.assertIn('content="0; url=' + pages.BASE + 'outil/test/"', ancienne.read_text())
        fichiers = [p for p in self.root.rglob("*") if p.is_file()]
        for p in fichiers:
            os.utime(p, (1, 1))
        pages.main()
        self.assertTrue(all(p.stat().st_mtime == 1 for p in fichiers))

        alias.write_text('{"ancien":"test"}')
        pages.DATA.pop()
        self.fiche["nom"] = "Mis à jour"
        (out / "perso").mkdir()
        (out / "lien").symlink_to(out / "test", target_is_directory=True)
        autres = [out / "note", out / "perso/index.html", out / "supprime/note"]
        for p in autres:
            p.write_text("à garder")
        pages.main()
        self.assertIn("Mis à jour", (out / "test/index.html").read_text())
        self.assertEqual(ancienne.stat().st_mtime, 1)
        self.assertFalse((out / "retire").exists())
        self.assertFalse((out / "supprime/index.html").exists())
        self.assertTrue((out / "lien").is_symlink())
        self.assertTrue(all(p.read_text() == "à garder" for p in autres))

    def test_collision(self):
        d = self.root / "outil/test"
        d.mkdir(parents=True)
        f = d / "index.html"
        f.write_text("manuel")
        with self.assertRaises(ValueError):
            pages.main()
        self.assertEqual(f.read_text(), "manuel")
        f.unlink()
        f.symlink_to(self.root / "externe")
        with self.assertRaises(ValueError):
            pages.main()
        self.assertFalse((self.root / "externe").exists())

    def test_cache(self):
        medias = self.root / "data/medias.json"
        echecs = self.root / "data/liens-en-echec.txt"
        def lancer(nombre, *args):
            self.http.reset_mock()
            with patch("sys.argv", ["enrich.py", *args]):
                enrich.main()
            self.assertEqual(self.http.call_count, nombre)
            return json.loads(medias.read_text())

        self.http.side_effect = TimeoutError()
        lancer(2)
        self.assertEqual(echecs.read_text(), "test\n")
        self.http.side_effect = lambda *a, **k: Reponse()
        cache = lancer(1)
        self.assertFalse(echecs.read_text().strip())
        cache["retire"] = cache["test"].copy()
        cache["test"]["verifie"] = (enrich.TODAY - dt.timedelta(days=13)).isoformat()
        medias.write_text(json.dumps(cache))
        self.assertEqual(list(lancer(0)), ["test"])
        cache["test"]["verifie"] = (enrich.TODAY - dt.timedelta(days=14)).isoformat()
        medias.write_text(json.dumps(cache))
        lancer(1)
        cache["test"]["verifie"] = (enrich.TODAY - dt.timedelta(days=13)).isoformat()
        medias.write_text(json.dumps(cache))
        lancer(1, "--jours", "13")
        lancer(0)
        cache = json.loads(medias.read_text())
        cache["test"].update(logo="ancien", image="image")
        medias.write_text(json.dumps(cache))
        self.http.side_effect = TimeoutError()
        stale = lancer(2, "--tout")["test"]
        self.assertEqual((stale["logo"], stale["image"], stale["status"]), ("ancien", "image", 0))
        self.fiche["url"] += "nouveau"
        self.assertNotIn("logo", lancer(2)["test"])
        self.http.side_effect = lambda *a, **k: Reponse()
        cache = lancer(1)
        del cache["test"]["url"]
        medias.write_text(json.dumps(cache))
        lancer(1)
        lancer(1, "--tout")
        self.fiche["theme"] = "Skills"
        lancer(1)
        self.assertEqual(self.http.call_args.args[0].method, "HEAD")
        self.fiche["coeur"] = True
        lancer(1)
        self.assertEqual(self.http.call_args.args[0].get_method(), "GET")

    def test_github_et_repli_get(self):
        url = "https://github.com/projet/depot"
        for code in (400, 404, 410):
            self.http.side_effect = [HTTPError(url, code, "", {}, None), Reponse()]
            self.assertEqual(enrich.one(dict(self.fiche, url=url))[1]["status"], 200)
        self.http.reset_mock()
        self.http.side_effect = [HTTPError(url, 405, "", {}, None), Reponse()]
        _, resultat = enrich.one(dict(self.fiche, url=url))
        self.assertEqual([c.args[0].get_method() for c in self.http.call_args_list], ["HEAD", "GET"])
        self.assertEqual(resultat["logo"], "https://github.com/projet.png?size=64")
        self.assertEqual(resultat["image"], "https://opengraph.githubassets.com/1/projet/depot")

    def test_medias(self):
        self.http.side_effect = [
            Reponse(b'<meta content="og.png" property="og:image"><link rel="icon" href="/logo"></head>'),
            Reponse(b"<head></head>"), Reponse(mime="image/x-icon"),
            Reponse(b"<head></head>"), Reponse(mime="text/html"),
        ]
        _, resultat = enrich.one(self.fiche)
        self.assertEqual(resultat["image"], "https://final.test/page/og.png")
        self.assertEqual(resultat["logo"], "https://final.test/logo")
        self.assertEqual(enrich.one(self.fiche)[1]["logo"], "https://final.test/favicon.ico")
        self.assertNotIn("logo", enrich.one(self.fiche)[1])

    def test_medias_tardifs(self):
        for prefixe in (b"x" * 290000, b"</head>" + b"x" * 70000):
            flux = io.BytesIO(prefixe + b'<meta property="og:image" content="/ok.png"></head>')
            self.assertIn("ok.png", enrich.read_head(flux, "https://test.example"))
        self.http.side_effect = [Reponse(mime="application/octet-stream"), Reponse(bytes.fromhex("00000100"))]
        self.assertEqual(enrich.favicon("https://test.example"), "https://test.example/favicon.ico")

    def test_lecture_bornee(self):
        flux = io.BytesIO(b"x" * (enrich.CHUNK - 2) + b"</HEAD>" + b"x" * enrich.MAX_PAGE)
        self.assertTrue(enrich.read_head(flux).endswith("</HEAD>"))
        self.assertEqual(flux.tell(), 2 * enrich.CHUNK)
        flux = io.BytesIO(b"x" * (enrich.MAX_PAGE + 1))
        self.assertEqual(len(enrich.read_head(flux)), enrich.MAX_PAGE)
