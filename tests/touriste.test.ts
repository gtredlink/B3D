// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { bordEn, DRAPEAUX, MURET, pancarte, PANNEAUX, PEAGE, PONT_CHRONO, PORTIQUE_CHRONO } from "../src/carte/touriste.ts";
import { chocs, testerObstacle } from "../src/chocs.ts";
import { ChronoCircuit, CLE_CHRONOS, meilleurTour, planTouriste, projeterCircuit, rangerTour, type EvenementTour } from "../src/chrono.ts";
import { MOTOS } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES, Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId } from "../src/voitures.ts";

const donnees = await telechargerCarteReelle("public/cartes/eifel", async (f) => JSON.parse(readFileSync(f, "utf8"))), carte = construireCarteMonde(donnees), q = carte.circuit!, L = q.points.points.length * q.points.pas, aire = carte.touriste!;
const plan = planTouriste(carte.id, L, q.secteurs, PONT_CHRONO, PORTIQUE_CHRONO);
/** Du parking à la piste, puis de la piste au parking, et le passage direct de la sortie à la barrière. */
const ENTREE = [[19315.6, 61], [19315.6, 24], [19318, 18.5], [19324, 15], [19357, 15], [19376, 15], [19394, 11], [19412, 6.5], [19424, 4]], SORTIE = [[19150, 3], [19178, 5], [19200, 10.2], [19222, 11.4], [19299, 11.4], [19303.5, 15], [19304.5, 20], [19300, 24], [19290, 24.5], [19240, 24.5]], DIRECT = [[19222, 11.4], [19300, 11.4], [19357, 11.3], [19388, 11.3], [19404, 7.5], [19425, 3.5]];
const suivre = (l: readonly (readonly number[])[], pas = 0.25) => l.slice(1).flatMap((b, i) => { const a = l[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas); return Array.from({ length: n }, (_, k) => aire.en(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)); });

