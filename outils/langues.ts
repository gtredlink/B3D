// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Relève les textes français candidats du code et liste, par langue, ceux que t() ne traduit pas.
// node outils/langues.ts [code] [--tout]   (les descriptions longues de véhicules ne sont pas relevées)
import { readdirSync, readFileSync } from "node:fs";
import { CHARGEURS, definirDictionnaire, t } from "../src/langues.ts";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";

const racine = new URL("../", import.meta.url);
const lire = (f: string) => readFileSync(new URL(f, racine), "utf8");
// Fichiers qui écrivent du texte à l'écran.
const SOURCES = ["codeRoute", "courrier", "teintesUsine", "carte/explo/session", "carte/explo/carteSimple", "carte/explo/sourcesReelles", "vieBus", "lignesBus", "vieSecours", "interventions", "main", "vueEpave", "parcs", "showroom", "reperesCarte", "acces", "scenarios", "livraisons", "lieux", "garage", "usure", "pannes", "devis", "valeur", "enseignes", "entrees", "mobile", "hud", "heure", "camera", "sauvegarde", "physique/aides", "physique/boite", "physique/energie", "panneauEnergie", "panneauRegulateur", "physique/regulateur", "physique/maintienVoie", "physique/conduiteAuto", "physique/moto", "traficKarts", "panneauAides"];
const propres = new Set([...MOTOS, ...VOITURES].flatMap((f) => [f.nom, f.architecture, f.description, f.marque ?? ""]));
// Noms propres, noms de touches, polices et panneau de mesures : laissés tels quels.
for (const s of ["Col des Cimes", "Ligne droite A1", "Piste 4×4 / Trail", "Autodrome (Circuit)", "Garage BD", "C'est carré !", "C'est sûr", "Boulon & Fils", "La Clé de Douze", "Bielle Époque", "Bielles & Béquilles", "La Boîte à Fracas", "Zéro Souci Autos", "Dédé la Bonne Affaire", "Presque Neuf & Fils", "Segoe UI", "Space", "Semicolon", "Backspace", "Escape", "Enter", "Orientation", "Mouvement", "Accelerometer", "Ultra", "Burn", "Dérapage", "Wheeling", "Stoppie"]) propres.add(s);
const candidats = new Map<string, string>();

function ajouter(brut: string, fichier: string) {
  // Les trous ${…} deviennent {0}, {1}…, remplacés ensuite par un nombre pour l'essai.
  const s = brut.replace(/\\n/g, "\n").replace(/\\(.)/g, "$1").trim();
  if (!/\p{L}{3}/u.test(s) || propres.has(s)) return;
  // Du français : un accent, ou une majuscule suivie d'une espace et d'un mot.
  if (!/[éèêàâçîïôûùœ’]|^\p{Lu}\p{Ll}+($| )/u.test(s)) return;
  if (/ {4}/.test(s)) return;
  if (/^[\w.#-]+$/.test(s) && !/^\p{Lu}/u.test(s) || /[<>{};=]{2}|^[#.]|px |rgba|\bfunction\b/.test(s)) return;
  if (!candidats.has(s)) candidats.set(s, fichier);
}

for (const nom of SOURCES) {
  const code = lire(`src/${nom}.ts`).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/([;{),]) *\/\/ .*$/gm, "$1");
  let n = 0;
  for (const m of code.matchAll(/"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\$]|\\.|\$(?!\{)|\$\{(?:[^{}`]|\{[^{}]*\}|`[^`]*`)*\})*)`/g)) {
    n = 0;
    ajouter(m[1] ?? m[2].replace(/\$\{(?:[^{}`]|\{[^{}]*\}|`[^`]*`)*\}/g, () => `{${n++}}`), nom);
  }
}
const html = lire("index.html").replace(/<(style|script|svg)[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, "");
for (const m of html.matchAll(/(?:aria-label|title|placeholder)="([^"]+)"|>([^<>]+)</g)) ajouter((m[1] ?? m[2]).replace(/&amp;/g, "&"), "index.html");

const [filtre] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
for (const [code, charger] of Object.entries(CHARGEURS)) {
  if (filtre && code !== filtre) continue;
  const d = (await charger()).default;
  definirDictionnaire(code as keyof typeof CHARGEURS, d);
  // Couvert : clé exacte, ou traduit par un gabarit ou un assemblage.
  const manque = [...candidats].filter(([s]) => !Object.hasOwn(d, s) && t(s.replace(/\{\d\}/g, "7")) === s.replace(/\{\d\}/g, "7"));
  console.log(`${code} : ${Object.keys(d).length} textes, ${manque.length} candidats sans traduction (sur ${candidats.size})`);
  if (filtre || process.argv.includes("--tout")) for (const [s, f] of manque) console.log(`  [${f}] ${JSON.stringify(s)}`);
}
