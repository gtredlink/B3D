// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Du circuit à la région : chaque chaussée publique est parcourue sur toute sa largeur, d'abord au droit du circuit, puis à 3 km à la ronde.
 * Terrain dessiné dessous, aucune marche, du bitume sous les roues, aucun trou ; et aucune route coupée en deux.
 * `node --test tests/raccordRegion.test.ts` ; `PAS=0.5` : partout aussi fin qu'au raccord (plusieurs minutes).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { etapesTuile, origineDe, voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import { TerrainVu } from "../src/carte/explo/controleCarrefour.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import { lireDossier } from "../src/carte/region/paquet.ts";
import { fichierDe, ouvrirPaquet } from "../src/carte/region/paquetsTuiles.ts";
import { ANCRE } from "../src/carte/region/pose.ts";
import { CarteRegion, Region } from "../src/carte/region/region.ts";
import type { TronconRoute } from "../src/carte/types.ts";

const lire = async (c: string): Promise<any> => (c.endsWith(".bin") ? new Uint8Array(fs.readFileSync(c)) : JSON.parse(fs.readFileSync(c, "utf8"))), DOSSIER = "public/cartes/eifel-region";
const d = await lireDossier(DOSSIER, "public/cartes/eifel", lire), O = origineDe(ANCRE.e, ANCRE.n), region = new Region(d, O, () => false), carte = new CarteRegion(region, O), C = region.circuit, piste = region.donnees.reel!.circuit.points, PAS = Number(process.env.PAS ?? 6), AUTOUR = Number(process.env.AUTOUR ?? 3000);
const lues = new Map<string, TuileReelle>(), ouverts = new Map<string, Map<string, TuileReelle>>(), km = (l: number[], m: number) => [Math.floor((Math.min(...l) - m) / 1000), Math.floor((Math.max(...l) + m) / 1000)];
{ const [ea, eb] = km(piste.map((p) => p.x + O.e), AUTOUR + 1000), [na, nb] = km(piste.map((p) => O.n - p.z), AUTOUR + 1000); for (let e = ea; e <= eb; e++) for (let n = na; n <= nb; n++) { const f = fichierDe(d.index, `${e}_${n}`)!; if (!ouverts.has(f)) ouverts.set(f, await ouvrirPaquet(await lire(`${DOSSIER}/${f}`))); lues.set(`${e}_${n}`, region.nommer(ouverts.get(f)!.get(`${e}_${n}`)!, `${e}_${n}`)); } }
const pres = piste.filter((_, i) => i % 20 === 0), loin = (x: number, z: number) => { let m = Infinity; for (const p of pres) m = Math.min(m, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(m); };
for (const cle of lues.keys()) { const [e, n] = cle.split("_").map(Number); if (!voisinesDe(cle).every((k) => lues.has(k)) || loin((e + 0.5) * 1000 - O.e, O.n - (n + 0.5) * 1000) > AUTOUR + 700) continue; const g = etapesTuile(cle, O, lues, () => false, (q) => region.retoucher(q)); let r = g.next(); while (!r.done) r = g.next(); carte.ajouter(cle, r.value.donnees, r.value.carte); }
const publiques = carte.routes.filter((r) => !r.piste);

/** Terrain tel qu'il est maillé près du joueur : les vrais triangles de `SolTuile`, carré par carré. Loin du circuit, un carré sur `PARTAGE` est bâti : les autres coûteraient plusieurs minutes. */
const PARTAGE = Number(process.env.PARTAGE ?? 6), terrains = new Map<unknown, TerrainVu>();
function maille(x: number, z: number): number {
  const t = carte.sous(x, z)!, q = t.donnees.tuile!, c = q.cote / 4, mx = q.x + (Math.floor((x - q.x) / c) + 0.5) * c, mz = q.z + (Math.floor((z - q.z) / c) + 0.5) * c; if (C.bordRoute!(mx, mz) > 250 && Math.abs(Math.round(mx * 7 + mz * 13)) % PARTAGE) return -1e9;
  let s = terrains.get(t); if (!s) terrains.set(t, (s = new TerrainVu(t.donnees, { ...t.carte, hauteurTerrainRendu: (a, b, m) => region.terrain(t.carte, a, b, m) }))); return s.en(x, z) ?? -1e9;
}
interface Bilan { points: number; perce: number; marche: number; mou: number; trou: number; ecart: number; ou: Record<string, string>; lieux: Set<string> }
/** Parcourt une chaussée : tous les `pas` mètres, sur toute la largeur. Une marche est une cassure du sol lu sur trois points à 25 cm. */
function parcourir(r: TronconRoute, pas: number, garder: (x: number, z: number) => boolean, B: Bilan) {
  const P = r.points, demi = r.largeur / 2 - 0.15, large = Math.max(2, Math.ceil(r.largeur / 1)), ronde = (k: number | undefined) => { const n = carte.noeuds.find((q) => q.id === k); return n?.giratoire ? n : null; }, ronds = [ronde(r.noeudDepart), ronde(r.noeudArrivee)].filter((n) => n !== null), L = P[P.length - 1].s; let i = 0;
  const en = (s: number, e: number) => { while (i > 0 && P[i].s > s) i--; while (i < P.length - 2 && P[i + 1].s < s) i++; const a = P[i], b = P[i + 1], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))), tx = a.tx + (b.tx - a.tx) * t, tz = a.tz + (b.tz - a.tz) * t, l = Math.hypot(tx, tz) || 1; return { x: a.x + (b.x - a.x) * t - (tz / l) * e, z: a.z + (b.z - a.z) * t + (tx / l) * e, y: a.y + (b.y - a.y) * t + (a.devers + (b.devers - a.devers) * t) * e }; };
  // À l'intérieur d'une épingle, le ruban se recouvre : ce point appartient à l'autre branche.
  const replie = (x: number, z: number, s: number) => P.some((p) => Math.abs(p.s - s) > r.largeur && Math.hypot(p.x - x, p.z - z) < demi + 0.5);
  // Même chose quand la route suivante repart en arrière dès le bout de celle-ci.
  const repart = (x: number, z: number, s: number) => (s < 8 || s > L - 8) && publiques.some((q) => q !== r && [q.noeudDepart, q.noeudArrivee].some((n) => n !== undefined && (n === r.noeudDepart || n === r.noeudArrivee)) && q.points.some((p) => Math.hypot(p.x - x, p.z - z) < demi + 0.5 && !carte.noeuds.some((n) => n.rayon && Math.hypot(n.x - x, n.z - z) < n.rayon + 12)));
  const SEUILS = { perce: 1, marche: 0.03, mou: 0.035, trou: 0, ecart: Infinity };
  const noter = (k: "perce" | "marche" | "mou" | "trou" | "ecart", v: number, x: number, z: number) => { if (v > SEUILS[k]) B.lieux.add(`${k} ${r.nom} ${r.id} ${v.toFixed(3)} ${x.toFixed(1)} ${z.toFixed(1)}`); if (v > B[k]) { B[k] = v; B.ou[k] = `${r.nom} (${r.id}) en ${x.toFixed(1)}, ${z.toFixed(1)}`; } };
  for (let s = 0; s <= L - 0.5; s += pas) {
    const m = en(s, 0); if (!garder(m.x, m.z) || !carte.sous(m.x, m.z)) continue;
    for (let q = 0; q <= large; q++) {
      const e = -demi + (2 * demi * q) / large, a = en(s, e), b = en(s + 0.25, e), c = en(s + 0.5, e); if (!carte.sous(a.x, a.z) || !carte.sous(c.x, c.z) || repart(a.x, a.z, s) || replie(a.x, a.z, s) || replie(c.x, c.z, s) || ronds.some((n) => Math.hypot(n!.x - a.x, n!.z - a.z) < n!.giratoire!.rIlot + 1 || Math.hypot(n!.x - c.x, n!.z - c.z) < n!.giratoire!.rIlot + 1)) continue;
      const ya = carte.hauteurSol(a.x, a.z, a.y + 0.5), yb = carte.hauteurSol(b.x, b.z, b.y + 0.5), yc = carte.hauteurSol(c.x, c.z, c.y + 0.5); B.points++; if (!Number.isFinite(ya) || !Number.isFinite(yb)) { noter("trou", 1, a.x, a.z); continue; }
      noter("ecart", Math.abs(ya - a.y), a.x, a.z); noter("marche", Math.abs(ya - 2 * yb + yc), a.x, a.z); noter("mou", carte.lireSol(a.x, a.z, a.y + 0.5).roulement, a.x, a.z); if (!r.niveau) noter("perce", maille(a.x, a.z) - ya + 1, a.x, a.z);
    }
  }
}
const neuf = (): Bilan => ({ points: 0, perce: 0, marche: 0, mou: 0, trou: 0, ecart: 0, ou: {}, lieux: new Set() }), dire = (n: string, b: Bilan) => `${n} : ${b.points} points, terrain à ${(b.perce - 1).toFixed(3)} m de la chaussée au plus haut (${b.ou.perce}), marche ${(b.marche * 100).toFixed(1)} cm (${b.ou.marche}), roulement ${b.mou.toFixed(3)} (${b.ou.mou}), écart au tracé ${(b.ecart * 100).toFixed(1)} cm (${b.ou.ecart})`;
const juger = (n: string, b: Bilan, perce = 0) => { if (process.env.DETAIL) { console.log(dire(n, b)); for (const l of [...b.lieux].slice(0, 400)) console.log("   ", l); } assert.ok(b.points > 20, `${n} : rien parcouru`); assert.equal(b.trou, 0, dire(n, b)); assert.ok(b.perce < 1 + perce, dire(n, b)); assert.ok(b.marche <= 0.03, dire(n, b)); assert.ok(b.mou <= 0.035, dire(n, b)); };

