// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chocs, testerObstacle, type Obstacle } from "../src/chocs.ts";
import { appliquerImpactDegats, creerDegats, enfoncementChoc, reparerDegats } from "../src/degats.ts";
import { contactBoiteFixe, contactBoites, contactSegment, corpsDe, heurter } from "../src/physique/collisions.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { ROADSTER } from "../src/motos.ts";
import { chanceChute, tientDebout, rattraper, Trafic, TYPES, type Usager } from "../src/trafic.ts";
import { COUPE } from "../src/voitures.ts";

const plat = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });

test("rail en segment : arrête et fait glisser la voiture sans traversée ni accrochage", () => {
  const j = new Voiture(COUPE), t = new Trafic();
  j.placer(-1.2, 10, 0.28, plat, 28); // arrive de biais vers le rail x = 0
  const rail: Obstacle[] = [{ forme: "segment", x1: 0, z1: -60, x2: 0, z2: 60, r: 0.25, nom: "le rail" }];
  let impacts = 0;
  for (let i = 0; i < 4000; i++) {
    j.pas(COMMANDES_NEUTRES, plat);
    if (i % 2 === 0) {
      const vn = chocs(j, t, () => rail, () => { impacts++; });
      if (vn > 0.2) assert.ok(j.x < 0.05, `traversée du rail : x=${j.x}`);
    }
  }
  assert.ok(impacts > 0, "au moins un impact contre le rail");
  assert.ok(j.x < 0.0, `la voiture doit rester du côté gauche : x=${j.x}`);
});

test("boîte fixe orientée : stoppe une voiture en collision frontale", () => {
  const j = new Voiture(COUPE);
  j.placer(0, 12, 0, plat, 15);
  const mur = contactBoiteFixe(corpsDe(j), 0, 10, 0, 4, 1);
  assert.ok(mur !== null, "contact détecté avec le bâtiment");
  const k = corpsDe(j);
  const vn = heurter(k, null, mur);
  assert.ok(vn > 14, `vn=${vn}`);
  assert.ok(k.vz > 0, "rebond vers +z");
});

test("contactBoites T-bone : détecte les intersections arête-arête même sans coin dedans", () => {
  const a = { x: 0, z: 0, cap: 0, vx: 0, vz: -10, w: 0, m: 1200, I: 1500, dl: 0.9, dL: 3.0 };
  const b = { x: 0, z: 0, cap: Math.PI / 2, vx: 0, vz: 0, w: 0, m: 1200, I: 1500, dl: 0.9, dL: 3.0 };
  const c = contactBoites(a, b);
  assert.ok(c !== null, "croix détectée");
  assert.ok(Math.hypot(c.px, c.pz) < 1.5, `point de contact centré : (${c.px}, ${c.pz})`);
});

test("subirChoc induit un roulis/tangage sur la moto sans altérer la vitesse", () => {
  const m = new Moto(ROADSTER);
  m.placer(0, 0, 0, plat, 15);
  const u0 = m.u, v0 = m.v, w0 = m.lacet;
  m.subirChoc(-4, 3, 0, 5);
  assert.equal(m.u, u0);
  assert.equal(m.v, v0);
  assert.equal(m.lacet, w0);
  assert.ok(Math.abs(m.roulisV) > 0.5, "impulsion de roulis");
  assert.ok(Math.abs(m.tangageV) > 0.5, "impulsion de tangage");
});

test("trafic libre (accidenté) rebondit contre les obstacles du décor", () => {
  const j = new Voiture(COUPE), t = new Trafic();
  j.placer(0, 50, 0, plat, 0);
  t.regler(1, 0);
  const o = t.usagers[0];
  Object.assign(o, { x: 0, z: 10, cap: 0, vx: 0, vz: -15, w: 0, libre: 0.1 });
  const mur: Obstacle[] = [{ forme: "boite", x: 0, z: 6, cap: 0, dl: 5, dL: 1, nom: "un bâtiment" }];
  for (let i = 0; i < 40; i++) {
    o.x += o.vx * 0.01;
    o.z += o.vz * 0.01;
    chocs(j, t, () => mur);
  }
  assert.ok(o.z > 7, `l'usager accidenté ne traverse pas le mur : z=${o.z}`);
});

