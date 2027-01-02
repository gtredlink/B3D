// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { Camera } from "../src/camera.ts";
import { motoParId, MOTOS } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { appliquerImpactDegats, creerDegats } from "../src/degats.ts";
import { horsService } from "../src/valeur.ts";
import { COMMANDES_NEUTRES, type LecteurSol } from "../src/physique/vehicule.ts";

Object.assign(globalThis, { innerWidth: 1280, innerHeight: 800 });
const DT = 1 / 240, sol = (() => ({ hauteur: 0, mu: 1, roulement: 0.012 })) as unknown as LecteurSol, LEGERE = "mono125", LOURDE = "mammouth";
const rouler = (id: string, direction: (t: number) => number, duree: number, voir: (m: Moto, t: number, i: number) => void, tenir = false) => {
  const m = new Moto(MOTOS.find((f) => f.id === id)!); m.aides = { ...m.aides, ...NIVEAUX.route.aides }; m.placer(0, 0, 0, sol, 22);
  for (let i = 0; i < duree / DT; i++) { m.pas({ gaz: tenir ? Math.min(0.8, Math.max(0, 0.12 + (22 - m.vitesse) * 0.4)) : 0.12, freinAvant: 0, freinArriere: 0, freinMain: 0, embrayage: 0, direction: direction(i * DT), poids: 0 }, sol, DT); voir(m, i * DT, i); }
  assert.equal(m.chute, false);
};
const ecart = (a: number[]) => { const g = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - g) ** 2, 0) / a.length) * 57.3; };
const main = (t: number) => 0.45 + 0.06 * (Math.sin(31 * t) + 0.7 * Math.sin(52 * t + 1));

test("moto : une main qui tremble ne secoue ni la machine ni la vue casque", () => {
  for (const id of [LEGERE, LOURDE]) {
    const c = new Camera(), caisse = new THREE.Object3D(), bascule: number[] = [], vue: number[] = []; c.vue = 2; caisse.rotation.order = "YXZ"; caisse.userData.oeil = [0, 0.95, 0.1]; let avant = 0;
    rouler(id, main, 6, (m, t, i) => {
      if (i % 4) return; caisse.position.set(m.x, m.y, m.z); caisse.rotation.set(m.tangage, -m.cap, -m.roulis); caisse.updateMatrixWorld(true); c.suivre(m, caisse, 4 * DT, () => 0);
      const y = new THREE.Euler().setFromQuaternion(c.cam.quaternion, "YXZ").y; if (t > 3) { bascule.push(m.roulisV); vue.push(Math.atan2(Math.sin(y - avant), Math.cos(y - avant)) * 60); } avant = y;
    });
    assert.ok(ecart(bascule) < 3.2, /* sans filtre : le double ; plus filtré, les lacets ne passent plus (colMoto) */ `${id} : la moto tremble de ${ecart(bascule).toFixed(1)} °/s`); assert.ok(ecart(vue) < 2.1, `${id} : le regard tremble de ${ecart(vue).toFixed(1)} °/s`);
  }
});

test("moto : elle bascule avec de l'inertie, plus lente si elle est lourde, sans devenir pataude", () => {
  const temps = (id: string) => { const l: [number, number][] = []; rouler(id, (t) => (t > 0.5 ? 0.6 : 0), 4, (m, t) => l.push([t, Math.abs(m.roulis)]), true); const fin = l.at(-1)![1]; assert.ok(Math.max(...l.map((q) => q[1])) < fin * 1.12, `${id} : dépasse l'angle demandé`); return [l.find((q) => q[1] > 0.9 * fin)![0] - 0.5, fin]; };
  const [a, angleA] = temps(LEGERE), [b, angleB] = temps(LOURDE); assert.ok(a > 0.5 && a < 0.7, `${LEGERE} : ${a.toFixed(2)} s`); assert.ok(b / angleB > a / angleA /* au degré près : la légère penche davantage */ && b > 0.5 && b < 0.8, `${LOURDE} : ${b.toFixed(2)} s`);
});

test("roue avant serrée après un gros choc : toute moto repart sans tomber, un choc moyen ne la freine pas", () => {
  const plat = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
  for (const f of MOTOS) {
    const moyen = creerDegats(); appliquerImpactDegats(moyen, 0.05, -1, 45 / 3.6, true); assert.equal(moyen.roues[0], 0);
    const m = new Moto(f), d = creerDegats(); appliquerImpactDegats(d, 0.05, -1, 85 / 3.6, true); assert.ok(d.roues[0] > 0.9 && !horsService(d), `${f.id} : hors service à 85 km/h`); m.degats = d;
    m.placer(0, 0, 0, plat, 0);
    for (let i = 0; i < 6000; i++) m.pas({ gaz: 1, freinAvant: 0, freinArriere: 0, direction: 0, embrayage: 0, poids: 0 }, plat);
    assert.ok(!m.chute && m.u * 3.6 > 25, `${f.id} : ${(m.u * 3.6).toFixed(0)} km/h en 6 s ${m.raisonChute}`);
  }
});

