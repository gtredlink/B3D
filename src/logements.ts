/** Maisons à vendre du mode carrière : prises parmi celles du décor (`habitations.ts`), avec une allée où se garer. Logique pure ; l'achat est dans `garage.ts`. */
import { campagneDe } from "./campagne.ts";
import type { Carte } from "./carte/types.ts";
import { capFond, pointFond } from "./fondLieux.ts";
import type { Maison, Sorte } from "./habitations.ts";

/** `x`, `z` : milieu de l'entrée ; `cap` : vers la maison. */
export interface Logement { id: string; nom: string; sorte: Sorte | "appart"; prix: number; x: number; z: number; cap: number; /** Appartement : porte sur la rue, et direction de la façade vers la chaussée. */ porte?: { x: number; z: number; cap: number } }
/** Nom, prix de base (€) et nombre d'annonces de chaque sorte, de la plus modeste à la plus belle. */
export const SORTES_VENDUES: Record<Sorte, { nom: string; prix: number; nombre: number }> = {
  bourg: { nom: "Maison de village", prix: 60_000, nombre: 3 },
  neuve: { nom: "Pavillon", prix: 110_000, nombre: 1 },
  chalet: { nom: "Chalet", prix: 160_000, nombre: 2 },
  mas: { nom: "Mas", prix: 210_000, nombre: 2 },
  villa: { nom: "Villa", prix: 320_000, nombre: 2 },
  bastide: { nom: "Bastide", prix: 650_000, nombre: 1 },
};
/** Deux-pièces défraîchi du centre : loué au début de la carrière, à vendre comme le reste. */
export const PRIX_APPART = 52_000;
/** Une porte d'immeuble du vieux centre, sur trottoir, loin des commerces et des carrefours : on s'arrête devant sans gêner. */
function appartement(carte: Carte): Logement | null {
  const poi = [...carte.lieux, ...carte.relais, ...carte.garages, ...carte.stations, ...(carte.concessions ?? [])], c = carte.departs?.find((d) => d.id === "ville"); if (!c) return null; let mieux: Logement | null = null, note = -Infinity;
  for (const r of carte.routes) for (const cote of r.sensUnique ? [] : [1, -1]) {
    const t = cote > 0 ? r.trottoirD : r.trottoirG; if (!t || r.autoroute || r.largeur > 9.5) continue;
    for (let i = 3; i < r.points.length - 3; i += 2) {
      const p = r.points[i], loin = Math.hypot(p.x - c.x, p.z - c.z); if (!(t[i] > 0.08) || loin > 900) continue;
      const k = r.largeur / 2, en = (e: number) => ({ x: p.x - p.tz * e * cote, z: p.z + p.tx * e * cote }), g = en(k - 1.5), pres = Math.min(...poi.map((o) => Math.hypot(o.x - g.x, o.z - g.z))), noeud = Math.min(...(carte.noeuds ?? []).map((n) => Math.hypot(n.x - g.x, n.z - g.z)));
      if (pres < 60 || noeud < 45) continue; const n = Math.min(pres, 150) + Math.min(noeud, 90) - loin * 0.1; if (n <= note) continue;
      for (let e = k + 1.5; e < k + 9; e += 0.05) {
        const q = en(e), mur = carte.autour(q.x, q.z).some((o) => { if (o.forme !== "boite" || o.nom !== "un immeuble") return false; const dx = q.x - o.x, dz = q.z - o.z, s = Math.sin(o.cap), co = Math.cos(o.cap); return Math.abs(dx * co + dz * s) < o.dl - 1.2 && Math.abs(dx * s - dz * co) < o.dL; }); if (!mur) continue;
        note = n; mieux = { id: "appart:centre", nom: `Appartement, ${carte.zoneEn(g.x, g.z)}`, sorte: "appart", prix: PRIX_APPART, x: g.x, z: g.z, cap: Math.atan2(p.tx * cote, -p.tz * cote), porte: { x: en(e - 0.05).x, z: en(e - 0.05).z, cap: Math.atan2(p.tz * cote, -p.tx * cote) } }; break;
      }
    }
  }
  return mieux;
}
export const appartDe = (carte: Carte) => logementsDe(carte).find((l) => l.sorte === "appart") ?? null;
/** Part du prix payé rendue par une revente. */
export const REVENTE_MAISON = 0.92;
/** Distance (m) à l'entrée sous laquelle on est arrivé. */
export const RAYON_ENTREE = 14;

const connus = new WeakMap<Carte, readonly Logement[]>();
export function logementsDe(carte: Carte): readonly Logement[] {
  const deja = connus.get(carte); if (deja) return deja;
  const tous = carte.estPiste || carte.circuit ? [] : [...(campagneDe(carte)?.habitations?.maisons ?? [])], pris: Maison[] = [], out: Logement[] = [];
  for (const [sorte, S] of Object.entries(SORTES_VENDUES) as [Sorte, (typeof SORTES_VENDUES)[Sorte]][]) for (let n = 0; n < S.nombre; n++) {
    // Allée libre, piscine pour les plus belles, et loin des annonces déjà placées : chaque région a la sienne.
    const note = (m: Maison) => Math.min(9000, ...pris.map((q) => Math.hypot(q.x - m.x, q.z - m.z))) + (m.piscine && S.prix > 300_000 ? 1500 : 0) - (m.fond.plan!.autos?.length ? 6000 : 0) + (m.graine % 1000) / 1000;
    const m = tous.filter((q) => q.sorte === sorte && !pris.includes(q)).reduce<Maison | null>((a, b) => (a && note(a) >= note(b) ? a : b), null);
    if (!m) break;
    const p = pointFond(m.fond, 3, m.fond.plan!.acces), lieu = m.hameau ?? carte.zoneEn(m.x, m.z); pris.push(m);
    out.push({ id: `${sorte}:${Math.round(m.x)}:${Math.round(m.z)}`, nom: `${S.nom}, ${lieu}`, sorte, prix: Math.round((S.prix * (0.9 + (m.graine % 21) / 100) + (m.piscine ? 25_000 : 0)) / 1000) * 1000, x: p.x, z: p.z, cap: capFond(m.fond, 0) });
  }
  const a = carte.estPiste || carte.circuit ? null : appartement(carte); if (a) out.push(a);
  connus.set(carte, out); return out;
}
export function logementProche(carte: Carte, x: number, z: number): Logement | null { return logementsDe(carte).find((l) => Math.hypot(l.x - x, l.z - z) < RAYON_ENTREE) ?? null; }
