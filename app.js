// AI library : 8 rayons, sélection de coups de cœur, recherche et fiche outil.
// Données : data/outils.json, data/rayons.json, data/medias.json (images, logos, état des liens).
const $ = (id) => document.getElementById(id);
const reserve = window.meubleReserve; // Présent uniquement dans reserve.html
const REPO = "https://github.com/Oradixx/AI-library";
// ---------- Langue ----------
// ?lang=fr|en gagne, puis le choix gardé (localStorage « lang »), puis la langue du navigateur. Jamais dans le hash : un lien partagé n'impose rien.
// Le français reste l'identifiant partout (rayons, thèmes, tarifs, URL, classes CSS) : on ne traduit qu'à l'affichage (UI, lab, tr).
const LANG_PARAM = new URLSearchParams(location.search).get("lang");
const LANG = (() => {
  if (LANG_PARAM === "fr" || LANG_PARAM === "en") return LANG_PARAM;
  try { const v = localStorage.getItem("lang"); if (v === "fr" || v === "en") return v; } catch { /* stockage bloqué */ }
  return /^fr/i.test(navigator.language || "fr") ? "fr" : "en";
})();
document.documentElement.lang = LANG;
const joinList = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} ${t("et")} ${l.at(-1)}` : l[0] || "");
// Intégrations pour agents (skill, serveur MCP, plugin) qu'un outil fournit en plus de son produit principal.
const integ = (it) => (it.integrations || []).filter((k) => ["skill", "mcp", "plugin"].includes(k));
function integMark(it) {
  const keys = integ(it);
  return keys.length ? ` <span class="integ-mark" title="${t("integTitre")}">${keys.map((k) => t("integCourt")[k]).join(" · ")}</span>` : "";
}
const UI = {
  fr: {
    examples: ["Créer une vidéo", "Coder en local", "Transcrire un audio"], try: "Essayez",
    curation: "Choisis à la main", random: "Tirage au hasard", inferred: "Déduit de la recherche",
    copyCompare: "Copier le lien du comparatif", second: "Choisir un second outil", annuler: "Annuler",
    chosen: "Sélectionné", incompatible: "Autre catégorie", compareCost: "Coût et conditions",
    outil: ["outil", "outils"], resultat: ["résultat", "résultats"], fiche: ["fiche", "fiches"], nouveaute: ["nouveauté", "nouveautés"],
    declinaison: ["déclinaison", "déclinaisons"], chapitre: ["chapitre", "chapitres"],
    et: "et", tarifs: {}, chips: { Gratuit: "Gratuit", Étudiant: "Étudiant", "Open source": "Open source", Crédits: "Crédits ou essai", Freemium: "Freemium", Payant: "Payant" },
    echeance: (d) => `La date limite du ${d} est passée.`,
    ecarte: "Écarté", annuaireMark: "Annuaire", annuaireTitre: "Liste ou annuaire qui renvoie vers d'autres outils", integ: { skill: "Skill", mcp: "Serveur MCP", plugin: "Plugin" }, integCourt: { skill: "Skill", mcp: "MCP", plugin: "Plugin" }, integTitre: "Se branche à votre agent IA (Claude Code, Codex, Cursor…)", coeurMark: "Coup de cœur", coeurs: "Coups de cœur", nouveautes: "Nouveautés", pile: "Ma pile", proposer: "Proposer un outil",
    proposerAria: "Proposer un outil (ouvre GitHub dans un nouvel onglet)",
    agentsLien: "Agents IA", agentsAria: "Agents IA : télécharger la skill bibliothécaire search-ai-library et llms.txt",
    livreAria: "Tirer le livre penché du logo", livreTitre: "Tirez-moi vers le bas", livreOuvert: "Remettre le livre en place",
    serrureAria: "Serrure de La Réserve : activer pour l'ouvrir", serrureDecouverte: "Une serrure est apparue : glissez la clé dessus, ou touchez la serrure.",
    indiceCle: "Il manque une serrure… Un livre dépasse.", cleArmee: "Clé prête : touchez la serrure.", ouverture: "La Réserve s'ouvre…", raccourcis: "Raccourcis", selection: "Sélection",
    dosAria: (nom, n) => `${nom}, ${n} outils`, declinaisonsN: (n) => `+ ${n} ${n > 1 ? "déclinaisons" : "déclinaison"}`,
    aSuivre: "Dans un autre rayon", decouvrir: "À découvrir", ancien: "Tirage précédent", shuffle: "Mélanger", catalogue: "Bibliothèque", tous: "Tous les rayons", explorer: "Explorer", ouCoeurs: " parmi les coups de cœur",
    voirTous: (n) => `Voir les ${n} outils`, dansBib: (n) => `${n} ${n > 1 ? "outils" : "outil"} dans la bibliothèque.`,
    aucun: (ou, quoi) => `Aucun outil ne correspond${ou}${quoi}.`, ouRayon: " dans ce rayon", ouNouv: " parmi les nouveautés",
    quoiQ: (q) => ` à la recherche « ${q} »`, quoiF: (n, l) => ` avec ${n > 1 ? "les filtres" : "le filtre"} ${l}`,
    partout: (n) => `Chercher partout (${n})`, effacer: "Retirer les filtres", chapitres: "Chapitres",
    resultats: "Résultats", sommaire: "Sommaire", tout: "Tout", ouvrir: "Ouvrir le chapitre", ouvrirN: (n) => `Ouvrir le chapitre (${n})`,
    retourSel: "Revenir à la sélection", dansRayon: (n, r) => `${n} dans ${r}`, enChap: (n, r, k) => `${n} dans ${r}, en ${k}`,
    meilleurs: "Meilleurs résultats", pileP: "Pile partagée", pileTxtP: "Une sélection envoyée par quelqu'un. Votre propre pile n'est pas modifiée.",
    pileTxt: "Les fiches mises de côté avec « Mettre de côté ». Elles restent dans ce navigateur.", pileTout: (n) => `Tout ajouter à ma pile (${n})`,
    pileLien: "Copier le lien de toute la pile", pileMd: "Copier toute la pile en Markdown", mdCopie: "Markdown copié", lienCopie: "Lien copié",
    triPile: "Ordre d’ajout", triPert: "Recommandés d'abord", pileCompte: (n, total) => `${plural(n, "fiche")} sur ${total}`,
    pileAucun: "Aucune fiche de cette pile ne correspond aux filtres.", pileEffacer: "Effacer les filtres", pileVideP: "Cette pile partagée ne contient aucune fiche disponible.",
    pileVide: "Votre pile est vide. Ouvrez une fiche et choisissez « Mettre de côté » pour la retrouver ici.", nouvTxt: "Les derniers outils et lectures ajoutés au catalogue.",
    mettre: "Mettre de côté", retirer: "Retirer de ma pile", maj: (d) => `Mis à jour le ${d}`, publie: (d) => ` · publié sur X le ${d}`,
    verifie: (d) => `Lien vérifié le ${d}. `, ouvrirGh: "Ouvrir le dépôt GitHub", ouvrirHf: "Ouvrir sur Hugging Face", lireArt: "Lire l'article", postX: "Voir le post X",
    ouvrirHote: (h) => `Ouvrir ${h}`, web: "Chercher sur le web", lien404: (s) => `Ce lien répondait ${s} lors de la dernière vérification : l'outil a peut-être changé d'adresse.`,
    corrTitre: (nom) => `Correction : ${nom}`, onglet: " (nouvel onglet)", prec: "Précédent", suiv: "Suivant", precAria: "Outil précédent", suivAria: "Outil suivant",
    fermer: "Fermer", fermerFiche: "Fermer la fiche", partieDe: "Fait partie de", copierFiche: "Copier le lien", sert: "À quoi ça sert",
    usage: "Cas d'usage", offre: "Offre et points d'attention", decl: "Offres, extensions et déclinaisons", famille: "Dans la même famille",
    comparer: "Comparer", comparerAvec: "Comparer avec", choisir: "Choisir un outil…", gratuits: "Alternatives gratuites", conditions: "Alternatives sous conditions", memeRayon: "Dans le même rayon",
    foot: "Cas d'usage rédigés avec une IA, à vérifier.", signaler: "Signaler une erreur", signalerSr: " (ouvre GitHub dans un nouvel onglet)",
    retourFiche: "Retour à la fiche", changer: "Changer", ouComp: (a, b) => `${a} ou ${b}`, enBref: "En bref", tarif: "Tarif", licence: "Licence", motsCles: "Mots-clés", acces: "Accès",
    footComp: "Les mots-clés en commun sont soulignés. Cas d'usage rédigés avec une IA, à vérifier.",
    erreur: "Le catalogue n'a pas pu se charger. Vérifiez votre connexion, puis rechargez la page.", recharger: "Recharger",
  },
  en: {
    entrer: "Open La Réserve", sortir: "Back to the library", phReserve: "Search for a tool",
    examples: ["Create a video", "Code locally", "Transcribe audio"], try: "Try",
    curation: "Hand-picked", random: "Random draw", inferred: "From your search",
    copyCompare: "Copy comparison link", second: "Pick a second tool", annuler: "Cancel",
    chosen: "Selected", incompatible: "Different category", compareCost: "Cost and terms",
    outil: ["tool", "tools"], resultat: ["result", "results"], fiche: ["entry", "entries"], nouveaute: ["new tool", "new tools"],
    declinaison: ["variant", "variants"], chapitre: ["chapter", "chapters"],
    et: "and", tarifs: { Gratuit: "Free", Payant: "Paid", Crédits: "Credits", Étudiant: "Student", Essai: "Trial", "Tarif à vérifier": "Check pricing", "Offre à revérifier": "Check offer availability" },
    chips: { Gratuit: "Free", Étudiant: "Student", "Open source": "Open source", Crédits: "Credits or trial", Freemium: "Freemium", Payant: "Paid" },
    echeance: (d) => `The deadline was ${d}.`,
    ecarte: "Set aside", annuaireMark: "Directory", annuaireTitre: "List or directory that points to other tools", integ: { skill: "Skill", mcp: "MCP server", plugin: "Plugin" }, integCourt: { skill: "Skill", mcp: "MCP", plugin: "Plugin" }, integTitre: "Plugs into your AI agent (Claude Code, Codex, Cursor…)", coeurMark: "Top pick", coeurs: "Top picks", nouveautes: "What's new", pile: "My stack", proposer: "Suggest a tool",
    proposerAria: "Suggest a tool (opens GitHub in a new tab)",
    agentsLien: "AI agents", agentsAria: "AI agents: download the search-ai-library librarian skill and llms.txt",
    livreAria: "Pull the tilted book of the logo", livreTitre: "Pull me down", livreOuvert: "Put the book back",
    serrureAria: "La Réserve keyhole: activate to open it", serrureDecouverte: "A keyhole appeared: drag the key onto it, or tap the keyhole.",
    indiceCle: "Missing a keyhole… A book is sticking out.", cleArmee: "Key ready: tap the keyhole.", ouverture: "La Réserve is opening…", raccourcis: "Shortcuts", selection: "Featured",
    dosAria: (nom, n) => `${nom}, ${plural(n, "outil")}`, declinaisonsN: (n) => `+ ${plural(n, "declinaison")}`,
    aSuivre: "On another shelf", decouvrir: "Discover", ancien: "Previous draw", shuffle: "Shuffle", catalogue: "Library", tous: "All shelves", explorer: "Explore", ouCoeurs: " among top picks",
    voirTous: (n) => `See all ${plural(n, "outil")}`, dansBib: (n) => `${plural(n, "outil")} in the library.`,
    aucun: (ou, quoi) => `No tool matches${ou}${quoi}.`, ouRayon: " in this shelf", ouNouv: " among the new tools",
    quoiQ: (q) => ` for “${q}”`, quoiF: (n, l) => ` with the ${l} ${n > 1 ? "filters" : "filter"}`,
    partout: (n) => `Search everywhere (${n})`, effacer: "Clear filters", chapitres: "Chapters",
    resultats: "Results", sommaire: "Contents", tout: "All", ouvrir: "Open chapter", ouvrirN: (n) => `Open chapter (${n})`,
    retourSel: "Back to the selection", dansRayon: (n, r) => `${n} in ${r}`, enChap: (n, r, k) => `${n} in ${r}, in ${k}`,
    meilleurs: "Best matches", pileP: "Shared stack", pileTxtP: "A selection sent by someone. Your own stack is not changed.",
    pileTxt: "The entries you saved with “Save for later”. They stay in this browser.", pileTout: (n) => `Add all to my stack (${n})`,
    pileLien: "Copy link to entire stack", pileMd: "Copy entire stack as Markdown", mdCopie: "Markdown copied", lienCopie: "Link copied",
    triPile: "Order added", pileCompte: (n, total) => `${n} of ${plural(total, "fiche")}`,
    pileAucun: "No entries in this stack match your filters.", pileEffacer: "Clear filters", pileVideP: "No entries in this shared stack are available.",
    pileVide: "Your stack is empty. Open an entry and choose “Save for later” to find it here.", nouvTxt: "The latest tools and readings added to the catalogue.",
    mettre: "Save for later", retirer: "Remove from my stack", maj: (d) => `Updated ${d}`, publie: (d) => ` · published on X on ${d}`,
    verifie: (d) => `Link checked on ${d}. `, ouvrirGh: "Open the GitHub repository", ouvrirHf: "Open on Hugging Face", lireArt: "Read the article", postX: "View the X post",
    ouvrirHote: (h) => `Open ${h}`, web: "Search the web", lien404: (s) => `This link returned ${s} at the last check: the tool may have moved.`,
    corrTitre: (nom) => `Correction: ${nom}`, onglet: " (new tab)", prec: "Previous", suiv: "Next", precAria: "Previous tool", suivAria: "Next tool",
    fermer: "Close", fermerFiche: "Close the entry", partieDe: "Part of", copierFiche: "Copy link", sert: "What it's for",
    usage: "Use cases", offre: "Offer and things to watch", decl: "Plans, extensions and variants", famille: "In the same family",
    comparer: "Compare", comparerAvec: "Compare with", choisir: "Pick a tool…", gratuits: "Free alternatives", conditions: "Conditional alternatives", memeRayon: "On the same shelf",
    foot: "Use cases written with an AI, to be checked.", signaler: "Report an error", signalerSr: " (opens GitHub in a new tab)",
    retourFiche: "Back to the entry", changer: "Change", ouComp: (a, b) => `${a} vs ${b}`, enBref: "At a glance", tarif: "Price", licence: "License", motsCles: "Keywords", acces: "Access",
    footComp: "Shared keywords are underlined. Use cases written with an AI, to be checked.",
    erreur: "The catalogue could not be loaded. Check your connection, then reload the page.", recharger: "Reload",
    // Textes statiques d'index.html (data-i18n, data-i18n-attr), remplacés au chargement.
    titre: "AI library — tools, APIs, agents and skills",
    desc: "Sortable library of tech, design and AI-agent tools, APIs and hosting, with free and student offers.",
    ogDesc: "Tools, APIs, hosting, agents, skills and readings, shelved in 8 sections, with free and student offers.",
    ogAlt: "The AI library bookshelf: eight shelves of AI tools arranged like books",
    llms: "Version for AI agents", evite: "Skip to search", rail: "Quick access to shelves", agents: "Browse with an agent", code: "Source code", langue: "Language",
    shelf: "Shelves and shortcuts", outils: "Search and filters", chercher: "Search", ph: "What do you want to do?", prix: "Price", plus: "Filters & sort",
    provenance: "Source", toutes: "All", srcDocs: "Notes and documents", srcX: "Spotted on X", srcVeille: "Trend watch", srcRecherche: "Search for the essentials",
    tri: "Sort", triPert: "Recommended first", triNom: "By name", ecartes: "Show set-aside tools", haut: "Back to top",
    pied: "Quotas and free offers change often: check the official site before counting on them. The use cases were written with an AI from the notes and still need checking.",
  },
};
// Plusieurs formes selon le nombre : en français 0 et 1 au singulier, en anglais seulement 1.
const tt = (k, ...a) => t(k, ...a); // « t » désigne un thème dans certains rappels : tt reste la traduction
const t = (k, ...a) => { const v = UI[LANG][k] ?? UI.fr[k]; return typeof v === "function" ? v(...a) : v; };
const plural = (n, k) => { const [un, plus] = t(k); return `${n} ${(LANG === "fr" ? n > 1 : n !== 1) ? plus : un}`; };
// Traductions des données (data/en.json, chargé en anglais seulement) : toute valeur absente retombe sur le français.
let T = { rayons: {}, themes: {}, tags: {}, outils: {} };
const lab = {
  rayon: (s) => T.rayons[s] || s,
  theme: (s) => T.themes[s] || s,
  tag: (s) => T.tags[s] || s,
  tarif: (s) => UI[LANG].tarifs[s] || s,
};
const tr = (it, f) => { if (f === "offre" && !it.offre) return ""; const v = (T.outils[it.slug] || {})[f]; return v && (!Array.isArray(v) || v.length) ? v : it[f]; };
const trLiens = (it) => (it.liens || []).map((l, i) => ({ ...l, label: (T.outils[it.slug]?.liens || [])[i] || l.label }));
// Page statique en anglais : titres, méta, libellés (data-i18n = texte, data-i18n-attr = « attribut:clé, … »).
function applyStatic() {
  document.title = t("titre");
  const meta = (sel, v) => document.querySelector(sel)?.setAttribute("content", v);
  meta('meta[name="description"]', t("desc"));
  meta('meta[property="og:description"]', t("ogDesc"));
  meta('meta[property="og:image:alt"]', t("ogAlt"));
  meta('meta[property="og:locale"]', "en_US");
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-attr]").forEach((el) => el.dataset.i18nAttr.split(",").forEach((p) => { const [a, k] = p.split(":"); el.setAttribute(a.trim(), t(k.trim())); }));
}
if (LANG === "en") applyStatic();
if (reserve) document.title = "La Réserve — AI library";
document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === LANG));
const CHIPS = [
  { id: "Gratuit", match: ["Gratuit"] },
  { id: "Étudiant", match: ["Étudiant"] },
  { id: "Open source", match: ["Open source"] },
  { id: "Crédits", match: ["Crédits", "Essai"] },
  { id: "Freemium", match: ["Freemium"] },
  { id: "Payant", match: ["Payant"] },
];
const RANK = { "À tester": 0, "À lire": 1, "": 2, "Noté": 2, "Écarté": 9 };

let alias = {}; // anciens slugs de fiches fusionnées → fiche gardée (data/alias.json)
let aliasThemes = {}; // anciens noms de chapitres → nouveau chapitre, "" = sommaire du rayon (data/alias-themes.json)
let items = [], rayons = [], medias = {}, bySlug = {}, rayonOf = {}, maxLot = 1;
const state = { rayon: "", theme: "", q: "", tarifs: new Set(), outil: "", vue: "", avec: "", partage: [] };
// « Ma pile » : les fiches mises de côté, gardées dans ce navigateur seulement (rien n'est envoyé).
const PILE_KEY = "ai-library-pile";
const readPile = () => { try { const v = JSON.parse(localStorage.getItem(PILE_KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };
let pile = readPile();
const savePile = () => { try { localStorage.setItem(PILE_KEY, JSON.stringify(pile)); } catch { /* navigation privée : la pile vit le temps de la page */ } };
const inPile = (slug) => pile.includes(slug);
const viewingMyPile = () => state.vue === "pile" && !state.partage.length;
// Garder chaque fiche une seule fois à sa première position, y compris après une fusion.
const pileSlugs = (slugs) => [...new Set(slugs.map((s) => alias[s] || s).filter((s) => Object.hasOwn(bySlug, s)))];
let lastList = [];
let lastFocus = null;
let pouce = null;
let fichePoussee = false;

// Accents retirés, tirets, points et barres lus comme des espaces : « claude-code » = « claude code ».
const norm = (s) => (s || "").toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[-_./]+/g, " ");
const esc = (s) => (s || "").toString().replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (/^https?:\/\//.test(u || "") ? u : "");
const chipLabel = (c) => t("chips")[c.id];
const colorOf = (it) => reserve ? rayonOf[it.theme].couleur : papiers[rayons.indexOf(rayonOf[it.theme])] || "#efefe7";
const rayonName = (it) => (rayonOf[it.theme] || {}).nom;
const isSkill = (it) => rayonName(it) === "Skills" && !it.article && !it.nom.startsWith("Article");

// ---------- État dans l'URL ----------
function readHash({ restoreFilters = false } = {}) {
  const p = new URLSearchParams(location.hash.slice(1));
  state.rayon = p.get("rayon") || "";
  state.theme = p.get("theme") || "";
  if (!rayons.some((r) => r.nom === state.rayon)) state.rayon = "";
  if (Object.hasOwn(aliasThemes, state.theme)) state.theme = aliasThemes[state.theme];
  // Un vieux lien vers un chapitre déplacé dans un autre rayon suit le chapitre.
  if (state.theme && state.theme !== "*" && rayonOf[state.theme] && state.rayon !== rayonOf[state.theme].nom) state.rayon = rayonOf[state.theme].nom;
  state.tarifs = new Set((p.get("tarif") || "").split(",").filter(Boolean));
  state.free = "";
  setQuery(p.get("q") || "", p.has("sansPrix"));
  state.outil = alias[p.get("outil")] || p.get("outil") || "";
  state.avec = state.outil ? alias[p.get("avec")] || p.get("avec") || "" : "";
  state.vue = p.get("vue") || "";
  // Pile partagée : #pile=a,b,c ouvre la liste de quelqu'un d'autre, sans toucher à la sienne.
  state.partage = (p.get("pile") || "").split(",").filter(Boolean).map((s) => alias[s] || s);
  if (state.partage.length) state.vue = "pile";
  if (state.vue === "pile") state.rayon = state.theme = "";
  $("q").value = state.q;
  if (restoreFilters) {
    $("source").value = p.get("source") || "";
    if ($("source").selectedIndex < 0) $("source").value = "";
    $("tri").value = p.get("tri") === "nom" ? "nom" : "pertinence";
    $("ecartes").checked = p.has("ecartes");
  }
}
function hashFor(over = {}) {
  const s = { ...state, ...over };
  const p = new URLSearchParams();
  if (s.rayon) p.set("rayon", s.rayon);
  if (s.theme) p.set("theme", s.theme);
  if (s.q) p.set("q", s.q);
  const manual = [...s.tarifs].filter((id) => id !== "Gratuit" || s.free !== "auto");
  if (manual.length) p.set("tarif", manual.join(","));
  if ($("source").value) p.set("source", $("source").value);
  if ($("tri").value === "nom") p.set("tri", "nom");
  if ($("ecartes").checked) p.set("ecartes", "1");
  if (s.free === "ignored") p.set("sansPrix", "1");
  if (s.vue === "pile" && s.partage.length) p.set("pile", s.partage.join(","));
  else if (s.vue) p.set("vue", s.vue);
  if (s.outil) p.set("outil", s.outil);
  if (s.outil && s.avec) p.set("avec", s.avec);
  const h = p.toString();
  return h ? "#" + h : location.pathname + location.search;
}
// Même ordre et mêmes filtres que hashFor, y compris pour la pile partagée.
function hashOutil(slug) {
  if (!renderCache || !/^[a-z0-9-]+$/.test(slug)) return hashFor({ outil: slug, avec: "" });
  if (!renderCache.prefix) {
    const base = hashFor({ outil: "", avec: "" });
    renderCache.prefix = (base.startsWith("#") ? base + "&" : "#") + "outil=";
  }
  return renderCache.prefix + slug;
}
const replaceHash = () => history.replaceState(null, "", hashFor());
// Changer de rayon ou de vue crée une entrée : le bouton Retour revient à la vue précédente.
const pushHash = () => history.pushState(null, "", hashFor());

// ---------- Filtres ----------
// Le champ reste intact. Le tarif reconnu peut être retiré sans réécrire la requête.
// Les noms comme « Free-LLM » restent recherchables tels quels.
let terms = [], queryName = "", starts = [];
function setQuery(q, ignored = state.free === "ignored") {
  if (state.free === "auto") state.tarifs.delete("Gratuit");
  state.q = q;
  state.free = "";
  queryName = norm(q).trim();
  const words = queryName.replace(/[’',?!:]/g, " ").split(/\s+/).filter(Boolean);
  const free = /^(gratuite?s?|free)$/;
  const hasFree = words.some((w) => free.test(w));
  const named = hasFree && items.some((it) => it._nom.includes(queryName));
  if (!named && hasFree) {
    if (state.tarifs.has("Gratuit")) state.free = "manual";
    else if (ignored) state.free = "ignored";
    else {
      state.free = "auto";
      state.tarifs.add("Gratuit");
    }
  }
  const rest = named || (state.free === "ignored" && words.length === 1) ? words : words.filter((w) => !free.test(w));
  const significant = rest.filter((w) => !/^(je|j|l|veux|voudrais|cherche|pour|un|une|des|du|le|la|les|de|en|sur|mon|ma|to|a|an|the|my|for|i|want|with)$/.test(w));
  const intent = significant.filter((w) => !/^(outil|outils|logiciel|app|tool|tools|software)$/.test(w));
  terms = (intent.length || rest.length < words.length ? intent : significant.length ? significant : rest)
    .map((w) => w === "locally" ? "local" : w === "coder" ? "code" : /^(creer|generer|resumer)$/.test(w) ? w.slice(0, -1) : w);
  // Les mots courts ne comptent qu’en début de mot (« ia » ne trouve pas « via »).
  starts = terms.map((w) => w.length > 2 ? null : new RegExp(`(^|[^a-z0-9])${w.replace(/[^a-z0-9]/g, "\\$&")}`));
}
const hit = (hay, i) => starts[i] ? starts[i].test(hay) : hay.includes(terms[i]);
const matchesQuery = (text) => terms.every((_, i) => hit(text, i));
// Favoriser un usage complet plutôt que des mots dispersés dans plusieurs sections.
const matchingUsage = (it) => terms.length > 1 && tr(it, "usage")?.find((u) => matchesQuery(norm(u)));
function score(it, nomSeul = false) {
  const q = queryName;
  if (!q) return 0;
  // _nom : le nom dans chaque langue chargée ; le meilleur des deux compte.
  const parNom = (n) => {
    let s = n === q ? 1000 : n.startsWith(q) ? 500 : 0;
    for (const w of terms) {
      if (n.startsWith(w) || n.includes(" " + w)) s += 120;
      else if (n.includes(w)) s += 60;
    }
    return s;
  };
  let s = Math.max(...it._nom.map(parNom));
  if (nomSeul) return s;
  if (terms.length > 1 && (matchesQuery(it._acc) || matchingUsage(it))) s += 58;
  for (let i = 0; i < terms.length; i++) {
    if (it._tags.includes(terms[i])) s += 30;
    if (hit(it._acc, i)) s += 15;
    if (hit(it._usage, i)) s += 12;
  }
  return s;
}
// Seule la recherche commune aux compteurs et à la liste est mémorisée, par
// collection et pour un rendu. Chaque appel rend sa propre liste (tri en place).
let renderCache = null;
function filtered(ignoreRayon = false, ignoreTarifs = false, pool = items, partout = false) {
  let base = renderCache?.matches.get(pool);
  if (!base) {
    const source = $("source").value, showOut = state.vue === "pile" || $("ecartes").checked;
    base = pool.filter((it) => (showOut || it.statut !== "Écarté") &&
      (!source || (it.source || "").includes(source)) && matchesQuery(it._hay));
    renderCache?.matches.set(pool, base);
  }
  const rayon = !ignoreRayon && state.rayon, theme = !ignoreRayon && chap();
  const coeurs = !partout && state.vue === "coeurs";
  const wanted = ignoreTarifs ? [] : CHIPS.filter((c) => state.tarifs.has(c.id)).flatMap((c) => c.match);
  if (!rayon && !theme && !coeurs && !wanted.length) return base.slice();
  return base.filter((it) => (!rayon || rayonName(it) === rayon) && (!theme || it.theme === theme) &&
    (!coeurs || it.coeur) && (!wanted.length || it.tarif?.some((t) => wanted.includes(t))));
}
const COLL = new Intl.Collator(LANG);
function sorted(list) {
  const byName = (a, b) => COLL.compare(tr(a, "nom"), tr(b, "nom"));
  if ($("tri").value === "nom") return list.sort(byName);
  if (state.q) {
    const sc = new Map(list.map((it) => [it, score(it)]));
    return list.sort((a, b) => sc.get(b) - sc.get(a) || (!!a.annuaire - !!b.annuaire) || (b.coeur - a.coeur) || ((RANK[a.statut] ?? 2) - (RANK[b.statut] ?? 2)) || byName(a, b));
  }
  return list.sort((a, b) => (!!a.annuaire - !!b.annuaire) || (b.coeur - a.coeur) || ((RANK[a.statut] ?? 2) - (RANK[b.statut] ?? 2)) || byName(a, b));
}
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
function grouper(list, memeTheme = false, recherche = state.q) {
  const present = new Map(list.map((it) => [it.slug, it]));
  return list.filter((it) => {
    const p = it.famille && present.get(it.famille);
    if (!p || (memeTheme && p.theme !== it.theme)) return true;
    return !!recherche && score(it, true) > score(p, true); // le nom seul départage : « copilot » garde la famille groupée
  });
}

// ---------- Rendu des petits éléments ----------
function logo(it, thumb = "") {
  const letter = esc((tr(it, "nom").match(/[A-Za-z0-9À-ÿ]/) || ["?"])[0].toUpperCase());
  const mono = `<span class="mono" style="background:${colorOf(it)}" aria-hidden="true">${letter}</span>`;
  const src = thumb || (!isSkill(it) && medias[it.slug]?.logo);
  if (!src) return mono;
  return `<img class="${thumb ? "thumb" : "logo"}" src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-f='${mono.replace(/'/g, "&#39;")}'>`;
}
// En capture : load et error ne remontent pas. Un pixel de suivi ou une
// miniature inutilisable doit garder le même monogramme qu'une URL cassée.
function checkImage({ target: img, type }) {
  if (!img.matches?.("img[data-f]")) return;
  const min = img.classList.contains("thumb") ? 16 : 8;
  // Un SVG avec seulement un viewBox peut se charger sans taille intrinsèque.
  const tiny = [img.naturalWidth, img.naturalHeight].some((n) => n > 0 && n < min);
  if (type === "error" || tiny) img.outerHTML = img.dataset.f;
  else img.classList.add("ok");
}
document.addEventListener("load", checkImage, true);
document.addEventListener("error", checkImage, true);
// Le statut personnel reste en coulisse : seul « Écarté » se montre, quand on affiche les écartés.
// « Open source » décrit la licence, jamais le prix. Conserver toutes les conditions, même en groupe.
function pills(it, licence = true) {
  const tarifs = (it.tarif || []).filter((t) => t !== "Open source");
  if (!tarifs.length) tarifs.push(it.offreEchue ? "Offre à revérifier" : "Tarif à vérifier");
  if (licence && it.tarif?.includes("Open source")) tarifs.push("Open source");
  const out = tarifs.map((t) => `<span class="pill t-${esc(t.replace(/\s/g, "-"))}">${esc(lab.tarif(t))}</span>`);
  if (it.statut === "Écarté") out.push(`<span class="pill s-Écarté">${tt("ecarte")}</span>`);
  return out.join("");
}
// Images : jamais pour les skills (sauf coups de cœur) ; bannière d'abord pour les articles et lectures.
function coverUrl(it) {
  if (it.offreEchue) return "";
  if (isSkill(it) && !it.coeur) return "";
  const site = (medias[it.slug] || {}).image || "";
  return it.article || rayonName(it) === "Lire et apprendre" ? it.image_post || site : site || it.image_post || "";
}
const accroche = (it) => tr(it, "accroche") || tr(it, "description") || "";
// « À quoi ça sert » ne s'affiche que s'il apprend quelque chose de plus que l'accroche.
const utileDesc = (it) => { const d = tr(it, "description") || ""; return d.length >= 80 && !norm(tr(it, "accroche")).includes(norm(d).replace(/[.\s]+$/, "")); };
// Date d'un article ou d'une lecture publiés sur X : l'identifiant du post (Snowflake) contient l'instant de publication.
function xDate(it) {
  if (!it.article && rayonName(it) !== "Lire et apprendre") return null;
  const m = [it.post, it.url].map((u) => /\/\/(?:www\.)?(?:x|twitter)\.com\/[^/]+\/status\/(\d{15,})/.exec(u || "")).find(Boolean);
  return m ? new Date(Number((BigInt(m[1]) >> 22n) + 1288834974657n)) : null;
}
const dateFormats = {};
function fmtDate(d, mois = "long") {
  if (isNaN(d)) return d.toString();
  dateFormats[mois] ??= new Intl.DateTimeFormat(LANG === "fr" ? "fr-FR" : "en-US", { day: "numeric", month: mois, year: "numeric" });
  return dateFormats[mois].format(d);
}