test("tour touriste : du pont au portique, environ 19,05 km sur cette carte", () => {
  const l = (PORTIQUE_CHRONO - PONT_CHRONO + L) % L; assert.ok(Math.abs(l - 19046) < 5, `${l} m`);
  const t = JSON.parse(readFileSync("public/cartes/eifel/circuit.json", "utf8")); assert.ok(t.ponts.some((p: number[]) => Math.abs(projeterCircuit(q.points, p[0], p[1]).s - PONT_CHRONO) < 2), "le départ est sous une vraie passerelle");
});
test("tour touriste : chrono, secteurs, tour nul, et rien entre le portique et le pont", () => {
  const faire = (sortie = false) => { const c = new ChronoCircuit(plan), ev: EvenementTour[] = []; let s = 19400; const v = 40, dt = 0.1; for (let k = 0; k < 6000 && ev.at(-1)?.genre !== "tour"; k++) { ev.push(...c.avancer(dt, s % L, sortie && k === 900 ? 4 : -2, v * dt * 2, "voiture/x", "2026-12-28")); s += v * dt; } return { c, ev, s }; };
  const { c, ev, s } = faire(); assert.deepEqual(ev.map((e) => e.genre), ["depart", "secteur", "secteur", "secteur", "tour"]); const fin = ev.at(-1)!; assert.ok(fin.genre === "tour" && fin.tour && fin.record); assert.ok(Math.abs(fin.temps - (PORTIQUE_CHRONO - PONT_CHRONO + L) / 40) < 0.01, `${fin.temps}`); assert.equal(fin.tour.circuit, `${carte.id}/touriste`); assert.equal(fin.tour.secteurs.at(-1), fin.tour.temps);
  assert.equal(c.enTour, false); assert.ok(Math.abs(c.dernier! - fin.temps) < 1e-9);
  // La voie d'accès ne compte pas ; repasser sous le pont relance le chrono.
  let u = s; const apres: EvenementTour[] = []; while (u < PONT_CHRONO + L + 50) { apres.push(...c.avancer(0.1, u % L, u < L + 19420 ? 12 : -2, 8, "voiture/x", "2026-12-28")); u += 4; } assert.deepEqual(apres.map((e) => e.genre), ["depart"]);
  const nul = faire(true).ev; assert.ok(nul.some((e) => e.genre === "nul")); const f = nul.at(-1)!; assert.ok(f.genre === "tour" && f.tour === null);
});
test("tour touriste : meilleurs temps à part, anciens chronos toujours lus", () => {
  const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }, ancien = { v: 1 as const, circuit: carte.id, vehicule: "voiture/gti", temps: 520000, secteurs: [1, 2, 3, 520000], date: "2026-12-27" };
  s.setItem(CLE_CHRONOS, JSON.stringify({ [carte.id]: { "voiture/gti": ancien } })); assert.equal(meilleurTour(s, plan.id, "voiture/gti"), null);
  assert.ok(rangerTour(s, { ...ancien, circuit: plan.id, temps: 480000 })); assert.deepEqual(meilleurTour(s, carte.id, "voiture/gti"), ancien); assert.equal(meilleurTour(s, plan.id, "voiture/gti")!.temps, 480000);
});
test("tour touriste : voies d'accès et de sortie sans marche, bitumées et dégagées", () => {
  for (const [nom, l] of [["entrée", ENTREE], ["sortie", SORTIE], ["direct", DIRECT]] as const) {
    // Marches cherchées tronçon par tronçon : un changement de direction n'en est pas une.
    const p = suivre(l); for (let k = 1; k < l.length; k++) { const h = suivre(l.slice(k - 1, k + 1)).map(([x, z]) => carte.lireSol(x, z)); h.forEach((s, i) => { assert.ok(s.mu >= 0.95 && s.roulement < 0.02, `${nom} : hors bitume au point ${i}`); if (i > 1) { const r = Math.abs(s.hauteur - 2 * h[i - 1].hauteur + h[i - 2].hauteur); assert.ok(r < 0.012, `${nom} : cassure de ${(r * 1000).toFixed(1)} mm au tronçon ${k}, point ${i}`); } }); }
    p.forEach(([x, z], i) => { for (const o of carte.autour(x, z)) { if (o.nom === "la barrière") continue; const d = o.forme === "segment" ? (() => { const u = o.x2 - o.x1, w = o.z2 - o.z1, t = Math.max(0, Math.min(1, ((x - o.x1) * u + (z - o.z1) * w) / (u * u + w * w))); return Math.hypot(x - o.x1 - u * t, z - o.z1 - w * t) - o.r; })() : o.forme === "boite" ? (() => { const c = Math.cos(o.cap), si = Math.sin(o.cap), a = Math.abs((x - o.x) * c + (z - o.z) * si) - o.dl, b = Math.abs((x - o.x) * si - (z - o.z) * c) - o.dL; return Math.max(a, b); })() : Math.hypot(x - o.x, z - o.z) - o.r; assert.ok(d > 1.15, `${nom} : ${o.nom} à ${d.toFixed(2)} m au point ${i}`); } });
  }
});
test("tour touriste : le terrain dessiné reste sous l'enrobé, l'aire est close et la piste libre", () => {
  for (let s = 19180; s < 19440; s += 4) for (let d = 7; d < aire.bordEn(s); d += 4) { const [x, z] = aire.en(s, d); assert.ok(carte.hauteurTerrainRendu!(x, z) < carte.hauteurSol(x, z) - 0.2, `${s} ${d}`); }
  for (const o of aire.obstacles) { const x = o.forme === "segment" ? (o.x1 + o.x2) / 2 : o.x, z = o.forme === "segment" ? (o.z1 + o.z2) / 2 : o.z; assert.ok(projeterCircuit(q.points, x, z).bord > 1, o.nom); }
  for (const p of PANNEAUX) if (!p.tour && p.s < 19180) assert.ok(p.d > q.points.demi[Math.round(p.s / q.points.pas)] + 2, p.motif); assert.equal(DRAPEAUX.length, 5);
  for (const a of donnees.arbres!) assert.ok(aire.bord(a.x, a.z) > 0, "arbre sur le parking");
});
const conduire = (v: Moto | Voiture, l: readonly (readonly number[])[], vmax: number, o: { barriere?: boolean } = {}) => {
  Object.assign(v.aides, NIVEAUX.route.aides, { boiteAuto: true }); const [a, b] = l, [x, z] = aire.en(a[0], a[1]), [xb, zb] = aire.en(b[0], b[1]); v.placer(x, z, Math.atan2(xb - x, -(zb - z)), carte.lireSol, 0); v.carburant = v.capaciteReservoir; const p = suivre(l, 0.5); let k = 0, pire = 0, rapide = 0, contact = "";
  for (let i = 0; i < 90000 && k < p.length - 4 && !v.chute; i++) {
    if (i % 10 === 0) { while (k < p.length - 1 && Math.hypot(p[k][0] - v.x, p[k][1] - v.z) < 2.6 + v.vitesse * 0.35) k++; if (o.barriere !== false) aire.suivre(0.01, v); }
    const dx = p[k][0] - v.x, dz = p[k][1] - v.z, e0 = Math.atan2(dx, -dz) - v.cap, e = Math.atan2(Math.sin(e0), Math.cos(e0)), vise = vmax; rapide = Math.max(rapide, v.vitesse);
    v.pas({ ...COMMANDES_NEUTRES, gaz: v.vitesse < vise ? 0.35 : 0, freinAvant: v.vitesse > vise + 1 ? 0.3 : 0, direction: Math.max(-1, Math.min(1, e * (v instanceof Moto ? 1.4 : 2.2))) }, carte.lireSol);
    if (i % 16 === 0) { const n = chocs(v, { usagers: [], liberer: () => {} }, carte.autour, (f) => { contact = f.nom; }); pire = Math.max(pire, n); }
  }
  return { fini: k >= p.length - 4, pire, contact, s: aire.lire(v.x, v.z)?.s ?? NaN };
};
for (const [nom, v] of [["voiture", () => new Voiture(voitureParId("gti"))], ["moto", () => new Moto(MOTOS.find((m) => m.id === "roadster")!)]] as const) {
  test(`tour touriste : ${nom} du parking à la piste, la barrière s'ouvre à temps, puis retour au parking`, () => {
    aire.bras.forEach((b) => Object.assign(b, { etat: "ferme", ouverture: 0 })); const m = v(), a = conduire(m, ENTREE, 5); assert.ok(a.fini && !m.chute, `${JSON.stringify(a)} ${m.raisonChute}`); assert.ok(a.pire < 0.3, `choc ${a.pire} contre ${a.contact}`);
    const n = v(), r = conduire(n, SORTIE, 5); assert.ok(r.fini && !n.chute, JSON.stringify(r)); assert.ok(r.pire < 0.3, `choc ${r.pire} contre ${r.contact}`);
    for (let k = 0; k < 60; k++) aire.suivre(0.1, n); assert.ok(aire.bras.every((b) => b.ouverture === 0 && b.etat === "ferme"), "les bras redescendent");
  });
  test(`tour touriste : une barrière fermée arrête une ${nom} sans la casser`, () => {
    aire.bras.forEach((b) => Object.assign(b, { etat: "ferme", ouverture: 0 })); const m = v(); Object.assign(m.aides, NIVEAUX.route.aides, { boiteAuto: true }); const [x, z] = aire.en(19335, 15); m.placer(x, z, aire.cap(19340), carte.lireSol, 14); let rebond = 0, pire = 0, loin = 0;
    for (let i = 0; i < 4000 && !m.chute; i++) { m.pas({ ...COMMANDES_NEUTRES, gaz: 0.1 }, carte.lireSol); if (i % 16 === 0) chocs(m, { usagers: [], liberer: () => {} }, carte.autour, (c) => { if (c.nom === "la barrière") pire = Math.max(pire, c.vn); else rebond = Math.max(rebond, c.vn); }); loin = Math.max(loin, aire.lire(m.x, m.z)?.s ?? 0); }
    assert.ok(!m.chute, m.raisonChute); assert.ok(pire > 0.3 && pire <= 1.2, `choc ressenti ${pire}`); assert.ok(rebond < 7, `rebond contre l'îlot du couloir ${rebond}`); assert.ok(loin < PEAGE.s, `passé à ${loin}`);
  });
}
test("tour touriste : les cônes tombent sans freiner et se remettent en place", () => {
  aire.poserCones(true); const c = aire.cones[4], v = new Voiture(voitureParId("gti")); v.placer(c.x0, c.z0, aire.cap(c.s), carte.lireSol, 12); const u = v.vitesse; aire.suivre(0.016, v); assert.ok(c.couche > 0); assert.equal(v.vitesse, u); for (let k = 0; k < 200; k++) aire.suivre(0.02, v); assert.ok(Math.hypot(c.x - c.x0, c.z - c.z0) > 1 && c.vx === 0);
  aire.poserCones(false); assert.equal(c.couche, 0); assert.equal(c.x, c.x0);
});

