// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Vue d'arrivée : cadrage dégagé devant chaque garage et concession, puis retour exact à la vue d'avant. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { pointArrivee } from "../src/acces.ts";
import { Camera } from "../src/camera.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES } from "../src/voitures.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { type Cadrage, cadrer, departMouvement, DEPART, DUREES, melanger, oeilDe, poseFinale, trajetLibre, VUE_LIBRE, VueArrivee } from "../src/vueArrivee.ts";

const cadre: Cadrage = { x: 0, y: 3, z: 0, a: 1, b: 0.1, rayon: 15, fov: 42, ratio: 1.6, enseigne: [2, 6, 0], dedans: () => false };
const prete = (vue: number, a = 0.4, b = 0.2, zoom = 1.3) => { const c = new Camera(); c.vue = vue; c.tourner(a, b); c.zoomer(zoom); return c; };
const reglages = (c: Camera) => { const { vue, a, b, zoom, inactif } = c.lireEtat(); return { vue, a, b, zoom, inactif }; };

test("départ aux gaz ou en roulant : vue, zoom et angle d'avant, y compris intérieure, casque et libre", () => {
  for (const vue of [0, 1, 2, 3, 4, 5]) for (const partir of ["gaz", "roule"]) {
    const c = prete(vue), avant = c.lireEtat(), v = new VueArrivee();
    v.arriver(c, cadre, 10, 20); assert.equal(c.vue, VUE_LIBRE); assert.ok(c.cadrage && !c.interieure);
    assert.ok(!v.suivre(c, 10, 20, 0)); c.tourner(1, 0.3); c.zoomer(0.7); assert.ok(!v.suivre(c, 10.5, 20, 0));
    assert.ok(partir === "gaz" ? v.suivre(c, 10, 20, 0.5) : v.suivre(c, 10 + DEPART + 0.1, 20, 0));
    assert.deepEqual(c.lireEtat(), avant); assert.equal(c.cadrage, null); assert.ok(!v.active);
  }
});
test("gaz encore tenus en arrivant : la vue reste tant qu'ils ne sont pas relâchés puis repris", () => {
  const c = prete(0), v = new VueArrivee(); v.arriver(c, cadre, 0, 0);
  assert.ok(!v.suivre(c, 0.2, 0, 1)); assert.ok(!v.suivre(c, 0.3, 0, 0)); assert.ok(v.suivre(c, 0.3, 0, 1));
});
test("deux arrivées d'affilée : la vue d'origine reste la première, pas la vue libre d'arrivée", () => {
  const c = prete(2), avant = reglages(c), v = new VueArrivee();
  v.arriver(c, cadre, 0, 0); v.suivre(c, 0, 0, 0); v.arriver(c, { ...cadre, x: 900 }, 900, 0, c.lireEtat()); assert.ok(!v.suivre(c, 900, 0, 0)); v.suivre(c, 900, 0, 1);
  assert.deepEqual(reglages(c), avant);
});
test("le joueur change de vue : son choix l'emporte, rien n'est rétabli, et une nouvelle arrivée part de ce choix", () => {
  const c = prete(3), v = new VueArrivee(); v.arriver(c, cadre, 0, 0); c.suivante("voiture"); const choix = c.vue; assert.notEqual(choix, VUE_LIBRE);
  assert.ok(!v.suivre(c, 0, 0, 0)); assert.ok(!v.suivre(c, 50, 0, 1)); assert.equal(c.vue, choix); assert.ok(!v.active);
  v.arriver(c, cadre, 0, 0); v.suivre(c, 9, 0, 0); assert.equal(c.vue, choix);
});
test("vue verrouillée : on tourne quand même autour du garage, et le verrou reste", () => {
  const c = new Camera(); c.verrouillee = true; c.vue = 5; const v = new VueArrivee(); v.arriver(c, cadre, 0, 0); c.tourner(0.5, 0); assert.ok(c.lireEtat().a > 0.4);
  v.suivre(c, 9, 0, 0); assert.equal(c.vue, 5); assert.ok(c.verrouillee); c.tourner(0.5, 0); assert.equal(c.lireEtat().a, 0);
  v.arriver(c, cadre, 0, 0); assert.equal(c.suivante("moto"), "poursuite");
});

