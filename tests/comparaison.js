// Bibliothèque chargée, sans fiche ouverte, dans la console du navigateur
// await import("./tests/comparaison.js").then(m => m.verifier())
export async function verifier() {
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  assert(items.length && !state.outil && !firstChoice, "Attendre la bibliothèque et fermer la fiche");
  const url = location.href, y = scrollY;
  const source = $("source").value;
  try {
    $("source").value = "";
    history.replaceState(null, "", "#q=free");
    readHash();
    render();
    $("chips").querySelector('[data-chip="Gratuit"]').click();
    assert(terms[0] === "free" && !state.tarifs.size, "Recherche littérale après retrait du tarif");
    history.replaceState(null, "", "#vue=catalogue");
    readHash();
    render();
    const all = $("shelf").querySelector('[data-rayon=""]');
    assert(all.getAttribute("aria-pressed") === "true" && lastList.length >= Number(all.querySelector(".n").textContent), "Catalogue complet");
    history.replaceState(null, "", "#q=Je+veux+un+outil+gratuit+pour+créer+une+vidéo");
    readHash();
    render();
    const text = $("q").value;
    assert($("chips").querySelector(".derived") && lastList.length && lastList.every((it) => it.tarif.includes("Gratuit")), "Tarif déduit");
    $("chips").querySelector('[data-chip="Gratuit"]').click();
    readHash();
    render();
    assert($("q").value === text && !state.tarifs.size, "Retrait du tarif sans réécriture");
    const a = pairButton("adobe-firefly"), b = pairButton("kling-ai");
    a.click();
    assert(!b.disabled && pairButton("patch-gg").disabled, "Compatibilité des résultats");
    $("tray").querySelector("[data-cancel]").click();
    assert($("tray").hidden && !firstChoice, "Annulation");
    a.click();
    b.click();
    assert(state.outil === "adobe-firefly" && state.avec === "kling-ai" && $("fiche").classList.contains("cmp"), "Comparaison directe");
    assert($("fiche").querySelector("[data-copy]").dataset.copy.endsWith("#outil=adobe-firefly&avec=kling-ai"), "Lien sans la recherche");
    const retour = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
    $("fiche").querySelector("[data-close]").click();
    await retour;
    assert($("fiche").hidden && document.activeElement === b && $("q").value === text, "Retour au résultat choisi");
  } finally {
    if (firstChoice) choose("");
    if (state.outil) closeFiche(false);
    $("source").value = source;
    history.replaceState(null, "", url);
    readHash();
    render();
    window.scrollTo({ top: y, behavior: "instant" });
  }
}
