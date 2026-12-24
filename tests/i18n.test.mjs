// Idioma: el diccionario incrustado y el traductor.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { moduleSource } from "./load.mjs";

const html = readFileSync(fileURLToPath(new URL("../index.html", import.meta.url)), "utf8");
let fails = 0;
const ok = (name, cond, extra = "") => {
  if (cond) console.log("  ok   " + name);
  else { fails++; console.log("  FAIL " + name + " " + extra); }
};

const dict = JSON.parse(/<script type="application\/json" id="i18n-es">([\s\S]*?)<\/script>/.exec(html)[1]);
const src = moduleSource(html, "js/i18n.js");
const cut = src.slice(src.indexOf("(function () {") + 14, src.indexOf("  const i18n = createI18n("));
const makeTranslator = new Function(cut + "\nreturn makeTranslator;")();
const t = makeTranslator(dict);
const holes = (s) => s.match(/\{\d*\}/g) || [];

ok("los huecos coinciden", Object.entries(dict).every(([k, v]) => {
  const n = holes(k).length, hv = holes(v);
  return hv.some((x) => x !== "{}") ? hv.every((x) => Number(x.slice(1, -1)) < n) : hv.length === n;
}));
const mal = Object.entries(dict).filter(([k, v]) => !holes(k).length && t(k) !== v);
ok("cada texto fijo sale como está escrito", mal.length === 0, mal.slice(0, 3).join(" | "));
ok("texto con hueco", t("Delete fault") === "Eliminar falla", t("Delete fault"));
ok("lo desconocido queda igual", t("Fm. Lo Valle") === "Fm. Lo Valle");

const body = html.slice(html.indexOf("</svg>\n\n<header>"), html.indexOf("<footer>")).replace(/<!--[\s\S]*?-->/g, "");
const igual = new Set(["StructuralSketcher", "auto", "auto (bw / 3)", "Kink"]);
const tips = [...body.matchAll(/ title="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)));
const faltan = tips.filter((s) => !igual.has(s) && t(s) === s);
ok("todos los globos de ayuda tienen traducción", faltan.length === 0, faltan.slice(0, 5).join(" | "));

if (fails) process.exit(1);
console.log("Todo en orden");