test("moto : à petite allure elle se referme franchement dans les virages serrés, sans tomber", () => {
  // Rayon tenu plein stick à 40 km/h : une épingle de col passe sans s'arrêter ; les cruisers restent plus larges.
  for (const [id, max] of [["roadster", 9.8], ["sportive", 9.8], ["gt", 10.2], ["mammouth", 13]] as const) {
    const m = new Moto(MOTOS.find((f) => f.id === id)!), u = 40 / 3.6; m.aides = { ...m.aides, ...NIVEAUX.route.aides }; m.placer(0, 0, 0, sol, u); m.tempAv = m.tempAr = 60; let r = 0, n = 0;
    for (let i = 0; i < 5000; i++) { m.pas({ gaz: Math.max(0, Math.min(0.8, (u - m.vitesse) * 0.5 + 0.12)), freinAvant: 0, freinArriere: 0, freinMain: 0, embrayage: 0, direction: 1, poids: 0 }, sol); if (i > 3500) { r += m.vitesse / Math.abs(m.lacet); n++; } }
    assert.ok(!m.chute && r / n < max, `${id} : ${m.chute ? m.raisonChute : (r / n).toFixed(1) + " m"}`);
  }
});

test("redressement réglable : plus lent ou plus vif au choix, sans passer de l'autre côté, et inchangé à 100 %", () => {
  const essai = (retour: number) => {
    const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), m = new Moto(motoParId("roadster")); m.placer(0, 0, 0, sol, 20); m.tempAv = m.tempAr = 70; assert.equal(m.retour, 1); m.retour = retour; let d = 0, a = 0, t = 0, autre = 0;
    for (let i = 0; i < 14000; i++) { d += Math.max(-0.012, Math.min(0.012, (i < 2000 ? 0.6 : 0) - d)); m.pas({ ...COMMANDES_NEUTRES, direction: d, gaz: 0.25 }, sol); if (i === 2000) a = m.roulis; if (i > 2000) { if (!t && Math.abs(m.roulis) < Math.abs(a) * 0.2) t = i - 2000; autre = Math.max(autre, -m.roulis * Math.sign(a)); } }
    assert.ok(!m.chute && t > 0 && autre < 0.04, `${retour} : ${t} ms, ${autre.toFixed(3)}`); return t;
  };
  const [lent, normal, vif] = [0.3, 1, 2].map(essai); assert.ok(lent > normal * 1.2 && vif < normal * 0.85, `${lent}, ${normal}, ${vif}`);
});

test("départ progressif du redressement : lent d'abord, puis franc, sans passer de l'autre côté ; stick poussé, petit angle et réglage à 0 inchangés", () => {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
  for (const [id, u0] of [["roadster", 14], ["sportive", 33], ["mammouth", 20]] as const) {
    const essai = (attente: number, retour: number, but: number) => {
      const m = new Moto(motoParId(id)); m.placer(0, 0, 0, sol, u0); m.tempAv = m.tempAr = 70; assert.equal(m.progressif, 0); m.progressif = attente; m.retour = retour; let d = 0, a = 0, penche = 0, tot = 0, fin = 0, autre = 0, pire = 0, avant = 0;
      for (let i = 0; i < 8000; i++) { d += Math.max(-0.012, Math.min(0.012, (i < 2500 ? but : 0) - d)); m.pas({ ...COMMANDES_NEUTRES, direction: d, gaz: Math.max(0, Math.min(0.6, (u0 - m.vitesse) * 0.4 + 0.15)) }, sol); const r = Math.abs(m.roulis); if (i === 400) penche = r; if (i === 2500) a = r; if (i === 2900) tot = r / a; if (i > 2500) { if (!fin && r < a * 0.15) fin = i - 2500; autre = Math.max(autre, -m.roulis * Math.sign(but)); if (i > 2700) pire = Math.max(pire, (m.roulis - avant) * Math.sign(but)); } avant = m.roulis; }
      assert.ok(!m.chute && fin && autre < 0.05, `${id} ${u0} ${attente} ${retour} : ${m.raisonChute ?? ""} ${fin} ms, ${autre.toFixed(3)}`); return { penche, tot, fin, autre, pire };
    };
    const a = essai(0, 1, 0.5), b = essai(0.4, 1, 0.5), c = essai(0.4, 1.4, 0.5), e = essai(0, 1, 0.06), f = essai(0.4, 1, 0.06), dit = `${id} ${u0} ${JSON.stringify([a, b, c, e, f], (_, x) => (typeof x === "number" ? Math.round(x * 1000) / 1000 : x))}`; if (process.env.DIT) console.log(dit);
    assert.ok(Math.abs(a.penche - b.penche) < 1e-9 && b.tot > a.tot + 0.03 && b.fin > a.fin + 150 && b.fin < a.fin + 800, dit); assert.ok(c.fin < b.fin && b.pire < 0.0005, dit); assert.ok(f.fin < e.fin + 350, dit);
  }
});

