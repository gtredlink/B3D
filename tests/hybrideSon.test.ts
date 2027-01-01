// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Son des hybrides : électrique léger et grave, moteur à essence feutré, transitions douces. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { voixElectrique } from "../src/audio/electrique.ts";
import { profilPourVehicule, SyntheMoteur } from "../src/audio/moteurDsp.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const SR = 24000;
const profil = (id: string) => { const f = voitureParId(id); return profilPourVehicule(id, f.typeSon, "voiture", f); };
function rendre(id: string, rpm: number, charge: number) {
  const s = new SyntheMoteur(SR, profil(id)), x = new Float32Array(SR / 2);
  for (let i = 0; i < x.length; i++) x[i] = s.echantillon(rpm, charge, voitureParId(id).rupteur, 20, 0);
  return x.slice(SR / 8);
}
const rms = (x: Float32Array) => Math.sqrt(x.reduce((a, b) => a + b * b, 0) / x.length);
/** Part de l'énergie au-dessus de `hz` (deux passe-haut du premier ordre). */
function aigus(x: Float32Array, hz: number) {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / SR); let a = 0, b = 0;
  const y = x.map((v) => { a += k * (v - a); const h = v - a; b += k * (h - b); return h - b; });
  return rms(y) / rms(x);
}

test("hybrides : moteur à essence discret, plus bas et plus feutré qu'une compacte ordinaire, sans pétarade ni éclat", () => {
  // Cycle Atkinson seulement : la rechargeable à moteur turbo ordinaire garde une voix de turbo.
  for (const f of VOITURES.filter((v) => v.hybride && /atkinson/i.test(v.architecture))) {
    const p = profil(f.id), ref = profil("mistral");
    assert.equal(p.pop, 0); assert.equal(p.metal, 0); assert.ok(p.cutoffMax < ref.cutoffMax * 0.75 && p.cutoffMax <= 1000);
    for (const [r, c] of [[1200, 0.2], [2400, 0.4], [f.zoneRouge!, 1]] as const) {
      const x = rendre(f.id, r, c), y = rendre("mistral", r, c);
      assert.ok(rms(x) > 0.04 && rms(x) < rms(y) * (c === 1 ? 1 : 0.85), `${f.id} à ${r} : ${rms(x).toFixed(3)} contre ${rms(y).toFixed(3)}`);
      assert.ok(aigus(x, 1200) < 0.12, `${f.id} à ${r} : aigus ${aigus(x, 1200).toFixed(3)}`);
    }
  }
});

test("hybrides : note électrique basse, discrète, continue, muette à l'arrêt et effacée par le roulement", () => {
  assert.equal(voixElectrique(0, 0, false).gain, 0);
  let avant = voixElectrique(0, 20, false);
  for (let v = 0; v < 45; v += 0.1) for (const kW of [-25, 0, 20, 60]) {
    const x = voixElectrique(v, kW, false);
    assert.ok(x.hz >= 100 && x.hz2 < 450 && x.gain + x.gain2 < 0.21, `${v} m/s : ${x.hz} Hz, ${x.gain}`);
    if (kW === 20) { assert.ok(Math.abs(x.hz - avant.hz) < 4 && Math.abs(x.gain - avant.gain) < 0.012); avant = x; }
  }
  assert.ok(voixElectrique(8, 15, false).gain > voixElectrique(8, 0, false).gain && voixElectrique(8, -15, false).gain > voixElectrique(8, 0, false).gain, "traction et récupération s'entendent");
  assert.ok(voixElectrique(8, -15, false).gain < voixElectrique(8, 15, false).gain, "le freinage ne siffle pas");
  assert.ok(voixElectrique(33, 15, false).gain < voixElectrique(10, 15, false).gain * 0.4 && voixElectrique(10, 15, true).gain < voixElectrique(10, 15, false).gain * 0.6);
});

test("hybrides : aucune autre voix n'est feutrée", () => {
  for (const f of VOITURES.filter((v) => !v.hybride && !v.electrique)) assert.ok(profil(f.id).grain! > 0.1, f.id);
});