function row(it, plain = false, inPanel = false) {
  const name = esc(tr(it, "nom"));
  const slug = esc(it.slug);
  const usage = !plain && matchingUsage(it);
  const actions = inPanel ? "" : `<div class="actions">
    ${it.statut === "Écarté" || (it.annuaire && !peersOf(it).length) ? "" : `<button data-pair="${slug}" aria-pressed="false" aria-label="${t("comparer")} · ${name}">${svg("M3 7h17m-4-4 4 4-4 4m5 6H4m4-4-4 4 4 4")}<span>${t("comparer")}</span></button>`}
    ${saveButton(it)}
  </div>`;
  const reading = rayonName(it) === "Lire et apprendre" && !plain;
  const thumb = reading && coverUrl(it);
  const decl = declinaisons(it), date = reading && xDate(it);
  return `<li class="entry${reading ? " reading" : ""}"><a href="${hashOutil(it.slug)}" data-outil="${slug}">
    ${logo(it, thumb)}
    <span><span class="nom">${name}</span>${it.annuaire ? ` <span class="annuaire-mark" title="${t("annuaireTitre")}">${t("annuaireMark")}</span>` : ""}${integMark(it)}${it.coeur ? ` <span class="coeur-mark">${t("coeurMark")}</span>` : ""}${decl.length ? ` <span class="famille-mark" title="${esc(decl.map((k) => tr(k, "nom")).join(", "))}">${t("declinaisonsN", decl.length)}</span>` : ""}<span class="acc">${esc(usage || accroche(it))}</span>${date ? `<span class="date">${esc(fmtDate(date, "short"))}</span>` : ""}</span>
    <span class="tags">${pills(it)}</span>
  </a>${actions}</li>`;
}
// ---------- Vues ----------
// Les huit estampes suivent l'ordre des rayons. Les couleurs servent aussi de repères dans les fiches.
const papiers = ["#ff764c", "#b2d8a2", "#ff96ad", "#91c5f9", "#ffce49", "#bba7fa", "#c5e575", "#f7b990"];
const numero = (r) => rayons.indexOf(r) + 1;
const printStyle = (r) => reserve ? `background-color:${r.couleur}` : `--paper:${papiers[numero(r) - 1]};--art:url(estampes/${numero(r)}.svg)`;
const swatch = (r) => `<span aria-hidden="true" class="swatch" style="${printStyle(r)}"></span>`;
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const bookmark = svg("M6 3h12v18l-6-4-6 4z");
const pileLabel = (it) => `${t(inPile(it.slug) ? "retirer" : "mettre")} · ${tr(it, "nom")}`;

