// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  intensiteChoc,
  matiereObstacle,
  synthetiserFroissement,
  synthetiserRaclement,
  synthetiserVerre,
  type MatiereChoc,
} from "../src/audio/froissement.ts";

const SR = 24000;

function rms(x: Float32Array): number {
  let e = 0;
  for (let i = 0; i < x.length; i++) e += x[i] * x[i];
  return Math.sqrt(e / Math.max(1, x.length));
}

function pic(x: Float32Array): number {
  let m = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > m) m = a;
  }
  return m;
}

function partSous120(x: Float32Array, sr: number): { total: number; apres70: number } {
  const a = 1 - Math.exp((-2 * Math.PI * 120) / sr);
  let l1 = 0, l2 = 0, eSub = 0, eTot = 0, eSubA = 0, eTotA = 0;
  const i70 = Math.floor(0.07 * sr);
  for (let i = 0; i < x.length; i++) {
    l1 += (x[i] - l1) * a;
    l2 += (l1 - l2) * a;
    eSub += l2 * l2;
    eTot += x[i] * x[i];
    if (i >= i70) {
      eSubA += l2 * l2;
      eTotA += x[i] * x[i];
    }
  }
  return { total: eSub / Math.max(1e-9, eTot), apres70: eSubA / Math.max(1e-9, eTotA) };
}

function analyseSpectrale(x: Float32Array, sr: number) {
  const N = Math.min(4096, x.length);
  let tot = 0, e5k = 0;
  const bins: number[] = [];
  for (let f = 100; f < 10000; f += 25) {
    let re = 0, im = 0;
    const w = (2 * Math.PI * f) / sr;
    for (let i = 0; i < N; i++) {
      const win = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (N - 1)));
      const s = x[i] * win;
      re += s * Math.cos(w * i);
      im -= s * Math.sin(w * i);
    }
    const e = re * re + im * im;
    bins.push(e);
    tot += e;
    if (f > 5000) e5k += e;
  }
  // Moyenne glissante sur 3 pas (75 Hz) pour écarter le bruit aléatoire d'un seul bin DFT.
  let maxBand = 0;
  for (let i = 0; i < bins.length; i++) {
    const m = ((bins[i - 1] ?? 0) + bins[i] + (bins[i + 1] ?? 0)) / 3;
    if (m > maxBand) maxBand = m;
  }
  return { sur5k: e5k / Math.max(1e-9, tot), maxPic: maxBand / Math.max(1e-9, tot) };
}

test("froissement : durée croissante, sans silence ni saturation, grave borné et confiné au début", () => {
  const petit = synthetiserFroissement(SR, { intensite: 0.15, matiere: "voiture", graine: 1 });
  const moyen = synthetiserFroissement(SR, { intensite: 0.5, matiere: "voiture", graine: 2 });
  const fort = synthetiserFroissement(SR, { intensite: 1.0, matiere: "mur", verre: true, graine: 3 });

  assert.ok(petit.length < moyen.length && moyen.length < fort.length, "un grand choc dure plus longtemps");
  assert.ok(petit.length / SR >= 0.15 && petit.length / SR <= 0.28);
  assert.ok(fort.length / SR >= 0.5 && fort.length / SR <= 0.65);

  const matieres: MatiereChoc[] = ["voiture", "moto", "mur", "poteau", "vegetation", "sol"];
  for (const matiere of matieres) {
    for (const intensite of [0.16, 0.52, 0.96]) {
      const buf = synthetiserFroissement(SR, { intensite, matiere, glisse: 0.2, verre: matiere === "voiture" && intensite > 0.8, graine: 7 });
      assert.ok(buf.every(Number.isFinite), `${matiere}/${intensite} NaN`);
      const r = rms(buf), p = pic(buf);
      assert.ok(r > 0.04, `${matiere}/${intensite} trop faible (${r.toFixed(3)})`);
      assert.ok(p <= 0.98, `${matiere}/${intensite} saturé (${p.toFixed(3)})`);
      let moy = 0;
      for (let i = 0; i < buf.length; i++) moy += buf[i];
      assert.ok(Math.abs(moy / buf.length) < 0.02, `${matiere}/${intensite} offset DC`);
      const sub = partSous120(buf, SR);
      assert.ok(sub.total < 0.22, `${matiere}/${intensite} trop de grave <120Hz : ${(sub.total * 100).toFixed(1)}%`);
      assert.ok(sub.apres70 < 0.08, `${matiere}/${intensite} grave trop long après 70 ms : ${(sub.apres70 * 100).toFixed(1)}%`);
      const sp = analyseSpectrale(buf, SR);
      assert.ok(sp.sur5k < 0.03, `${matiere}/${intensite} trop d'énergie >5kHz : ${(sp.sur5k * 100).toFixed(2)}%`);
      assert.ok(sp.maxPic < 0.09, `${matiere}/${intensite} résonance cloche : ${(sp.maxPic * 100).toFixed(2)}%`);
    }
  }
});