test("aucun pied de panneau sur l'enrobé : hors du revêtu, ou abrité contre le muret", () => {
  for (const p of PANNEAUX) if (!p.tour) for (const rond of [true, false]) for (const d of pancarte(p, rond).pieds)
    assert.ok(d > bordEn(p.s) + 0.3 || Math.abs(d - MURET[0][1]) < 0.3, `${p.motif} à ${p.s} m : pied à ${d.toFixed(1)} m, bord à ${bordEn(p.s).toFixed(1)} m`);
});

test("péage : carte refusée sans l'argent du tour, la barrière reste baissée ; payée, elle se lève", () => {
  aire.poserCones(true); const d = PEAGE.couloirs[0], [x, z] = aire.en(PEAGE.s - 5, d), v = new Voiture(voitureParId("gti")); v.placer(x, z, aire.cap(PEAGE.s), carte.lireSol, 0);
  for (let i = 0; i < 40; i++) assert.equal(aire.suivre(0.1, v, [], false), false); assert.ok(aire.devantPeage(v)); assert.equal(aire.bras[0].ouverture, 0);
  let n = 0; for (let i = 0; i < 40; i++) if (aire.suivre(0.1, v)) n++; assert.equal(n, 1, "une seule carte par passage"); assert.ok(aire.bras[0].ouverture > 0.9);
});
