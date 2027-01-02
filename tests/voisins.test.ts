// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Moteurs des autres véhicules : vraie voix des plus proches, régime crédible, coût borné. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE_WORKLET } from "../src/audio/moteurDsp.ts";
import { lireCoupures, reserveSon, trousDe } from "../src/audio/coupures.ts";
import { Allure, ampleurDe, choisir, coutRetenu, VoixVoisins, type Voisin, dosTourne, eclat, porteeDe, souffleA, forceA, glissement, MargeVoix, mecaniqueDe, PORTEE_VOIX, voixPossibles } from "../src/audio/voisins.ts";
import { MOTOS } from "../src/motos.ts";
import { TYPES } from "../src/trafic.ts";
import { VOITURES } from "../src/voitures.ts";

const voiture = (id: string) => { const f = VOITURES.find((q) => q.id === id)!; return mecaniqueDe("voiture", f, (r) => f.rapports[r - 1] * f.finale); };
const moto = (id: string) => { const f = MOTOS.find((q) => q.id === id)!; return mecaniqueDe("moto", f, (r) => f.primaire * f.rapports[r - 1] * f.finale); };

test("usagers : tout modèle croisé garde un régime possible, du départ à l'autoroute puis jusqu'à l'arrêt", () => {
  for (const id of new Set(TYPES.filter((g) => g.fiche).map((g) => `${g.deux ? "m" : "v"}:${g.fiche}`))) {
    const m = id[0] === "m" ? moto(id.slice(2)) : voiture(id.slice(2)), a = new Allure(); const vite = Math.min(33, (0.6 * m.rupteur) / m.etages[m.etages.length - 1]); let v = 0, haut = 0, passages = 0, r = 1;
    for (let t = 0; t < 70; t += 1 / 60) {
      v = t < 3 ? 0 : t < 25 ? Math.min(vite, v + 1.8 / 60) : t < 45 ? v : Math.max(0, v - 3 / 60); a.pas(m, v, 1 / 60); haut = Math.max(haut, a.tours);
      if (a.rapport !== r) { passages++; r = a.rapport; }
      assert.ok(Number.isFinite(a.tours) && a.tours >= 0 && a.tours <= m.rupteur, `${id} : ${a.tours} tr/min`); assert.ok(a.charge >= 0 && a.charge <= 1);
      if (!m.electrique && !m.hybride && t > 1) assert.ok(a.tours > m.ralenti * 0.6, `${id} cale à ${t.toFixed(1)} s`);
      if (t > 35 && t < 45 && !m.electrique) assert.ok(a.tours < m.ralenti + (m.rupteur - m.ralenti) * 0.8, `${id} hurle à allure stabilisée : ${a.tours.toFixed(0)}`);
    }
    if (!m.electrique) assert.ok(haut > m.ralenti * 1.3, `${id} ne monte pas en régime`); assert.ok(passages < m.etages.length * 2 + 3, `${id} change ${passages} fois de rapport`);
  }
});

test("voisins : les plus proches d'abord, sans sauter d'une voiture à l'autre", () => {
  const o = { x: 0, z: 0 }, l = [30, 12, 50, 13, 200].map((x) => ({ cle: {}, x, z: 0 }));
  assert.deepEqual(choisir(l, o, 2, new Set()).map((q) => q.x), [12, 13]); assert.equal(choisir(l, o, 9, new Set()).length, 4);
  assert.deepEqual(choisir(l, o, 1, new Set([l[3].cle])).map((q) => q.x), [13]);
  assert.ok(forceA(0) === 1 && forceA(8) < 0.55 && forceA(PORTEE_VOIX) === 0);
});

test("voisins : le moteur monte à l'approche et descend au départ", () => {
  const o = { x: 0, z: 0, vx: 0, vz: 0 }; assert.ok(glissement(o, { x: 20, z: 0, vx: -30, vz: 0 }) > 1.08); assert.ok(glissement(o, { x: 20, z: 0, vx: 30, vz: 0 }) < 0.93);
});

test("voisins : un appareil trop lent en fait entendre moins, jamais trop", () => {
  assert.equal(voixPossibles(5, 0.02), 5); assert.equal(voixPossibles(5, 0.09), 2); assert.equal(voixPossibles(5, 0.5), 0); assert.equal(voixPossibles(2, 0), 2);
});

