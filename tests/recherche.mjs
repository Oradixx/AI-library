// Depuis la racine : node --test tests/recherche.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { catalogue } from "./catalogue.mjs";

for (const lang of ["fr", "en"]) test("Requête, classement et dates • " + lang, async () => {
  const { run } = await catalogue(lang);
  run('setQuery("IA")');
  assert.equal(run('matchesQuery("via")'), false);
  assert.equal(run('matchesQuery("via:ia")'), true);
  run('setQuery("C+")');
  assert.equal(run('matchesQuery("ccc")'), false);
  assert.equal(run('matchesQuery("c++")'), true);
  run(`setQuery("code IA");
    const sample = { _nom: ["via", "code ia"], _tags: "code", _acc: "via", _usage: "code ia", usage: ["via", "Côde IA"] };`);
  assert.equal(run("matchingUsage(sample)"), "Côde IA");
  assert.equal(run("score(sample, true)"), 1000 + 2 * 120);
  assert.equal(run("score(sample)"), 1240 + 58 + 30 + 2 * 12);
  for (const month of ["long", "short", "long"]) {
    const date = new Date(2026, 8, 24);
    assert.equal(run(`fmtDate(new Date(2026, 8, 24), "${month}")`),
      date.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", { day: "numeric", month, year: "numeric" }));
  }
});

test("Liens de fiches, compteurs et listes avec et sans cache", async () => {
  const { run, elements } = await catalogue("fr");
  run('pile = ["hermes-agent", "claude-pro"]');
  for (const hash of [
    "", "q=free&sansPrix=1", "q=claude+pro&outil=claude-pro&avec=hermes-agent",
    "q=Hermes+gratuit&tri=nom&source=Documents&ecartes=1&rayon=Agents&theme=*",
    "vue=coeurs&q=koyeb", "vue=pile&tri=nom", "vue=pile", "pile=claude-pro,hermes-agent&tarif=Gratuit",
    "rayon=Agents&theme=Agents+personnels+et+messagerie&tarif=Gratuit,Étudiant",
  ]) {
    run(`location.hash = "#${hash}"; readHash({ restoreFilters: true }); render()`);
    const list = elements.list.innerHTML, chips = elements.chips.innerHTML;
    if (hash === "vue=coeurs&q=koyeb") assert.match(list, /data-partout/);
    else assert.match(list, /data-outil=/, hash);
    for (const [, href, slug] of list.matchAll(/href="([^"]*)" data-outil="([^"]+)"/g)) {
      assert.equal(href, run(`hashFor({ outil: "${slug}", avec: "" })`), hash);
    }
    run("renderView()");
    assert.equal(elements.list.innerHTML, list, hash);
    assert.equal(elements.chips.innerHTML, chips, hash);
  }
});

test("Le cache isole les collections et les tris, même si le rendu échoue", async () => {
  const { run } = await catalogue("fr");
  const check = run(`(assert) => {
    renderView = () => {
      const first = items.slice(0, 3), second = items.slice(4, 7);
      $("ecartes").checked = true;
      filtered(true, true, first).reverse();
      assert.deepEqual(filtered(true, true, second), second);
      assert.deepEqual(filtered(true, true, first), first);
      const outil = "a + b&c~é";
      assert.equal(hashOutil(outil), hashFor({ outil, avec: "" }));
      throw Error("arrêt du rendu");
    };
    assert.throws(render, /arrêt du rendu/);
    assert.equal(renderCache, null);
  }`);
  check(assert);
});
