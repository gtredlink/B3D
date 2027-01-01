// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecCampagne, campagneDe, traveesEnclos } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { avancerEngins, CULTURES, dedans, plants, TERRE_CHAMP } from "../src/champs.ts";
import { faucher, type Obstacle } from "../src/chocs.ts";
import { avecFonds, localDe, mondeDe } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { construireEnclos } from "../src/modeleCampagne.ts";
import { construireEngin, DecorChamps } from "../src/modeleChamps.ts";
import type { Contact2D, Corps } from "../src/physique/collisions.ts";

const P = MONDES_PRETS[0], d = genererMonde(P.graine, P.id, P.nom), avant = avecFonds(avecFourgons(construireCarteMonde(d), d), d); let mouille = false; const carte = avecCampagne(avant, d, () => mouille), C = campagneDe(carte)!, H = C.habitations, { parcelles, engins } = C.champs;
/** Points d'une parcelle, tous les 6 m, bord compris. */
const points = (p: (typeof parcelles)[number]) => { const out: { x: number; z: number }[] = []; for (let u = p.x0; u <= p.x1; u += 6) for (let w = p.z0; w <= p.z1; w += 6) if (dedans(p, u, w) >= 0) out.push(mondeDe(p.l, u, w)); return out; };

test("champs : beaucoup de parcelles, toutes les cultures, tailles et sens variés, regroupées", () => {
  assert.ok(C.champs.rejoue, "île modifiée : relancer node outils/poserFonds.ts"); assert.ok(parcelles.length >= 120, `${parcelles.length} parcelles`); const n = new Map<string, number>(); for (const p of parcelles) n.set(p.culture, (n.get(p.culture) ?? 0) + 1);
  assert.equal(n.size, Object.keys(CULTURES).length, [...n].join(" ")); assert.ok(new Set(parcelles.map((p) => Math.round(((p.l.cap % Math.PI) + Math.PI) % Math.PI * 10))).size > 15);
  const sites = [...C.fermes, ...H.maisons, ...H.hameaux]; for (const p of parcelles) assert.ok(sites.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 420), "parcelle perdue loin de tout");
  assert.deepEqual(campagneDe(avecCampagne(avant, d))!.champs.parcelles.map((p) => [p.x, p.z, p.culture]), parcelles.map((p) => [p.x, p.z, p.culture]));
});

test("champs : jamais sur une route, un chemin, une maison, un pré, une forêt, l'eau ni une forte pente", () => {
  for (const p of parcelles) {
    const ou = `${p.culture} en ${p.x | 0}, ${p.z | 0}`;
    for (const q of points(p)) {
      assert.ok(avant.bordRoute!(q.x, q.z) > 2.5, `${ou} : route à ${avant.bordRoute!(q.x, q.z).toFixed(1)} m`); const c = H.reseau.pres(q.x, q.z); assert.ok(!c || c.hors > 0.5, `${ou} : sur un chemin`);
      assert.ok(C.facette(q.x, q.z) > 4 && !carte.estDansEau?.(q.x, q.z), `${ou} : dans l'eau`); assert.equal(C.foret(q.x, q.z), null, `${ou} : en forêt`); assert.ok(Math.abs(C.facette(q.x + 3, q.z) - C.facette(q.x - 3, q.z)) < 6 * 0.32 && Math.abs(C.facette(q.x, q.z + 3) - C.facette(q.x, q.z - 3)) < 6 * 0.32, `${ou} : trop pentu`);
      for (const m of [...H.maisons, ...C.fermes]) if (Math.hypot(m.x - q.x, m.z - q.z) < m.r + 2) { const l = localDe(m.fond.l, q.x, q.z), t = m.fond.plan!; assert.ok(!(l.x > m.fond.x0 && l.x < m.fond.x0 + t.P && l.z > t.w0 && l.z < t.w1), `${ou} : dans un jardin`); }
      for (const e of C.enclos) if (Math.hypot(e.x - q.x, e.z - q.z) < e.r) { const l = localDe(e.l, q.x, q.z); assert.ok(!(l.x > e.x0 && l.x < e.x1 && l.z > e.z0 && l.z < e.z1), `${ou} : dans un pré`); }
      for (const b of d.batiments) if (Math.abs(b.x - q.x) < 30 && Math.abs(b.z - q.z) < 30) assert.ok(Math.hypot(b.x - q.x, b.z - q.z) > Math.min(b.largeur, b.profondeur) / 2, `${ou} : sur un bâtiment`);
      for (const o of parcelles) if (o !== p && Math.hypot(o.x - q.x, o.z - q.z) < o.r) { const l = localDe(o.l, q.x, q.z); assert.ok(dedans(o, l.x, l.z) < 0.1, `${ou} : deux parcelles l'une sur l'autre`); }
    }
  }
});