/** Charge le code du fil du son hors navigateur. */
function processeurs() {
  const g = globalThis as Record<string, unknown>, c: Record<string, new () => { port: { onmessage(e: unknown): void }; process(e: unknown[], s: Float32Array[][]): boolean }> = {}; g.sampleRate = 48000;
  g.AudioWorkletProcessor = class { port = { onmessage: null, postMessage() {} }; }; g.registerProcessor = (n: string, k: never) => { c[n] = k; }; (0, eval)(`{${CODE_WORKLET}}`); return c;
}
test("voisins : à demi-cadence, même force et même voix grave que le moteur du joueur ; muet quand il dort", () => {
  const C = processeurs();
  for (const id of ["gti7", "muscle_v8", "tarn7_20d", "citadine"]) {
    const m = voiture(id), mesurer = (nom: string) => {
      const q = new C[nom](); q.port.onmessage({ data: { type: "profil", profil: m.profil } }); q.port.onmessage({ data: { type: "dort", dort: false } }); q.port.onmessage({ data: { type: "etat", rpm: m.rupteur * 0.5, charge: 0.6, rupteur: m.rupteur, vitesse: 20, decel: 0 } });
      const o = [[new Float32Array(128)]]; let tout = 0, grave = 0, b = 0, n = 0; for (let i = 0; i < 1100; i++) { q.process([], o); if (i > 150) for (const x of o[0][0]) { b += (x - b) * 0.06; tout += x * x; grave += b * b; n++; } } return [Math.sqrt(tout / n), Math.sqrt(grave / n)];
    }, a = mesurer("b3d-moteur"), b = mesurer("b3d-voisin");
    for (const k of [0, 1]) assert.ok(Math.abs(20 * Math.log10(b[k] / a[k])) < 1.5, `${id} : ${a[k].toFixed(3)} contre ${b[k].toFixed(3)}`);
  }
  const q = new C["b3d-voisin"](), o = [[new Float32Array(128)]]; q.process([], o); assert.ok(o[0][0].every((x) => x === 0));
});
test("voisins : l'image qui ralentit retire des voix une à une, la fluidité retrouvée les rend", () => {
  const m = new MargeVoix(), jouer = (ips: number, s: number) => { let n = 0; for (let t = 0; t < s; t += 1 / 30) n = m.suivre(5, ips, 1 / 30); return n; };
  assert.equal(jouer(60, 20), 5); assert.equal(jouer(25, 1), 5, "un à-coup ne retire rien"); assert.equal(jouer(25, 2), 4); assert.equal(jouer(25, 30), 1); assert.equal(jouer(40, 9), 2); assert.equal(jouer(60, 60), 5);
});
test("voisins : un moteur qui porte s'entend de bien plus loin qu'une citadine, surtout quand il s'éloigne", () => {
  const sport = voiture("belcanto"), ville = voiture("citadine"), o = { x: 0, z: 0, vx: 0, vz: 0, dx: 1, dz: 0 };
  assert.ok(porteeDe(sport) > 200 && porteeDe(ville) < 120, `${porteeDe(sport)} ${porteeDe(ville)}`); assert.ok(forceA(60, eclat(sport)) > 2.5 * forceA(60, eclat(ville)));
  assert.ok(dosTourne(o, { x: 0, z: -50, vx: 0, vz: -30 }) > 0.9 && dosTourne(o, { x: 0, z: -50, vx: 0, vz: 30 }) < -0.9 && dosTourne(o, { x: 0, z: -50, vx: 0, vz: 0 }) === 0);
  for (let d = 1; d < 260; d++) assert.ok(forceA(d + 1, 1) <= forceA(d, 1));
});
test("voisins : en Ultra, tout ce qui roule à moins de 30 m a sa voix, cinq au plus au-delà ; le souffle prend le relais en fondu", () => {
  const l = Array.from({ length: 20 }, (_, i) => ({ cle: {}, x: 4 + i * 4, z: 0 })), o = { x: 0, z: 0 };
  assert.equal(choisir(l, o, 12, new Set()).length, 7); assert.equal(choisir(l.slice(8), o, 12, new Set()).length, 5); assert.equal(choisir(l, o, 2, new Set()).length, 2);
  assert.ok(souffleA(10, 20, true) < 0.5 * souffleA(10, 20, false)); assert.equal(souffleA(75, 20, true), souffleA(75, 20, false)); assert.equal(souffleA(150, 30, false), 0);
  for (let d = 1; d < 150; d++) assert.ok(Math.abs(souffleA(d + 1, 30, true) - souffleA(d, 30, true)) < 0.02, `saut à ${d} m`);
});
test("voisins : la portée des gros moteurs suit ce que l'appareil supporte, celle des citadines ne change pas", () => {
  const sport = voiture("belcanto"), ville = voiture("citadine"); assert.deepEqual([1, 2, 5, 12].map(ampleurDe), [0.5, 0.5, 1, 1]);
  assert.ok(porteeDe(sport, ampleurDe(2)) > 150 && porteeDe(sport, ampleurDe(2)) < porteeDe(sport, ampleurDe(4)) && porteeDe(sport, ampleurDe(4)) < porteeDe(sport)); assert.ok(porteeDe(ville, 1) - porteeDe(ville, 0.5) < 5);
});