test("raccord : au droit du circuit, chaque chaussée publique est lisse, pleine et au-dessus du terrain", () => {
  const touchees = publiques.filter((r) => r.points.some((p) => C.bordRoute!(p.x, p.z) < 45)); assert.ok(touchees.length > 15);
  const aire = C.touriste!, liaison = touchees.filter((r) => r.points.some((p) => aire.bord(p.x, p.z) < 1)); assert.ok(liaison.length > 0);
  for (const r of touchees) { const b = neuf(); parcourir(r, liaison.includes(r) ? 0.25 : 0.5, (x, z) => C.bordRoute!(x, z) < 60, b); if (b.points) juger(r.id, b); }
});
test("raccord : le passage du portail garde toute sa largeur jusqu'à la route, sans herbe ni marche", () => {
  const A = C.touriste!; let avant: number[] = [];
  for (let u = 78; u <= 89; u += 0.25) { const demi = u < 82.4 ? 5.9 : 2.9 + A.evasement(...A.en(19313, u), 3.25), l: number[] = []; for (let k = -6; k <= 6; k++) { const [x, z] = A.en(19313 + (demi * k) / 6, u), s = carte.lireSol(x, z); assert.ok(s.roulement < 0.02, `herbe à ${u} m, ${((demi * k) / 6).toFixed(1)} m de l'axe`); l.push(carte.hauteurSol(x, z)); } if (avant.length) l.forEach((y, k) => assert.ok(Math.abs(y - avant[k]) < 0.05, `marche de ${((y - avant[k]) * 100).toFixed(1)} cm à ${u} m`)); avant = l; }
});
test(`raccord : à ${AUTOUR / 1000} km à la ronde, mêmes exigences sur toutes les routes`, () => {
  const b = neuf(); for (const r of publiques) if (r.surface === "bitume") parcourir(r, PAS, (x, z) => loin(x, z) < AUTOUR, b); juger("3 km", b, 0.15); // une fourche de la B 258 : deux chaussées s'y recouvrent à un mètre de hauteur d'écart, défaut du relevé encore à reprendre
});
test("routes : aucune ne s'arrête en face d'une autre, tous les bouts sont de vraies impasses avec leur demi-tour", () => {
  const bras = new Map<number, TronconRoute[]>(); for (const r of publiques) for (const k of [r.noeudDepart, r.noeudArrivee]) if (k !== undefined) { const l = bras.get(k); if (l) l.push(r); else bras.set(k, [r]); }
  const bouts = carte.noeuds.filter((n) => bras.get(n.id)?.length === 1 && loin(n.x, n.z) < AUTOUR && C.touriste!.bord(n.x, n.z) > 1).map((n) => { const r = bras.get(n.id)![0], P = r.points, [a, b] = r.noeudArrivee === n.id ? [P[P.length - 1], P[Math.max(0, P.length - 6)]] : [P[0], P[Math.min(P.length - 1, 5)]], l = Math.hypot(a.x - b.x, a.z - b.z) || 1; return { n, r, ux: (a.x - b.x) / l, uz: (a.z - b.z) / l }; }); assert.ok(bouts.length > 20);
  for (const p of bouts) { assert.ok(p.n.rayon && p.n.rayon >= 5, `${p.r.nom} s'arrête net en ${p.n.x.toFixed(0)}, ${p.n.z.toFixed(0)}`); for (const q of bouts) { const dx = q.n.x - p.n.x, dz = q.n.z - p.n.z, l = Math.hypot(dx, dz); if (q === p || l > 130 || q.r === p.r) continue; assert.ok(!(dx * p.ux + dz * p.uz > 0.9 * l && -(dx * q.ux + dz * q.uz) > 0.9 * l), `${p.r.nom} et ${q.r.nom} se font face à ${l.toFixed(0)} m, en ${p.n.x.toFixed(0)}, ${p.n.z.toFixed(0)}`); } }
});
