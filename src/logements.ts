// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Maisons à vendre du mode carrière : prises parmi celles du décor (`habitations.ts`), avec une allée où se garer. Logique pure ; l'achat est dans `garage.ts`. */
import { campagneDe } from "./campagne.ts";
import type { Carte } from "./carte/types.ts";
import { capFond, pointFond } from "./fondLieux.ts";
import { type Maison, type Sorte, traitDe, VARIANTES, varianteDe } from "./habitations.ts";

/** `x`, `z` : milieu de l'entrée ; `cap` : vers la maison. */
export interface Logement { id: string; nom: string; sorte: Sorte | "appart"; prix: number; x: number; z: number; cap: number; /** Appartement : porte sur la rue, et direction de la façade vers la chaussée. */ porte?: { x: number; z: number; cap: number } }
/** Prix de base (€) de chaque sorte, de la plus modeste à la plus belle ; il y a autant d'annonces que d'aspects (`VARIANTES`). */
export const SORTES_VENDUES: Record<Sorte, { prix: number }> = {
  bourg: { prix: 60_000 },
  neuve: { prix: 110_000 },
  chalet: { prix: 160_000 },
  mas: { prix: 210_000 },
  villa: { prix: 320_000 },
  bastide: { prix: 650_000 },
  chateau: { prix: 1_200_000 },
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

/** Surface bâtie (m²), étages compris. */
const surface = (m: Pick<Maison, "sorte" | "vente">) => { const t = traitDe(m), aire = (r: readonly number[] | null | undefined) => (r ? (r[1] - r[0]) * (r[3] - r[2]) : 0); return aire(t.maison) * (t.murs[0] > 8 ? 3 : t.murs[0] > 4.5 ? 2 : 1) + aire(t.attique) + aire(t.annexe) * 0.5; };
/** Ce que l'emplacement ajoute : vue sur la mer ou la montagne, et la ville tout près. */
const EMPLACEMENT: Partial<Record<NonNullable<Maison["biome"]>, number>> = { cote: 1.12, montagne: 1.05, canyon: 0.94 };
/** Prix d'un bien (€) : sa sorte, sa taille face aux autres du même type, son emplacement, sa piscine, et un peu de marché. */
function prixDe(carte: Carte, m: Maison): number {
  const moyenne = VARIANTES[m.sorte].reduce((s, _, vente) => s + surface({ sorte: m.sorte, vente }), 0) / VARIANTES[m.sorte].length, c = carte.departs?.find((d) => d.id === "ville"), pres = c && Math.hypot(c.x - m.x, c.z - m.z) < 3500 ? 1.08 : 1;
  return Math.round((SORTES_VENDUES[m.sorte].prix * (0.95 + (m.graine % 11) / 100) * (surface(m) / moyenne) ** 0.35 * (EMPLACEMENT[m.biome!] ?? 1) * pres + (m.piscine ? 25_000 : 0)) / 1000) * 1000;
}
const connus = new WeakMap<Carte, readonly Logement[]>();
export function logementsDe(carte: Carte): readonly Logement[] {
  const deja = connus.get(carte); if (deja) return deja;
  const tous = carte.estPiste || carte.circuit ? [] : (campagneDe(carte)?.habitations?.maisons ?? []).filter((m) => m.vente !== undefined), out: Logement[] = [];
  for (const sorte of Object.keys(SORTES_VENDUES) as Sorte[]) for (const m of tous.filter((q) => q.sorte === sorte).sort((a, b) => a.vente! - b.vente!)) {
    const p = pointFond(m.fond, 3, m.fond.plan!.acces), lieu = m.hameau ?? carte.zoneEn(m.x, m.z);
    out.push({ id: `${sorte}:${Math.round(m.x)}:${Math.round(m.z)}`, nom: `${varianteDe(m)!.nom}, ${lieu}`, sorte, prix: prixDe(carte, m), x: p.x, z: p.z, cap: capFond(m.fond, 0) });
  }
  const a = carte.estPiste || carte.circuit ? null : appartement(carte); if (a) out.push(a);
  connus.set(carte, out); return out;
}
export function logementProche(carte: Carte, x: number, z: number): Logement | null { return logementsDe(carte).find((l) => Math.hypot(l.x - x, l.z - z) < RAYON_ENTREE) ?? null; }
