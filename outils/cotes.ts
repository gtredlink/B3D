// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Relit un relevé de prix et écrit `src/cotes.ts`. node outils/cotes.ts prix.json [--ecrire]
 * Neuf `null` : plus produite, ou jamais vendue neuve ici (importation) ; seulement d'occasion dans le jeu. Sans `--ecrire` : contrôle seulement, avec les plus gros écarts face aux prix du jeu. Une fiche refusée garde son prix calculé.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { Cote } from "../src/cotes.ts";
import { MOTOS } from "../src/motos.ts";
import { prixVehicule } from "../src/valeur.ts";
import { VOITURES } from "../src/voitures.ts";

interface Releve { modele: string; debut: number; fin: number | null; neuf: number | null; occasion: { bas: number; moyen: number; haut: number; kmBas: number; kmHaut: number }; collection?: boolean; sur: "modele" | "voisin" | "incertain" }
const [fichier, ...options] = process.argv.slice(2), ecrire = options.includes("--ecrire");
if (!fichier) { console.error("node outils/cotes.ts prix.json [--ecrire]"); process.exit(1); }
const releves = JSON.parse(readFileSync(fichier, "utf8")) as Record<string, Releve>, AN = new Date().getFullYear();

/** Ce qui cloche dans un relevé, ou `""`. */
function defaut(r: Releve): string {
  const o = r.occasion, n = [o?.bas, o?.moyen, o?.haut, o?.kmBas, o?.kmHaut];
  if (n.some((x) => typeof x !== "number" || !Number.isFinite(x) || x < 0)) return "chiffre manquant";
  if (!Number.isInteger(r.debut) || (r.fin !== null && !Number.isInteger(r.fin)) || (r.neuf !== null && !(Number.isFinite(r.neuf) && r.neuf > 0))) return "année ou prix neuf illisible";
  if (!(o.bas < o.moyen && o.moyen < o.haut)) return "bas < moyen < haut non tenu";
  if (o.bas < 300 || o.haut > 100e6) return "prix hors de toute vraisemblance";
  if (o.kmBas <= o.kmHaut) return "kilométrages inversés";
  if (!(r.debut >= 1920 && r.debut <= AN + 1) || (r.fin !== null && r.fin < r.debut)) return "années incohérentes";
  if (r.neuf !== null && r.fin !== null && r.fin < AN - 1) return `vendue neuve alors qu'arrêtée en ${r.fin}`;
  // Neuf : une occasion plus chère que le neuf n'existe que pour les séries convoitées.
  if (r.neuf !== null && !r.collection && o.haut > r.neuf * 1.1) return "occasion plus chère que le neuf";
  return "";
}

/** Au-delà du million, l'écart est resserré : une pièce de musée reste un rêve lointain, pas un achat impossible. */
const jouable = (p: number) => (p <= 1e6 ? p : Math.round((1e6 * Math.sqrt(p / 1e6)) / 1e4) * 1e4);

/** Trois états bien séparés : l'annonce varie de ±6 % autour, sans jamais croiser la voisine. */
const arrondi = (p: number) => Math.round(p / 50) * 50;
/** Prix catalogue de l'époque des modèles arrêtés : `outils/releves/prix-origine.json`. */
const origines = JSON.parse(readFileSync(new URL("./releves/prix-origine.json", import.meta.url), "utf8")) as Record<"voiture" | "moto", Record<string, number>>;
/** Cotes tenues à la main, absentes du grand relevé. */
const complements = JSON.parse(readFileSync(new URL("./releves/prix-complements.json", import.meta.url), "utf8")) as Record<"voiture" | "moto", Record<string, Cote>>;
const lignes: string[] = [], refus: string[] = [], ecarts: [number, string][] = [];
for (const [genre, parc] of [["voiture", VOITURES], ["moto", MOTOS]] as const) {
  lignes.push(`  ${genre}: {`);
  for (const f of parc) {
    const r = (genre === "moto" ? releves[`${f.id}_moto`] : undefined) ?? releves[f.id], d = r ? r.sur === "incertain" ? "modèle incertain" : defaut(r) : "absent du relevé";
    if (d && complements[genre][f.id]) { const c = { ...complements[genre][f.id], ...(origines[genre][f.id] ? { origine: origines[genre][f.id] } : {}) }; lignes.push(`    ${JSON.stringify(f.id)}: { ${Object.entries(c).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ")} },`); continue; }
    if (d) { refus.push(`${f.id} : ${d}`); continue; }
    // Série convoitée encore au tarif : ses occasions restent sous le neuf, sinon personne ne les achèterait dans le jeu.
    const tasse = Math.min(jouable(r.occasion.haut) / r.occasion.haut, r.neuf === null ? 1 : (0.97 * jouable(r.neuf)) / r.occasion.haut);
    const { kmBas, kmHaut } = r.occasion, haut = arrondi(r.occasion.haut * tasse), moyen = arrondi(Math.min(r.occasion.moyen * tasse, haut * 0.88)), bas = arrondi(Math.min(r.occasion.bas * tasse, moyen * 0.87)), c: Cote = { debut: r.debut, fin: r.fin, neuf: r.neuf === null ? null : jouable(r.neuf), bas, moyen, haut, kmBas, kmHaut, ...(r.neuf === null && origines[genre][f.id] ? { origine: origines[genre][f.id] } : {}), ...(r.collection === true ? { collection: true as const } : {}) };
    lignes.push(`    ${JSON.stringify(f.id)}: { ${Object.entries(c).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ")} },`);
    const jeu = prixVehicule(f), vrai = r.neuf ?? moyen; ecarts.push([Math.abs(Math.log(vrai / jeu)), `${f.id} : jeu ${Math.round(jeu)}, relevé ${vrai} (${r.neuf === null ? "occasion" : "neuf"})`]);
  }
  lignes.push("  },");
}
const inconnus = Object.keys(releves).filter((id) => ![...VOITURES, ...MOTOS].some((f) => f.id === id));
console.log(`${ecarts.length} retenus, ${refus.length} refusés`);
if (refus.length) console.log("Refusés :\n  " + refus.join("\n  "));
if (inconnus.length) console.log("Sans fiche dans le jeu : " + inconnus.join(", "));
console.log("Plus gros écarts :\n  " + ecarts.sort((a, b) => b[0] - a[0]).slice(0, 25).map((e) => e[1]).join("\n  "));
if (ecrire) {
  const p = new URL("../src/cotes.ts", import.meta.url), s = readFileSync(p, "utf8"), i = s.indexOf("export const COTES");
  writeFileSync(p, `${s.slice(0, i)}export const COTES: Record<"voiture" | "moto", Readonly<Record<string, Cote>>> = {\n${lignes.join("\n")}\n};\n`);
  console.log("src/cotes.ts écrit");
}