test("contactSegment : aucun contact si la boîte est loin du rail", () => {
  const a = { x: -5, z: 0, cap: 0, vx: 0, vz: 0, w: 0, m: 1200, I: 1500, dl: 0.9, dL: 2.1 };
  assert.equal(contactSegment(a, 0, -20, 0, 20, 0.25), null);
});

test("dégâts : courbe réaliste selon la vitesse (4, 8, 22, 55, 110, 200 km/h) et réparation complète", () => {
  // Au pas (3,6 km/h) : le pare-chocs plie et revient
  const d0 = creerDegats();
  assert.equal(appliquerImpactDegats(d0, 0, -1.9, 1, false).delta, 0);
  assert.equal(enfoncementChoc(1), 0);
  // ~8 km/h : la tôle marque, la mécanique n'a rien
  const r0 = appliquerImpactDegats(d0, 0, -1.9, 2.2, false);
  assert.ok(r0.delta > 0 && d0.total < 0.02 && !d0.phareCasse && r0.roueTouchee < 0, `8 km/h : ${d0.total}`);
  // Écrasement, cm : un tiers sous les essais de choc, choisi pour que le jeu pardonne
  for (const [kmh, min, max] of [[8, 1, 4], [15, 6, 11], [30, 17, 26], [56, 36, 50]] as const) {
    const cm = enfoncementChoc(kmh / 3.6) * 34;
    assert.ok(cm >= min && cm <= max, `${kmh} km/h : ${cm.toFixed(1)} cm`);
  }

  // ~22 km/h (6.1 m/s) : léger accrochage (< 10 %), aucune casse majeure
  const d1 = creerDegats();
  const r1 = appliquerImpactDegats(d1, -0.5, -1.9, 6.1, false);
  assert.ok(r1.delta > 0 && d1.total < 0.10, `22 km/h trop destructeur : ${d1.total}`);
  assert.equal(d1.capotPlie, false);
  assert.equal(d1.moteurCasse, false);

  // ~55 km/h (15.3 m/s) : gros choc, capot + pare-chocs + roue touchée
  const d2 = creerDegats();
  const r2 = appliquerImpactDegats(d2, -0.7, -1.9, 15.3, false);
  assert.equal(r2.zone, "avant");
  assert.ok(d2.avant > 0.3 && d2.capotPlie && d2.pareChocsAvPerdu);
  assert.ok(d2.roues[0] > 0.2 && d2.tirage < 0, `tirage=${d2.tirage} roue0=${d2.roues[0]}`);
  assert.ok(d2.total > d1.total * 4, "ratio énergétique réaliste 55 vs 22 km/h");

  // ~110 km/h (30.5 m/s) : épave frontale, moteur HS en un coup
  const d3 = creerDegats();
  const r3 = appliquerImpactDegats(d3, 0.1, -2.0, 30.5, false);
  assert.ok(d3.total >= 0.80 && r3.moteurCasse && d3.moteurCasse);

  // ~200 km/h (55.5 m/s) : pulvérisation totale, 4 roues arrachées, toutes zones détruites
  const d4 = creerDegats();
  const r4 = appliquerImpactDegats(d4, 0, -2.0, 55.5, false);
  assert.equal(r4.pulverise, true);
  assert.equal(d4.total, 1.0);
  assert.equal(d4.moteurCasse, true);
  assert.ok(r4.rouesPerdues.length === 4, `roues perdues : ${r4.rouesPerdues.length}`);
  assert.ok(d4.avant >= 0.85 && d4.arriere >= 0.85 && d4.gauche >= 0.85 && d4.droite >= 0.85);

  const v = new Voiture(COUPE);
  v.degats = d3;
  v.placer(0, 0, 0, plat, 0);
  for (let i = 0; i < 2000; i++) v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat);
  assert.ok(v.vitesse < 0.5, `la voiture avec moteur HS ne doit pas accélérer : v=${v.vitesse}`);

  // Réparation complète
  reparerDegats(d4);
  assert.equal(d4.total, 0);
  assert.equal(d4.tirage, 0);
  assert.equal(d4.moteurCasse, false);
  assert.equal(d4.aileronPerdu, false);
  assert.deepEqual(d4.roues, [0, 0, 0, 0]);
});