test("champs : terre meuble sous les roues, troncs solides dans l'oliveraie, bottes solides sur le chaume", () => {
  const p = parcelles.find((q) => q.culture === "ble")!; assert.equal(carte.lireSol(p.x, p.z).roulement, TERRE_CHAMP[0][1]); assert.ok(carte.lireSol(p.x, p.z).champ); mouille = true; assert.equal(carte.lireSol(p.x, p.z).mu, TERRE_CHAMP[1][0]); mouille = false;
  const o = parcelles.find((q) => q.culture === "olivier")!; let n = 0; plants(o, o.x, o.z, 30, (x, z) => { n++; assert.ok(carte.autour(x + 0.5, z).some((q) => q.nom === "un arbre" && q.forme === undefined && Math.hypot(q.x - x, q.z - z) < 0.01)); }); assert.ok(n > 8);
  const [c, B] = [...C.champs.bottes].find(([, l]) => l.length > 0)!; assert.equal(c.culture, "chaume"); assert.ok(carte.autour(B[0].x + 1, B[0].z).some((q) => q.nom === "les ballots de paille" && q.forme === undefined));
});

test("tracteurs : trois modèles, quelques-uns au travail, ils restent dans leur champ et s'arrêtent devant un véhicule", () => {
  assert.ok(engins.length >= 12 && new Set(engins.map((e) => e.modele)).size === 3 && new Set(engins.map((e) => e.outil)).size >= 3); const e = engins.find((q) => q.boucle)!; assert.ok(e, "aucun tracteur au travail");
  for (let i = 0; i < 4000; i++) { const x = e.x, z = e.z; avancerEngins(C.champs, 0.1, e.x, e.z, []); assert.ok(Math.hypot(e.x - x, e.z - z) < 0.25); const l = localDe(e.p.l, e.x, e.z); assert.ok(dedans(e.p, l.x, l.z) > 1, "tracteur hors du champ"); }
  assert.ok(carte.autour(e.x + 3, e.z).some((o) => o.nom === "le tracteur")); const m = { x: e.x + Math.sin(e.cap) * 9, z: e.z - Math.cos(e.cap) * 9 }; for (let i = 0; i < 60; i++) avancerEngins(C.champs, 0.1, e.x, e.z, [m]); assert.ok(e.vit < 0.01, "il ne s'arrête pas");
});

test("clôture : une travée cède sous une voiture, tient contre un pas d'homme ; décor et obstacles vont ensemble", () => {
  const e = C.enclos[0], t = traveesEnclos(e), g = construireEnclos(e, C, carte), plages = g.userData.plages as number[][]; assert.equal(plages.length, t.length);
  t.forEach(([x1, z1, x2, z2], i) => assert.ok(Math.hypot((x1 + x2) / 2 - plages[i][2], (z1 + z2) / 2 - plages[i][4]) < 0.01, "travées décalées")); for (const [a, b] of plages) assert.ok(b > a && b <= g.geometry.getAttribute("position").count);
  const [x1, z1, x2, z2] = t[2], p = mondeDe(e.l, (x1 + x2) / 2, (z1 + z2) / 2), o = carte.autour(p.x, p.z).find((q): q is Extract<Obstacle, { forme: "segment" }> => q.forme === "segment" && Math.hypot((q.x1 + q.x2) / 2 - p.x, (q.z1 + q.z2) / 2 - p.z) < 0.01)!; assert.ok(o?.mobilier);
  const choc = (v: number) => faucher({ m: 1200, vx: v, vz: 0 } as unknown as Corps, o, { nx: 1, nz: 0, px: 0, pz: 0 } as unknown as Contact2D); assert.equal(choc(1), -1); assert.ok(!o.tombe); assert.ok(choc(9) > 0 && o.tombe); o.tombe = false;
});

test("décor des champs : borné, quelle que soit la place du joueur", () => {
  const D = new DecorChamps(C.champs, carte, C.facette); let pire = 0;
  for (const p of parcelles) { D.suivre(p.x, p.z, "hd", true); let n = 0; D.groupe.traverse((o) => { const m = o as unknown as { isMesh?: boolean; visible: boolean; count?: number; geometry: { index: { count: number } | null; getAttribute(k: string): { count: number } } }; if (m.isMesh && m.visible) n += ((m.geometry.index?.count ?? m.geometry.getAttribute("position").count) / 3) * (m.count ?? 1); }); pire = Math.max(pire, n); }
  assert.ok(pire > 5000 && pire < 210000, `${Math.round(pire)} triangles`); for (const e of engins.slice(0, 6)) assert.ok(construireEngin(e).children.length === 5);
});