test("froissement : le verre reste 10 à 15 dB sous la tôle", () => {
  const sans = synthetiserFroissement(SR, { intensite: 0.95, matiere: "voiture", verre: false, graine: 4 });
  const avec = synthetiserFroissement(SR, { intensite: 0.95, matiere: "voiture", verre: true, graine: 4 });
  assert.equal(sans.length, avec.length);
  const diff = new Float32Array(sans.length);
  for (let i = 0; i < sans.length; i++) diff[i] = avec[i] - sans[i];
  const rTole = rms(sans), rVerre = rms(diff);
  const db = 20 * Math.log10(rVerre / rTole);
  assert.ok(rVerre > 0.005, "verre muet");
  assert.ok(db <= -10 && db >= -15, `verre hors cible : ${db.toFixed(1)} dB`);

  const seul = synthetiserVerre(SR, 0.7, 9);
  assert.ok(seul.every(Number.isFinite) && rms(seul) > 0.02 && pic(seul) <= 0.95);
});

test("froissement : déterminisme à graine fixe et variantes distinctes", () => {
  const a1 = synthetiserFroissement(SR, { intensite: 0.55, matiere: "voiture", graine: 42 });
  const a2 = synthetiserFroissement(SR, { intensite: 0.55, matiere: "voiture", graine: 42 });
  assert.deepEqual(a1, a2);

  const v = [1, 2, 3, 4, 5].map((g) => synthetiserFroissement(SR, { intensite: 0.55, matiere: "voiture", graine: g }));
  for (let i = 0; i < v.length; i++) {
    for (let j = i + 1; j < v.length; j++) {
      let d = 0;
      const m = Math.min(v[i].length, v[j].length);
      for (let k = 0; k < m; k++) d += (v[i][k] - v[j][k]) ** 2;
      assert.ok(Math.sqrt(d / m) > 0.05, `variantes ${i + 1} et ${j + 1} trop proches`);
    }
  }
});

test("raclement et classification des matières", () => {
  for (const mat of ["metal", "sol"] as const) {
    const b1 = synthetiserRaclement(SR, mat, 1, 1.4);
    const b2 = synthetiserRaclement(SR, mat, 1, 1.4);
    assert.deepEqual(b1, b2);
    assert.ok(rms(b1) > 0.04 && pic(b1) <= 0.9);
    const sp = analyseSpectrale(b1, SR);
    assert.ok(sp.sur5k < 0.03 && sp.maxPic < 0.09);
  }
  assert.equal(matiereObstacle("un arbre"), "vegetation");
  assert.equal(matiereObstacle("un lampadaire", "poteau"), "poteau");
  assert.equal(matiereObstacle("le rail de sécurité", "mur"), "mur");
  assert.equal(matiereObstacle("une citadine", undefined, false, true), "voiture");
  assert.equal(matiereObstacle("une sportive", undefined, true, false), "moto");
  assert.ok(intensiteChoc(1) < intensiteChoc(10) && intensiteChoc(10) < intensiteChoc(25));
});