test("voisins : un à-coup de la machine ne fait taire personne, une machine vraiment lente si", () => {
  assert.equal(voixPossibles(12, coutRetenu([])), 5); // rien de mesuré : prudence, pas de silence
  assert.equal(voixPossibles(12, coutRetenu([0.004, 0.3, 0.005])), 12); assert.ok(voixPossibles(4, coutRetenu([0.3])) < 4);
  assert.equal(voixPossibles(12, coutRetenu([0.25, 0.3, 0.28])), 0); assert.ok(voixPossibles(12, coutRetenu([0.001, 0.05, 0.05, 0.06])) <= 4, "les mesures anciennes s'oublient");
});
test("son : la réserve s'allonge par crans sur une machine qui coupe, et reste bornée", () => {
  assert.equal(reserveSon(0), 0.07); assert.ok(reserveSon(1) > reserveSon(0)); assert.equal(reserveSon(99), reserveSon(2)); assert.equal(reserveSon(NaN), 0.07); assert.ok(reserveSon(99) <= 0.13);
  assert.equal(lireCoupures(), 0); assert.equal(trousDe({}), null); assert.equal(trousDe({ playbackStats: { underrunEvents: 3 } }), 3); assert.equal(trousDe({ playoutStats: { fallbackFramesEvents: 0 } }), 0);
});
test("voisins : les voix se créent une à une pendant le silence, tournent à vide, puis dorment ; plus aucune création au passage d'une voiture", () => {
  const param = () => ({ value: 0, setTargetAtTime() {} }), crees: { type: string; dort?: boolean }[][] = [], noeud = (): object => { const o = { connect: (x: object) => x, gain: param(), frequency: param(), Q: param(), pan: param() }; return o; };
  const g = globalThis as { AudioWorkletNode?: unknown }, avant = g.AudioWorkletNode; g.AudioWorkletNode = class { port; constructor() { const l: { type: string; dort?: boolean }[] = []; crees.push(l); this.port = { postMessage: (m: { type: string }) => { l.push(m); } }; } connect(x: object) { return x; } };
  try {
    const c = { currentTime: 0, createBiquadFilter: noeud, createGain: noeud, createStereoPanner: noeud }, v = new VoixVoisins(c as unknown as AudioContext, {} as AudioNode), o = { x: 0, z: 0, vx: 0, vz: 0, dx: 1, dz: 0 };
    const pas = (actif: boolean, l: Voisin[] = []) => { c.currentTime += 1 / 60; v.suivre(l, o, actif ? 4 : 0, 1 / 60); if (!actif) v.preparer(6, 1 / 60); };
    pas(false); assert.equal(crees.length, 1, "une à la fois"); for (let i = 0; i < 240; i++) pas(false); assert.equal(crees.length, 6);
    assert.ok(crees.every((l) => l[0].dort === false && l.at(-1)!.dort === true), "chauffées puis endormies");
    const l = [1, 2, 3, 4].map((i): Voisin => ({ cle: {}, x: 4 * i, z: 3, vx: 0, vz: 12, mecanique: voiture("gt3rs") })); pas(true, l); assert.equal(v.actives, 4); assert.equal(crees.length, 6);
  } finally { g.AudioWorkletNode = avant; }
});
