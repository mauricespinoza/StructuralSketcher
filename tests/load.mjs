// Carga módulos de index.html (separados por marcadores "/* ==== js/… ====")
// sin DOM: sólo los que no dependen del navegador. Se evalúan en el mismo
// reino que las pruebas (new Function), con `window` y `SW` como en la app.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const HTML = fileURLToPath(new URL("../index.html", import.meta.url));

export function moduleSource(html, name) {
  const marker = "/* ==== " + name + " ====";
  const a = html.indexOf(marker);
  if (a < 0) throw new Error("module not found in index.html: " + name);
  const b = html.indexOf("/* ==== ", a + marker.length);
  return html.slice(a, b < 0 ? html.indexOf("</script>", a) : b);
}

export function loadSW(names = ["js/io/segy.js", "js/seismic/enhance.js"]) {
  const html = readFileSync(HTML, "utf8");
  const SW = {};
  const window = { SW };
  for (const n of names)
    new Function("window", "SW", moduleSource(html, n) + "\n//# sourceURL=" + n)(window, SW);
  return SW;
}
