// Depuis la racine : git show 10ec4c6:app.js | node tests/mesure.mjs -
// Puis : node tests/mesure.mjs
// Même catalogue local, sans réseau ni calcul de mise en page.
import { readFileSync } from "node:fs";
import { catalogue } from "./catalogue.mjs";

const { run, elements } = await catalogue("fr", process.argv[2] === "-" ? readFileSync(0, "utf8") : undefined);
console.log(process.version, run("items.length"), "fiches · médiane de 21 passages en ms");
for (const hash of ["q=ia", "q=code+ia", "q=gratuit", "vue=catalogue", "rayon=Lire+et+apprendre&theme=*"]) {
  const render = run(`() => { location.hash = "#${hash}"; readHash(); render(); }`);
  for (let i = 0; i < 5; i++) render();
  const times = Array.from({ length: 21 }, () => {
    const start = performance.now();
    render();
    return performance.now() - start;
  });
  const rows = elements.list.innerHTML.match(/data-outil=/g)?.length || 0;
  console.log(hash, rows, "lignes", times.sort((a, b) => a - b)[10].toFixed(2));
}
