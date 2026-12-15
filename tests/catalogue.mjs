import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const lire = (f) => readFileSync(f, "utf8");

// Exécuter le chargement et le rendu réels sans navigateur ni accès réseau.
export async function catalogue(lang, source = lire("app.js")) {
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
  await run(source);
  assert.match(elements.list.innerHTML, /class="entry/);
  return { run, elements };
}
