// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Directions des carrefours d'une région : pour chaque bras, la localité la plus proche où il mène vraiment, puis la ville la plus proche
 * au-delà, avec la distance par la route. Calculées une fois sur toute la région (une tuile seule ne voit pas assez loin) et rangées dans
 * les tuiles ; appelé par `donneesRegion.ts`.
 */
import { pointsDe } from "../src/carte/explo/controleTuile.ts";
import { SANS_LIMITE } from "../src/carte/explo/pays.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";

/** Localité d'une région : est et nord (m), 1 : ville, 2 : village, 3 : hameau ou quartier. */
export type Localite = [nom: string, e: number, n: number, rang: 1 | 2 | 3];
/** Portée d'une indication, m de route : un village ne s'annonce pas de loin. */
const PORTEE = { 1: 32_000, 2: 11_000, 3: 0 } as const;
type Troncon = { id: string; a: string; b: string; l: number; cout: number; ville: string | null };

/** Réseau de toute la région, une route par identifiant, ses morceaux réunis. */
export function reseau(tuiles: ReadonlyMap<string, TuileReelle>): { noeuds: Map<string, [number, number]>; troncons: Map<string, Troncon> } {
  const noeuds = new Map<string, [number, number]>(), troncons = new Map<string, Troncon>();
  for (const [cle, t] of tuiles) { const [E, N] = cle.split("_").map(Number); for (const n of t.noeuds) noeuds.set(n[0], [E * 1000 + n[1] / 100, (N + 1) * 1000 - n[2] / 100]); }
  for (const t of tuiles.values()) for (const r of t.routes) {
    const p = pointsDe(r); let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    const v = Math.min(120, r[8] === SANS_LIMITE ? 120 : r[8]) * [1, 1, 0.95, 0.85, 0.7, 0.5][Math.min(5, r[11])], ville = r[0].startsWith("ville") ? t.noms[r[13]].split(" – ")[0] : null, d = troncons.get(r[0]);
    if (d) { d.l += l; d.cout += l / v; } else troncons.set(r[0], { id: r[0], a: r[1], b: r[2], l, cout: l / v, ville });
  }
  return { noeuds, troncons };
}

/**
 * Bouts de rue sans maison au bord, au milieu d'une localité ou en impasse au sortir d'elle : ils en font partie. Sans cela chaque ruelle
 * aurait sa plaque de sortie, et le 100 y reviendrait pour cent mètres.
 */
export function rattacher(tuiles: ReadonlyMap<string, TuileReelle>, court = 300): number {
  const { troncons } = reseau(tuiles), bras = new Map<string, Troncon[]>(), morceaux = new Map<string, { t: TuileReelle; r: TuileReelle["routes"][number] }[]>(); let nb = 0;
  for (const t of troncons.values()) for (const k of [t.a, t.b]) { const l = bras.get(k); if (l) l.push(t); else bras.set(k, [t]); }
  for (const t of tuiles.values()) for (const r of t.routes) { const l = morceaux.get(r[0]); if (l) l.push({ t, r }); else morceaux.set(r[0], [{ t, r }]); }
  for (let tour = 0; tour < 4; tour++) for (const t of troncons.values()) {
    if (t.ville || t.l > court || t.id.startsWith("circuit")) continue; const l = morceaux.get(t.id)!; if (l.some((m) => m.r[8] === SANS_LIMITE || m.r[11] === 1)) continue;
    const bout = (k: string) => { const q = bras.get(k)!.filter((o) => o !== t); return q.length ? q.map((o) => o.ville).find(Boolean) ?? null : ""; }, a = bout(t.a), b = bout(t.b); if (a === null || b === null || !(a || b) || (a && b && a !== b)) continue;
    t.ville = (a || b) as string; nb++;
    for (const { t: u, r } of l) { let long = 0; const p = pointsDe(r); for (let i = 1; i < p.length; i++) long += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); let n = u.noms.indexOf(t.ville); if (n < 0) n = u.noms.push(t.ville) - 1; u.passages = [...(u.passages ?? []).filter((q) => q[0] !== r[0] || q[1] !== r[3]), [r[0], r[3], 0, Math.ceil(long), Math.min(50, r[8]), n]]; }
  }
  return nb;
}

