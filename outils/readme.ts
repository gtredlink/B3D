// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Tableaux de véhicules du README, tirés du catalogue. `node outils/readme.ts --ecrire` les met à jour ; sans option, code 1 s'ils sont périmés (vérifié aussi par tests/readme.test.ts). */
import { readFileSync, writeFileSync } from "node:fs";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";

const chemin = new URL("../README.md", import.meta.url);
type Ligne = { nom: string; categorie: string; architecture: string; masse: number; couple: readonly (readonly [number, number])[] };
const ligne = (f: Ligne) => `| ${f.nom} | ${f.categorie} | ${f.architecture} | ${Math.round(f.couple.reduce((m, [t, n]) => Math.max(m, (n * t) / 7023.5), 0))} ch | ${f.masse} kg |`;
const tableau = (titre: string, l: readonly Ligne[]) => `<details>\n<summary>${titre} (${l.length})</summary>\n\n| Modèle | Catégorie | Architecture | Puissance | Masse |\n|---|---|---|---|---|\n${l.map(ligne).join("\n")}\n\n</details>`;
/** Le README avec ses tableaux à jour. */
export function readmeAJour(texte = readFileSync(chemin, "utf8")): string {
  const a = texte.indexOf("## Véhicules ("), b = texte.indexOf("\n## ", a + 5);
  return `${texte.slice(0, a)}## Véhicules (${MOTOS.length + VOITURES.length})\n\n${tableau("Motos", MOTOS)}\n\n${tableau("Voitures", VOITURES)}\n${texte.slice(b)}`;
}
if (process.argv[1]?.endsWith("readme.ts")) {
  const avant = readFileSync(chemin, "utf8"), apres = readmeAJour(avant);
  if (process.argv.includes("--ecrire")) writeFileSync(chemin, apres); else if (avant !== apres) { console.log("README périmé : node outils/readme.ts --ecrire"); process.exitCode = 1; }
}
