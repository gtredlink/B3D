// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Pilote simulé sur la piste de karting : `node outils/tourKart.ts [talent 0,7 à 1] [tours]`. Donne les temps au tour et les chiffres du kart.
 * Même conduite que les karts de la circulation, mais au pas de calcul du joueur (1 ms) et avec le vrai sol de la carte.
 */
import type { Carte } from "../src/carte/types.ts";
import { ChronoCircuit, projeterCircuit, tempsTexte } from "../src/chrono.ts";
import { KART_LOCATION } from "../src/karts.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES, type LecteurSol } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { PiloteKart, Piste } from "../src/traficKarts.ts";

export function kartPret(niveau = "route"): Voiture { const v = new Voiture(KART_LOCATION); v.aides = { ...NIVEAUX[niveau].aides }; v.tempAv = v.tempAr = 70; v.placer(0, 0, 0, () => PLAT); return v; }
export const PLAT = { hauteur: 0, mu: 0.95, roulement: 0.015 };
/** Vitesse maximale (km/h), 0 à 50 km/h (s) et arrêt depuis 60 km/h (m), sur le plat. */
export function mesurerKart(niveau = "route") {
  const sol: LecteurSol = () => PLAT, v = kartPret(niveau); let t = 0, a50 = 0; for (; t < 40; t += 0.001) { v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol); if (!a50 && v.u > 50 / 3.6) a50 = t; } const vmax = v.u * 3.6;
  const w = kartPret(niveau); w.placer(0, 0, 0, sol, 60 / 3.6); let d = 0, ecart = 0; for (let k = 0; k < 9000 && w.u > 0.2; k++) { w.pas({ ...COMMANDES_NEUTRES, freinAvant: 1 }, sol); d += w.u * 0.001; ecart = Math.max(ecart, Math.abs(w.cap)); } return { vmax, a50, arret: d, ecart };
}
export interface BilanKart { tours: { temps: number; secteurs: number[]; valide: boolean }[]; bordMax: number; vMax: number; roulisMax: number; glissadeMax: number; chute: string }
export function roulerKart(carte: Carte, o: { talent?: number; tours?: number; alea?: () => number; pas?: number } = {}): BilanKart {
  const q = carte.circuit!, c = q.points, L = c.points.length * c.pas, rang = Math.round(q.ligne / c.pas), piste = new Piste(c, rang), v = kartPret(), p = new PiloteKart(v, o.talent ?? 0.97, 0, 1, o.alea ?? (() => 0.99)), dep = carte.departs[0], chrono = new ChronoCircuit({ id: "k", longueur: L, ligne: q.ligne, secteurs: q.secteurs });
  piste.regler(v.aides.adherence * 0.95); v.placer(dep.x, dep.z, dep.cap, carte.lireSol); const b: BilanKart = { tours: [], bordMax: -9, vMax: 0, roulisMax: 0, glissadeMax: 0, chute: "" }, pas = o.pas ?? 0.001, N = Math.round(0.01 / pas); let passages: number[] = [], i = -1;
  for (let k = 0; k < 100 * 200 * ((o.tours ?? 1) + 1); k++) {
    p.situer(piste); const cmd = p.conduire(piste, [], 0.01); for (let j = 0; j < N; j++) v.pas(cmd, carte.lireSol, pas); if (v.chute) { b.chute = v.raisonChute; return b; }
    const s = projeterCircuit(c, v.x, v.z, i); i = s.i; b.bordMax = Math.max(b.bordMax, s.bord); b.vMax = Math.max(b.vMax, v.u * 3.6); b.roulisMax = Math.max(b.roulisMax, Math.abs(v.roulis)); b.glissadeMax = Math.max(b.glissadeMax, Math.abs(v.glissade));
    for (const e of chrono.avancer(0.01, s.s, s.bord, v.vitesse * 0.02, "k", "")) { if (e.genre === "secteur") passages.push(e.temps); if (e.genre === "tour") { b.tours.push({ temps: e.temps, secteurs: passages, valide: e.tour !== null }); passages = []; if (b.tours.length >= (o.tours ?? 1)) return b; } }
  }
  b.chute = "tour jamais bouclé"; return b;
}
if (import.meta.main) {
  const fs = await import("node:fs"), { telechargerCarteReelle } = await import("../src/carte/mondeReel.ts"), { construireCarteMonde } = await import("../src/carte/mondeProcedural.ts"), [talent = "0.97", tours = "2"] = process.argv.slice(2);
  const m = mesurerKart(); console.log(`pointe ${m.vmax.toFixed(1)} km/h, 0 à 50 km/h en ${m.a50.toFixed(1)} s, arrêt depuis 60 km/h en ${m.arret.toFixed(1)} m`);
  const carte = construireCarteMonde(await telechargerCarteReelle("public/cartes/karting", async (f) => JSON.parse(fs.readFileSync(f, "utf8"))), () => false), b = roulerKart(carte, { talent: Number(talent), tours: Number(tours) });
  for (const t of b.tours) console.log(`tour ${tempsTexte(t.temps, 2)}${t.valide ? "" : " (non valable)"}, passages ${t.secteurs.map((s) => tempsTexte(s, 2)).join(" ")}`); console.log(b.chute || "sans chute", `, bord ${b.bordMax.toFixed(2)} m, pointe ${b.vMax.toFixed(0)} km/h, roulis ${(b.roulisMax * 57.3).toFixed(1)}°, glissade ${(b.glissadeMax * 57.3).toFixed(0)}°`);
}
