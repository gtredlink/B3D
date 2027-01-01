// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Écrit public/LICENCES.txt : licences de ce que le jeu publié embarque (bibliothèques importées par src/, données des cartes).
 *   node outils/licences.ts            → compare et signale les dépendances de package.json que le jeu n'importe pas
 *   node outils/licences.ts --ecrire   → réécrit le fichier
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const lire = (chemin: string) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const liste = (chemin: string) => (readdirSync(new URL(`../${chemin}`, import.meta.url), { recursive: true }) as string[]).sort();

/** Dépendances de package.json réellement importées par le jeu, et les autres. */
export function dependances(): { livrees: string[]; inutiles: string[] } {
  const code = liste("src").filter((f) => /\.(ts|css)$/.test(f)).map((f) => lire(`src/${f}`)).join("\n") + lire("index.html");
  const noms = Object.keys((JSON.parse(lire("package.json")) as { dependencies: Record<string, string> }).dependencies);
  const importee = (n: string) => new RegExp(`(from|import)\\s*\\(?\\s*["']${n}(/[^"']*)?["']`).test(code);
  return { livrees: noms.filter(importee), inutiles: noms.filter((n) => !importee(n)) };
}

/** Mentions des cartes livrées (public/cartes), une fois chacune, avec les cartes qui les portent. */
function mentions(): string[] {
  const par = new Map<string, string[]>();
  for (const f of liste("public/cartes").filter((f) => f.endsWith("index.json"))) {
    const c = JSON.parse(lire(`public/cartes/${f}`)) as { nom: string; sources: string[] };
    for (const s of c.sources) par.set(s, [...(par.get(s) ?? []), c.nom]);
  }
  return [...par].map(([s, noms]) => `- ${s}\n  Cartes : ${noms.join(", ")}.`);
}

/** Bouts de code que la construction ajoute au jeu, sans figurer dans les dépendances. */
const CONSTRUCTION = ["vite"];

/** Dossier d'une bibliothèque, cherché comme le fait Node : ici, puis en remontant. */
function dossier(nom: string): string {
  for (let d = "", k = 0; k < 8; d += "../", k++) if (existsSync(new URL(`../${d}node_modules/${nom}/package.json`, import.meta.url))) return `${d}node_modules/${nom}`;
  throw new Error(`bibliothèque introuvable : ${nom}`);
}
const fiche = (nom: string) => JSON.parse(lire(`${dossier(nom)}/package.json`)) as { version: string; license: string; dependencies?: Record<string, string> };
/** Les bibliothèques importées et celles dont elles ont besoin : tout cela part avec le jeu. */
const avecLesLeurs = (noms: string[]) => { const l = [...noms]; for (const n of l) for (const d of Object.keys(fiche(n).dependencies ?? {})) if (!l.includes(d)) l.push(d); return l; };
const bibliotheque = (nom: string) => {
  const p = fiche(nom), fichier = readdirSync(new URL(`../${dossier(nom)}`, import.meta.url)).find((f) => /^licen[cs]e(\.\w+)?$/i.test(f));
  let texte = fichier ? lire(`${dossier(nom)}/${fichier}`) : "";
  // La licence de Vite est suivie de celles de ses propres outils, qui ne sont pas livrés.
  texte = texte.split(/\n# Licenses of bundled dependencies/)[0].trim();
  return `---- ${nom} ${p.version} (${p.license}) ----\n\n${texte}`;
};

export function texte(): string {
  return [
    "B3D : licences des composants livrés avec le jeu",
    "Fichier écrit par « node outils/licences.ts --ecrire » ; ne pas le modifier à la main.",
    "Le jeu lui-même est publié sous licence GPL-3.0-only : https://github.com/gtredlink/B3D",
    "",
    "== Bibliothèques embarquées ==",
    "",
    ...avecLesLeurs(dependances().livrees).map(bibliotheque),
    "",
    "== Code ajouté à la construction ==",
    "",
    ...CONSTRUCTION.map(bibliotheque),
    "",
    "== Données des cartes livrées ==",
    "",
    ...mentions(),
    "",
    "OpenStreetMap, licence ODbL : https://www.openstreetmap.org/copyright",
    "Licence Ouverte 2.0 (IGN) : https://www.etalab.gouv.fr/licence-ouverte-open-licence",
    "Datenlizenz Deutschland, dl-de/by-2-0 : https://www.govdata.de/dl-de/by-2-0",
    "",
    "== Données lues en ligne par l'exploration d'un lieu réel (non livrées) ==",
    "",
    "- © les contributeurs d'OpenStreetMap (ODbL), par Overpass et Nominatim.",
    "- IGN Géoplateforme : BD TOPO, RGE ALTI, Plan IGN (Licence Ouverte 2.0).",
    "- Relief hors de France : tuiles « Terrarium » (jeu public elevation-tiles-prod, tiré notamment de SRTM et d'EU-DEM).",
    "",
    "La version de bureau ajoute Electron et Chromium : leurs licences accompagnent l'application.",
    "",
  ].join("\n");
}

if (process.argv[1]?.endsWith("licences.ts")) {
  const { inutiles } = dependances();
  if (inutiles.length) console.log(`Dépendances de package.json que le jeu n'importe pas : ${inutiles.join(", ")}`);
  if (process.argv.includes("--ecrire")) writeFileSync(new URL("../public/LICENCES.txt", import.meta.url), texte());
  else console.log(lire("public/LICENCES.txt") === texte() ? "public/LICENCES.txt à jour" : "public/LICENCES.txt à réécrire (--ecrire)");
}
