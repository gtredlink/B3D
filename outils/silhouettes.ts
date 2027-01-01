// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Silhouettes des circuits pour les cartes du menu, tirées des tracés du jeu. node outils/silhouettes.ts --ecrire (contrôlé par tests/silhouettes.test.ts). */
import { lireTrace, type TraceCircuit } from "../src/carte/circuit.ts";
import { readdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
const DOSSIER = new URL("../public/cartes/", import.meta.url), SORTIE = new URL("../src/carte/silhouettes.ts", import.meta.url), POINTS = 90, COTE = 60;
/** Rend le chemin SVG dans un carré de `COTE`, et la longueur en mètres. */
export function silhouette(t: TraceCircuit): { d: string; m: number } {
  const P = lireTrace(t).points.map((p) => [p.x, p.z]), n = P.length; let m = 0; for (let i = 0; i < n; i++) m += Math.hypot(P[i][0] - P[(i + 1) % n][0], P[i][1] - P[(i + 1) % n][1]);
  const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), l = Math.max(...xs) - x0, h = Math.max(...zs) - z0, e = (COTE - 8) / Math.max(l, h), ox = (COTE - l * e) / 2, oz = (COTE - h * e) / 2;
  return { d: `M${Array.from({ length: POINTS }, (_, k) => { const p = P[Math.floor((k * n) / POINTS)]; return `${((p[0] - x0) * e + ox).toFixed(1)} ${((p[1] - z0) * e + oz).toFixed(1)}`; }).join("L")}Z`, m: Math.round(m) };
}
export function fichier(): string {
  const tete = readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 4).join("\n"), L = readdirSync(DOSSIER).sort().filter((n) => existsSync(new URL(`${n}/circuit.json`, DOSSIER))).map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify(silhouette((JSON.parse(readFileSync(new URL(`${n}/circuit.json`, DOSSIER), "utf8")) as TraceCircuit)))},`);
  return `${tete}\n/** Écrit par \`node outils/silhouettes.ts --ecrire\` : forme (chemin SVG, carré de ${COTE}) et longueur (m) de chaque circuit. */\nexport const SILHOUETTES: Record<string, { d: string; m: number }> = {\n${L.join("\n")}\n};\n`;
}
if (process.argv[1]?.endsWith("silhouettes.ts")) { if (process.argv.includes("--ecrire")) writeFileSync(SORTIE, fichier()); else console.log(fichier()); }