const saveButton = (it) => `<button class="save" type="button" data-pile="${esc(it.slug)}" aria-label="${esc(pileLabel(it))}" title="${t(inPile(it.slug) ? "retirer" : "mettre")}" aria-pressed="${inPile(it.slug)}">${bookmark}</button>`;

function renderShelf() {
  if (reserve) {
    if (!$("shelf").innerHTML) reserve.build();
    return updateShelf();
  }
  if (!$("shelf").innerHTML) {
    $("examples").innerHTML = `<span>${t("try")}</span>` + t("examples").map((label) =>
      `<button type="button" data-example="${label}">${label}</button>`).join("");
    const active = grouper(items.filter((it) => it.statut !== "Écarté"), true, false);
    const button = (nom, label, n, mark) => `<button class="dos" type="button" data-rayon="${esc(nom)}">${mark}${esc(label)}<span class="n">${n}</span></button>`;
    $("shelf").innerHTML = button("", t("tous"), active.length, svg("M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z")) +
      rayons.map((r) => button(r.nom, lab.rayon(r.nom), active.filter((it) => rayonName(it) === r.nom).length, swatch(r))).join("");
    $("views").innerHTML = `<button data-vue="" type="button">${t("explorer")}</button>
      <button data-vue="coeurs" type="button">${svg("M20 5c-2-2-6-2-8 1C10 3 6 3 4 5c-4 4-1 8 8 16 9-8 12-12 8-16Z")}${t("coeurs")}</button>
      <button data-vue="nouveautes" type="button">${svg("M12 3 14.5 9.5 21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z")}${t("nouveautes")}</button>`;
  }
  updateShelf();
}
function updateShelf() {
  reserve?.update();
  document.querySelectorAll(".dos, .couche[data-rayon], .rail-dos[data-rayon]").forEach((d) => d.setAttribute("aria-pressed", d.dataset.rayon ? !state.vue && state.rayon === d.dataset.rayon : state.vue === "catalogue"));
  const selected = $("shelf").querySelector('[aria-pressed=true]');
  if (!reserve && selected && $("shelf").scrollWidth > $("shelf").clientWidth) {
    $("shelf").scrollLeft = selected.offsetLeft - ($("shelf").clientWidth - selected.offsetWidth) / 2;
  }
  document.querySelectorAll("[data-vue]").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.vue === "pile" ? viewingMyPile() : !state.rayon && b.dataset.vue === state.vue));
  document.querySelector("[data-pile-n]").textContent = pile.length;
  document.querySelectorAll(".save").forEach((b) => {
    b.setAttribute("aria-pressed", inPile(b.dataset.pile));
    b.setAttribute("aria-label", pileLabel(bySlug[b.dataset.pile]));
    b.title = t(inPile(b.dataset.pile) ? "retirer" : "mettre");
  });
}