test("collision plastique sur choc violent (faible rebond)", () => {
  const j = new Voiture(COUPE);
  j.placer(0, 12, 0, plat, 25);
  const k = corpsDe(j);
  const mur = contactBoiteFixe(k, 0, 10, 0, 4, 1);
  assert.ok(mur !== null);
  const vn = heurter(k, null, mur, 0.35);
  assert.ok(vn > 24);
  assert.ok(k.vz < 2.2, `rebond plastique attendu faible : vz=${k.vz.toFixed(2)}`);
});

test("mobilier : un poteau cède et freine à peine, un arbre arrête, un choc lent ne casse rien", () => {
  const essai = (v0: number, obs: Obstacle, moto = false) => {
    const v = moto ? new Moto(ROADSTER) : new Voiture(COUPE);
    const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
    v.placer(0, 0, 0, sol, v0);
    let fauche = 0, pire = 0;
    for (let i = 0; i < 1500; i++) { v.pas({ ...COMMANDES_NEUTRES, embrayage: 1 }, sol); chocs(v, { usagers: [], liberer() {} }, () => [obs], (k) => { pire = Math.max(pire, k.vn); }, () => { fauche++; }); }
    return { fauche, pire, v: v.vitesse, chute: v.chute };
  };
  const mat = (casse?: { energie: number; masse: number; hauteur: number }): Obstacle => ({ x: 0, z: -12, r: 0.14, nom: "un lampadaire", casse });
  const lampe = { energie: 25000, masse: 120, hauteur: 8 };
  const p = essai(18, mat(lampe));
  assert.equal(p.fauche, 1); assert.ok(p.v > 12 && p.pire < 4.5, `lampadaire : ${p.v.toFixed(1)} m/s, choc ${p.pire.toFixed(1)}`);
  const a = essai(18, mat());
  assert.equal(a.fauche, 0); assert.ok(a.v < 9 && a.pire > 12, `arbre : ${a.v.toFixed(1)} m/s, choc ${a.pire.toFixed(1)}`);
  assert.equal(essai(3, mat(lampe)).fauche, 0);
  const b = essai(18, mat({ energie: 400, masse: 3, hauteur: 1 }), true);
  assert.equal(b.fauche, 1); assert.equal(b.chute, false);
});

test("carte : tout séparateur, rail et parapet dessiné arrête une voiture, sur les ponts comme au sol, et rien n'arrête qui passe dessous", async () => {
  const { construireCarteMonde, genererMonde } = await import("../src/carte/mondeProcedural.ts"), d = genererMonde(42, "azur", "A"), carte = construireCarteMonde(d, () => false), decor = carte.decor!;
  const bute = (x: number, z: number, y: number, cap: number) => { const k = { x, z, cap, vx: 0, vz: 0, w: 0, m: 1400, I: 2400, dl: 0.9, dL: 2.1 }; return carte.autour(x, z).some((o) => !("casse" in o && o.casse) && o.forme === "segment" && testerObstacle(k, o, y)); };
  const rates: string[] = []; let n = 0;
  const voir = (nom: string, s: { x1: number; z1: number; x2: number; z2: number }, y: number) => { for (const t of [0.1, 0.5, 0.9]) { const x = s.x1 + (s.x2 - s.x1) * t, z = s.z1 + (s.z2 - s.z1) * t; n++; if (!bute(x, z, y + 0.5, Math.atan2(s.x2 - s.x1, -(s.z2 - s.z1)))) rates.push(`${nom} ${x.toFixed(0)},${z.toFixed(0)} y ${y.toFixed(1)}`); } };
  for (const g of decor.separateurs) voir("séparateur", g, (g.y1 + g.y2) / 2);
  for (const g of [...decor.rails, ...decor.glissieres]) voir("rail", g, carte.hauteurSol(g.x1, g.z1, g.y1 + 1));
  for (const r of d.routes) if (r.niveau > 0) for (let i = 0; i + 2 < r.points.length; i += 2) for (const c of [-1, 1]) {
    const a = r.points[i], b = r.points[i + 2], l = (r.largeur / 2 + 0.65) * c; if (r.parapetOuvert?.has(i * 2 + (c > 0 ? 1 : 0)) || (r.parapet && (a.s < r.parapet.s0 || b.s > r.parapet.s1))) continue;
    voir(`parapet ${r.id}`, { x1: a.x - a.tz * l, z1: a.z + a.tx * l, x2: b.x - b.tz * l, z2: b.z + b.tx * l }, (a.y + b.y) / 2 + a.devers * l);
  }
  assert.ok(n > 5000, `${n}`); assert.deepEqual(rates.slice(0, 12), [], `${rates.length} sur ${n}`);
  // Le séparateur d'un pont ne gêne pas la route du dessous
  for (const r of d.routes) if (r.niveau > 0 && r.terrePlein) { const p = r.points[r.points.length >> 1]; if (p.y - carte.hauteurSol(p.x, p.z, -1e9) > 5) assert.ok(!bute(p.x, p.z, carte.hauteurSol(p.x, p.z, -1e9) + 0.5, 0), r.id); }
});

