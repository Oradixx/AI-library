// AI library : 8 rayons, sélection de coups de cœur, recherche et fiche outil.
// Données : data/outils.json, data/rayons.json, data/medias.json (images, logos, état des liens).
const $ = (id) => document.getElementById(id);
const REPO = "https://github.com/Oradixx/AI-library";
const CHIPS = [
  { id: "Gratuit", label: "Gratuit", match: ["Gratuit"] },
  { id: "Étudiant", label: "Étudiant", match: ["Étudiant"] },
  { id: "Open source", label: "Open source", match: ["Open source"] },
  { id: "Crédits", label: "Crédits offerts", match: ["Crédits", "Essai"] },
  { id: "Freemium", label: "Freemium", match: ["Freemium"] },
  { id: "Payant", label: "Payant", match: ["Payant"] },
];
const RANK = { "À tester": 0, "À lire": 1, "": 2, "Noté": 2, "Écarté": 9 };

let alias = {}; // anciens slugs de fiches fusionnées → fiche gardée (data/alias.json)
let aliasThemes = {}; // anciens noms de chapitres → nouveau chapitre, "" = sommaire du rayon (data/alias-themes.json)
let items = [], rayons = [], medias = {}, bySlug = {}, rayonOf = {}, maxLot = 1;
const state = { rayon: "", theme: "", q: "", tarifs: new Set(), outil: "", vue: "", avec: "", partage: [] };
// « Ma pile » : les fiches mises de côté, gardées dans ce navigateur seulement (rien n'est envoyé).
const PILE_KEY = "ai-library-pile";
let pile = (() => { try { const v = JSON.parse(localStorage.getItem(PILE_KEY)); return Array.isArray(v) ? v : []; } catch { return []; } })();
const savePile = () => { try { localStorage.setItem(PILE_KEY, JSON.stringify(pile)); } catch { /* navigation privée : la pile vit le temps de la page */ } };
const inPile = (slug) => pile.includes(slug);
let lastList = [];
let lastFocus = null;
let pouce = null;
let fichePoussee = false;

// Accents retirés, tirets, points et barres lus comme des espaces : « claude-code » = « claude code ».
const norm = (s) => (s || "").toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[-_./]+/g, " ");
const esc = (s) => (s || "").toString().replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (/^https?:\/\//.test(u || "") ? u : "");
const colorOf = (it) => (rayonOf[it.theme] || {}).couleur || "#44506a";
const rayonName = (it) => (rayonOf[it.theme] || {}).nom;
const isSkill = (it) => rayonName(it) === "Skills" && !it.article && !it.nom.startsWith("Article");

// ---------- État dans l'URL ----------
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  state.rayon = p.get("rayon") || "";
  state.theme = p.get("theme") || "";
  if (state.theme in aliasThemes) state.theme = aliasThemes[state.theme];
  // Un vieux lien vers un chapitre déplacé dans un autre rayon suit le chapitre.
  if (state.theme && state.theme !== "*" && rayonOf[state.theme] && state.rayon !== rayonOf[state.theme].nom) state.rayon = rayonOf[state.theme].nom;
  state.q = p.get("q") || "";
  state.tarifs = new Set((p.get("tarif") || "").split(",").filter(Boolean));
  state.outil = alias[p.get("outil")] || p.get("outil") || "";
  state.avec = state.outil ? alias[p.get("avec")] || p.get("avec") || "" : "";
  state.vue = p.get("vue") || "";
  // Pile partagée : #pile=a,b,c ouvre la liste de quelqu'un d'autre, sans toucher à la sienne.
  state.partage = (p.get("pile") || "").split(",").filter(Boolean).map((s) => alias[s] || s);
  if (state.partage.length) state.vue = "pile";
  $("q").value = state.q;
}
function hashFor(over = {}) {
  const s = { ...state, ...over };
  const p = new URLSearchParams();
  if (s.rayon) p.set("rayon", s.rayon);
  if (s.theme) p.set("theme", s.theme);
  if (s.q) p.set("q", s.q);
  if (s.tarifs.size) p.set("tarif", [...s.tarifs].join(","));
  if (s.vue === "pile" && s.partage.length) p.set("pile", s.partage.join(","));
  else if (s.vue) p.set("vue", s.vue);
  if (s.outil) p.set("outil", s.outil);
  if (s.outil && s.avec) p.set("avec", s.avec);
  const h = p.toString();
  return h ? "#" + h : location.pathname + location.search;
}
const replaceHash = () => history.replaceState(null, "", hashFor());
// Changer de rayon ou de vue crée une entrée : le bouton Retour revient à la vue précédente.
const pushHash = () => history.pushState(null, "", hashFor());

// ---------- Filtres ----------
// Un mot de 1 ou 2 lettres ne compte qu'en début de mot (« ia » ne trouve plus « via ») ; au-delà, n'importe où.
const queryWords = () => norm(state.q).split(/\s+/).filter(Boolean);
const hit = (hay, w) => (w.length > 2 ? hay.includes(w) : new RegExp(`(^|[^a-z0-9])${w.replace(/[^a-z0-9]/g, "\\$&")}`).test(hay));
// Pertinence : nom exact, puis nom qui commence par la requête, puis mots dans le nom, les tags, l'accroche.
function score(it, nomSeul = false) {
  const q = norm(state.q).trim(), words = queryWords();
  if (!q) return 0;
  let s = it._nom === q ? 1000 : it._nom.startsWith(q) ? 500 : 0;
  for (const w of words) {
    if (new RegExp(`(^| )${w.replace(/[^a-z0-9]/g, "\\$&")}`).test(it._nom)) s += 120;
    else if (it._nom.includes(w)) s += 60;
    if (nomSeul) continue;
    if (it._tags.includes(w)) s += 30;
    if (hit(it._acc, w)) s += 15;
  }
  return s;
}
function filtered(ignoreRayon = false, ignoreTarifs = false) {
  const words = queryWords();
  const source = $("source").value, showOut = $("ecartes").checked;
  const wanted = CHIPS.filter((c) => state.tarifs.has(c.id)).flatMap((c) => c.match);
  return items.filter((it) => {
    if (!ignoreRayon && state.rayon && (rayonOf[it.theme] || {}).nom !== state.rayon) return false;
    if (!ignoreRayon && chap() && it.theme !== chap()) return false;
    if (!showOut && it.statut === "Écarté") return false;
    if (source && !(it.source || "").includes(source)) return false;
    if (!ignoreTarifs && wanted.length && !(it.tarif || []).some((t) => wanted.includes(t))) return false;
    return words.every((w) => hit(it._hay, w));
  });
}
const COLL = new Intl.Collator("fr");
function sorted(list) {
  const byName = (a, b) => COLL.compare(a.nom, b.nom);
  if ($("tri").value === "nom") return list.sort(byName);
  if (state.q) {
    const sc = new Map(list.map((it) => [it, score(it)]));
    return list.sort((a, b) => sc.get(b) - sc.get(a) || (b.coeur - a.coeur) || ((RANK[a.statut] ?? 2) - (RANK[b.statut] ?? 2)) || byName(a, b));
  }
  return list.sort((a, b) => (b.coeur - a.coeur) || ((RANK[a.statut] ?? 2) - (RANK[b.statut] ?? 2)) || byName(a, b));
}
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
const filtersActive = () => state.q || state.tarifs.size || $("source").value;