// Un premier tirage éditorial, puis quatre rayons distincts, sans reprendre les fiches du tirage précédent.
const draws = [];
const discoverable = (it) => it && it.statut !== "Écarté" && !it.famille && !it.offreEchue &&
  (safeUrl(it.url) || safeUrl(it.post)) && ![404, 410].includes(medias[it.slug]?.status);
function draw(first = false) {
  const shuffled = [...rayons];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const picked = first ? ["hermes-agent", "remotion", "duckdb", "tailscale"].map((s) => bySlug[s]).filter(discoverable) : [];
  for (const r of shuffled) {
    if (picked.length === 4) break;
    if (picked.some((it) => rayonName(it) === r.nom)) continue;
    const pool = items.filter((it) => rayonName(it) === r.nom && discoverable(it) && !draws.at(-1)?.includes(it));
    const tools = pool.filter((it) => !it.article && it.statut !== "À lire" && safeUrl(it.url) &&
      !/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\//i.test(it.url));
    const favorites = tools.filter((it) => it.coeur);
    const candidates = favorites.length && Math.random() < 0.25 ? favorites : tools;
    if (candidates.length) picked.push(candidates[Math.floor(Math.random() * candidates.length)]);
  }
  draws.push(picked);
}

function showDraw() {
  if (!draws.length) draw(true);
  $("undo").hidden = draws.length < 2;
  $("curation").textContent = t(draws.length === 1 ? "curation" : "random");
  $("prints").innerHTML = draws.at(-1).map((it) => {
    const r = rayonOf[it.theme];
    return `<li class="entry print" style="${printStyle(r)}">
      <a href="${hashOutil(it.slug)}" data-outil="${esc(it.slug)}">
        <span class="cover" aria-hidden="true"></span>
        <span class="nom">${esc(tr(it, "nom"))}</span>
        <span class="acc">${esc(accroche(it))}</span>
        <span class="tags">${pills(it)}</span>
      </a>
      <button class="to-rayon" data-rayon="${esc(r.nom)}" type="button"><span>0${numero(r)}</span> ${esc(lab.rayon(r.nom))}</button>
      ${saveButton(it)}
    </li>`;
  }).join("");
}
function changeDraw(previous) {
  if (previous && draws.length > 1) draws.pop();
  else if (!previous) draw();
  render();
  $("prints").scrollLeft = 0;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("prints").querySelectorAll(".print").forEach((el, i) => el.animate(
      [{ transform: "translateY(8px) rotate(1deg)", opacity: .4 }, { transform: "none", opacity: 1 }],
      { duration: 200, delay: i * 45, easing: "ease-out", fill: "backwards" }));
  }
  if (previous && $("undo").hidden) $("shuffle").focus();
  $("annonce").textContent = draws.at(-1).map((it) => tr(it, "nom")).join(", ");
}
$("shuffle")?.addEventListener("click", () => changeDraw(false));
$("undo")?.addEventListener("click", () => changeDraw(true));

// Chaque pastille dit combien d'outils elle donnerait dans la vue en cours (rayon, recherche, autres filtres).
function renderChips(stack) {
  const scope = filtered(true, true, stack || items).filter((it) => (!state.rayon || rayonName(it) === state.rayon) && (!chap() || it.theme === chap()) && (state.vue !== "nouveautes" || it.lot === maxLot));
  $("chips").innerHTML = CHIPS.map((c) => {
    const matches = scope.filter((it) => (it.tarif || []).some((t) => c.match.includes(t)));
    const n = stack ? matches.length : grouper(matches, !!state.rayon || state.vue === "catalogue").length;
    const auto = c.id === "Gratuit" && state.free === "auto";
    return `<button class="chip${n ? "" : " vide"}" type="button" data-chip="${esc(c.id)}" aria-pressed="${state.tarifs.has(c.id)}" aria-label="${esc(chipLabel(c))}${auto ? ", " + t("inferred") : ""}, ${plural(n, "outil")}">${esc(chipLabel(c))}${auto ? ` <span class="derived">${t("inferred")} ×</span>` : ""} <span class="n" aria-hidden="true">${n}</span></button>`;
  }).join("");
}

function viewSelection() {
  const blocks = rayons.map((r) => {
    const all = grouper(items.filter((it) => rayonName(it) === r.nom && it.statut !== "Écarté"), true);
    const top = sorted(all.filter((it) => reserve || !draws.at(-1).includes(it))).slice(0, 3);
    return `<section>
      <div class="rayon-head">${swatch(r)}<h2>${esc(lab.rayon(r.nom))}</h2>
        <button class="link-btn" type="button" data-rayon="${esc(r.nom)}">${t("voirTous", all.length)} →</button></div>
      <ul class="entries vedettes">${top.map((it) => row(it, true)).join("")}</ul>
    </section>`;
  }).join("");
  $("list").innerHTML = (reserve ? reserve.intro() : "") + blocks;
  $("count").textContent = t("dansBib", grouper(filtered(), true).length);
}

function groupBlock(title, list) {
  return `<h3 class="sub">${esc(title)} <small>${list.length}</small></h3><ul class="entries">${list.map((it) => row(it)).join("")}</ul>`;
}

// État vide : dire ce qui filtre et offrir de tout retirer.
function emptyState(where) {
  const filters = [...CHIPS.filter((c) => state.tarifs.has(c.id)).map(chipLabel), $("source").value && $("source").selectedOptions[0].text].filter(Boolean);
  const what = (state.q ? t("quoiQ", state.q) : "") + (filters.length ? t("quoiF", filters.length, joinList(filters)) : "");
  const ailleurs = where && state.q ? grouper(filtered(true, false, items, true)).length : 0;
  return `<div class="empty"><p>${esc(t("aucun", where, what))}</p>
    ${ailleurs ? `<button class="link-btn" type="button" data-partout>${esc(t("partout", ailleurs))}</button>` : ""}<button class="link-btn" type="button" data-clear>${t("effacer")}</button></div>`;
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
  const multi = themes.length > 1 || !!chap();
  const sommaire = multi && !state.theme && !filtersActive() && $("tri").value !== "nom";
  const choices = [
    ["", filtersActive() || $("tri").value === "nom" ? t("resultats") : t("sommaire"), filtersActive() ? base.length : null],
    ...r.themes.filter((th) => tcount(th) || th === chap()).map((th) => [th, lab.theme(th), tcount(th)]),
    ...(!filtersActive() || state.theme === "*" ? [["*", t("tout"), base.length]] : []),
  ];
  const tabs = !multi ? "" : `<div class="tabs" role="group" aria-label="${t("chapitres")}">${choices.map(([val, label, n]) =>
    `<button class="tab" type="button" data-theme="${esc(val)}" aria-pressed="${state.theme === val}">${esc(label)}${n == null ? "" : ` <small>${n}</small>`}</button>`).join("")}</div>
    <select id="chapters" aria-label="${t("chapitres")}">${choices.map(([val, label, n]) =>
    `<option value="${esc(val)}" ${state.theme === val ? "selected" : ""}>${esc(label)}${n == null ? "" : ` (${n})`}</option>`).join("")}</select>`;
  let body;
  if (!list.length) body = emptyState(t("ouRayon"));
  else if (sommaire) {
    const chapitres = themes.map((t) => [t, sorted(base.filter((it) => it.theme === t))]);
    body = `<div class="chapitres">${chapitres.map(([t, g], i) => `<section class="chapitre">
      <h3><button type="button" data-theme="${esc(t)}"><span class="num">${i + 1}</span>${esc(lab.theme(t))}</button></h3>
      <ul class="entries">${g.slice(0, 3).map((it) => row(it, true)).join("")}</ul>
      <button class="link-btn" type="button" data-theme="${esc(t)}">${g.length > 3 ? tt("ouvrirN", g.length) : tt("ouvrir")}</button>
    </section>`).join("")}</div>`;
  }
  else if (state.tarifs.size > 1) body = chipGroups(list).map(([label, g]) => groupBlock(label, g)).join("");
  else if (chap() || !multi || $("tri").value === "nom") body = `<ul class="entries">${list.map((it) => row(it)).join("")}</ul>`;
  else body = r.themes.map((t) => list.filter((it) => it.theme === t)).filter((g) => g.length).map((g) => groupBlock(lab.theme(g[0].theme), g)).join("");
  $("list").innerHTML = `<div class="rayon-head">${swatch(r)}<h2>${esc(lab.rayon(r.nom))}</h2>
    <button class="link-btn" type="button" data-home>${t("retourSel")}</button></div>
    ${tabs}${body}`;
  $("count").textContent = sommaire ? t("enChap", plural(base.length, "outil"), lab.rayon(r.nom), plural(themes.length, "chapitre")) : t("dansRayon", plural(list.length, "outil"), lab.rayon(r.nom));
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
    return [chipLabel(c), g];
  }).filter(([, g]) => g.length);
}

