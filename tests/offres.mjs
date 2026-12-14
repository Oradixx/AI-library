// Depuis la racine : python3 scripts/pages.py && node --test tests/offres.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const lire = (f) => readFileSync(f, "utf8");
const echues = ["kimi-for-science", "halo-competition-white-circle"];
const promesses = /20[ ,]000|200[ ,]000|400[ ,]000|7 (milliards|billion)|\(Luma\)|Win API|Gagner des crédits/i;

// Exécuter le chargement et le rendu réels sans navigateur ni accès réseau.
async function catalogue(lang) {
  const elements = {};
  const observer = class { observe() {} disconnect() {} };
  const element = (id) => elements[id] ??= {
    value: "", addEventListener() {}, setAttribute() {}, focus() {}, style: { setProperty() {} },
    classList: { toggle() {}, add() {}, remove() {} }, querySelector: element, querySelectorAll: () => [], options: [{}],
  };
  const ctx = vm.createContext({
    URL, URLSearchParams, location: new URL("https://library.test/?lang=" + lang), window: element("window"),
    document: { ...element("document"), documentElement: {}, body: element("body"), getElementById: element, querySelectorAll: () => [] },
    ResizeObserver: observer, IntersectionObserver: observer,
    fetch: async (url) => ({ ok: true, headers: { get: () => null }, json: () => JSON.parse(lire(url)) }),
  });
  const run = (code) => vm.runInContext(code, ctx);
  await run(lire("app.js"));
  assert.match(elements.list.innerHTML, /class="entry/);
  return { run, elements };
}

for (const lang of ["fr", "en"]) test("Tarifs, groupes et offres • " + lang, async () => {
  const { run, elements } = await catalogue(lang);
  const ligne = (slug) => run(`row(bySlug["${slug}"])`);
  assert.match(ligne("hermes-agent"), /t-Gratuit.*t-Open-source/);
  for (const slug of ["qualia-quadrillion", "t3boat"])
    assert.match(ligne(slug), lang === "fr" ? />Tarif à vérifier</ : />Check pricing</);
  assert.match(elements.chips.innerHTML, lang === "fr" ? /Crédits ou essai/ : /Credits or trial/);
  run('state.tarifs = new Set(["Crédits", "Payant"]); viewResults()');
  assert.match(elements.list.innerHTML, /t-Essai/);
  assert.match(elements.list.innerHTML, /t-Crédits/);
  const slugs = [...elements.list.innerHTML.matchAll(/data-outil="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(slugs.length > 0);
  for (const slug of slugs) {
    const html = elements.list.innerHTML.split(`data-outil="${slug}"`)[1].split("</li>")[0];
    for (const t of run(`bySlug["${slug}"].tarif`)) assert.ok(html.includes("t-" + t.replace(" ", "-")), slug);
  }
  run('openFiche("koyeb", false)');
  const [, gratuits, conditions] = elements.fiche.innerHTML.split('<ul class="entries vedettes">');
  assert.doesNotMatch(gratuits, /coolify|github-codespaces|t-Freemium|t-Étudiant/);
  assert.match(conditions.split("</ul>")[0], /coolify.*github-codespaces/s);
  for (const slug of echues) {
    assert.match(ligne(slug), lang === "fr" ? />Offre à revérifier</ : />Check offer availability</);
    assert.equal(run(`bySlug["${slug}"].tarif.length`), 0);
    assert.doesNotMatch(run(`bySlug["${slug}"]._hay + bySlug["${slug}"]._acc`), promesses);
  }
  run('pile = ["kimi-for-science", "halo-competition-white-circle"]');
  assert.doesNotMatch(run("pileMarkdown()"), promesses);
  run('openCompare("kimi-for-science", "halo-competition-white-circle", false)');
  assert.doesNotMatch(elements.fiche.innerHTML, promesses);
  const offre = { tarif: ["Freemium", "Crédits"], offre_fin: "2027-01-07", offre: "bonus", description: "produit" };
  const retirer = run("retirerPromotion");
  retirer(offre, {}, "2027-01-07");
  assert.equal(offre.offre, "bonus");
  retirer(offre, {}, "2027-01-08");
  assert.deepEqual(offre.tarif, ["Freemium"]);
  assert.equal(offre.offre, "");
  assert.equal(offre.description, "produit");
  const promo = { tarif: ["Freemium"], tarif_apres: ["Payant"], offre_fin: "2027-02-01", description: "Produit. Détails." };
  retirer(promo, {}, "2027-02-02");
  assert.deepEqual(promo.tarif, ["Payant"]);
  assert.equal(promo.accroche, "Produit.");
});

test("Pages, résumé parent, données structurées et index compact", () => {
  const page = (slug) => lire(`outil/${slug}/index.html`);
  const index = lire("llms-full.txt").split("\n");
  for (const slug of echues) {
    const ligne = index.find((s) => s.endsWith(`(${slug})`));
    assert.match(ligne, /Offre à revérifier/);
    assert.match(page(slug), /Offre à revérifier/);
    assert.doesNotMatch(page(slug) + ligne, promesses);
  }
  assert.doesNotMatch(page("kimi"), promesses);
  for (const it of JSON.parse(lire("data/outils.json"))) {
    const html = page(it.slug);
    if (!it.tarif?.includes("Gratuit")) assert.doesNotMatch(html, /"price": "0"/, it.slug);
    if (!it.tarif?.some((t) => t !== "Open source")) assert.match(html, /Tarif à vérifier/, it.slug);
  }
  assert.match(page("hermes-agent"), /"price": "0"/);
});
