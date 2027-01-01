// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Relève l'écart entre le sol où roulent les véhicules et le sol réellement dessiné (mailles du terrain, chaussées, accotements, talus),
 * par lancer vertical sur les triangles affichés, autour des échangeurs, bretelles, culées et raccords d'autoroute.
 * `node outils/solVisible.ts [numéro de nœud…]` : bilan par échangeur et pires points. Sert aussi au test « sol visible » (tests/solEchangeurs.test.ts).
 */
import type { Carte, DonneesMonde } from "../src/carte/types.ts";

type Tri = Float64Array;
const CASE = 4;
/** Page fictive : les textures se dessinent dans le vide. */
export function pageFictive() {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "canvas" ? {} : k === "measureText" ? (t: string) => ({ width: t.length * 12 }) : k === "getImageData" || k === "createImageData" ? (_x: number, _y: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })), set: () => true });
  (globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
}

export interface SolDessine { /** Altitudes des surfaces dessinées à la verticale d'un point, sans ordre. */ en(x: number, z: number): number[]; triangles: number }
/** Construit le décor autour de (x, z) et en range les triangles de sol par cases de 4 m. */
export async function solDessine(d: DonneesMonde, carte: Carte, x: number, z: number, rayon: number): Promise<SolDessine> {
  const { DecorProcedural, TAILLE_CHUNK } = await import("../src/carte/renduMonde.ts"), decor = decorDe.get(carte) ?? new DecorProcedural(d, carte); decorDe.set(carte, decor);
  const q = decor as unknown as Record<string, unknown> & { creerChunk(cx: number, cz: number): Generator<unknown, { groupe: Groupe }>; secteurs: Map<string, { groupe: Groupe | null }>; matRoutes: Record<string, unknown> };
  interface Maille { isMesh?: boolean; material: unknown; geometry: { getAttribute(n: string): { array: ArrayLike<number> }; getIndex(): { array: ArrayLike<number> } | null }; matrixWorld: unknown }
  interface Groupe { traverse(f: (o: Maille) => void): void }
  const sols = new Set<unknown>([q.matTerrain, q.matTalus, q.matAutoroute, q.matAccotement, q.matVibreur, q.matAire, q.matAirePaves, ...Object.values(q.matRoutes)]);
  decor.chargerAutour(x, z, rayon + 100);
  const cases = new Map<number, Tri[]>(); let triangles = 0;
  const ranger = (g: Groupe) => g.traverse((m) => {
    if (!m.isMesh || !sols.has(m.material)) return;
    const p = m.geometry.getAttribute("position").array, ix = m.geometry.getIndex()?.array, n = ix ? ix.length : p.length / 3;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (ix ? ix[i + k] : i + k) * 3), t = Float64Array.of(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]);
      const x0 = Math.min(t[0], t[3], t[6]), x1 = Math.max(t[0], t[3], t[6]), z0 = Math.min(t[2], t[5], t[8]), z1 = Math.max(t[2], t[5], t[8]);
      if (x1 < x - rayon || x0 > x + rayon || z1 < z - rayon || z0 > z + rayon) continue;
      triangles++;
      for (let u = Math.floor(x0 / CASE); u <= Math.floor(x1 / CASE); u++) for (let v = Math.floor(z0 / CASE); v <= Math.floor(z1 / CASE); v++) { const k = (u + 8192) * 16384 + v + 8192, l = cases.get(k); if (l) l.push(t); else cases.set(k, [t]); }
    }
  });
  for (const s of q.secteurs.values()) if (s.groupe) ranger(s.groupe);
  const cote = TAILLE_CHUNK;
  for (let u = Math.floor((x - rayon) / cote); u <= Math.floor((x + rayon) / cote); u++) for (let v = Math.floor((z - rayon) / cote); v <= Math.floor((z + rayon) / cote); v++) { const g = q.creerChunk(u, v); let e = g.next(); while (!e.done) e = g.next(); ranger(e.value.groupe); }
  return {
    triangles,
    en(px, pz) {
      const out: number[] = [];
      for (const t of cases.get((Math.floor(px / CASE) + 8192) * 16384 + Math.floor(pz / CASE) + 8192) ?? []) {
        const D = (t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2]); if (Math.abs(D) < 1e-9) continue;
        const u = ((px - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (pz - t[2])) / D, v = ((t[3] - t[0]) * (pz - t[2]) - (px - t[0]) * (t[5] - t[2])) / D;
        if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) out.push(t[1] + u * (t[4] - t[1]) + v * (t[7] - t[1]));
      }
      return out;
    },
  };
}
const decorDe = new WeakMap<Carte, { chargerAutour(x: number, z: number, r?: number): void }>();

export interface Ecart { x: number; z: number; /** Sol des véhicules. */ h: number; /** Profondeur sous le sol dessiné, m. */ enfonce: number; /** Vide entre le véhicule et le sol dessiné dessous, m. */ vide: number; route: string; dist: number; /** Talus à plus de 45° : on n'y roule pas. */ raide: boolean }
/** Un sol dessiné plus haut que cela au-dessus du véhicule est un ouvrage sous lequel il passe. */
const GABARIT = 3.2;
export function ecartEn(sol: SolDessine, x: number, z: number, h: number, tablier = Infinity): { enfonce: number; vide: number } {
  let dessus = -Infinity, dessous = -Infinity;
  for (const y of sol.en(x, z)) { if (Math.abs(y - tablier) < 0.2) continue; if (y <= h + 0.02) dessous = Math.max(dessous, y); if (y < h + GABARIT) dessus = Math.max(dessus, y); }
  return { enfonce: Math.max(0, dessus - h), vide: dessus > h ? 0 : h - dessous };
}

