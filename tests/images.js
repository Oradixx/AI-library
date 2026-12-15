// Bibliothèque chargée, dans la console de chaque édition
// await import("./tests/images.js").then(m => m.verifier())
export async function verifier() {
  const it = items.find((it) => !isSkill(it) && medias[it.slug]?.logo);
  const template = document.createElement("template");
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;top:0;visibility:hidden";
  document.body.append(box);
  try {
    for (const thumb of [false, true]) {
      const min = thumb ? 16 : 8;
      for (const [w, h] of [[null, null], [0, 0], [1, 1], [min - 1, min], [min, min - 1], [min, min]]) {
        const svg = w === null ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>' : `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"/>`;
        const url = w !== 0 ? "data:image/svg+xml," + encodeURIComponent(svg) : "data:image/png,invalid";
        template.innerHTML = logo(it, thumb ? url : "");
        const img = template.content.firstElementChild;
        img.src = url;
        img.loading = "eager";
        await new Promise((resolve) => {
          img.onload = img.onerror = resolve;
          box.replaceChildren(img);
        });
        const expected = w !== null && (w < min || h < min) ? ".mono" : thumb ? ".thumb.ok" : ".logo.ok";
        if (!box.firstElementChild.matches(expected)) throw Error(`${w}×${h} → ${expected}`);
      }
    }
  } finally {
    box.remove();
  }
}