function viewResults() {
  const list = grouper(sorted(filtered(true)), state.vue === "catalogue");
  if (!list.length) {
    $("list").innerHTML = emptyState(state.vue === "coeurs" ? t("ouCoeurs") : "");
    $("count").textContent = plural(0, "resultat");
    return;
  }
  if (state.tarifs.size > 1) {
    const groups = chipGroups(list);
    const parRayon = (g) => rayons.map((r) => g.filter((it) => rayonName(it) === r.nom)).filter((x) => x.length);
    $("list").innerHTML = groups.map(([label, g]) => `<div class="rayon-head"><h2>${esc(label)}</h2><p>${plural(g.length, "outil")}</p></div>` +
      parRayon(g).map((x) => groupBlock(lab.rayon(rayonName(x[0])), x)).join("")).join("");
    $("count").textContent = `${plural(list.length, "resultat")}${LANG === "fr" ? " : " : ": "}` + groups.map(([label, g]) => `${g.length} ${label.toLowerCase()}`).join(", ");
    return;
  }
  // Les meilleures correspondances par nom ou par usage, puis le reste par rayon.
  const best = state.q && $("tri").value !== "nom" && list.length > 6 ? list.slice(0, 6) : [];
  const rest = list.filter((it) => !best.includes(it));
  const groups = rayons.map((r) => rest.filter((it) => rayonName(it) === r.nom)).filter((g) => g.length);
  $("list").innerHTML = (best.length ? `<div class="rayon-head"><h2>${t("meilleurs")}</h2></div><ul class="entries">${best.map((it) => row(it)).join("")}</ul>` : "") +
    groups.map((g) => { const r = rayonOf[g[0].theme]; return `<div class="rayon-head">${swatch(r)}<h2>${esc(lab.rayon(r.nom))}</h2></div><ul class="entries">${g.map((it) => row(it)).join("")}</ul>`; }).join("");
  $("count").textContent = plural(list.length, "resultat");
}

function viewPile(stack) {
  const partage = state.partage.length > 0;
  // La recherche conserve l'ordre d'ajout. Les copies et l'import portent sur la pile complète.
  const list = filtered(true, false, stack);
  if ($("tri").value === "nom") sorted(list);
  const lien = location.origin + location.pathname + "#pile=" + pile.join(",");
  const actions = !stack.length ? "" : partage
    ? `<button class="link-btn" type="button" data-pile-tout>${t("pileTout", stack.length)}</button>`
    : `<button class="link-btn" type="button" data-copy="${esc(lien)}">${t("pileLien")}</button> <button class="link-btn" type="button" data-pile-md>${t("pileMd")}</button>`;
  $("list").innerHTML = `<div class="rayon-head"><h2>${partage ? t("pileP") : t("pile")}</h2>
    <p>${partage ? t("pileTxtP") : t("pileTxt")}</p>
    <div class="pile-actions">${actions}<button class="link-btn" type="button" data-home>${t("retourSel")}</button></div></div>` +
    (list.length ? `<ul class="entries">${list.map((it) => row(it)).join("")}</ul>`
      : !stack.length ? `<div class="empty"><p>${t(partage ? "pileVideP" : "pileVide")}</p></div>`
      : `<div class="empty"><p>${t("pileAucun")}</p><button class="link-btn" type="button" data-clear>${t("pileEffacer")}</button></div>`);
  $("count").textContent = list.length === stack.length ? plural(list.length, "fiche") : t("pileCompte", list.length, stack.length);
}
const pileMarkdown = () => pile.map((s) => bySlug[s]).filter(Boolean)
  .map((it) => `- [${tr(it, "nom")}](${safeUrl(it.url) || safeUrl(it.post) || location.origin + location.pathname + "#outil=" + it.slug}) — ${accroche(it)}`).join("\n");
const pileBtn = (it) => `<button class="btn" type="button" data-pile="${esc(it.slug)}" aria-pressed="${inPile(it.slug)}">${inPile(it.slug) ? t("retirer") : t("mettre")}</button>`;

function viewNouveautes() {
  const list = grouper(sorted(filtered(true).filter((it) => it.lot === maxLot)));
  $("list").innerHTML = !list.length ? `<div class="rayon-head"><h2>${t("nouveautes")}</h2></div>${emptyState(t("ouNouv"))}` : `<div class="rayon-head"><h2>${t("nouveautes")}</h2><p>${t("nouvTxt")}</p>
    <button class="link-btn" type="button" data-home>${t("retourSel")}</button></div>` +
    rayons.map((r) => {
      const g = list.filter((it) => rayonOf[it.theme].nom === r.nom);
      return g.length ? groupBlock(lab.rayon(r.nom), g) : "";
    }).join("");
  $("count").textContent = plural(list.length, "nouveaute");
}

// Le titre de l'onglet suit la vue : utile dans l'historique, les onglets et pour les lecteurs d'écran.
const TITRE = document.title;
const editionTitle = reserve ? TITRE : "AI library";
function setTitle() {
  document.title = state.rayon ? `${chap() ? lab.theme(chap()) : lab.rayon(state.rayon)} — ${editionTitle}` : ["nouveautes", "coeurs"].includes(state.vue) ? `${t(state.vue)} — ${editionTitle}` : state.vue === "pile" ? `${t(state.partage.length ? "pileP" : "pile")} — ${editionTitle}` : state.q ? `${LANG === "fr" ? `« ${state.q} »` : `“${state.q}”`} — ${editionTitle}` : TITRE;
}
// Deux vraies pages : ouvrir dans un autre onglet et revenir avec le navigateur
// gardent le même état. Les liens de partage restent indépendants des filtres.
function editionLink() {
  $("edition").href = (reserve ? "./" : "reserve.html") + location.search + location.hash;
}

function render() {
  renderCache = { matches: new Map() };
  try {
    renderView();
  } finally {
    renderCache = null;
  }
}
function renderView() {
  setTitle();
  renderShelf();
  const stack = state.vue === "pile" ? (state.partage.length ? pileSlugs(state.partage) : pile).map((slug) => bySlug[slug]) : null;
  $("tri").options[0].textContent = t(stack ? "triPile" : "triPert");
  document.querySelector(".plus .chk").hidden = !!stack;
  renderChips(stack);
  const accueil = !state.rayon && !state.vue && !filtersActive() && !ecartesVisibles() && $("tri").value !== "nom";
  if (!reserve) {
    $("examples").hidden = $("deal").hidden = !accueil;
    if (accueil) showDraw();
    else $("prints").innerHTML = "";
    $("count").classList.toggle("sr", accueil);
  }
  editionLink();
  if (state.rayon) viewRayon();
  else if (state.vue === "nouveautes") viewNouveautes();
  else if (stack) viewPile(stack);
  else if (!accueil) viewResults();
  else viewSelection();
  // Un seul ordre pour toutes les vues, après sélection, regroupement et tri des lignes.
  lastList = Array.from(document.querySelectorAll("main .entry a[data-outil]"), (a) => bySlug[a.dataset.outil]);
  $("list").classList.toggle("longue", lastList.length > 300);
  if (firstChoice) choose(firstChoice);
}

// Garder le premier choix pendant que la recherche change. Le sélecteur propose
// aussi les candidats compatibles qui ne sont pas dans les résultats courants.
let firstChoice = "";
function choose(slug) {
  firstChoice = slug;
  const it = bySlug[slug];
  const peers = new Set(it ? peersOf(it) : []);
  $("tray").hidden = !it;
  $("tray").innerHTML = it ? `<strong>${esc(tr(it, "nom"))}</strong>
    <select aria-label="${t("second")}" id="second"><option value="">${t("second")}</option>${compareOptions(it)}</select>
    <button type="button" data-cancel>${t("annuler")} ×</button>` : "";
  $("pair-status").textContent = it ? `${tr(it, "nom")} · ${t("second")}` : "";
  document.querySelectorAll("[data-pair]").forEach((el) => {
    const candidate = bySlug[el.dataset.pair];
    const selected = candidate === it;
    el.disabled = !!it && !selected && !peers.has(candidate);
    el.setAttribute("aria-pressed", selected);
    const label = t(selected ? "chosen" : el.disabled ? "incompatible" : "comparer");
    el.querySelector("span").textContent = label;
    el.setAttribute("aria-label", `${selected ? t("annuler") : label} · ${tr(candidate, "nom")}`);
  });
}

function pairButton(slug) {
  return $("list").querySelector(`[data-pair="${CSS.escape(slug)}"]`);
}
function cancelChoice() {
  const button = pairButton(firstChoice);
  choose("");
  if (button) button.focus();
  else $("q").focus();
}
function compareChoice(slug) {
  if (!firstChoice || slug === firstChoice) {
    choose(firstChoice ? "" : slug);
    if (firstChoice && !$("list").querySelector('[data-pair]:enabled[aria-pressed=false]')) $("second").focus();
    return;
  }
  if (!peersOf(bySlug[firstChoice]).includes(bySlug[slug])) return;
  const a = firstChoice;
  lastFocus = pairButton(slug) || pairButton(a) || $("q");
  choose("");
  openCompare(a, slug);
}

// ---------- Fiche ----------
function accessList(it) {
  const url = safeUrl(it.url);
  const out = [];
  if (url) {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const label = host === "github.com" ? t("ouvrirGh") : host === "huggingface.co" ? t("ouvrirHf") : host === "x.com" ? (it.article ? t("lireArt") : t("postX")) : t("ouvrirHote", host);
    out.push({ href: url, label });
  }
  if (safeUrl(it.post) && it.post !== it.url) out.push({ href: it.post, label: it.article ? t("lireArt") : t("postX") });
  for (const l of trLiens(it)) if (safeUrl(l.url)) out.push({ href: l.url, label: l.label });
  out.push({ href: `https://duckduckgo.com/?q=${encodeURIComponent(it.nom)}`, label: t("web") });
  return out;
}
const ICO = { prec: svg("m15 5-7 7 7 7"), suiv: svg("m9 5 7 7-7 7"), fermer: svg("M6 6l12 12M18 6 6 18") };
const linkBtn = (l, primary) => `<a class="btn${primary ? " primary" : ""}" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}<span class="sr">${t("onglet")}</span></a>`;
function accessLinks(it, links) {
  const m = medias[it.slug] || {};
  const broken = safeUrl(it.url) && (m.status === 404 || m.status === 410);
  return links.map((l, i) => linkBtn(l, i === 0)).join("") + (broken ? `<p class="warn">${t("lien404", m.status)}</p>` : "");
}

