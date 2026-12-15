// Adaptation du meuble de e5a55d0. Le moteur commun appelle ces vues après le chargement.
window.meubleReserve = (() => {
  // L'étagère : un livre par rayon, son épaisseur suit le nombre d'outils ; à droite, la pile de raccourcis couchés.
  function build() {
    const active = grouper(items.filter((it) => it.statut !== "Écarté"), true, false);
    const counts = Object.fromEntries(rayons.map((r) => [r.nom, active.filter((it) => rayonName(it) === r.nom).length]));
    const tall = [0.93, 0.85, 0.98, 0.8, 0.9, 0.96, 0.87, 0.94];
    // Les trois plus gros volumes portent une pièce de titre en cuir.
    const gros = rayons.map((r) => counts[r.nom] || 0).sort((a, b) => b - a)[2];
    const spines = rayons.map((r, i) => {
      const n = counts[r.nom] || 0, nom = lab.rayon(r.nom);
      return `<button class="dos${n >= gros ? " piece" : ""}" type="button" data-rayon="${esc(r.nom)}"
        style="--c:${r.couleur};--n:${n};--h:${tall[i % tall.length]}" aria-label="${esc(t("dosAria", nom, n))}"><span class="voile" aria-hidden="true"></span><span class="titre">${esc(nom)}</span><span class="fer" aria-hidden="true"></span><span class="n">${n}</span></button>`;
    }).join("");
    const nouv = items.filter((it) => it.lot === maxLot && it.statut !== "Écarté").length;
    $("shelf").innerHTML = `<div class="etage"><div class="rang">${spines}</div>
      <div class="pile" role="group" aria-label="${t("raccourcis")}">
        <button class="couche c1" type="button" data-vue="coeurs">${t("coeurs")}<span class="signet" aria-hidden="true"></span></button>
        <button class="couche c2" type="button" data-vue="nouveautes">${t("nouveautes")} <span class="n">${nouv}</span><span class="signet" aria-hidden="true"></span></button>
        <button class="couche c4" type="button" data-vue="pile">${t("pile")} <span class="n" data-pile-n>${pile.length}</span><span class="signet" aria-hidden="true"></span></button>
        <a class="couche c3" href="${REPO}/issues/new?template=outil.yml" target="_blank" rel="noopener" aria-label="${t("proposerAria")}">${t("proposer")}</a>
        <button class="couche c5" type="button" data-rayon="">${t("tous")} <span class="n">${active.length}</span></button>
      </div></div>`;
    // Le rail prend le relais quand le meuble sort du champ.
    $("rail").innerHTML = `<div class="rail-rang"><button class="rail-dos rail-accueil" type="button" data-home>${t("selection")}</button>${rayons.map((r) =>
      `<button class="rail-dos" type="button" data-rayon="${esc(r.nom)}" style="--c:${r.couleur}">${esc(lab.rayon(r.nom))}</button>`).join("")}</div>`;
    new IntersectionObserver(([e]) => {
      $("rail").hidden = $("haut").hidden = e.isIntersecting || e.boundingClientRect.top >= 0;
    }, { rootMargin: "-62px 0px 0px" }).observe($("shelf"));
  }

  function update() {
    $("shelf").classList.toggle("ouvert", !!state.rayon);
    $("rail").querySelector("[data-home]").setAttribute("aria-pressed", !state.rayon && !state.vue && !filtersActive());
  }

  function intro() {
    const hint = LANG === "fr" ? "Ouvrez un livre pour parcourir son rayon." : "Open a book to browse its shelf.";
    return `<div class="intro"><h2>${t("selection")}</h2><p>${hint}</p></div>`;
  }

  return { build, update, intro };
})();
