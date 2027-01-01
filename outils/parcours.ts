// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Consommation d'une voiture sur un parcours type (ville, route, autoroute), conduite par un pilote simulé au volant de la vraie physique.
 * Usage : `node outils/parcours.ts id…`. Sert aussi aux tests : une hybride se juge sur un trajet, pas à allure constante.
 */
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
const PAS = 0.002;
export type Tronçon = "ville" | "route" | "autoroute";

/** Rejoint `kmh` sans brusquer (`a` en m/s²), roule `metres`, puis s'arrête s'il le faut. Rend les litres et les mètres, batterie ramenée à sa charge de départ. */
export function parcourir(v: Voiture, etapes: readonly { kmh: number; metres: number; arret?: boolean; a?: number }[], suivi?: (v: Voiture) => void) {
  let metres = 0, I = 0.1;
  const c0 = v.carburant, b0 = v.batterie;
  const pas = (gaz: number, frein: number) => { v.pas({ ...COMMANDES_NEUTRES, gaz, freinAvant: frein }, sol, PAS); metres += Math.abs(v.u) * PAS; suivi?.(v); };
  for (const e of etapes) {
    const but = metres + e.metres, cible = e.kmh / 3.6; let voulu = v.u;
    while (metres < but) {
      voulu += Math.max(-1.1 * PAS, Math.min((e.a ?? 1.1) * PAS, cible - voulu));
      const x = voulu - v.u; I = Math.max(0, Math.min(1, I + x * 0.0016));
      pas(Math.max(0, Math.min(1, x * 0.35 + I)), x < -1 ? Math.min(0.4, (-x - 1) * 0.15) : 0);
    }
    if (e.arret) { I = 0.1; while (v.u > 0.2) pas(0, 0.16); for (let i = 0; i < 15 / PAS; i++) pas(0, 0.12); }
  }
  // Ce qui manque ou s'ajoute dans la batterie d'une hybride se paie en essence, au rendement du groupe.
  const h = v.fiche.hybride?.prise && v.prise!.ve ? undefined : v.fiche.hybride, dette = h ? ((b0 - v.batterie) * h.batterieWh) / (0.33 * 8900) : 0;
  return { litres: c0 - v.carburant + dette, metres };
}
export const TRONCONS: Record<Tronçon, { kmh: number; metres: number; arret?: boolean }[]> = {
  ville: [{ kmh: 50, metres: 450, arret: true }, { kmh: 30, metres: 300 }, { kmh: 50, metres: 400, arret: true }, { kmh: 45, metres: 350, arret: true }, { kmh: 50, metres: 700, arret: true }, { kmh: 40, metres: 300, arret: true }],
  route: [{ kmh: 80, metres: 2200 }, { kmh: 50, metres: 500 }, { kmh: 90, metres: 2300, arret: true }, { kmh: 80, metres: 1500 }],
  autoroute: [{ kmh: 130, metres: 5000 }, { kmh: 110, metres: 2000 }],
};
export const PARTS: Record<Tronçon, number> = { ville: 0.35, route: 0.4, autoroute: 0.25 };
export function consommation(id: string, prepare?: (v: Voiture) => void) {
  const l = {} as Record<Tronçon, number>;
  let mixte = 0, min = 1, max = 0;
  for (const t of Object.keys(TRONCONS) as Tronçon[]) {
    const v = new Voiture(voitureParId(id)); v.placer(0, 0, 0, sol, t === "ville" ? 0 : 20); prepare?.(v);
    const r = parcourir(v, TRONCONS[t], (x) => { min = Math.min(min, x.batterie); max = Math.max(max, x.batterie); });
    l[t] = (r.litres / r.metres) * 1e5; mixte += PARTS[t] * l[t];
  }
  return { ...l, mixte, batterie: [min, max] as const };
}
/** Rechargeable sur sa batterie : kilomètres faits de la charge pleine à la réserve, sur le même mélange de parcours. */
export function autonomieElectrique(id: string) {
  let kWh = 0; const f = voitureParId(id), h = f.hybride!;
  for (const t of Object.keys(TRONCONS) as Tronçon[]) {
    const v = new Voiture(f); v.placer(0, 0, 0, sol, t === "ville" ? 0 : 20);
    const b = v.batterie, r = parcourir(v, TRONCONS[t]); kWh += (PARTS[t] * (b - v.batterie) * h.batterieWh) / r.metres;
  }
  return { km: ((1 - h.prise!.reserve) * h.batterieWh) / kWh / 1000, kWh100: kWh * 100 };
}
if (process.argv[1]?.endsWith("parcours.ts")) for (const id of process.argv.slice(2)) {
  const c = consommation(id);
  console.log(`${id} : ville ${c.ville.toFixed(1)}, route ${c.route.toFixed(1)}, autoroute ${c.autoroute.toFixed(1)}, mixte ${c.mixte.toFixed(1)} ; batterie ${c.batterie.map((x) => x.toFixed(2)).join(" à ")}`);
}