test("redressement à zéro : stick relâché, la moto garde son angle ; stick opposé ou basse vitesse, elle se relève", () => {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
  for (const id of ["roadster", "sportive", "mammouth"]) for (const u0 of [20, 35]) {
    const m = new Moto(motoParId(id)); m.placer(0, 0, 0, sol, u0); m.tempAv = m.tempAr = 70; m.retour = 0; let d = 0, a = 0;
    const rouler = (ms: number, but: number, u: number, frein = 0) => { for (let i = 0; i < ms; i++) { d += Math.max(-0.012, Math.min(0.012, but - d)); m.pas({ ...COMMANDES_NEUTRES, direction: d, gaz: frein ? 0 : Math.max(0, Math.min(0.6, (u - m.vitesse) * 0.4 + 0.15)), freinArriere: frein }, sol); } };
    rouler(2000, 0.5, u0); a = m.roulis; rouler(4000, 0, u0); assert.ok(!m.chute && Math.abs(a) > 0.2 && Math.abs(m.roulis / a - 1) < 0.2, `${id} ${u0} : ${a.toFixed(2)} puis ${m.roulis.toFixed(2)} ${m.raisonChute ?? ""}`);
    let t = 0; while (t < 2000 && m.roulis * a > 0) { rouler(1, -0.5 * Math.sign(1), u0); t++; } assert.ok(t < 1200, `${id} ${u0} : relevée en ${t} ms`);
    rouler(1500, 0.5, u0); rouler(600, 0, u0); for (let k = 0; k < 40 && m.vitesse > 4; k++) rouler(1000, 0, 0, 0.5); assert.ok(!m.chute && m.vitesse <= 4 && Math.abs(m.roulis) < 0.12, `${id} ${u0} : arrêt à ${m.roulis.toFixed(2)} ${m.raisonChute ?? ""}`);
  }
});

test("bascule adoucie : plus lente à pencher et à relever au stick, même angle au bout, retour seul inchangé", () => {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
  const essai = (douceur: number, id: string) => {
    const m = new Moto(motoParId(id)); m.placer(0, 0, 0, sol, 20); m.tempAv = m.tempAr = 70; assert.equal(m.douceur, 0); m.douceur = douceur; let d = 0, i = 0;
    const jusqua = (but: number, fini: () => boolean) => { const t0 = i; while (i - t0 < 6000 && !fini()) { d += Math.max(-0.012, Math.min(0.012, but - d)); m.pas({ ...COMMANDES_NEUTRES, direction: d, gaz: Math.max(0, Math.min(0.6, (20 - m.vitesse) * 0.4 + 0.15)) }, sol); i++; } return i - t0; };
    const penche = jusqua(0.6, () => Math.abs(m.roulis) > 0.45), signe = Math.sign(m.roulis); jusqua(0.6, () => false); const angle = Math.abs(m.roulis), seul = jusqua(0, () => Math.abs(m.roulis) < 0.1); jusqua(0.6, () => false); const change = jusqua(-0.6, () => m.roulis * signe < -0.3);
    assert.ok(!m.chute, `${id} ${douceur} : ${m.raisonChute}`); return { penche, angle, seul, change };
  };
  for (const id of ["roadster", "sportive", "mammouth"]) {
    const a = essai(0, id), b = essai(0.5, id), c = essai(1, id), dit = JSON.stringify([a, b, c]);
    assert.ok(b.penche > a.penche * 1.1 && c.penche > b.penche * 1.3 && c.change > a.change * 1.8, `${id} ${dit}`); assert.ok(Math.abs(c.angle - a.angle) < 0.03 && Math.abs(c.seul / a.seul - 1) < 0.25, `${id} ${dit}`);
    if (process.env.DIT) console.log(id, dit);
  }
});
