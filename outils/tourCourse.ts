// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Pilote de course simulé, avec la physique du joueur aux réglages « Réaliste » : il suit une trajectoire et un profil de vitesse donnés.
 * Il dit si ce que demandent les pilotes de la circulation du circuit est possible : `node outils/tourCourse.ts voiture|moto id [part] [secondes]`.
 */
import type { Carte } from "../src/carte/types.ts";
import { ChronoCircuit, projeterCircuit, tempsTexte } from "../src/chrono.ts";
import { MOTOS } from "../src/motos.ts";
import { adherenceBornee, NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES, Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId } from "../src/voitures.ts";
import type { BilanTour } from "./tourCircuit.ts";

export interface Course { d: Float32Array; k: Float32Array; v: Float32Array }
export function roulerCourse(carte: Carte, genre: "voiture" | "moto", id: string, o: Course, limite = 900, noter?: (m: Moto | Voiture, s: number, lat: number, voulu: number) => void): BilanTour {
  const q = carte.circuit!, c = q.points, n = c.points.length, moto = genre === "moto", m = moto ? new Moto(MOTOS.find((f) => f.id === id)!) : new Voiture(voitureParId(id)); Object.assign(m.aides, NIVEAUX.sport.aides, { boiteAuto: true, modeBoite: "sport", stabilite: true });
  const chrono = new ChronoCircuit({ id: carte.id, longueur: n * c.pas, ligne: q.ligne, secteurs: q.secteurs }), i0 = Math.round((q.ligne - 30) / c.pas + n) % n, dep = c.points[i0]; m.placer(dep.x - dep.tz * o.d[i0], dep.z + dep.tx * o.d[i0], Math.atan2(dep.tx, -dep.tz), carte.lireSol, 0); m.tempAv = m.tempAr = 75; m.carburant = m.capaciteReservoir;
  let i = i0, gaz = 0, frein = 0, dir = 0; const b: BilanTour = { evenements: [], chute: "", ecartMax: 0, bordMax: -9, vMax: 0, temps: 0, contact: 0, metres: 0 };
  for (let k = 0; k < limite * 1000; k++) {
    if (k % 10 === 0) {
      const p = projeterCircuit(c, m.x, m.z, i), u = m.vitesse; i = p.i; b.bordMax = Math.max(b.bordMax, p.bord); b.vMax = Math.max(b.vMax, u); b.metres = p.s;
      for (const e of chrono.avancer(0.01, p.s, p.bord, u * 0.02, id, "2026-12-28")) { b.evenements.push(e); if (e.genre === "tour") { b.temps = e.temps; return b; } }
      // Courbure de la ligne un peu en avance (le temps de s'inscrire), corrigée de l'écart et de l'angle de la trajectoire réelle.
      const l = c.points[i], en = (t: number) => (i + Math.round((u * t) / c.pas)) % n, lat = (m.x - l.x) * -l.tz + (m.z - l.z) * l.tx - o.d[i], pente = (o.d[(i + 2) % n] - o.d[(i + n - 2) % n]) / (4 * c.pas), route = m.cap + Math.atan2(m.v, Math.max(3, m.u)) - Math.atan2(l.tx, -l.tz) - Math.atan(pente), L = 6 + u * (moto ? 0.6 : 0.5), courbe = o.k[en(moto ? 0.3 : 0.12)] - (2 * Math.sin(route)) / L - lat / (L * L); b.ecartMax = Math.max(b.ecartMax, Math.abs(lat));
      if (moto) {
        // Angle demandé, rapporté à celui que la moto accepte ; la réponse du guidon est un peu plus franche au milieu (`Moto.piloter`).
        const f = (m as Moto).fiche, max = Math.min(f.angleMax, Math.atan(Math.min(f.pneuAvant.mu, f.pneuArriere.mu) * m.aides.adherence * 0.9), Math.atan((u * u) / (9.81 * 2.7))), x = Math.max(-1, Math.min(1, Math.atan((u * u * courbe) / 9.81) / Math.max(0.05, max))); dir = Math.sign(x) * (1.25 - Math.sqrt(Math.max(0, 1.5625 - Math.abs(x)))) * 2;
      } else { const f = (m as Voiture).fiche, w = Math.max(1, u), t = Math.min(1, Math.max(0, (w - 6) / 14)), max = Math.min(f.braquage, Math.atan((f.empattement * 9.81 * f.pneuAvant.mu * adherenceBornee(f, m.aides.adherence)) / (w * w)) + 0.115 - 0.07 * t * t * (3 - 2 * t)); dir = (courbe * (f.empattement + 0.0045 * u * u)) / max; }
      dir = Math.max(-1, Math.min(1, dir)); const voulu = o.v[en(0.18)], ecart = voulu - u; gaz = Math.max(0, Math.min(1, ecart * 0.8 + 0.3)); frein = Math.max(0, Math.min(moto ? 0.8 : 1, (-ecart - 0.1) * (moto ? 0.4 : 0.8))); noter?.(m, p.s, lat, voulu);
    }
    // Plus de facilité depuis que la roue avant se dose aux gaz : le pilote coupe dès qu'elle se lève.
    if (m instanceof Moto) gaz = Math.min(gaz, Math.max(0, 1 - Math.max(0, m.tangage - m.penteLong - 0.02) * 9 - Math.max(0, m.tangageV) * 0.8));
    m.pas({ ...COMMANDES_NEUTRES, gaz, freinAvant: frein, freinArriere: frein * (moto ? 0.3 : 1), direction: dir }, carte.lireSol);
    if (m.chute) { b.chute = `${m.raisonChute} à ${b.metres.toFixed(0)} m, ${(m.vitesse * 3.6).toFixed(0)} km/h`; b.temps = k / 1000; return b; }
  }
  b.chute = "temps écoulé"; return b;
}