test("séparateur central pris de biais à 130 : la voiture reste de son côté", () => {
  const rail: Obstacle[] = [{ forme: "segment", x1: 0, z1: -400, x2: 0, z2: 100, r: 0.32, nom: "le séparateur central" }];
  for (const [cap, u] of [[0.1, 36], [0.5, 36], [1.2, 36], [0.8, 60]]) { const j = new Voiture(COUPE), t = new Trafic(); j.placer(-4, 10, cap, plat, u); for (let i = 0; i < 3000; i++) { j.pas(COMMANDES_NEUTRES, plat); if (i % 16 === 0) chocs(j, t, () => rail); assert.ok(j.x < 0.1, `traversé à ${u} m/s, angle ${cap}`); } }
});

test("deux-roues effleuré : il vacille sans tomber sous 5 km/h, tombe de plus en plus souvent, toujours au-delà de 13", () => {
  const moto = TYPES.findIndex((t) => t.deux), auto = TYPES.findIndex((t) => !t.deux && !t.velo), neuf = (type = moto) => ({ type, libre: 0, vit: 10 }) as unknown as Usager;
  assert.equal(chanceChute(4.9 / 3.6), 0); assert.equal(chanceChute(13.1 / 3.6), 1); assert.ok(chanceChute(7 / 3.6) < chanceChute(10 / 3.6));
  const o = neuf(); assert.ok(tientDebout(o, 1.3, () => 0)); assert.ok(Math.abs(o.ecart!.a) > 0.1 && o.libre === 0);
  const p = neuf(); assert.ok(tientDebout(p, 2.5, () => 0.9)); assert.ok(tientDebout(p, 2.4, () => 0), "même contact : pas de nouveau tirage"); assert.ok(!tientDebout(p, 3.7, () => 0.99), "coup plus fort");
  assert.ok(!tientDebout(neuf(auto), 1.3, () => 0.99), "une voiture garde ses règles");
});

test("motard effleuré : une poussée qui forcit ne cumule pas le risque, et l'écart passé, il est vulnérable comme avant", () => {
  const type = TYPES.findIndex((t) => t.deux); let tombes = 0, g = 7; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const moto = () => ({ type, libre: 0, vit: 10 }) as Usager;
  for (let n = 0; n < 2000; n++) { const o = moto(); for (let k = 0; k <= 30; k++) if (!tientDebout(o, (5 + (4 * k) / 30) / 3.6, h)) { tombes++; break; } }
  assert.ok(Math.abs(tombes / 2000 - 0.5) < 0.05, `${tombes / 20} %`);
  const o = moto(); assert.ok(tientDebout(o, 12 / 3.6, () => 0.99)); for (let k = 0; k < 400; k++) rattraper([o], 0.01); assert.ok(!tientDebout(o, 11.9 / 3.6, () => 0));
});