// ---------- Familles ----------
// Une offre, une extension ou une déclinaison porte « famille » (slug du produit) : elle vit dans la fiche du produit
// au lieu de prendre une ligne à côté. Elle réapparaît seule quand le produit n'est pas dans la liste affichée
// (filtre Étudiant, autre chapitre) ou quand la recherche la vise mieux que lui (« claude pro » → Claude Pro).
let enfants = {};
const ecartesVisibles = () => $("ecartes").checked;
const declinaisons = (it) => (enfants[it.slug] || []).filter((k) => k.statut !== "Écarté" || ecartesVisibles());
const memeFamille = (a, b) => a.famille === b.slug || b.famille === a.slug || (!!a.famille && a.famille === b.famille);
// memeTheme : dans un rayon, chaque chapitre se lit seul (le produit doit être dans le même thème pour absorber l'offre).
function grouper(list, memeTheme = false) {
  const present = new Map(list.map((it) => [it.slug, it]));
  return list.filter((it) => {
    const p = it.famille && present.get(it.famille);
    if (!p || (memeTheme && p.theme !== it.theme)) return true;
    return !!state.q && score(it, true) > score(p, true); // le nom seul départage : « copilot » garde la famille groupée
  });
}

// ---------- Rendu des petits éléments ----------
function logo(it, size = "") {
  const m = medias[it.slug] || {};
  const letter = esc((it.nom.match(/[A-Za-z0-9À-ÿ]/) || ["?"])[0].toUpperCase());
  const mono = `<span class="mono" style="background:${colorOf(it)}" aria-hidden="true">${letter}</span>`;
  if (!m.logo || isSkill(it)) return mono;
  return `<img class="logo" src="${esc(m.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML=this.dataset.f" data-f='${mono.replace(/'/g, "&#39;")}'>`;
}
// Le statut personnel reste en coulisse : seul « Écarté » se montre, quand on affiche les écartés.
function pills(it, max = 3, skip = []) {
  const tarifs = (rayonName(it) === "Lire et apprendre" ? (it.tarif || []).filter((t) => t !== "Gratuit") : it.tarif || []).filter((t) => !skip.includes(t));
  const out = tarifs.slice(0, max).map((t) => `<span class="pill t-${esc(t.replace(/\s/g, "-"))}">${esc(t)}</span>`);
  if (it.statut === "Écarté") out.push(`<span class="pill s-Écarté">Écarté</span>`);
  return out.join("");
}
// Images : jamais pour les skills (sauf coups de cœur) ; bannière d'abord pour les articles et lectures.
function coverUrl(it) {
  if (isSkill(it) && !it.coeur) return "";
  const site = (medias[it.slug] || {}).image || "";
  return it.article || rayonName(it) === "Lire et apprendre" ? it.image_post || site : site || it.image_post || "";
}
const accroche = (it) => it.accroche || it.description || "";
// « À quoi ça sert » ne s'affiche que s'il apprend quelque chose de plus que l'accroche.
const utileDesc = (it) => { const d = it.description || ""; return d.length >= 80 && !norm(it.accroche).includes(norm(d).replace(/[.\s]+$/, "")); };
// Date d'un article ou d'une lecture publiés sur X : l'identifiant du post (Snowflake) contient l'instant de publication.
function xDate(it) {
  if (!it.article && rayonName(it) !== "Lire et apprendre") return null;
  const m = [it.post, it.url].map((u) => /\/\/(?:www\.)?(?:x|twitter)\.com\/[^/]+\/status\/(\d{15,})/.exec(u || "")).find(Boolean);
  return m ? new Date(Number((BigInt(m[1]) >> 22n) + 1288834974657n)) : null;
}
const fmtDate = (d, mois = "long") => d.toLocaleDateString("fr-FR", { day: "numeric", month: mois, year: "numeric" });

