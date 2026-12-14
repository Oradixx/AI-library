// Dans la console de la bibliothèque chargée, sans fiche ouverte, à la largeur voulue :
// await import("./tests/pile.js").then(m => m.verifier())
export function verifier() {
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const rows = () => [...document.querySelectorAll("main .entry a")].map((a) => a.dataset.outil);
  const counts = () => [...document.querySelectorAll("#chips .n")].map((n) => Number(n.textContent));
  const view = (hash) => {
    history.replaceState(null, "", "#" + hash);
    readHash();
    render();
    assert(rows().join() === lastList.map((it) => it.slug).join(), "Ordre de navigation " + hash);
  };
  const actions = (n) => {
    const buttons = [...document.querySelectorAll("main .pile-actions button")];
    assert(buttons.length === n, "Nombre d’actions");
    for (const button of buttons) {
      button.scrollIntoView({ block: "center", behavior: "instant" });
      const { x, y, width, height } = button.getBoundingClientRect();
      assert(document.elementFromPoint(x + width / 2, y + height / 2) === button, button.textContent);
    }
  };

  assert(!state.outil && items.length, "Attendre le catalogue et fermer la fiche");
  const url = location.href, saved = pile, y = scrollY;
  const source = $("source").value, tri = $("tri").value;
  try {
    $("source").value = "";
    $("tri").value = "pertinence";
    const shared = "pile=claude-pro,hermes-agent";
    view(shared);
    actions(2);
    assert(rows().join() === "claude-pro,hermes-agent" && counts()[0] === 1, "Pile partagée");
    view(shared + "&q=zzzzzz");
    assert(!rows().length && !counts().some(Boolean), "Recherche vide");
    $("list").querySelector("[data-clear]").click();
    assert(rows().length === 2, "Effacement dans la pile");
    const ecarte = items.find((it) => it.statut === "Écarté");
    if (ecarte) {
      view("pile=claude-pro," + ecarte.slug);
      assert(rows().includes(ecarte.slug) && $("ecartes").closest("label").hidden, "Pile mixte");
    }

    pile = ["hermes-agent", "claude-pro"]; // En mémoire uniquement, sans écriture dans le stockage.
    view("vue=pile&tarif=Gratuit");
    actions(3);
    assert(rows().join() === "hermes-agent", "Filtre de la pile personnelle");
    assert($("list").querySelector("[data-copy]").dataset.copy.endsWith("#pile=" + pile.join()), "Copie intégrale");
    view("vue=pile");
    assert(rows().join() === pile.join(), "Ordre d’ajout");
    $("tri").value = "nom";
    view("vue=pile");
    assert(rows()[0] === "claude-pro", "Tri de la pile");

    $("tri").value = "pertinence";
    for (const hash of ["", "rayon=Agents", "rayon=Agents&theme=*", "vue=nouveautes", "q=claude+pro", "tarif=Gratuit,Étudiant", "rayon=Agents&tarif=Gratuit,Étudiant"]) view(hash);
    const i = rows().indexOf("hermes-agent");
    assert(i >= 0 && rows()[i + 1], "Voisin de Hermes Agent");
    openFiche("hermes-agent", false);
    step(1);
    assert(state.outil === rows()[i + 1], "Suivant");
    step(-1);
    assert(state.outil === "hermes-agent", "Précédent");
    openFiche("claude-pro", false);
    step(1);
    step(-1);
    assert(state.outil === "claude-pro", "Hors liste");
  } finally {
    if (state.outil) closeFiche(false);
    pile = saved;
    $("source").value = source;
    $("tri").value = tri;
    history.replaceState(null, "", url);
    readHash();
    render();
    window.scrollTo({ top: y, behavior: "instant" });
  }
}