// Formulaire GitHub pré-rempli avec la fiche : le moyen le plus court de faire remonter une offre périmée.
const signaler = (it) => `${REPO}/issues/new?template=correction.yml&title=${encodeURIComponent(t("corrTitre", it.nom))}&fiche=${encodeURIComponent(it.slug)}`;
// Un chemin transversal par mot-clé. Privilégier les liens les plus précis.
function seeAlso(it) {
  const others = items.filter((x) => rayonName(x) !== rayonName(it) && discoverable(x) && !memeFamille(it, x));
  const options = it.tags.map((tag) => ({ tag, matches: others.filter((x) => x.tags.includes(tag)) }))
    .filter((g) => g.matches.length).sort((a, b) => a.matches.length - b.matches.length);
  if (!options.length) return "";
  const { tag, matches } = options[0];
  const next = matches.find((x) => x.coeur) || matches[0];
  const r = rayonOf[next.theme];
  return `<h3>${t("aSuivre")} · #${esc(lab.tag(tag))}</h3>
    <a class="bridge" href="${hashFor({ outil: next.slug, avec: "" })}" data-outil="${esc(next.slug)}">
      ${swatch(r)}<span>${esc(lab.rayon(r.nom))} → <strong>${esc(tr(next, "nom"))}</strong><span class="acc">${esc(accroche(next))}</span>
      <span class="tags">${pills(next)}</span></span></a>`;
}
function openFiche(slug, push = true) {
  const it = bySlug[slug];
  if (!it?.slug) return closeFiche(false);
  const m = medias[it.slug] || {};
  const img = coverUrl(it), date = xDate(it);
  const idx = lastList.findIndex((x) => x.slug === slug);
  // Même thème et même nature. Seul un tarif gratuit sans condition garantit la gratuité.
  const voisins = sorted(items.filter((x) => x.theme === it.theme && x.slug !== it.slug && x.statut !== "Écarté" && !x.annuaire === !it.annuaire && !x.famille && !memeFamille(x, it)));
  const candidats = it.tarif?.some((t) => t === "Payant" || t === "Freemium") && !it.tarif.includes("Gratuit") ? voisins : [];
  const gratuits = candidats.filter((x) => x.tarif?.includes("Gratuit") && x.tarif.every((t) => t === "Gratuit" || t === "Open source")).slice(0, 3);
  const conditions = candidats.filter((x) => x.tarif?.some((t) => t === "Étudiant" || t === "Freemium")).slice(0, 4);
  const alts = voisins.filter((x) => !gratuits.includes(x) && !conditions.includes(x)).slice(0, 5);
  const parent = it.famille && bySlug[it.famille];
  const kids = sorted(declinaisons(it));
  const soeurs = parent ? sorted(declinaisons(parent).filter((k) => k.slug !== it.slug)) : [];
  const f = $("fiche");
  const links = accessList(it);
  const share = new URL(reserve ? "#outil=" + it.slug : "./outil/" + it.slug + "/", location.origin + location.pathname);
  f.style.setProperty(reserve ? "--bind" : "--paper", colorOf(it));
  f.innerHTML = `
    <div class="bar"><span class="nav">${idx > 0 ? `<button type="button" data-step="-1" aria-label="${t("precAria")}">${t("prec")}</button>` : ""}${idx >= 0 && idx < lastList.length - 1 ? `<button type="button" data-step="1" aria-label="${t("suivAria")}">${t("suiv")}</button>` : ""}<button type="button" data-close>${t("fermer")}</button></span></div>
    <header class="bande" style="${printStyle(rayonOf[it.theme])}">
      <h2 id="fiche-titre" tabindex="-1">${logo(it)}<span>${esc(tr(it, "nom"))}</span></h2>
      <p class="ou">${esc(lab.rayon(rayonOf[it.theme].nom))} › ${esc(lab.theme(it.theme))}${date ? esc(t("publie", fmtDate(date))) : ""}</p>
    </header>
    <div class="body">
      ${it.accroche ? `<p class="acc">${esc(tr(it, "accroche"))}</p>` : ""}
      ${parent ? `<p class="famille">${t("partieDe")} <a href="${hashFor({ outil: parent.slug, avec: "" })}" data-outil="${esc(parent.slug)}">${esc(tr(parent, "nom"))}</a></p>` : ""}
      <div class="tags">${pills(it)}${it.annuaire ? `<span class="pill s-annuaire" title="${t("annuaireTitre")}">${t("annuaireMark")}</span>` : ""}${integ(it).map((k) => `<span class="pill s-integ" title="${t("integTitre")}">${t("integ")[k]}</span>`).join("")}${it.licence ? `<span class="pill">${esc(it.licence)}</span>` : ""}${it.coeur ? `<span class="pill s-coeur">${t("coeurMark")}</span>` : ""}</div>
      <div class="acces">${accessLinks(it, links)}<button class="btn" type="button" data-copy="${esc(share.href)}">${t("copierFiche")}</button>${pileBtn(it)}</div>
      ${it.offre ? `<h3>${t("offre")}</h3><p class="offre">${esc(tr(it, "offre"))}</p>` : ""}
      ${utileDesc(it) ? `<h3>${t("sert")}</h3><p>${esc(tr(it, "description"))}</p>` : ""}
      ${(tr(it, "usage") || []).length ? `<h3>${t("usage")}</h3><ul>${tr(it, "usage").map((u) => `<li>${esc(u)}</li>`).join("")}</ul>` : ""}
      ${kids.length ? `<h3>${t("decl")}</h3><ul class="entries vedettes">${kids.map((k) => row(k, true, true)).join("")}</ul>` : ""}
      ${soeurs.length ? `<h3>${t("famille")}</h3><div class="alts">${soeurs.map((a) => `<a href="${hashFor({ outil: a.slug, avec: "" })}" data-outil="${esc(a.slug)}">${esc(tr(a, "nom"))}</a>`).join("")}</div>` : ""}
      ${img ? `<img class="apercu" src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
      ${comparePicker(it)}
      ${seeAlso(it)}
      ${gratuits.length ? `<h3>${t("gratuits")}</h3><ul class="entries vedettes">${gratuits.map((a) => row(a, true, true)).join("")}</ul>` : ""}
      ${conditions.length ? `<h3>${t("conditions")}</h3><ul class="entries vedettes">${conditions.map((a) => row(a, true, true)).join("")}</ul>` : ""}
      ${alts.length ? `<h3>${t("memeRayon")}</h3><div class="alts">${alts.map((a) => `<a href="${hashFor({ outil: a.slug, avec: "" })}" data-outil="${esc(a.slug)}">${esc(tr(a, "nom"))}</a>`).join("")}</div>` : ""}
      <p class="foot">${m.verifie ? esc(t("verifie", fmtDate(new Date(m.verifie)))) : ""}${t("foot")}
        <a href="${esc(signaler(it))}" target="_blank" rel="noopener">${t("signaler")}<span class="sr">${t("signalerSr")}</span></a></p>
    </div>
    <div class="pouce">${idx > 0 ? `<button class="btn ico" type="button" data-step="-1" aria-label="${t("precAria")}">${ICO.prec}</button>` : ""}${linkBtn(links[0], true)}${idx >= 0 && idx < lastList.length - 1 ? `<button class="btn ico" type="button" data-step="1" aria-label="${t("suivAria")}">${ICO.suiv}</button>` : ""}<button class="btn ico" type="button" data-close aria-label="${t("fermerFiche")}">${ICO.fermer}</button></div>`;
  showPanel(f, push, slug, "");
  document.title = `${tr(it, "nom")} — ${editionTitle}`;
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
  const ok = (x) => x.slug !== it.slug && x.statut !== "Écarté" && !x.annuaire === !it.annuaire; // on compare un outil à un outil, un annuaire à un annuaire
  const same = items.filter((x) => x.theme === it.theme && ok(x));
  return sorted(same.length ? same : items.filter((x) => rayonName(x) === rayonName(it) && ok(x)));
}
function compareOptions(it, current = "") {
  return peersOf(it).map((x) => `<option value="${esc(x.slug)}"${x.slug === current ? " selected" : ""}>${esc(tr(x, "nom"))}</option>`).join("");
}
function comparePicker(it) {
  if (!peersOf(it).length) return "";
  return `<h3>${t("comparer")}</h3><label class="cmp-pick">${t("comparerAvec")} <select data-compare="${esc(it.slug)}"><option value="">${t("choisir")}</option>${compareOptions(it)}</select></label>`;
}
function openCompare(a, b, push = true) {
  const A = bySlug[a], B = bySlug[b];
  if (!A?.slug || !B?.slug || a === b || !!A.annuaire !== !!B.annuaire) return A ? openFiche(a, push) : closeFiche(false);
  const f = $("fiche");
  const licence = (it) => [it.tarif?.includes("Open source") && "Open source", it.licence].filter(Boolean).join(" · ");
  const tagsA = new Set(A.tags || []), tagsB = new Set(B.tags || []);
  const tags = (it, other) => (it.tags || []).map((g) => `<span class="pill${other.has(g) ? " commun" : ""}">${esc(lab.tag(g))}</span>`).join("") || "—";
  const list = (it) => ((tr(it, "usage") || []).length ? `<ul>${tr(it, "usage").map((u) => `<li>${esc(u)}</li>`).join("")}</ul>` : "—");
  const links = (it) => accessList(it).slice(0, -1).map((l, i) => linkBtn(l, i === 0)).join("") || "—";
  const ligne = (label, fa, fb) => `<div class="cmp-row"><h3>${label}</h3><div>${fa}</div><div>${fb}</div></div>`;
  const txt = (v) => (v ? `<p>${esc(v)}</p>` : "<p>—</p>");
  const nomA = tr(A, "nom"), nomB = tr(B, "nom");
  const picker = (it, other, first) => {
    const current = peersOf(other).includes(it) ? "" : `<option selected value="${esc(it.slug)}">${esc(tr(it, "nom"))}</option>`;
    return `<select data-compare="${esc(other.slug)}"${first ? " data-first" : ""} aria-label="${t("changer")} · ${esc(tr(it, "nom"))}">${current}${compareOptions(other, it.slug)}</select>`;
  };
  const share = location.origin + location.pathname + "#" + new URLSearchParams({ outil: a, avec: b });
  f.style.setProperty(reserve ? "--bind" : "--paper", colorOf(A));
  f.innerHTML = `
    <div class="bar"><span class="nav"><button type="button" data-copy="${esc(share)}">${t("copyCompare")}</button><button type="button" data-close>${t("fermer")}</button></span></div>
    <header class="bande" style="${printStyle(rayonOf[A.theme])}">
      <h2 id="fiche-titre" tabindex="-1">${t("comparer")}</h2>
      <p class="ou">${esc(lab.rayon(rayonOf[A.theme].nom))} › ${esc(lab.theme(A.theme))}${A.theme !== B.theme ? ` ${t("et")} ${esc(lab.theme(B.theme))}` : ""}</p>
    </header>
    <div class="body">
      <div class="cmp-row cmp-head"><span></span>
        <div><a href="${hashFor({ outil: a, avec: "" })}" data-outil="${esc(a)}">${logo(A)}${esc(nomA)}</a></div>
        <div><a href="${hashFor({ outil: b, avec: "" })}" data-outil="${esc(b)}">${logo(B)}${esc(nomB)}</a></div>
      </div>
      ${ligne(t("changer"), picker(A, B, true), picker(B, A, false))}
      ${ligne(t("enBref"), txt(tr(A, "accroche")), txt(tr(B, "accroche")))}
      ${ligne(t("tarif"), `<div class="tags">${pills(A, false)}</div>`, `<div class="tags">${pills(B, false)}</div>`)}
      ${A.offre || B.offre ? ligne(t("compareCost"), txt(tr(A, "offre")), txt(tr(B, "offre"))) : ""}
      ${licence(A) || licence(B) ? ligne(t("licence"), txt(licence(A)), txt(licence(B))) : ""}
      ${ligne(t("sert"), txt(tr(A, "description")), txt(tr(B, "description")))}
      ${ligne(t("usage"), list(A), list(B))}
      ${ligne(t("motsCles"), `<div class="tags">${tags(A, tagsB)}</div>`, `<div class="tags">${tags(B, tagsA)}</div>`)}
      ${ligne(t("acces"), `<div class="acces">${links(A)}</div>`, `<div class="acces">${links(B)}</div>`)}
      <p class="foot">${t("footComp")}</p>
    </div>`;
  showPanel(f, push, a, b);
  document.title = `${t("ouComp", nomA, nomB)} — ${editionTitle}`;
  f.classList.add("cmp");
  pouce?.disconnect();
  $("fiche-titre").focus({ preventScroll: true });
}

// Pendant la fiche, le reste de la page sort du parcours clavier et des lecteurs d'écran.
const setInert = (on) => document.querySelectorAll(".salle, .outils, main, footer, #haut, #rail, .evite").forEach((el) => { el.inert = on; });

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
  editionLink();
  if (!was) return;
  const back = lastFocus?.isConnected ? lastFocus : lastFocus?.dataset.pair ? pairButton(lastFocus.dataset.pair)
    : document.querySelector(`main [data-outil="${CSS.escape(lastFocus?.dataset.outil || was)}"]`);
  lastFocus = null;
  if (back) back.focus();
  else { $("list").tabIndex = -1; $("list").focus({ preventScroll: true }); }
}

function step(d) {
  if (state.avec) return;
  const i = lastList.findIndex((x) => x.slug === state.outil);
  if (i < 0) return;
  const next = lastList[i + d];
  if (next) openFiche(next.slug, false), replaceHash();
}

// Après un changement de vue, le focus clavier suit le contenu affiché au lieu de retomber sur la page.
function focusList() {
  const h = !reserve && !$("deal").hidden ? $("decouverte") : $("list").querySelector("h2") || $("list");
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
}

function selectChapter(theme) {
  state.theme = theme;
  replaceHash();
  render();
  const control = $("chapters")?.offsetWidth ? $("chapters") : $("list").querySelector(`[data-theme="${CSS.escape(theme)}"]`);
  control?.focus();
}

// ---------- Événements ----------
document.addEventListener("click", (e) => {
  if (e.target.closest("#edition, [data-lang]")) {
    applyQ(); // Inclure aussi les caractères tapés dans les 150 dernières ms.
    editionLink();
  }
  const pair = e.target.closest("[data-pair]");
  if (pair) return compareChoice(pair.dataset.pair);
  if (e.target.closest("[data-cancel]")) return cancelChoice();
  const example = e.target.closest("[data-example]");
  if (example) {
    $("q").value = example.dataset.example;
    $("q").focus();
    return applyQ();
  }
  const lb = e.target.closest("[data-lang]");
  if (lb) {
    // Garde le choix, retire ?lang= de l'adresse et recharge : le hash (vue, fiche, recherche) reste.
    let saved = true;
    try { localStorage.setItem("lang", lb.dataset.lang); } catch { saved = false; }
    if (lb.dataset.lang === LANG && !LANG_PARAM) return;
    const u = new URL(location.href);
    u.searchParams.delete("lang");
    if (!saved) u.searchParams.set("lang", lb.dataset.lang); // stockage bloqué : le choix reste dans l'adresse
    history.replaceState(null, "", u);
    return location.reload();
  }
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
    revealResults();
    return focusList();
  }
  const r = e.target.closest("[data-rayon]");
  if (r) {
    state.rayon = state.rayon === r.dataset.rayon && r.classList.contains("dos") ? "" : r.dataset.rayon;
    state.theme = ""; state.vue = state.rayon ? "" : "catalogue";
    pushHash(); render();
    revealResults();
    return focusList();
  }
  const tab = e.target.closest("[data-theme]");
  if (tab) return selectChapter(tab.dataset.theme);
  const c = e.target.closest("[data-chip]");
  if (c) {
    const id = c.dataset.chip;
    if (id === "Gratuit" && state.free) state.free = state.tarifs.has(id) ? "ignored" : "auto";
    state.tarifs.has(id) ? state.tarifs.delete(id) : state.tarifs.add(id);
    if (id === "Gratuit" && state.free) setQuery(state.q);
    replaceHash(); render();
    return $("chips").querySelector(`[data-chip="${CSS.escape(id)}"]`).focus();
  }
  if (e.target.closest("[data-home]") || e.target.closest("#home")) {
    if (firstChoice) choose("");
    e.preventDefault(); state.rayon = ""; state.theme = ""; state.vue = ""; setQuery(""); state.tarifs.clear();
    $("q").value = ""; $("source").value = ""; $("tri").value = "pertinence"; $("ecartes").checked = false;
    pushHash(); render();
    window.scrollTo({ top: 0 });
    if (reserve) return $("home").focus({ preventScroll: true });
    return focusList();
  }
  if (e.target.closest("[data-partout]")) {
    state.rayon = ""; state.theme = ""; state.vue = "";
    pushHash(); render();
    return focusList();
  }
  if (e.target.closest("[data-clear]")) {
    setQuery(""); state.tarifs.clear(); $("q").value = ""; $("source").value = "";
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
    if (viewingMyPile() && !pb.closest("#fiche")) {
      const index = lastList.indexOf(bySlug[slug]);
      if (firstChoice === slug) choose("");
      render();
      const buttons = $("list").querySelectorAll(".save");
      const next = buttons[index] || buttons[index - 1];
      return next ? next.focus() : focusList();
    }
    if (viewingMyPile()) {
      // La fiche peut sortir de la liste ou la rejoindre. Recalculer aussi ses deux barres de navigation.
      const scroll = $("fiche").scrollTop;
      render();
      openFiche(slug, false);
      $("fiche").scrollTop = scroll;
      $("fiche").querySelector("[data-pile]").focus({ preventScroll: true });
    } else {
      pb.setAttribute("aria-pressed", inPile(slug));
      if (pb.closest("#fiche")) pb.textContent = inPile(slug) ? t("retirer") : t("mettre");
      updateShelf();
    }
    return;
  }
  if (e.target.closest("[data-pile-tout]")) {
    pile = pileSlugs([...pile, ...state.partage]); savePile();
    state.partage = []; pushHash(); render();
    return focusList();
  }
  const md = e.target.closest("[data-pile-md]");
  if (md) return navigator.clipboard?.writeText(pileMarkdown()).then(() => { md.textContent = t("mdCopie"); });
  const cp = e.target.closest("[data-copy]");
  if (cp) {
    const fallback = () => window.prompt(t("copierFiche"), cp.dataset.copy);
    if (!navigator.clipboard) return fallback();
    navigator.clipboard.writeText(cp.dataset.copy).then(() => { cp.textContent = t("lienCopie"); }, fallback);
  }
  if (e.target.id === "haut") {
    window.scrollTo({ top: 0 });
    if (reserve) $("home").focus({ preventScroll: true });
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && $("fiche").hidden && !e.target.closest("input, select, textarea")) { e.preventDefault(); return $("q").focus(); }
  if ($("fiche").hidden) {
    if (e.key === "Escape" && firstChoice && !document.querySelector(".plus").open) {
      e.preventDefault();
      cancelChoice();
    }
    return;
  }
  if (e.key === "Escape") return closeFiche();
  if (e.key === "Tab") {
    const controls = [...$("fiche").querySelectorAll("button, a[href], select")].filter((el) => el.offsetWidth && !el.disabled);
    if (e.shiftKey && document.activeElement === controls[0]) { e.preventDefault(); controls.at(-1)?.focus(); }
    else if (!e.shiftKey && document.activeElement === controls.at(-1)) { e.preventDefault(); controls[0]?.focus(); }
  }
  if (e.target.closest("input, select, textarea")) return;
  if (e.key === "ArrowRight") step(1);
  if (e.key === "ArrowLeft") step(-1);
});
// Une page restaurée depuis le cache peut avoir gardé la pile ou la langue d'avant le passage.
window.addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  try {
    const saved = localStorage.getItem("lang");
    if (!LANG_PARAM && ["fr", "en"].includes(saved) && saved !== LANG) return location.reload();
  } catch { /* stockage bloqué */ }
  pile = pileSlugs(readPile());
  render();
});
window.addEventListener("popstate", () => {
  const was = state.outil;
  // Retour depuis le dialogue : préserver la position des listes horizontales et le focus.
  if (was && new URL(hashFor({ outil: "", avec: "" }), location.href).href === location.href) {
    fichePoussee = false;
    return closeFiche(false);
  }
  readHash({ restoreFilters: true }); render();
  if (state.outil) return state.avec ? openCompare(state.outil, state.avec, false) : openFiche(state.outil, false);
  fichePoussee = false;
  if (was && !$("fiche").hidden) { state.outil = was; closeFiche(false); }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "second" && e.target.value) return compareChoice(e.target.value);
  if (e.target.id === "chapters") return selectChapter(e.target.value);
  const sel = e.target.closest("[data-compare]");
  // Remplace l'entrée d'historique : « Fermer » referme tout, comme depuis une fiche.
  if (sel && sel.value) {
    if (sel.hasAttribute("data-first")) openCompare(sel.value, sel.dataset.compare, false);
    else openCompare(sel.dataset.compare, sel.value, false);
    replaceHash();
    $("fiche").querySelector(sel.hasAttribute("data-first") ? "[data-first]" : "[data-compare]:not([data-first])")?.focus({ preventScroll: true });
  }
});
// La frappe s'affiche tout de suite ; la liste se recalcule quand on marque une pause (sinon chaque lettre reconstruit 800+ lignes).
let qTimer;
$("q").addEventListener("input", () => {
  clearTimeout(qTimer);
  qTimer = setTimeout(applyQ, 150);
});
function revealResults() {
  if (reserve) document.querySelector(".outils").scrollIntoView();
  else window.scrollTo({ top: 0 });
}
function applyQ() { clearTimeout(qTimer); if (state.q === $("q").value.trim()) return; setQuery($("q").value.trim()); replaceHash(); render(); revealResults(); }
$("q").addEventListener("keydown", (e) => { if (e.key === "Enter") { applyQ(); focusList(); } });
for (const id of ["source", "tri", "ecartes"]) $(id).addEventListener("input", () => {
  replaceHash(); render();
  if (reserve) return revealResults();
  if ($("deal").hidden) window.scrollTo({ top: 0 });
  else document.querySelector(".plus").scrollIntoView({ block: "nearest" });
});
for (const [el, prop] of [[document.querySelector(".salle"), "--header-size"], [$("tray"), "--tray-size"]]) {
  new ResizeObserver(() => document.documentElement.style.setProperty(prop, el.offsetHeight + "px")).observe(el);
}
if (!reserve) new IntersectionObserver(([e]) => { $("haut").hidden = e.isIntersecting || e.boundingClientRect.top >= 0; }).observe($("catalogue").querySelector(".index-top"));
document.addEventListener("click", (e) => {
  if (!e.target.closest(".plus")) document.querySelector(".plus").open = false;
});
document.addEventListener("keydown", (e) => {
  const plus = document.querySelector(".plus");
  if (e.key === "Escape" && plus.open && $("fiche").hidden) {
    plus.open = false;
    plus.querySelector("summary").focus();
  }
});

// ---------- Chargement ----------
// Même règle que scripts/pages.py, avant la recherche et le regroupement des familles.
// La date de fin est incluse. Une promotion peut accompagner un produit permanent.
function retirerPromotion(it, en, auj) {
  if (!it.offre_fin || it.offre_fin >= auj) return;
  it.tarif = it.tarif_apres ?? (it.tarif || []).filter((t) => ["Payant", "Freemium", "Open source"].includes(t));
  it.offreEchue = !it.tarif.some((t) => t !== "Open source");
  if (it.offreEchue) it.tags = (it.tags || []).filter((g) => !["crédits", "essai", "gratuit"].includes(g));
  // Les traductions des liens sont indexées dans l'ordre des liens français.
  const conserver = (_, i) => !/^(offre\b|s'inscrire\b)/i.test(it.liens?.[i]?.label);
  if (en.liens) en.liens = en.liens.filter(conserver);
  if (it.liens) it.liens = it.liens.filter(conserver);
  for (const texte of [it, en]) {
    texte.offre = "";
    if (it.offreEchue) {
      texte.accroche = t("echeance", fmtDate(new Date(it.offre_fin + "T00:00:00")));
      texte.description = "";
      texte.usage = [];
    } else {
      // L'accroche peut annoncer le bonus expiré. Garder la description du produit.
      texte.accroche = (texte.description || "").split(/(?<=[.!?])\s+/, 1)[0];
    }
  }
}

const getJSON = (u, then) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok ? (then?.(r), r.json()) : Promise.reject(new Error(u))));
// Date de mise à jour : celle du dernier déploiement, donnée par l'en-tête Last-Modified du catalogue.
const majDe = (r) => {
  const d = new Date(r.headers.get("Last-Modified") || "");
  if (!isNaN(d)) $("maj").textContent = t("maj", fmtDate(d, "short"));
};
// ---------- Easter egg : livre tiré, serrure cachée, clé à glisser (page principale seulement) ----------
// Le 3e livre du logo se tire vers le bas (souris, tactile ou clavier) et dévoile une serrure ; la clé glissée
// dessus (ou la serrure activée) ouvre La Réserve. Sans serrure visible, la clé n'ouvre rien et donne un indice.
if (!reserve && typeof matchMedia === "function") { // Navigateur seulement (les tests chargent app.js sans lui).
  const logo = $("logo-livres"), livre = $("livre"), serrure = $("serrure"), cle = $("edition"), indice = $("indice");
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  const COURSE = 22, SEUIL = 13; // en unités du logo (viewBox 42 × 40), soit environ 22 px sur grand écran
  let ouvert = false, occupe = false, fantome = null, indiceTimer = 0;
  const echelle = () => livre.getBoundingClientRect().width / 42 || 1;
  const placer = (u) => livre.style.setProperty("--ty", u);
  const flash = (el, classe, ms) => { el.classList.remove(classe); void el.offsetWidth; el.classList.add(classe); setTimeout(() => el.classList.remove(classe), ms); };
  function dire(texte, ms = 4500) {
    clearTimeout(indiceTimer);
    indice.textContent = texte;
    const r = cle.getBoundingClientRect();
    indice.style.top = `${r.bottom + 8}px`;
    indice.style.right = `${Math.max(12, innerWidth - r.right)}px`;
    indice.classList.add("visible");
    indiceTimer = setTimeout(() => { indice.classList.remove("visible"); indice.textContent = ""; }, ms);
  }
  function reveler() {
    if (ouvert) return;
    ouvert = true;
    placer(COURSE);
    serrure.hidden = false;
    logo.classList.add("ouvert");
    flash(logo, "declic", 260);
    livre.setAttribute("aria-expanded", "true");
    livre.title = t("livreOuvert");
    livre.setAttribute("aria-label", t("livreOuvert"));
    dire(t("serrureDecouverte"));
  }
  function ranger() {
    ouvert = false;
    placer(0);
    serrure.hidden = true;
    logo.classList.remove("ouvert");
    cle.classList.remove("armee");
    clearTimeout(indiceTimer);
    indice.classList.remove("visible");
    indice.textContent = "";
    livre.setAttribute("aria-expanded", "false");
    livre.setAttribute("aria-label", t("livreAria"));
    livre.title = t("livreTitre");
  }
  // Tirer le livre : retour élastique sous le seuil, verrouillage au-delà ; sans mouvement, amorce (souris) ou révélation (tactile).
  let tire = null;
  livre.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || occupe || tire) return;
    tire = { y: e.clientY, u: 0, id: e.pointerId, bouge: false };
    livre.setPointerCapture(e.pointerId);
  });
  livre.addEventListener("pointermove", (e) => {
    if (!tire || e.pointerId !== tire.id) return;
    const dy = e.clientY - tire.y;
    if (!tire.bouge && Math.abs(dy) < 4) return;
    if (ouvert) return; // Livre déjà tiré : seul un appui le remet en place.
    tire.bouge = true;
    livre.classList.add("glisse");
    tire.u = Math.max(0, Math.min(COURSE + 3, dy / echelle()));
    placer(tire.u);
  });
  const finTire = (e) => {
    if (!tire || e.pointerId !== tire.id) return;
    const { u, bouge } = tire;
    tire = null;
    livre.classList.remove("glisse");
    if (e.type !== "pointerup") return placer(ouvert ? COURSE : 0);
    if (bouge) return u >= SEUIL ? reveler() : placer(0);
    if (ouvert) ranger();
    else if (e.pointerType === "mouse") flash(logo, "amorce", 600);
    else reveler(); // Tap tactile ou stylet : pas besoin de tirer sur un petit écran.
  };
  livre.addEventListener("pointerup", finTire);
  livre.addEventListener("pointercancel", finTire);
  livre.addEventListener("lostpointercapture", finTire);
  livre.addEventListener("click", (e) => { if (e.detail === 0) (ouvert ? ranger : reveler)(); }); // Clavier : Entrée / Espace.

  // Ouvrir : la clé entre dans la serrure, tourne d'un quart de tour, puis on navigue.
  function deverrouiller() {
    if (occupe) return;
    occupe = true;
    applyQ();
    editionLink();
    const r = serrure.querySelector(".plaque").getBoundingClientRect();
    const g = fantome || creerFantome();
    pose(g, r.left + r.width / 2, r.top + r.height / 2 + 2);
    serrure.classList.add("ouverte");
    serrure.classList.remove("proche");
    dire(t("ouverture"), 1500);
    const ms = calme.matches ? 0 : 420;
    requestAnimationFrame(() => g.classList.add("tourne"));
    setTimeout(() => location.assign(cle.href), ms);
  }
  const pose = (g, cx, cy) => { g.style.transform = `translate(${cx - 20}px, ${cy - 22}px)`; };
  function creerFantome() {
    fantome = document.createElement("div");
    fantome.className = "cle-fantome";
    fantome.setAttribute("aria-hidden", "true");
    fantome.append(cle.querySelector("svg").cloneNode(true));
    document.body.append(fantome);
    return fantome;
  }
  serrure.addEventListener("click", () => ouvert && deverrouiller());

  // Glisser la clé : le clone suit le pointeur ; près de la serrure (≈ 40 px de marge) elle s'illumine et attire la clé.
  const MARGE = 40;
  const pres = (x, y) => {
    if (!ouvert) return null;
    const r = serrure.querySelector(".plaque").getBoundingClientRect();
    return x > r.left - MARGE && x < r.right + MARGE && y > r.top - MARGE && y < r.bottom + MARGE ? r : null;
  };
  let cleDrag = null, apresGlisse = false;
  cle.addEventListener("dragstart", (e) => e.preventDefault());
  cle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || occupe || cleDrag) return;
    cleDrag = { x: e.clientX, y: e.clientY, id: e.pointerId, bouge: false };
    cle.setPointerCapture(e.pointerId);
  });
  cle.addEventListener("pointermove", (e) => {
    if (!cleDrag || e.pointerId !== cleDrag.id) return;
    if (!cleDrag.bouge) {
      if (Math.hypot(e.clientX - cleDrag.x, e.clientY - cleDrag.y) < 6) return;
      cleDrag.bouge = true;
      creerFantome();
      cle.classList.add("tenue");
      clearTimeout(indiceTimer);
      indice.classList.remove("visible");
      cle.classList.remove("armee");
    }
    const r = pres(e.clientX, e.clientY);
    serrure.classList.toggle("proche", !!r);
    if (r) pose(fantome, r.left + r.width / 2, r.top + r.height / 2 + 2);
    else pose(fantome, e.clientX, e.clientY);
  });
  const finCle = (e) => {
    if (!cleDrag || e.pointerId !== cleDrag.id) return;
    const { bouge } = cleDrag;
    cleDrag = null;
    if (!bouge) return;
    apresGlisse = true;
    setTimeout(() => { apresGlisse = false; }, 0);
    cle.classList.remove("tenue");
    serrure.classList.remove("proche");
    if (e.type === "pointerup" && pres(e.clientX, e.clientY)) return deverrouiller();
    // Lâchée ailleurs : la clé retourne en place (avec l'indice si la serrure manque).
    const g = fantome, r = cle.getBoundingClientRect();
    fantome = null;
    g.classList.add("retour");
    pose(g, r.left + r.width / 2, r.top + r.height / 2);
    setTimeout(() => g.remove(), calme.matches ? 0 : 260);
    if (!ouvert && e.type === "pointerup") refuser();
  };
  cle.addEventListener("pointerup", finCle);
  cle.addEventListener("pointercancel", finCle);
  cle.addEventListener("lostpointercapture", finCle);
  function refuser() {
    flash(cle, "refus", 500);
    dire(t("indiceCle"));
  }
  cle.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; // Ouverture dans un autre onglet : comportement du lien.
    e.preventDefault();
    if (apresGlisse || occupe) return;
    if (!ouvert) return refuser();
    if (e.detail === 0) return deverrouiller(); // Clavier : la serrure est visible, on ouvre directement.
    cle.classList.add("armee");
    dire(t("cleArmee"));
  });
  serrure.addEventListener("click", () => cle.classList.remove("armee"));
  addEventListener("pageshow", (e) => { // Retour arrière : repartir d'un état propre.
    if (!e.persisted) return;
    occupe = false;
    fantome?.remove(); fantome = null;
    serrure.classList.remove("ouverte", "proche");
    cle.classList.remove("tenue", "armee");
  });
}

Promise.all([getJSON("data/outils.json", majDe), getJSON("data/rayons.json"), getJSON("data/medias.json").catch(() => ({})), getJSON("data/alias.json").catch(() => ({})), getJSON("data/alias-themes.json").catch(() => ({})), LANG === "en" ? getJSON("data/en.json").catch(() => ({})) : {}])
  .then(([data, rs, md, al, at, en]) => {
    rayons = rs; medias = md; alias = al; aliasThemes = at;
    T = { rayons: {}, themes: {}, tags: {}, outils: {}, ...en };
    for (const r of rayons) for (const t of r.themes) rayonOf[t] = r;
    // Une fiche au thème inconnu est mise de côté (et signalée) plutôt que de faire tomber tout le catalogue.
    data = data.filter((it) => rayonOf[it.theme] || console.warn(`Fiche ignorée, thème inconnu : ${it.slug} (${it.theme})`));
    // Recherche : le français toujours, plus l'anglais quand il est chargé (les deux langues trouvent la fiche).
    const auj = new Date().toISOString().slice(0, 10);
    items = data.map((it) => {
      const e = T.outils[it.slug] || {};
      retirerPromotion(it, e, auj);
      const tags = [...(it.tags || []), ...(LANG === "en" ? (it.tags || []).map(lab.tag) : [])];
      return { ...it, coeur: !!it.coeur, _nom: [...new Set([norm(it.nom).trim(), norm(e.nom || "").trim()].filter(Boolean))], _tags: norm(tags.join(" ")), _acc: norm([it.accroche, e.accroche].join(" ")),
        _usage: norm([...(it.usage || []), ...(e.usage || [])].join(" ")),
        _hay: norm([it.nom, e.nom, it.accroche, e.accroche, it.description, e.description, it.offre, it.offre && e.offre, it.theme, lab.theme(it.theme), it.licence, ...(it.usage || []), ...(e.usage || []), ...tags, ...(it.integrations || []).flatMap((k) => [k, UI.fr.integ[k], UI.en.integ[k]])].join(" ")) };
    });
    for (const it of items) bySlug[it.slug] = it;
    pile = pileSlugs(pile);
    for (const it of items) if (it.famille && bySlug[it.famille]) (enfants[it.famille] ||= []).push(it);
    maxLot = Math.max(1, ...items.map((it) => it.lot || 1));
    readHash({ restoreFilters: true });
    render();
    if (reserve && !state.outil && location.hash) revealResults();
    if (state.outil) state.avec ? openCompare(state.outil, state.avec, false) : openFiche(state.outil, false);
  })
  .catch(() => {
    $("list").innerHTML = `<div class="empty"><p>${t("erreur")}</p>
      <button class="link-btn" type="button" onclick="location.reload()">${t("recharger")}</button></div>`;
  });