export function ajouterDirections(tuiles: Map<string, TuileReelle>, localites: readonly Localite[]): { carrefours: number; bras: number; muets: number } {
  const { noeuds, troncons } = reseau(tuiles), bras = new Map<string, { t: Troncon; vers: string; part: boolean }[]>(), sens = new Map<string, boolean>();
  for (const t of tuiles.values()) for (const r of t.routes) sens.set(r[0], (r[7] & 1) !== 0);
  for (const t of troncons.values()) for (const [k, v, part] of [[t.a, t.b, true], [t.b, t.a, !sens.get(t.id)]] as const) { const l = bras.get(k), q = { t, vers: v, part }; if (l) l.push(q); else bras.set(k, [q]); }
  // Carreaux de 500 m pour trouver le carrefour au cœur d'une localité
  const cases = new Map<string, string[]>(), c = (v: number) => Math.floor(v / 500); for (const [k, [e, n]] of noeuds) { if (!bras.has(k)) continue; const q = `${c(e)}_${c(n)}`, l = cases.get(q); if (l) l.push(k); else cases.set(q, [k]); }
  /** Par carrefour et par bras, ce où il mène : localité, mètres, rang. */
  const mene = new Map<string, Map<string, { nom: string; d: number; rang: number }[]>>();
  for (const [nom, e, n, rang] of localites) {
    if (!PORTEE[rang] || !nom) continue; let coeur = "", dm = 900;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const k of cases.get(`${c(e) + i}_${c(n) + j}`) ?? []) { const q = noeuds.get(k)!, d = Math.hypot(q[0] - e, q[1] - n) + (bras.get(k)!.some((b) => b.t.ville === nom) ? 0 : 250); if (d < dm) { dm = d; coeur = k; } } if (!coeur) continue;
    // Du cœur vers le dehors, à rebours des sens uniques ; le tas range par durée, la distance suit.
    const cout = new Map([[coeur, 0]]), tas: [number, string, number, string][] = [[0, coeur, 0, ""]], faits = new Set<string>();
    const monter = (q: (typeof tas)[number]) => { let i = tas.push(q) - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } };
    const tirer = () => { const s = tas[0], d = tas.pop()!; if (tas.length) { tas[0] = d; for (let i = 0; ; ) { let m = i; for (const f of [2 * i + 1, 2 * i + 2]) if (f < tas.length && tas[f][0] < tas[m][0]) m = f; if (m === i) break; [tas[m], tas[i]] = [tas[i], tas[m]]; i = m; } } return s; };
    while (tas.length) {
      const [w, k, d, par] = tirer(); if (faits.has(k)) continue; faits.add(k);
      if (par) { let m = mene.get(k); if (!m) mene.set(k, (m = new Map())); const l = m.get(par), q = { nom, d, rang }; if (l) l.push(q); else m.set(par, [q]); }
      for (const b of bras.get(k)!) { const revient = b.t.a === k ? !sens.get(b.t.id) : true, l = d + b.t.l; if (!revient || faits.has(b.vers) || l > PORTEE[rang]) continue; const t = w + b.t.cout; if (t < (cout.get(b.vers) ?? Infinity)) { cout.set(b.vers, t); monter([t, b.vers, l, b.t.id]); } }
    }
  }
  const bilan = { carrefours: 0, bras: 0, muets: 0 };
  for (const t of tuiles.values()) {
    const out: NonNullable<TuileReelle["directions"]> = [], rang = (q: string) => { const i = t.noms.indexOf(q); return i < 0 ? t.noms.push(q) - 1 : i; };
    for (const n of t.noeuds) {
      const l = bras.get(n[0]) ?? []; if (l.length < 3 || !l.some((b) => !b.t.ville && b.t.l > 60)) continue; bilan.carrefours++;
      const ici = new Set(l.map((b) => b.t.ville)), vus = new Set<string>();
      for (const b of l) {
        if (!b.part || vus.has(b.t.id)) continue; vus.add(b.t.id); const q = (mene.get(n[0])?.get(b.t.id) ?? []).sort((x, y) => x.d - y.d), pres = q.find((v) => !ici.has(v.nom) || v.d > 1500) ?? q[0]; bilan.bras++; if (!pres) { bilan.muets++; continue; }
        const loin = q.find((v) => v.rang === 1 && v.nom !== pres.nom); out.push([n[0], b.t.id, rang(pres.nom), Math.max(1, Math.round(pres.d / 100)), ...(loin ? [rang(loin.nom), Math.round(loin.d / 100)] : [])]);
      }
    }
    if (out.length) t.directions = out;
  }
  return bilan;
}
