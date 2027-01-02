// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Bas-côtés de la région : ce qui est dessiné (route, accotement, talus, terrain, triangle par triangle) contre le sol lu par les roues, tous les 50 cm de la rive à 15 m, des deux côtés.
 *   node --max-old-space-size=5000 outils/maillage.ts [graine] [tuiles] [--liste]
 * Points tirés au hasard dans toute la région et rangés en quatre classes : ville, route, carrefour, fort dénivelé.
 */
import { Dessus, TerrainVu } from "../src/carte/explo/controleCarrefour.ts";
import { voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import { etapesTuile } from "../src/carte/explo/carteGlissante.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import { DecorProcedural, type Piece } from "../src/carte/renduMonde.ts";
import type { BatimentMonde } from "../src/carte/types.ts";
import { indexRegion, lireRegion, O } from "./carrefours.ts";

export const CLASSES = ["ville", "route", "carrefour", "dénivelé"] as const;
export type Classe = (typeof CLASSES)[number];
/** Au-delà, le dessin et le sol ne sont plus d'accord (deux fois plus à plus de 5 m de toute route, dans le talus), ou le sol dessiné saute d'un maillage à l'autre (m). */
export const ECART = 0.15, JOUR = 0.15;
export interface Lieu { classe: Classe; x: number; z: number; cap: number; nom: string; cle: string; /** Dessin au-dessus (+) ou au-dessous (−) du sol lu. */ dessus: number; dessous: number; /** Saut du dessin que le sol n'a pas. */ jour: number; /** Terrain au-dessus de la chaussée. */ perce: number; /** Pente la plus raide du bas-côté (m par m). */ pente: number; note: number }
export interface Bilan { lieux: Lieu[]; batiments: number; batisFautifs: { x: number; z: number; ecart: number }[]; triangles: number }
const SURFACES = new Set(["bitume", "paves", "gravier", "terre", "aire", "autoroute", "carrefourPaves", "accotement", "talus"]);

export function controlerMaillage(cle: string, lues: ReadonlyMap<string, TuileReelle>, alea: () => number, parClasse = 3): Bilan {
  const g = etapesTuile(cle, O, lues, () => false); let r = g.next(); while (!r.done) r = g.next(); const { donnees, carte } = r.value, t = donnees.tuile!, B: Bilan = { lieux: [], batiments: 0, batisFautifs: [], triangles: 0 };
  const routes = new Dessus(), pierres = new Dessus(), vu = new TerrainVu(donnees, carte), terrain = (x: number, z: number) => vu.en(x, z);
  const decor = new DecorProcedural(donnees, carte, "calcul") as unknown as { secteurEn(x: number, z: number): object; construireRoutesEtOuvrages(s: object, l: Piece[]): Iterator<unknown> }, faits = new Set<object>();
  const batir = (px: number, pz: number) => { const s = decor.secteurEn(px, pz); if (faits.has(s)) return; faits.add(s); const l: Piece[] = [], it = decor.construireRoutesEtOuvrages(s, l); while (!it.next().done); for (const q of l) { const d = q.matiere === "decor" ? pierres : SURFACES.has(q.matiere) ? routes : null; if (d) d.ajouter(q.geo.index ? q.geo.toNonIndexed().getAttribute("position").array : q.geo.getAttribute("position").array); q.geo.dispose(); } };
  const dessin = (x: number, z: number, y: number): number | null => { const a = terrain(x, z); if (a === null) return null; batir(x, z); return Math.max(a, routes.en(x, z, y + 1.5) ?? -1e9, pierres.en(x, z, y + 0.2) ?? -1e9); }; // trottoirs compris, mobilier exclu
  const dedans = (x: number, z: number, m: number) => x > t.x + m && z > t.z + m && x < t.x + t.cote - m && z < t.z + t.cote - m, H = donnees.hauteurNaturelle, ville = (id: string) => id.startsWith("ville-");
  const candidats: Record<Classe, Lieu[]> = { ville: [], route: [], carrefour: [], "dénivelé": [] }, bras = new Map<number, number>(); for (const q of donnees.routes) for (const n of [q.noeudDepart, q.noeudArrivee]) if (n !== undefined) bras.set(n, (bras.get(n) ?? 0) + 1);
  const index = new Map<Lieu, [number, number]>();
  donnees.routes.forEach((q, rang) => { if (q.niveau !== 0 || q.voisine || q.autoroute) return; q.points.forEach((p, i) => { if (!dedans(p.x, p.z, 22)) return; const pente = Math.abs(H(p.x - p.tz * 12, p.z + p.tx * 12) - H(p.x + p.tz * 12, p.z - p.tx * 12)), au = (n: number | undefined, s: number) => n !== undefined && (bras.get(n) ?? 0) > 2 && s - (donnees.noeuds[n].rayon ?? 0) < 6, L = q.points[q.points.length - 1].s;
    const classe: Classe = pente > 6 ? "dénivelé" : au(q.noeudDepart, p.s) || au(q.noeudArrivee, L - p.s) ? "carrefour" : ville(q.id) ? "ville" : "route", l: Lieu = { classe, x: p.x, z: p.z, cap: Math.atan2(p.tx, -p.tz), nom: q.nom, cle, dessus: 0, dessous: 0, jour: 0, perce: -9, pente: 0, note: 0 }; candidats[classe].push(l); index.set(l, [rang, i]); }); });
  for (const c of CLASSES) for (let k = 0; k < parClasse && candidats[c].length; k++) {
    const l = candidats[c].splice(Math.floor(alea() * candidats[c].length), 1)[0], [rang, i] = index.get(l)!, q = donnees.routes[rang], p = q.points[i], demi = q.largeur / 2; for (const a of [-17, 17]) for (const b of [-17, 17]) batir(p.x + a, p.z + b);
    for (const cote of [-1, 1]) { let avant: [number, number] | null = null; for (let d = -demi + 0.25; d <= 15; d += d < -0.3 ? 1 : 0.5) {
      const e = (demi + d) * cote, x = p.x - p.tz * e + p.tx * 0.05, z = p.z + p.tx * e + p.tz * 0.05; if (carte.surPont!(x, z)) { avant = null; continue; } const h = carte.hauteurSol(x, z, -1e9), v = dessin(x, z, h); if (v === null || !Number.isFinite(h)) { avant = null; continue; }
      const bord = carte.bordRoute!(x, z), trottoir = bord > -0.3 && bord < 2.9 && Math.abs(v - h) < 0.25; // pierre de bordure, non comptée
      if (!trottoir && process.env.DIRE && Math.abs(v - h) > ECART) console.log(`  ${l.classe} ${l.nom} au point ${x.toFixed(1)},${z.toFixed(1)} bord ${bord.toFixed(2)} d ${d.toFixed(2)} sol ${h.toFixed(2)} dessin ${v.toFixed(2)} terrain ${terrain(x, z)!.toFixed(2)}`);
      // Sur une paroi, la hauteur change vite : on compare au sol lu à 60 cm à la ronde.
      const a = [h, ...[-0.6, 0.6].map((k) => carte.hauteurSol(x - p.tz * k, z + p.tx * k, -1e9))]; if (!trottoir) { const k = bord > 5 ? 0.5 : 1; l.dessus = Math.max(l.dessus, (v - Math.max(...a)) * k); l.dessous = Math.max(l.dessous, (Math.min(...a) - v) * k); }
      if (bord < -0.3) l.perce = Math.max(l.perce, terrain(x, z)! - (routes.en(x, z, h + 1.5) ?? h));
      if (avant && d > 0.2) { l.jour = Math.max(l.jour, trottoir ? 0 : Math.abs(v - avant[0]) - (Math.max(...a) - Math.min(...a))); l.pente = Math.max(l.pente, Math.abs(h - avant[1]) / 0.5); } avant = trottoir ? null : [v, h];
    } }
    l.note = Math.max(l.dessus, l.dessous, l.jour, l.perce > 0 ? 1 + l.perce : 0); B.lieux.push(l);
  }
  const coins = (b: BatimentMonde) => { const c = Math.cos(b.cap), s = Math.sin(b.cap); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [b.x + (c * u * b.largeur - s * v * b.profondeur) / 2, b.z + (s * u * b.largeur + c * v * b.profondeur) / 2]); };
  const bats = donnees.batiments.filter((b) => dedans(b.x, b.z, 15)); for (let k = 0; k < 12 && bats.length; k++) { const b = bats.splice(Math.floor(alea() * bats.length), 1)[0]; B.batiments++; let m = 0; for (const [x, z] of coins(b)) { batir(x, z); const h = carte.hauteurSol(x, z, -1e9), v = dessin(x, z, h); if (v !== null) m = Math.max(m, Math.abs(v - h)); } if (m > 0.3) B.batisFautifs.push({ x: b.x, z: b.z, ecart: m }); }
  B.triangles = vu.lu; return B;
}
export const fautif = (l: Lieu) => l.dessus > ECART || l.dessous > ECART || l.jour > JOUR || l.perce > 0.01;
export const direLieu = (l: Lieu) => `${l.classe} | ${l.nom} | ${l.x.toFixed(1)},${l.z.toFixed(1)},${l.cap.toFixed(2)} | dessus ${(l.dessus * 100).toFixed(0)} dessous ${(l.dessous * 100).toFixed(0)} jour ${(l.jour * 100).toFixed(0)} perce ${(l.perce * 100).toFixed(0)} cm | pente ${l.pente.toFixed(1)}`;
export const tirage = (graine: number) => () => (graine = (graine * 16807) % 2147483647) / 2147483647;