/** Points à contrôler : tout ce qui se trouve à moins de `large` mètres d'un axe d'autoroute ou de bretelle, dans un rayon donné. */
export function* pointsAutour(d: DonneesMonde, x: number, z: number, rayon: number, large: number, pas: number): Generator<{ x: number; z: number; route: string; dist: number }> {
  const P = d.routes.filter((r) => r.terrePlein || r.bretelle).flatMap((r) => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) < rayon + large).map((p) => ({ x: p.x, z: p.z, id: r.id }))), g = new Map<string, typeof P>();
  for (const p of P) { const k = `${Math.floor(p.x / large)},${Math.floor(p.z / large)}`, l = g.get(k); if (l) l.push(p); else g.set(k, [p]); }
  for (let u = x - rayon; u <= x + rayon; u += pas) for (let v = z - rayon; v <= z + rayon; v += pas) {
    if (Math.hypot(u - x, v - z) > rayon) continue;
    let m = large, id = ""; const cu = Math.floor(u / large), cv = Math.floor(v / large);
    for (let i = cu - 1; i <= cu + 1; i++) for (let j = cv - 1; j <= cv + 1; j++) for (const p of g.get(`${i},${j}`) ?? []) { const e = Math.hypot(p.x - u, p.z - v); if (e < m) { m = e; id = p.id; } }
    if (id) yield { x: u, z: v, route: id, dist: m };
  }
}

export async function releverSol(d: DonneesMonde, carte: Carte, x: number, z: number, rayon = 480, pas = 2.5): Promise<Ecart[]> {
  const sol = await solDessine(d, carte, x, z, rayon), out: Ecart[] = [], ponts = d.routes.filter((r) => r.niveau > 0 && r.points.some((q) => Math.hypot(q.x - x, q.z - z) < rayon + 20));
  for (const p of pointsAutour(d, x, z, rayon - 4, 42, pas)) {
    if (d.noeuds.some((n) => n.giratoire && Math.hypot(n.x - p.x, n.z - p.z) < n.giratoire.rIlot + 0.3)) continue; // îlot planté : un mobilier à part
    const bas = carte.hauteurSol(p.x, p.z, -1e9), haut = carte.hauteurSol(p.x, p.z);
    // Sur le tablier d'un pont, jusqu'au parapet seulement : au-delà, ce n'est plus le sol
    const surPont = haut > bas + 0.5 && ponts.some((r) => r.points.some((q, i) => { const n = r.points[i + 1]; if (!n) return false; const u = (p.x - q.x) * q.tx + (p.z - q.z) * q.tz; return u >= 0 && u <= n.s - q.s && Math.abs((p.x - q.x) * -q.tz + (p.z - q.z) * q.tx) < r.largeur / 2 - 0.1; }));
    const y = (dx: number, dz: number) => carte.hauteurSol(p.x + dx, p.z + dz, -1e9), raide = Math.hypot(y(0.8, 0) - y(-0.8, 0), y(0, 0.8) - y(0, -0.8)) > 1.6;
    for (const h of surPont ? [bas, haut] : [bas]) out.push({ ...p, h, raide: raide && h === bas, ...ecartEn(sol, p.x, p.z, h, h < haut - 0.5 ? haut : undefined) });
  }
  return out;
}

if (import.meta.main) {
  pageFictive();
  const { construireCarteMonde, genererMonde } = await import("../src/carte/mondeProcedural.ts"), d = genererMonde(42, "azur", "A"), carte = construireCarteMonde(d, () => false), choix = process.argv.slice(2).map(Number);
  // Tous les échangeurs, puis les culées d'autoroute qui en sont loin
  const culees = [...new Set(d.routes.filter((r) => r.terrePlein && r.niveau > 0).flatMap((r) => [r.noeudDepart!, r.noeudArrivee!]))].filter((n) => !d.echangeurs!.some((e) => Math.hypot(d.noeuds[e.noeud].x - d.noeuds[n].x, d.noeuds[e.noeud].z - d.noeuds[n].z) < 400));
  for (const [n, rayon] of [...d.echangeurs!.map((e) => [e.noeud, 480] as const), ...culees.map((c) => [c, 130] as const)]) {
    if (choix.length && !choix.includes(n)) continue;
    const nd = d.noeuds[n], tout = await releverSol(d, carte, nd.x, nd.z, rayon), l = tout.filter((e) => !e.raide), abrupt = Math.max(0, ...tout.map((e) => (e.raide ? e.enfonce : 0))), pc = (f: (e: Ecart) => boolean) => ((100 * l.filter(f).length) / l.length).toFixed(1);
    console.log(`N${n} ${nd.nom} : ${l.length} points, sous le sol visible de plus de 15 cm ${pc((e) => e.enfonce > 0.15)} %, vide de plus de 15 cm ${pc((e) => e.vide > 0.15)} %, de plus d'un mètre ${pc((e) => e.vide > 1)} %, talus abrupts ${abrupt.toFixed(1)} m au pire`);
    const pires = (cle: "enfonce" | "vide") => l.filter((e) => e[cle] > 0.15).sort((a, b) => b[cle] - a[cle]).filter((e, i, t) => t.findIndex((q) => Math.hypot(q.x - e.x, q.z - e.z) < 40) === i).slice(0, 4).map((e) => `${e[cle].toFixed(2)} m en ${e.x.toFixed(0)},${e.z.toFixed(0)} (${e.route}, à ${e.dist.toFixed(0)} m)`).join(" ; ");
    console.log(`   enfoncé : ${pires("enfonce") || "rien"}\n   vide : ${pires("vide") || "rien"}`);
  }
}
