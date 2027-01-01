// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Conducteur simulé sur un tour complet du circuit, avec la physique du jeu : `node outils/tourCircuit.ts [voiture|moto] [id] [adhérence visée]`.
 * Il suit une allure calculée d'avance (virages, freinages, bosses) et vise l'axe devant lui,
 * plus loin à moto au-delà de 125 km/h : trop près, il ondule, même sur un sol plat.
 */
import type { PointsCircuit } from "../src/carte/circuit.ts";
import { ChronoCircuit, projeterCircuit, tempsTexte, type EvenementTour } from "../src/chrono.ts";
import type { Carte } from "../src/carte/types.ts";
import { MOTOS } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES, Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId } from "../src/voitures.ts";

/** Vitesse visée en chaque point : adhérence latérale `lat` (m/s²), freinage `frein`, plafond `vmax`, et pas de décollage sur les bosses. */
export function allure(c: PointsCircuit, lat: number, frein: number, vmax: number): Float64Array {
  const n = c.points.length, v = new Float64Array(n);
  for (let i = 0; i < n; i++) { let k = 0; for (let j = -2; j <= 2; j++) k += Math.abs(c.points[(i + j + n) % n].courbure) / 5; const bosse = (c.pentes[(i + n - 4) % n] - c.pentes[(i + 4) % n]) / (8 * c.pas); v[i] = Math.min(vmax, Math.sqrt(lat / Math.max(k, 1e-5)), bosse > 0 ? Math.sqrt(6 / bosse) : vmax); }
  for (let i = 2 * n - 1; i >= 0; i--) { const a = i % n, b = (i + 1) % n; v[a] = Math.min(v[a], Math.sqrt(v[b] ** 2 + 2 * (frein + 9.81 * c.pentes[a]) * c.pas)); }
  return v;
}
/** Une moto met du temps à se coucher et à se relever : le pilote compte sur le virage déjà engagé pendant ce délai (s), sinon il serpente d'un bord à l'autre. */
const RETARD = 0.15;
export interface BilanTour { evenements: EvenementTour[]; chute: string; ecartMax: number; bordMax: number; vMax: number; temps: number; contact: number; metres: number }
export function roulerTour(carte: Carte, genre: "voiture" | "moto", id: string, o: { lat?: number; vmax?: number; limite?: number; /** Trajectoire de course à suivre (écart à l'axe) et vitesse visée, au lieu du milieu de la piste. */ ligne?: { d: ArrayLike<number>; v: ArrayLike<number> }; aides?: Partial<Voiture["aides"]>; suivi?: (s: number, v: number, bord: number, derive: number, m: Voiture | Moto) => void } = {}): BilanTour {
  const q = carte.circuit!, c = q.points, n = c.points.length, moto = genre === "moto", m = moto ? new Moto(MOTOS.find((f) => f.id === id) ?? MOTOS[0]) : new Voiture(voitureParId(id)); Object.assign(m.aides, NIVEAUX.route.aides, { boiteAuto: true }, o.aides);
  const v = o.ligne?.v ?? allure(c, o.lat ?? 6.5, 5, (o.vmax ?? 250) / 3.6), chrono = new ChronoCircuit({ id: carte.id, longueur: n * c.pas, ligne: q.ligne, secteurs: q.secteurs }), dep = carte.departs.find((d) => d.id === "depart") ?? carte.departs[0]; m.placer(dep.x, dep.z, dep.cap, carte.lireSol, 0); m.tempAv = m.tempAr = 70; m.carburant = m.capaciteReservoir;
  let i = -1, bord = 0, latVoulu = 0, gaz = 0, frein = 0, dir = 0, capAvant = m.cap; const b: BilanTour = { evenements: [], chute: "", ecartMax: 0, bordMax: -9, vMax: 0, temps: 0, contact: 0, metres: 0 };
  for (let k = 0; k < (o.limite ?? 900) * 1000; k++) {
    if (k % 10 === 0) {
      const p = projeterCircuit(c, m.x, m.z, i); i = p.i; bord = p.bord; b.ecartMax = Math.max(b.ecartMax, bord + c.demi[i]); b.bordMax = Math.max(b.bordMax, bord); b.vMax = Math.max(b.vMax, m.vitesse); b.metres = p.s;
      o.suivi?.(p.s, m.vitesse, bord, m instanceof Voiture ? m.glissade : m.roulis, m);
      for (const e of chrono.avancer(0.01, p.s, bord, m.vitesse * 0.02, `${genre}/${id}`, "2026-12-28")) { b.evenements.push(e); if (e.genre === "tour") { b.temps = e.temps; return b; } }
      const u = m.vitesse, j = (i + Math.round((moto ? 4 + u * (0.55 + 0.35 * Math.min(1, Math.max(0, (u - 35) / 20))) : 4 + u * 0.32) / c.pas)) % n, vise = c.points[j], e0 = o.ligne?.d[j] ?? 0, dx = vise.x - vise.tz * e0 - m.x, dz = vise.z + vise.tx * e0 - m.z, d = Math.hypot(dx, dz), tourne = Math.sin(m.cap - capAvant) / 0.01, a = Math.atan2(dx, -dz) - m.cap - (moto ? tourne * RETARD : 0), e = Math.atan2(Math.sin(a), Math.cos(a)), voulu = v[(i + Math.round((u * 0.25) / c.pas)) % n];
      capAvant = m.cap; latVoulu = (2 * Math.sin(e)) / d; dir = Math.max(-1, Math.min(1, moto ? (u * u * latVoulu) / 9.5 : (latVoulu * (2.6 + 0.0035 * u * u)) / 0.5 * (1 + u / 28)));
      const ecart = voulu - u; gaz = Math.max(0, Math.min(1, ecart * 0.35 + (ecart > -0.6 ? 0.25 : 0))); frein = Math.max(0, Math.min(0.85, (-ecart - 0.4) * 0.22));
    }
    // Plus de facilité depuis que la roue avant se dose aux gaz : le pilote coupe dès qu'elle se lève.
    if (m instanceof Moto) gaz = Math.min(gaz, Math.max(0, 1 - Math.max(0, m.tangage - m.penteLong - 0.02) * 9 - Math.max(0, m.tangageV) * 0.8));
    m.pas({ ...COMMANDES_NEUTRES, gaz, freinAvant: frein, freinArriere: frein * (moto ? 0.3 : 1), direction: dir }, carte.lireSol);
    if (m.chute) { b.chute = `${m.raisonChute} à ${b.metres.toFixed(0)} m, ${(m.vitesse * 3.6).toFixed(0)} km/h`; b.temps = k / 1000; return b; }
  }
  return b;
}

if (import.meta.main) {
  const fs = await import("node:fs"), { telechargerCarteReelle } = await import("../src/carte/mondeReel.ts"), { construireCarteMonde } = await import("../src/carte/mondeProcedural.ts"), [genre = "voiture", id = "gti", lat = "6.5"] = process.argv.slice(2);
  const carte = construireCarteMonde(await telechargerCarteReelle("public/cartes/eifel", async (f) => JSON.parse(fs.readFileSync(f, "utf8"))), () => false), b = roulerTour(carte, genre as "voiture" | "moto", id, { lat: Number(lat) });
  console.log(b.chute ? `CHUTE : ${b.chute}` : `tour en ${tempsTexte(b.temps, 2)}`, `, écart max à l'axe ${b.ecartMax.toFixed(1)} m, au plus près du bord ${b.bordMax.toFixed(1)} m, pointe ${(b.vMax * 3.6).toFixed(0)} km/h`, b.evenements.map((e) => (e.genre === "secteur" ? `S${e.rang} ${tempsTexte(e.temps)}` : e.genre === "nul" ? `nul (${e.raison})` : e.genre)).join(", "));
}