if (process.argv[1]?.endsWith("maillage.ts")) {
  const [graine = 1, nb = 40] = process.argv.slice(2).filter((a) => !a.startsWith("--")).map(Number), alea = tirage(graine * 7919 + 1), { rect } = indexRegion(), lues = await lireRegion(), cles = [...lues.keys()].filter((c) => { const [e, n] = c.split("_").map(Number); return e > rect.e0 && e < rect.e1 && n > rect.n0 && n < rect.n1 && voisinesDe(c).every((k) => lues.has(k)); }), tous: Lieu[] = []; let bat = 0, batF = 0, tri = 0, n = 0;
  const pires: Bilan["batisFautifs"] = []; while (n < nb && cles.length) { const c = cles.splice(Math.floor(alea() * cles.length), 1)[0], t = lues.get(c)!; if (t.routes.length < 4) continue; n++; const b = controlerMaillage(c, lues, alea); tous.push(...b.lieux); bat += b.batiments; batF += b.batisFautifs.length; pires.push(...b.batisFautifs); tri += b.triangles; }
  for (const c of CLASSES) { const l = tous.filter((q) => q.classe === c), m = (k: "dessus" | "dessous" | "jour" | "perce" | "pente") => l.length ? Math.max(...l.map((q) => q[k])) : 0, nb = (f: (q: Lieu) => boolean) => l.filter(f).length; console.log(`${c} : ${l.length} points, ${nb(fautif)} fautifs (suspendu ${nb((q) => q.dessus > ECART)}, enfoui ${nb((q) => q.dessous > ECART)}, jour ${nb((q) => q.jour > JOUR)}, terrain sur la route ${nb((q) => q.perce > 0.01)}) ; au pire +${(m("dessus") * 100).toFixed(0)} / −${(m("dessous") * 100).toFixed(0)} cm, jour ${(m("jour") * 100).toFixed(0)} cm, pente ${m("pente").toFixed(1)}`); }
  console.log(`bâtiments : ${batF} sur ${bat} à plus de 30 cm du sol dessiné (au pire ${(Math.max(0, ...pires.map((q) => q.ecart)) * 100).toFixed(0)} cm) ; ${(tri / 1e3).toFixed(0)} k triangles de terrain lus`);
  if (process.argv.includes("--liste")) for (const q of pires.sort((a, b) => b.ecart - a.ecart).slice(0, 8)) console.log(`bâtiment | ${q.x.toFixed(1)},${q.z.toFixed(1)} | ${(q.ecart * 100).toFixed(0)} cm`);
  if (process.argv.includes("--liste")) for (const l of tous.sort((a, b) => b.note - a.note)) console.log(direLieu(l));
}