// Sur les rangées, « Gratuit » reste implicite (plus de 80 % du catalogue) : seuls les vrais coûts et offres sont marqués.
function row(it, skip, plain = false) {
  const reading = rayonName(it) === "Lire et apprendre" && !plain;
  const thumb = reading && coverUrl(it);
  const mono = logo({ ...it, slug: "" });
  const visual = thumb ? `<img class="thumb" src="${esc(thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML=this.dataset.f" data-f='${mono.replace(/'/g, "&#39;")}'>` : logo(it);
  return `<li class="entry${reading ? " reading" : ""}"><a href="${hashFor({ outil: it.slug, avec: "" })}" data-outil="${esc(it.slug)}">
    ${visual}
    <span><span class="nom">${esc(it.nom)}</span>${it.coeur ? ' <span class="coeur-mark">Coup de cœur</span>' : ""}${declinaisons(it).length ? ` <span class="famille-mark" title="${esc(declinaisons(it).map((k) => k.nom).join(", "))}">+ ${plural(declinaisons(it).length, "déclinaison", "déclinaisons")}</span>` : ""}<span class="acc">${esc(accroche(it))}</span>${reading && xDate(it) ? `<span class="date">${esc(fmtDate(xDate(it), "short"))}</span>` : ""}</span>
    <span class="tags">${pills(it, 3, [...(Array.isArray(skip) ? skip : []), "Gratuit"])}</span>
  </a></li>`;
}
// ---------- Vues ----------
// L'étagère : un livre par rayon, son épaisseur suit le nombre d'outils ; à droite, la pile de raccourcis couchés.
function renderShelf() {
  if ($("shelf").querySelector(".rang")) return updateShelf();
  const counts = {};
  for (const it of items) if (it.statut !== "Écarté") counts[rayonOf[it.theme].nom] = (counts[rayonOf[it.theme].nom] || 0) + 1;
  const tall = [0.93, 0.85, 0.98, 0.8, 0.9, 0.96, 0.87, 0.94];
  // Les trois plus gros volumes portent une pièce de titre en cuir.
  const gros = rayons.map((r) => counts[r.nom] || 0).sort((a, b) => b - a)[2];
  const spines = rayons.map((r, i) => {
    const n = counts[r.nom] || 0;
    return `<button class="dos${n >= gros ? " piece" : ""}" type="button" data-rayon="${esc(r.nom)}" data-n="${n}" aria-pressed="${state.rayon === r.nom}"
      style="--c:${r.couleur};--h:${tall[i % tall.length]}" aria-label="${esc(r.nom)}, ${n} outils"><span class="voile" aria-hidden="true"></span><span class="titre">${esc(r.nom)}</span><span class="n">${n}</span></button>`;
  }).join("");
  const nouv = items.filter((it) => it.lot === maxLot && it.statut !== "Écarté").length;
  const home = !state.rayon && !state.vue && !filtersActive();
  $("shelf").innerHTML = `<div class="etage"><div class="rang">${spines}</div>
    <div class="pile" role="group" aria-label="Raccourcis">
      <button class="couche c1" type="button" data-home aria-pressed="${home}">Coups de cœur<span class="signet" aria-hidden="true"></span></button>
      <button class="couche c2" type="button" data-vue="nouveautes" aria-pressed="${state.vue === "nouveautes"}">Nouveautés <span class="n">${nouv}</span><span class="signet" aria-hidden="true"></span></button>
      <button class="couche c4" type="button" data-vue="pile" aria-pressed="${state.vue === "pile"}">Ma pile <span class="n" data-pile-n>${pile.length}</span><span class="signet" aria-hidden="true"></span></button>
      <a class="couche c3" href="${REPO}/issues/new?template=outil.yml" target="_blank" rel="noopener" aria-label="Proposer un outil (ouvre GitHub dans un nouvel onglet)">Proposer un outil</a>
      <span class="couche c5" aria-hidden="true"></span>
    </div></div>`;
  $("rail").innerHTML = `<div class="rail-rang"><button class="rail-dos rail-accueil" type="button" data-home>Sélection</button>${rayons.map((r) =>
    `<button class="rail-dos" type="button" data-rayon="${esc(r.nom)}" style="--c:${r.couleur}">${esc(r.nom)}</button>`).join("")}</div>`;
  updateShelf();
  sizeSpines();
}
// Les nombres ne changent pas après le chargement : on ne met à jour que les états pressés.
function updateShelf() {
  const sh = $("shelf");
  document.querySelectorAll(".dos, .rail-dos[data-rayon]").forEach((d) => d.setAttribute("aria-pressed", state.rayon === d.dataset.rayon));
  $("rail").querySelector("[data-home]")?.setAttribute("aria-pressed", !state.rayon && !state.vue && !filtersActive());
  sh.querySelector("[data-home]").setAttribute("aria-pressed", !state.rayon && !state.vue && !filtersActive());
  sh.querySelector('[data-vue="nouveautes"]').setAttribute("aria-pressed", state.vue === "nouveautes");
  sh.querySelector('[data-vue="pile"]').setAttribute("aria-pressed", state.vue === "pile");
  sh.querySelector("[data-pile-n]").textContent = pile.length;
  sh.classList.toggle("ouvert", !!state.rayon);
}
// Remplit la planche : épaisseur = base + k × outils, un seul k pour tous, réduit si un livre dépasse
// 1/2,4 de sa hauteur. L'ordre des épaisseurs suit donc toujours l'ordre des nombres d'outils.
function sizeSpines() {
  const rang = $("shelf").querySelector(".rang");
  if (!rang) return;
  const spines = [...rang.children];
  const ns = spines.map((s) => Number(s.dataset.n) || 1);
  const avail = rang.clientWidth - (parseFloat(getComputedStyle(rang).columnGap) || 0) * (spines.length - 1);
  const base = avail < 480 ? 20 : 30;
  const fill = (avail - 14 - base * spines.length) / ns.reduce((a, b) => a + b, 0);
  const k = Math.max(0, Math.min(fill, ...spines.map((s, i) => (s.offsetHeight / 2.4 - base) / ns[i])));
  spines.forEach((s, i) => { s.style.width = Math.round(base + k * ns[i]) + "px"; });
}

// Chaque pastille dit combien d'outils elle donnerait dans la vue en cours (rayon, recherche, autres filtres).
function renderChips() {
  const scope = filtered(true, true).filter((it) => (!state.rayon || rayonName(it) === state.rayon) && (!chap() || it.theme === chap()) && (state.vue !== "nouveautes" || it.lot === maxLot));
  $("chips").innerHTML = CHIPS.map((c) => {
    const n = grouper(scope.filter((it) => (it.tarif || []).some((t) => c.match.includes(t))), !!state.rayon).length;
    return `<button class="chip${n ? "" : " vide"}" type="button" data-chip="${esc(c.id)}" aria-pressed="${state.tarifs.has(c.id)}" aria-label="${esc(c.label)}, ${plural(n, "outil", "outils")}">${esc(c.label)} <span class="n" aria-hidden="true">${n}</span></button>`;
  }).join("");
}

function viewSelection() {
  const blocks = rayons.map((r) => {
    const all = grouper(items.filter((it) => rayonOf[it.theme].nom === r.nom && it.statut !== "Écarté"), true);
    const top = sorted(all.filter((it) => it.coeur)).slice(0, 3);
    const fill = sorted(all.filter((it) => !it.coeur && it.statut === "À tester")).slice(0, 3 - top.length);
    return `<section>
      <div class="rayon-head"><span class="swatch" style="background:${r.couleur}"></span><h2>${esc(r.nom)}</h2>
        <p>${esc(r.themes.filter((t) => t !== "Écartés").join(", "))}</p>
        <button class="link-btn" type="button" data-rayon="${esc(r.nom)}">Voir les ${all.length} outils</button></div>
      <ul class="entries vedettes">${[...top, ...fill].map((it) => row(it, [], true)).join("")}</ul>
    </section>`;
  }).join("");
  $("list").innerHTML = `<div class="intro"><h2>La sélection</h2><p>Trois coups de cœur par rayon. Ouvrez un livre de l'étagère pour parcourir tout le rayon.</p></div>` + blocks;
  $("count").textContent = `${plural(items.filter((it) => it.statut !== "Écarté").length, "outil", "outils")} dans la bibliothèque.`;
  lastList = rayons.flatMap((r) => sorted(items.filter((it) => rayonOf[it.theme].nom === r.nom && it.coeur)));
}