if (import.meta.main) {
  const fs = await import("node:fs"), { telechargerCarteReelle } = await import("../src/carte/mondeReel.ts"), { construireCarteMonde } = await import("../src/carte/mondeProcedural.ts"), { TraficCircuit } = await import("../src/traficCircuit.ts"), { TYPES } = await import("../src/trafic.ts"), [genre = "voiture", id = "gti", part = "0.97", limite = "900"] = process.argv.slice(2);
  const carte = construireCarteMonde(await telechargerCarteReelle("public/cartes/eifel", async (f) => JSON.parse(fs.readFileSync(f, "utf8"))), () => false), t = new TraficCircuit({ points: carte.circuit!.points, mouille: () => false }), a = t.allure(TYPES.findIndex((g) => g.fiche === id && !g.taxi)); let pire = 0, ou = 0;
  const trace = process.env.TRACE?.split("-").map(Number), b = roulerCourse(carte, genre as "voiture" | "moto", id, { d: t.trajectoire.d, k: t.trajectoire.k, v: a.ligne.map((v) => v * Number(part)) }, Number(limite), (m, s, lat, voulu) => { if (Math.abs(lat) > pire) { pire = Math.abs(lat); ou = s; } if (trace && s > trace[0] && s < trace[1] && Math.round(s) % 8 === 0) console.log(`${s.toFixed(0)} m, ${m.vitesse.toFixed(1)} pour ${voulu.toFixed(1)} m/s, écart ${lat.toFixed(2)}, ${m.accelLat.toFixed(1)} m/s², dérive ${(Math.atan2(m.v, m.u) * 57.3).toFixed(1)}°`); });
  console.log(b.chute ? `ARRÊT : ${b.chute}` : `tour en ${tempsTexte(b.temps, 2)}`, `; écart max à la ligne ${pire.toFixed(2)} m à ${ou.toFixed(0)} m, bord ${b.bordMax.toFixed(2)} m, pointe ${(b.vMax * 3.6).toFixed(0)} km/h`);
}
