// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Construit la carte de la piste de karting à partir de son relevé : `node outils/carteKarting.ts [dossier de sortie]`.
 * Le relevé (`outils/releves/karting.json`) donne l'axe tous les mètres environ dans le sens horaire, la largeur, le relief et les abords ;
 * ses sources sont dans README, « Karting des Trois Ormes ». Les barrières trop proches de la piste sont écartées ici.
 */
import fs from "node:fs";
import type { AmenagementKarting, GenreBoite, IndexReel, TraceCircuit, TuileReelle } from "../src/carte/tuileReelle.ts";

interface Releve {
  axe: number[]; relief: number[]; sol: string; barrieres: number[][]; pneus: number[][]; annexes: AmenagementKarting["annexes"];
  boites: [GenreBoite, number, number, number, number, number, number][]; reperes: { ligne: number; stand: number; s: number[] };
}
const sortie = process.argv[2] ?? "public/cartes/karting", R = JSON.parse(fs.readFileSync(new URL("./releves/karting.json", import.meta.url), "utf8")) as Releve;
/** Portions nommées : distance depuis le premier point du relevé (m), vitesse indicative (km/h). */
const PORTIONS: [number, string, number][] = [[0, "Grande Ligne Droite", 75], [98, "Épingle du Club", 45], [232, "La Descente", 65], [312, "Le Bas des Ormes", 65], [388, "La Grande Boucle", 60], [525, "Le Couloir", 60], [610, "Les Esses du Bois", 50], [715, "Épingle du Raccord", 40], [800, "La Louche", 40], [862, "La Grande Diagonale", 80], [1030, "Virage du Portail", 45], [1085, "Ligne de Départ", 70], [1178, "Le Tire-Bouchon", 40], [1325, "Le Retour", 65], [1398, "Le Double Droit", 55]];

// ----- Axe rééchantillonné au pas constant -----
const n0 = R.axe.length / 4, brut = Array.from({ length: n0 }, (_, i) => [0, 1, 2, 3].map((k) => R.axe[i * 4 + k] / 100)), cumul = [0];
for (let i = 0; i < n0; i++) { const a = brut[i], b = brut[(i + 1) % n0]; cumul.push(cumul[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
const L = cumul[n0], n = Math.round(L), axe: number[][] = []; let j = 0;
for (let i = 0; i < n; i++) { const s = (i * L) / n; while (cumul[j + 1] < s) j++; const t = (s - cumul[j]) / (cumul[j + 1] - cumul[j]), a = brut[j], b = brut[(j + 1) % n0]; axe.push([0, 1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t)); }
const rang = (m: number) => Math.round((m / L) * n) % n, duReleve = (i: number) => rang(cumul[i]);
const ecarts = (v: number[], k: number) => { let p = 0; return v.map((q) => { const e = Math.round(q * k); const d = e - p; p = e; return d; }); };
const seconds = (v: number[]) => { const e = ecarts(v, 1000); return e.map((q, i) => (i < 2 ? q : q - e[i - 1])); }, X = seconds(axe.map((p) => p[0])), Z = seconds(axe.map((p) => p[1])), Y = seconds(axe.map((p) => p[2]));

/** Distance au bord de piste, négative dessus, et sens où s'en écarter. */
const bord = (x: number, z: number) => { let m = Infinity, k = 0; axe.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z) - p[3]; if (d < m) { m = d; k = i; } }); const p = axe[k], d = Math.hypot(p[0] - x, p[1] - z) || 1; return { m, ux: (x - p[0]) / d, uz: (z - p[1]) / d }; };
/** Ligne resserrée à deux mètres et tenue à l'écart de la piste. */
const ecarter = (l: number[], garde: number) => {
  const out: number[] = []; for (let i = 0; i + 3 < l.length; i += 2) { const [x0, z0, x1, z1] = l.slice(i, i + 4).map((v) => v / 10), m = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2)); for (let k = i ? 1 : 0; k <= m; k++) { let x = x0 + ((x1 - x0) * k) / m, z = z0 + ((z1 - z0) * k) / m; for (let e = 0; e < 6; e++) { const b = bord(x, z); if (b.m >= garde) break; x += b.ux * (garde - b.m + 0.05); z += b.uz * (garde - b.m + 0.05); } out.push(Math.round(x * 10), Math.round(z * 10)); } }
  return out;
};
const ligne = duReleve(R.reperes.ligne);
const trace: TraceCircuit = {
  v: 1, pts: axe.flatMap((_, i) => [X[i], Z[i], Y[i]]), devers: axe.map(() => 0), demi: ecarts(axe.map((_, i) => { let s = 0; for (let k = -7; k <= 7; k++) s += axe[(i + k + axe.length) % axe.length][3]; return s / 15; }), 100), cuvettes: [], portions: PORTIONS.map(([m, nom, v]) => [rang(m), nom, v]), ligne, secteurs: R.reperes.s.map(duReleve), aires: [], ponts: [],
  karting: {
    barrieres: R.barrieres.map((l) => ecarter(l, 2.1)), pneus: R.pneus.map((l) => ecarter(l, 1.7)), annexes: R.annexes.map(([g, l, p]) => [g, l, p]), boites: R.boites,
    stands: [178.5, 50.5, Math.atan2(154 - 178.5, -(54 - 50.5))], grille: Array.from({ length: 13 }, (_, i) => [2.5 + i * 3.6, i % 2 ? 1.7 : -1.7]),
  },
};
// ----- Relief : il rejoint l'altitude de la piste à ses abords -----
const lisse = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const relief = R.relief.map((h, k) => { const x = -500 + (k % 51) * 20, z = -500 + Math.floor(k / 51) * 20; let m = Infinity, y = 0; for (const p of axe) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < m) { m = d; y = p[2]; } } const w = lisse(12, 60, m); return y * (1 - w) + (h / 100) * w; });
const tuile: TuileReelle = { v: 1, h: ecarts(relief, 20), sol: R.sol, bat: [] }, moyen = Math.round(relief.reduce((s, v) => s + v, 0) / relief.length);
const index: IndexReel = { v: 1, id: "karting", nom: "Karting des Trois Ormes", origine: { e: 1500, n: 1500 }, cote: 3, tuiles: ["1_1"], sources: ["© les contributeurs d'OpenStreetMap (ODbL)", "orthophotographie et relief © IGN, BD ORTHO et RGE ALTI, Licence Ouverte 2.0 [données modifiées]"], loin: { pas: 500, h: Array(49).fill(moyen) } };
fs.mkdirSync(sortie, { recursive: true });
for (const [nom, o] of [["index", index], ["circuit", trace], ["1_1", tuile]] as const) fs.writeFileSync(`${sortie}/${nom}.json`, JSON.stringify(o));
const aire = axe.reduce((s, p, i) => { const q = axe[(i + 1) % n]; return s + p[0] * q[1] - p[1] * q[0]; }, 0) / 2;
console.log(`${L.toFixed(1)} m, ${n} points, ${aire > 0 ? "sens horaire" : "SENS ANTIHORAIRE"}, largeur ${(2 * Math.min(...axe.map((p) => p[3]))).toFixed(1)} à ${(2 * Math.max(...axe.map((p) => p[3]))).toFixed(1)} m`);