function groupBlock(title, list, skip = []) {
  return `<h3 class="sub">${esc(title)} <small>${list.length}</small></h3><ul class="entries">${list.map((it) => row(it, skip)).join("")}</ul>`;
}

// État vide : dire ce qui filtre et offrir de tout retirer.
const joinFr = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : l[0] || "");
function emptyState(where) {
  const filters = [...CHIPS.filter((c) => state.tarifs.has(c.id)).map((c) => c.label), $("source").value && $("source").selectedOptions[0].text].filter(Boolean);
  const what = (state.q ? ` à la recherche « ${state.q} »` : "") + (filters.length ? ` avec ${filters.length > 1 ? "les filtres" : "le filtre"} ${joinFr(filters)}` : "");
  const ailleurs = where && state.q ? grouper(filtered(true)).length : 0;
  return `<div class="empty"><p>Aucun outil ne correspond${where}${esc(what)}.</p>
    ${ailleurs ? `<button class="link-btn" type="button" data-partout>Chercher « ${esc(state.q)} » dans toute la bibliothèque (${ailleurs})</button> ` : ""}<button class="link-btn" type="button" data-clear>Retirer les filtres</button></div>`;
}

// Un rayon s'ouvre sur son sommaire : un chapitre par thème, avec ses meilleurs titres, plutôt qu'une liste de 150 lignes.
// « Tout » (theme=*) garde la liste complète groupée ; une recherche ou un filtre affiche directement les lignes trouvées.
const chap = () => (state.theme === "*" ? "" : state.theme);
function viewRayon() {
  const r = rayons.find((x) => x.nom === state.rayon);
  if (state.theme && state.theme !== "*" && !r.themes.includes(state.theme)) state.theme = ""; // ancien lien vers un thème renommé
  const base = grouper(filtered(true).filter((it) => rayonOf[it.theme].nom === r.nom), true);
  const list = sorted(chap() ? base.filter((it) => it.theme === chap()) : base);
  const tcount = (t) => base.filter((it) => it.theme === t).length;
  const themes = r.themes.filter(tcount);
  const multi = themes.length > 1;
  const sommaire = multi && !state.theme && !filtersActive();
  const tab = (val, label, n) => `<button class="tab" type="button" data-theme="${esc(val)}" aria-pressed="${state.theme === val}">${esc(label)}${n == null ? "" : ` <small>${n}</small>`}</button>`;
  const tabs = !multi ? "" : [tab("", filtersActive() ? "Résultats" : "Sommaire", filtersActive() ? base.length : null),
    ...themes.map((t) => tab(t, t, tcount(t))), filtersActive() ? "" : tab("*", "Tout", base.length)].join("");
  let body, order;
  if (!list.length) body = emptyState(" dans ce rayon");
  else if (sommaire) {
    const chapitres = themes.map((t) => [t, sorted(base.filter((it) => it.theme === t))]);
    body = `<div class="chapitres">${chapitres.map(([t, g], i) => `<section class="chapitre">
      <h3><button type="button" data-theme="${esc(t)}"><span class="num">${i + 1}</span>${esc(t)}</button></h3>
      <ul class="entries">${g.slice(0, 3).map((it) => row(it, [], true)).join("")}</ul>
      <button class="link-btn" type="button" data-theme="${esc(t)}">${g.length > 3 ? `Ouvrir le chapitre (${g.length})` : "Ouvrir le chapitre"}</button>
    </section>`).join("")}</div>`;
    order = chapitres.flatMap(([, g]) => g.slice(0, 3));
  }
  else if (state.tarifs.size > 1) body = chipGroups(list).map(([label, g, skip]) => groupBlock(label, g, skip)).join("");
  else if (chap() || !multi || $("tri").value === "nom") body = `<ul class="entries">${list.map((it) => row(it)).join("")}</ul>`;
  else body = r.themes.map((t) => list.filter((it) => it.theme === t)).filter((g) => g.length).map((g) => groupBlock(g[0].theme, g)).join("");
  $("list").innerHTML = `<div class="rayon-head"><span class="swatch" style="background:${r.couleur}"></span><h2>${esc(r.nom)}</h2>
    <button class="link-btn" type="button" data-home>Revenir à la sélection</button></div>
    <div class="tabs" role="group" aria-label="Chapitres">${tabs}</div>${body}`;
  $("count").textContent = sommaire ? `${plural(base.length, "outil", "outils")} dans ${r.nom}, en ${themes.length} chapitres` : `${plural(list.length, "outil", "outils")} dans ${r.nom}`;
  lastList = order || (chap() || $("tri").value === "nom" ? list : r.themes.flatMap((t) => list.filter((it) => it.theme === t)));
}

// Plusieurs tarifs choisis : une section par tarif (le plus rare d'abord), pour que chacun reste visible.
function chipGroups(list) {
  const chips = CHIPS.filter((c) => state.tarifs.has(c.id));
  const match = (it, c) => (it.tarif || []).some((t) => c.match.includes(t));
  chips.sort((a, b) => list.filter((it) => match(it, a)).length - list.filter((it) => match(it, b)).length);
  const seen = new Set();
  return chips.map((c) => {
    const g = list.filter((it) => !seen.has(it.slug) && match(it, c));
    g.forEach((it) => seen.add(it.slug));
    return [c.label, g, c.match];
  }).filter(([, g]) => g.length);
}

function viewResults() {
  const list = grouper(sorted(filtered(true)));
  if (!list.length) {
    $("list").innerHTML = emptyState("");
    $("count").textContent = "0 résultat";
    lastList = [];
    return;
  }
  if (state.tarifs.size > 1) {
    const groups = chipGroups(list);
    const parRayon = (g) => rayons.map((r) => g.filter((it) => rayonName(it) === r.nom)).filter((x) => x.length);
    $("list").innerHTML = groups.map(([label, g, skip]) => `<div class="rayon-head"><h2>${esc(label)}</h2><p>${plural(g.length, "outil", "outils")}</p></div>` +
      parRayon(g).map((x) => groupBlock(rayonName(x[0]), x, skip)).join("")).join("");
    $("count").textContent = `${plural(list.length, "résultat", "résultats")} : ` + groups.map(([label, g]) => `${g.length} ${label.toLowerCase()}`).join(", ");
    lastList = groups.flatMap(([, g]) => parRayon(g).flat());
    return;
  }
  // Les outils dont le nom correspond passent devant, puis le reste, rangé par rayon.
  const best = state.q && $("tri").value !== "nom" && list.length > 6 ? list.filter((it) => score(it) >= 120).slice(0, 6) : [];
  const rest = list.filter((it) => !best.includes(it));
  const groups = rayons.map((r) => rest.filter((it) => rayonName(it) === r.nom)).filter((g) => g.length);
  $("list").innerHTML = (best.length ? `<div class="rayon-head"><h2>Meilleurs résultats</h2></div><ul class="entries">${best.map((it) => row(it)).join("")}</ul>` : "") +
    groups.map((g) => { const r = rayonOf[g[0].theme]; return `<div class="rayon-head"><span class="swatch" style="background:${r.couleur}"></span><h2>${esc(r.nom)}</h2></div><ul class="entries">${g.map((it) => row(it)).join("")}</ul>`; }).join("");
  $("count").textContent = plural(list.length, "résultat", "résultats");
  lastList = [...best, ...groups.flat()];
}