Object.assign(globalThis, { innerWidth: 1280, innerHeight: 800 });
const auto = new Voiture(VOITURES[0]), caisse = new THREE.Object3D(), image = (c: Camera, dt: number) => { c.suivre(auto, caisse, dt, () => 0); return [...c.cam.position.toArray(), ...c.cam.quaternion.toArray(), c.cam.fov]; };
const proche = (a: number[], b: number[], tol: number) => a.every((v, i) => Math.abs(v - b[i]) < tol);
const depart = departMouvement(cadre, null, () => 0)!;
test("mouvement : durée exacte, vue finale identique avec ou sans, pas d'à-coup", () => {
  const sans = prete(0); sans.cadrer(cadre); const fin = image(sans, 1 / 60);
  for (const duree of [DUREES.premiere, DUREES.suivante]) {
    const c = prete(0); c.cadrer(cadre, depart, duree); let t = 0, av = image(c, 0), v0 = 0; assert.ok(!proche(av, fin, 0.5));
    while (c.enMouvement) { const p = image(c, 1 / 60); t += 1 / 60; const pas = Math.hypot(p[0] - av[0], p[1] - av[1], p[2] - av[2]) * 60; assert.ok(Math.abs(pas - v0) < (60 / duree ** 2) * 0.5, `à-coup à ${t.toFixed(2)} s`); v0 = pas; av = p; assert.ok(t < duree + 0.1); }
    assert.ok(Math.abs(t - duree) < 0.03, `${t}`); assert.ok(proche(av, fin, 1e-6)); assert.ok(v0 < 0.5, "arrivée adoucie");
  }
});
test("mouvement : toute action l'arrête, le cadrage final est en place aussitôt", () => {
  const ref = prete(0); ref.cadrer(cadre); const fin = image(ref, 1 / 60);
  for (const agir of [(c: Camera) => c.interrompre(), (c: Camera) => c.tourner(0, 0), (c: Camera) => c.zoomer(1)]) {
    const c = prete(0); c.cadrer(cadre, depart, 2); for (let i = 0; i < 20; i++) image(c, 1 / 60); agir(c); assert.ok(!c.enMouvement); let p: number[] = []; for (let i = 0; i < 13; i++) p = image(c, 1 / 60); assert.ok(proche(p, fin, 1e-6));
  }
  const c = prete(0); c.cadrer(cadre, depart, 2); image(c, 0.1); c.stick = 0.5; image(c, 0.1); assert.ok(!c.enMouvement);
});
test("mouvement : complet la première fois dans un garage, court ensuite, aucun si le joueur préfère moins d'animations", () => {
  const v = new VueArrivee(); assert.equal(v.duree("a", false), DUREES.premiere); assert.equal(v.duree("a", false), DUREES.suivante); assert.equal(v.duree("b", false), DUREES.premiere); assert.equal(v.duree("c", true), 0);
  const c = prete(0); v.arriver(c, cadre, 0, 0, c.lireEtat(), depart, 0); assert.ok(!c.enMouvement);
});
test("départ : la vue d'avant revient en un demi-seconde, sans saut", () => {
  const c = prete(0), v = new VueArrivee(); const b = prete(0); b.recaler(); const but = image(b, 1 / 60);
  v.arriver(c, cadre, 0, 0); let av = image(c, 1 / 60); v.suivre(c, 0, 0, 0); assert.ok(v.suivre(c, 0, 0, 1));
  for (let i = 0; i < 31; i++) { const p = image(c, 1 / 60); assert.ok(Math.hypot(p[0] - av[0], p[1] - av[1], p[2] - av[2]) < 2.5); av = p; } assert.ok(proche(av, but, 0.05), `${av} / ${but}`);
});

test("cadrage : véhicule et enseigne dans l'image et dégagés, à tous les garages et concessions, ordinateur et téléphone", () => {
  let total = 0, propres = 0, mobiles = 0; const rates: string[] = [];
  for (const m of MONDES_PRETS) {
    const d = genererMonde(m.graine, m.id, m.nom), carte = construireCarteMonde(d);
    for (const ratio of [16 / 9, 390 / 844]) for (const l of [...d.garages.map((garage) => ({ garage })), ...d.concessions!.map((concession) => ({ concession }))]) {
      const q = "garage" in l ? l.garage : l.concession, p = pointArrivee(q, carte, [], 0.95, 2.3), c = cadrer(l, { ...p, dl: 0.95, dL: 2.3, haut: 1.5 }, carte, ratio);
      total++; if (c.degage === 1) propres++; else rates.push(`${d.nom} ${q.nom} ${ratio.toFixed(1)} ${c.degage.toFixed(2)}`);
      assert.ok(c.rayon < 48, `${q.nom} : recul de ${c.rayon.toFixed(0)} m`); assert.ok(c.degage >= 0.6, rates.at(-1));
      const m = departMouvement(c, null, carte.hauteurSol); if (m) { mobiles++; assert.ok(trajetLibre(m, poseFinale(c), c.dedans, carte.hauteurSol)); for (let i = 1; i <= 40; i++) { const u = oeilDe(melanger(m, poseFinale(c), (i - 1) / 40)), w = oeilDe(melanger(m, poseFinale(c), i / 40)); assert.ok(Math.hypot(u[0] - w[0], u[1] - w[1], u[2] - w[2]) < 2.6); } }
      // Le calcul du recul se vérifie avec la vraie caméra.
      const cam = new THREE.PerspectiveCamera(c.fov, ratio, 0.1, 500), kb = Math.cos(c.b); cam.position.set(c.x - Math.sin(c.a) * c.rayon * kb, c.y + c.rayon * Math.sin(c.b), c.z + Math.cos(c.a) * c.rayon * kb); cam.lookAt(c.x, c.y, c.z); cam.updateMatrixWorld();
      for (const h of [0.2, 1.4]) { const n = new THREE.Vector3(p.x, carte.hauteurSol(p.x, p.z) + h, p.z).project(cam); assert.ok(Math.abs(n.x) < 0.9 && Math.abs(n.y) < 0.75 && n.z < 1, `${q.nom} : véhicule hors cadre`); }
    }
  }
  assert.ok(mobiles / total > 0.95, `mouvement possible : ${mobiles} sur ${total}`);
  assert.ok(propres / total > 0.95, `${propres} sur ${total} : ${rates.join(" ; ")}`);
});

test("vue verrouillée : le doigt ne déplace plus les vues suivies, la vue libre reste proposée et se tourne", () => {
  const c = new Camera(); c.verrouillee = true; const vues = Array.from({ length: 6 }, () => c.suivante("moto")); assert.ok(vues.includes("libre")); assert.equal(new Set(vues).size, 6);
  while (c.suivante("moto") !== "libre"); c.tourner(0.5, 0.1); c.zoomer(1.5); const e = c.lireEtat(); assert.ok(e.a > 0.4 && e.zoom > 1.4);
  c.verrouillee = true; assert.deepEqual(c.lireEtat(), e, "verrouiller ne quitte pas la vue libre"); c.rendreEtat(e); assert.equal(c.lireEtat().vue, e.vue);
  c.suivante("moto"); c.tourner(0.5, 0); assert.equal(c.lireEtat().a, 0);
});