function viewPile() {
  const partage = state.partage.length > 0;
  const list = (partage ? state.partage : pile).map((s) => bySlug[alias[s] || s]).filter(Boolean);
  const lien = location.origin + location.pathname + "#pile=" + list.map((it) => it.slug).join(",");
  const actions = !list.length ? "" : partage
    ? `<button class="link-btn" type="button" data-pile-tout>Tout ajouter à ma pile</button>`
    : `<button class="link-btn" type="button" data-copy="${esc(lien)}">Copier le lien de partage</button> <button class="link-btn" type="button" data-pile-md>Copier en Markdown</button>`;
  $("list").innerHTML = `<div class="rayon-head"><h2>${partage ? "Pile partagée" : "Ma pile"}</h2>
    <p>${partage ? "Une sélection envoyée par quelqu'un. Votre propre pile n'est pas modifiée." : "Les fiches mises de côté avec « Mettre de côté ». Elles restent dans ce navigateur."}</p>
    ${actions} <button class="link-btn" type="button" data-home>Revenir à la sélection</button></div>` +
    (list.length ? `<ul class="entries">${list.map((it) => row(it)).join("")}</ul>` : `<div class="empty"><p>Votre pile est vide. Ouvrez une fiche et choisissez « Mettre de côté » pour la retrouver ici.</p></div>`);
  $("count").textContent = plural(list.length, "fiche", "fiches");
  lastList = list;
}
const pileMarkdown = () => pile.map((s) => bySlug[s]).filter(Boolean)
  .map((it) => `- [${it.nom}](${safeUrl(it.url) || safeUrl(it.post) || location.origin + location.pathname + "#outil=" + it.slug}) — ${accroche(it)}`).join("\n");
const pileBtn = (it) => `<button class="btn" type="button" data-pile="${esc(it.slug)}" aria-pressed="${inPile(it.slug)}">${inPile(it.slug) ? "Retirer de ma pile" : "Mettre de côté"}</button>`;

function viewNouveautes() {
  const list = grouper(sorted(filtered(true).filter((it) => it.lot === maxLot)));
  $("list").innerHTML = !list.length ? `<div class="rayon-head"><h2>Nouveautés</h2></div>${emptyState(" parmi les nouveautés")}` : `<div class="rayon-head"><h2>Nouveautés</h2><p>Les derniers outils et lectures ajoutés au catalogue.</p>
    <button class="link-btn" type="button" data-home>Revenir à la sélection</button></div>` +
    rayons.map((r) => {
      const g = list.filter((it) => rayonOf[it.theme].nom === r.nom);
      return g.length ? groupBlock(r.nom, g) : "";
    }).join("");
  $("count").textContent = plural(list.length, "nouveauté", "nouveautés");
  lastList = rayons.flatMap((r) => list.filter((it) => rayonOf[it.theme].nom === r.nom));
}

// Le titre de l'onglet suit la vue : utile dans l'historique, les onglets et pour les lecteurs d'écran.
const TITRE = document.title;
function setTitle() {
  document.title = state.rayon ? `${chap() || state.rayon} — AI library` : state.vue === "nouveautes" ? "Nouveautés — AI library" : state.vue === "pile" ? "Ma pile — AI library" : state.q ? `« ${state.q} » — AI library` : TITRE;
}
function render() {
  setTitle();
  renderShelf();
  renderChips();
  if (state.rayon) viewRayon();
  else if (state.vue === "nouveautes") viewNouveautes();
  else if (state.vue === "pile") viewPile();
  else if (filtersActive()) viewResults();
  else viewSelection();
  $("list").classList.toggle("longue", $("list").getElementsByClassName("entry").length > 300);
}

// ---------- Fiche ----------
function accessList(it) {
  const url = safeUrl(it.url);
  const out = [];
  if (url) {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const label = host === "github.com" ? "Ouvrir le dépôt GitHub" : host === "huggingface.co" ? "Ouvrir sur Hugging Face" : host === "x.com" ? (it.article ? "Lire l'article" : "Voir le post X") : `Ouvrir ${host}`;
    out.push({ href: url, label });
  }
  if (safeUrl(it.post) && it.post !== it.url) out.push({ href: it.post, label: it.article ? "Lire l'article" : "Voir le post X" });
  for (const l of it.liens || []) if (safeUrl(l.url)) out.push({ href: l.url, label: l.label });
  out.push({ href: `https://duckduckgo.com/?q=${encodeURIComponent(it.nom)}`, label: "Chercher sur le web" });
  return out;
}
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICO = { prec: svg("m15 5-7 7 7 7"), suiv: svg("m9 5 7 7-7 7"), fermer: svg("M6 6l12 12M18 6 6 18") };
const linkBtn = (l, primary) => `<a class="btn${primary ? " primary" : ""}" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}<span class="sr"> (nouvel onglet)</span></a>`;
function accessLinks(it, links) {
  const m = medias[it.slug] || {};
  const broken = safeUrl(it.url) && (m.status === 404 || m.status === 410);
  return links.map((l, i) => linkBtn(l, i === 0)).join("") + (broken ? `<p class="warn">Ce lien répondait ${m.status} lors de la dernière vérification : l'outil a peut-être changé d'adresse.</p>` : "");
}

// Formulaire GitHub pré-rempli avec la fiche : le moyen le plus court de faire remonter une offre périmée.
const signaler = (it) => `${REPO}/issues/new?template=correction.yml&title=${encodeURIComponent(`Correction : ${it.nom}`)}&fiche=${encodeURIComponent(it.slug)}`;
function openFiche(slug, push = true) {
  const it = bySlug[slug];
  if (!it) return closeFiche(false);
  const m = medias[it.slug] || {};
  const img = coverUrl(it);
  const idx = lastList.findIndex((x) => x.slug === slug);
  // Outil payant ou freemium : trois voisins du même thème entièrement gratuits, open source ou offerts aux étudiants.
  const libre = (x) => (x.tarif || []).some((t) => ["Gratuit", "Open source", "Étudiant"].includes(t)) && !(x.tarif || []).includes("Payant");
  const gratuits = (it.tarif || []).some((t) => t === "Payant" || t === "Freemium") && !(it.tarif || []).includes("Gratuit")
    ? sorted(items.filter((x) => x.theme === it.theme && x.slug !== it.slug && x.statut !== "Écarté" && !x.famille && !memeFamille(x, it) && libre(x))).slice(0, 3) : [];
  const alts = sorted(items.filter((x) => x.theme === it.theme && x.slug !== it.slug && x.statut !== "Écarté" && !x.famille && !memeFamille(x, it) && !gratuits.includes(x))).slice(0, 5);
  const parent = it.famille && bySlug[it.famille];
  const kids = sorted(declinaisons(it));
  const soeurs = parent ? sorted(declinaisons(parent).filter((k) => k.slug !== it.slug)) : [];
  const f = $("fiche");
  f.style.setProperty("--bind", colorOf(it));
  const links = accessList(it);
  f.innerHTML = `
    <header class="bande">
      <div class="bar"><span class="nav">${idx > 0 ? '<button type="button" data-step="-1" aria-label="Outil précédent">Précédent</button>' : ""}${idx >= 0 && idx < lastList.length - 1 ? '<button type="button" data-step="1" aria-label="Outil suivant">Suivant</button>' : ""}<button type="button" data-close>Fermer</button></span></div>
      <h2 id="fiche-titre" tabindex="-1">${logo(it)}${esc(it.nom)}</h2>
      <p class="ou">${esc(rayonOf[it.theme].nom)} › ${esc(it.theme)}${xDate(it) ? ` · publié sur X le ${esc(fmtDate(xDate(it)))}` : ""}</p>
    </header>
    <div class="body">
      ${it.accroche ? `<p class="acc">${esc(it.accroche)}</p>` : ""}
      ${parent ? `<p class="famille">Fait partie de <a href="${hashFor({ outil: parent.slug, avec: "" })}" data-outil="${esc(parent.slug)}">${esc(parent.nom)}</a></p>` : ""}
      <div class="tags">${pills(it, 4)}${it.licence ? `<span class="pill">${esc(it.licence)}</span>` : ""}${it.coeur ? '<span class="pill s-coeur">Coup de cœur</span>' : ""}</div>
      <div class="acces">${accessLinks(it, links)}<button class="btn" type="button" data-copy="${esc(location.origin + location.pathname.replace(/index\.html$/, "") + "outil/" + it.slug + "/")}">Copier le lien de la fiche</button>${pileBtn(it)}</div>
      ${utileDesc(it) ? `<h3>À quoi ça sert</h3><p>${esc(it.description)}</p>` : ""}
      ${(it.usage || []).length ? `<h3>Cas d'usage</h3><ul>${it.usage.map((u) => `<li>${esc(u)}</li>`).join("")}</ul>` : ""}
      ${it.offre ? `<h3>Offre et points d'attention</h3><p class="offre">${esc(it.offre)}</p>` : ""}
      ${kids.length ? `<h3>Offres, extensions et déclinaisons</h3><ul class="entries vedettes">${kids.map((k) => row(k, [], true)).join("")}</ul>` : ""}
      ${soeurs.length ? `<h3>Dans la même famille</h3><div class="alts">${soeurs.map((a) => `<a href="${hashFor({ outil: a.slug, avec: "" })}" data-outil="${esc(a.slug)}">${esc(a.nom)}</a>`).join("")}</div>` : ""}
      ${img ? `<img class="apercu" src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
      ${comparePicker(it)}
      ${gratuits.length ? `<h3>Alternatives gratuites</h3><ul class="entries vedettes">${gratuits.map((a) => row(a, ["Gratuit"], true)).join("")}</ul>` : ""}
      ${alts.length ? `<h3>Dans le même rayon</h3><div class="alts">${alts.map((a) => `<a href="${hashFor({ outil: a.slug, avec: "" })}" data-outil="${esc(a.slug)}">${esc(a.nom)}</a>`).join("")}</div>` : ""}
      <p class="foot">${m.verifie ? `Lien vérifié le ${esc(fmtDate(new Date(m.verifie)))}. ` : ""}Cas d'usage rédigés avec une IA, à vérifier.
        <a href="${esc(signaler(it))}" target="_blank" rel="noopener">Signaler une erreur<span class="sr"> (ouvre GitHub dans un nouvel onglet)</span></a></p>
    </div>
    <div class="pouce">${idx > 0 ? `<button class="btn ico" type="button" data-step="-1" aria-label="Outil précédent">${ICO.prec}</button>` : ""}${linkBtn(links[0], true)}${idx >= 0 && idx < lastList.length - 1 ? `<button class="btn ico" type="button" data-step="1" aria-label="Outil suivant">${ICO.suiv}</button>` : ""}<button class="btn ico" type="button" data-close aria-label="Fermer la fiche">${ICO.fermer}</button></div>`;
  showPanel(f, push, slug, "");
  document.title = `${it.nom} — AI library`;
  f.classList.remove("cmp");
  pouce?.disconnect();
  pouce = new IntersectionObserver(([e]) => f.classList.toggle("defile", !e.isIntersecting && e.boundingClientRect.top < 0), { root: f });
  pouce.observe(f.querySelector(".acces"));
  $("fiche-titre").focus({ preventScroll: true });
}

function showPanel(f, push, slug, avec) {
  f.hidden = false;
  $("veil").hidden = false;
  setInert(true);
  document.body.style.overflow = "hidden";
  state.outil = slug;
  state.avec = avec;
  if (push) history.pushState(null, "", hashFor());
  fichePoussee = push || fichePoussee;
  f.scrollTop = 0;
  f.classList.remove("defile");
}

// ---------- Comparaison de deux outils ----------
// Candidats : le même thème, ou le même rayon quand le thème est seul.
function peersOf(it) {
  const ok = (x) => x.slug !== it.slug && x.statut !== "Écarté";
  const same = items.filter((x) => x.theme === it.theme && ok(x));
  return sorted(same.length ? same : items.filter((x) => rayonName(x) === rayonName(it) && ok(x)));
}
function compareOptions(it, current = "") {
  return peersOf(it).map((x) => `<option value="${esc(x.slug)}"${x.slug === current ? " selected" : ""}>${esc(x.nom)}</option>`).join("");
}
function comparePicker(it) {
  if (!peersOf(it).length) return "";
  return `<h3>Comparer</h3><label class="cmp-pick">Comparer avec <select data-compare="${esc(it.slug)}"><option value="">Choisir un outil…</option>${compareOptions(it)}</select></label>`;
}
function openCompare(a, b, push = true) {
  const A = bySlug[a], B = bySlug[b];
  if (!A || !B || a === b) return A ? openFiche(a, push) : closeFiche(false);
  const f = $("fiche");
  f.style.setProperty("--bind", colorOf(A));
  const tagsA = new Set(A.tags || []), tagsB = new Set(B.tags || []);
  const tags = (it, other) => (it.tags || []).map((t) => `<span class="pill${other.has(t) ? " commun" : ""}">${esc(t)}</span>`).join("") || "—";
  const list = (it) => ((it.usage || []).length ? `<ul>${it.usage.map((u) => `<li>${esc(u)}</li>`).join("")}</ul>` : "—");
  const links = (it) => accessList(it).slice(0, -1).map((l, i) => linkBtn(l, i === 0)).join("") || "—";
  const ligne = (label, fa, fb) => `<div class="cmp-row"><h3>${label}</h3><div>${fa}</div><div>${fb}</div></div>`;
  const txt = (v) => (v ? `<p>${esc(v)}</p>` : "<p>—</p>");
  f.innerHTML = `
    <header class="bande">
      <div class="bar"><span class="nav"><button type="button" data-outil="${esc(a)}">Retour à la fiche</button><button type="button" data-close>Fermer</button></span></div>
      <h2 id="fiche-titre" tabindex="-1">Comparer</h2>
      <p class="ou">${esc(rayonOf[A.theme].nom)} › ${esc(A.theme)}${A.theme !== B.theme ? ` et ${esc(B.theme)}` : ""}</p>
    </header>
    <div class="body">
      <div class="cmp-row cmp-head"><span></span>
        <div><a href="${hashFor({ outil: a, avec: "" })}" data-outil="${esc(a)}">${logo(A)}${esc(A.nom)}</a></div>
        <div><a href="${hashFor({ outil: b, avec: "" })}" data-outil="${esc(b)}">${logo(B)}${esc(B.nom)}</a>
          <label class="cmp-pick">Changer <select data-compare="${esc(a)}">${compareOptions(A, b)}</select></label></div>
      </div>
      ${ligne("En bref", txt(A.accroche), txt(B.accroche))}
      ${ligne("Tarif", `<div class="tags">${pills(A, 6)}</div>`, `<div class="tags">${pills(B, 6)}</div>`)}
      ${ligne("Licence", txt(A.licence), txt(B.licence))}
      ${ligne("À quoi ça sert", txt(A.description), txt(B.description))}
      ${ligne("Cas d'usage", list(A), list(B))}
      ${ligne("Offre et points d'attention", txt(A.offre), txt(B.offre))}
      ${ligne("Mots-clés", `<div class="tags">${tags(A, tagsB)}</div>`, `<div class="tags">${tags(B, tagsA)}</div>`)}
      ${ligne("Accès", `<div class="acces">${links(A)}</div>`, `<div class="acces">${links(B)}</div>`)}
      <p class="foot">Les mots-clés en commun sont soulignés. Cas d'usage rédigés avec une IA, à vérifier.</p>
    </div>`;
  showPanel(f, push, a, b);
  document.title = `${A.nom} ou ${B.nom} — AI library`;
  f.classList.add("cmp");
  pouce?.disconnect();
  $("fiche-titre").focus({ preventScroll: true });
}

// Pendant la fiche, le reste de la page sort du parcours clavier et des lecteurs d'écran.
const setInert = (on) => document.querySelectorAll(".salle, .outils, main, footer, #haut, #rail").forEach((el) => { el.inert = on; });

function closeFiche(push = true) {
  // Fiche ouverte depuis la page : on revient en arrière plutôt que d'empiler une entrée de plus.
  if (push && fichePoussee) { fichePoussee = false; return history.back(); }
  const was = state.outil;
  $("fiche").hidden = true;
  $("veil").hidden = true;
  setInert(false);
  document.body.style.overflow = "";
  state.outil = ""; state.avec = "";
  setTitle();
  if (push) replaceHash();
  if (!was) return;
  const back = lastFocus && document.contains(lastFocus) ? lastFocus : $("list").querySelector(`[data-outil="${CSS.escape(was)}"]`);
  if (back) back.focus();
  else { $("list").tabIndex = -1; $("list").focus({ preventScroll: true }); }
}

function step(d) {
  if (state.avec) return;
  const i = lastList.findIndex((x) => x.slug === state.outil);
  const next = lastList[i + d];
  if (next) openFiche(next.slug, false), replaceHash();
}

// Après un changement de vue, le focus clavier suit le contenu affiché au lieu de retomber sur la page.
function focusList() {
  const h = $("list").querySelector("h2");
  if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
}

// ---------- Événements ----------
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-evite]")) { e.preventDefault(); return $("q").focus(); }
  const o = e.target.closest("[data-outil]");
  if (o && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    // Depuis la fiche (« Dans le même rayon »), on remplace la fiche au lieu d'empiler l'historique.
    if ($("fiche").contains(o)) { openFiche(o.dataset.outil, false); return replaceHash(); }
    lastFocus = o;
    return openFiche(o.dataset.outil);
  }
  const nv = e.target.closest("[data-vue]");
  if (nv) {
    state.vue = nv.dataset.vue; state.rayon = ""; state.theme = ""; state.partage = [];
    pushHash(); render();
    $("list").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    return focusList();
  }
  const r = e.target.closest("[data-rayon]");
  if (r) {
    state.rayon = state.rayon === r.dataset.rayon && r.classList.contains("dos") ? "" : r.dataset.rayon;
    state.theme = ""; state.vue = "";
    pushHash(); render();
    $("list").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    return focusList();
  }
  const t = e.target.closest("[data-theme]");
  if (t) {
    state.theme = t.dataset.theme; replaceHash(); render();
    return $("list").querySelector(`[data-theme="${CSS.escape(state.theme)}"]`)?.focus();
  }
  const c = e.target.closest("[data-chip]");
  if (c) {
    const id = c.dataset.chip;
    state.tarifs.has(id) ? state.tarifs.delete(id) : state.tarifs.add(id);
    replaceHash(); render();
    return $("chips").querySelector(`[data-chip="${CSS.escape(id)}"]`).focus();
  }
  if (e.target.closest("[data-home]") || e.target.closest("#home")) {
    e.preventDefault(); state.rayon = ""; state.theme = ""; state.vue = ""; state.q = ""; state.tarifs.clear();
    $("q").value = ""; $("source").value = "";
    pushHash(); render();
    return focusList();
  }
  if (e.target.closest("[data-partout]")) {
    state.rayon = ""; state.theme = ""; state.vue = "";
    pushHash(); render();
    return focusList();
  }
  if (e.target.closest("[data-clear]")) {
    state.q = ""; state.tarifs.clear(); $("q").value = ""; $("source").value = "";
    replaceHash(); render();
    return $("q").focus();
  }
  if (e.target.closest("[data-close]") || e.target.id === "veil") return closeFiche();
  const s = e.target.closest("[data-step]");
  if (s) return step(Number(s.dataset.step));
  const pb = e.target.closest("[data-pile]");
  if (pb) {
    const slug = pb.dataset.pile;
    pile = inPile(slug) ? pile.filter((s) => s !== slug) : [...pile, slug];
    savePile();
    pb.setAttribute("aria-pressed", inPile(slug));
    pb.textContent = inPile(slug) ? "Retirer de ma pile" : "Mettre de côté";
    updateShelf();
    if (state.vue === "pile" && !state.partage.length) viewPile();
    return;
  }
  if (e.target.closest("[data-pile-tout]")) {
    pile = [...new Set([...pile, ...state.partage])]; savePile();
    state.partage = []; pushHash(); render();
    return focusList();
  }
  const md = e.target.closest("[data-pile-md]");
  if (md) return navigator.clipboard?.writeText(pileMarkdown()).then(() => { md.textContent = "Markdown copié"; });
  const cp = e.target.closest("[data-copy]");
  if (cp) navigator.clipboard?.writeText(cp.dataset.copy).then(() => { cp.textContent = "Lien copié"; });
  if (e.target.id === "haut") window.scrollTo({ top: 0 });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && $("fiche").hidden && !e.target.closest("input, select, textarea")) { e.preventDefault(); return $("q").focus(); }
  if ($("fiche").hidden) return;
  if (e.key === "Escape") closeFiche();
  if (e.target.closest("input, select, textarea")) return;
  if (e.key === "ArrowRight") step(1);
  if (e.key === "ArrowLeft") step(-1);
});
window.addEventListener("popstate", () => {
  const was = state.outil;
  readHash(); render();
  if (state.outil) return state.avec ? openCompare(state.outil, state.avec, false) : openFiche(state.outil, false);
  fichePoussee = false;
  if (was && !$("fiche").hidden) { state.outil = was; closeFiche(false); }
});
document.addEventListener("change", (e) => {
  const sel = e.target.closest("[data-compare]");
  // Remplace l'entrée d'historique : « Fermer » referme tout, comme depuis une fiche.
  if (sel && sel.value) { openCompare(sel.dataset.compare, sel.value, false); replaceHash(); }
});
// La frappe s'affiche tout de suite ; la liste se recalcule quand on marque une pause (sinon chaque lettre reconstruit 800+ lignes).
let qTimer;
$("q").addEventListener("input", () => {
  clearTimeout(qTimer);
  qTimer = setTimeout(applyQ, 150);
});
function applyQ() { clearTimeout(qTimer); if (state.q === $("q").value.trim()) return; state.q = $("q").value.trim(); replaceHash(); render(); }
$("q").addEventListener("keydown", (e) => { if (e.key === "Enter") applyQ(); });
for (const id of ["source", "tri", "ecartes"]) $(id).addEventListener("input", render);
new ResizeObserver(sizeSpines).observe($("shelf"));
// Le rail apparaît quand l'étagère sort de l'écran, pour changer de rayon sans remonter.
// Le bouton « Revenir en haut » suit la même règle : il apparaît dès que l'étagère n'est plus visible.
new IntersectionObserver(([e]) => { $("rail").hidden = e.isIntersecting || !$("rail").childElementCount; $("haut").hidden = e.isIntersecting; }).observe($("shelf"));

// ---------- Chargement ----------
const getJSON = (u, then) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok ? (then?.(r), r.json()) : Promise.reject(new Error(u))));
// Date de mise à jour : celle du dernier déploiement, donnée par l'en-tête Last-Modified du catalogue.
const majDe = (r) => {
  const d = new Date(r.headers.get("Last-Modified") || "");
  if (!isNaN(d)) $("maj").textContent = `Mis à jour le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}`;
};
Promise.all([getJSON("data/outils.json", majDe), getJSON("data/rayons.json"), getJSON("data/medias.json").catch(() => ({})), getJSON("data/alias.json").catch(() => ({})), getJSON("data/alias-themes.json").catch(() => ({}))])
  .then(([data, rs, md, al, at]) => {
    rayons = rs; medias = md; alias = al; aliasThemes = at;
    for (const r of rayons) for (const t of r.themes) rayonOf[t] = r;
    // Une fiche au thème inconnu est mise de côté (et signalée) plutôt que de faire tomber tout le catalogue.
    data = data.filter((it) => rayonOf[it.theme] || console.warn(`Fiche ignorée, thème inconnu : ${it.slug} (${it.theme})`));
    items = data.map((it) => ({ ...it, coeur: !!it.coeur, _nom: norm(it.nom).trim(), _tags: norm((it.tags || []).join(" ")), _acc: norm(it.accroche), _hay: norm([it.nom, it.accroche, it.description, it.offre, it.theme, it.licence, ...(it.usage || []), ...(it.tags || [])].join(" ")) }));
    for (const it of items) bySlug[it.slug] = it;
    for (const it of items) if (it.famille && bySlug[it.famille]) (enfants[it.famille] ||= []).push(it);
    maxLot = Math.max(1, ...items.map((it) => it.lot || 1));
    readHash();
    render();
    if (state.outil) state.avec ? openCompare(state.outil, state.avec, false) : openFiche(state.outil, false);
    else if (state.rayon || state.vue || filtersActive()) $("list").scrollIntoView();
  })
  .catch(() => {
    $("list").innerHTML = `<div class="empty"><p>Le catalogue n'a pas pu se charger. Vérifiez votre connexion, puis rechargez la page.</p>
      <button class="link-btn" type="button" onclick="location.reload()">Recharger</button></div>`;
  });
