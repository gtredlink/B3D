// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Barrages de police : places, délai, tirs dans les pneus, masse des voitures, levée. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { AVANT_BARRAGE, Barrages, COUPS, TIR } from "../src/barrage.ts";
import { LOIN, placesBarrage, PRES } from "../src/carte/barrages.ts";
import { estCircuit } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { chocs } from "../src/chocs.ts";
import { creerLecteurVoie } from "../src/carte/voies.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficReseau } from "../src/trafic.ts";
import { VOITURES } from "../src/voitures.ts";
import { patrouilleur } from "../src/voituresPolice.ts";

const M = MONDES_PRETS[0], carte = construireCarteMonde(genererMonde(M.graine, M.id, M.nom)), voie = creerLecteurVoie(carte.routes), fiche = patrouilleur(() => 0.5);
const departs = () => { const l: { x: number; y: number; z: number; cap: number; vitesse: number }[] = []; for (const r of carte.routes) if (!estCircuit(r.id) && r.surface === "bitume" && !r.bretelle && !r.acces && r.niveau === 0) for (const [u, s] of [[0.3, 1], [0.7, -1]] as const) { if (r.sensUnique && s < 0) continue; const p = r.points[Math.floor(r.points.length * u)], d = (r.terrePlein ? r.terrePlein.demi + 2 : 1.7) * s; l.push({ x: p.x - p.tz * d, y: p.y, z: p.z + p.tx * d, cap: Math.atan2(p.tx * s, -p.tz * s), vitesse: 25 }); } return l; };

test("places : presque partout, une à trois, sur la chaussée, droites, ni trop près ni trop loin", () => {
  let avec = 0; const D = departs(); for (const j of D) {
    const l = placesBarrage(carte, voie, j); if (l.length) avec++; assert.ok(l.length <= 3 && l.every((a, i) => l.every((b, k) => i === k || Math.hypot(a.x - b.x, a.z - b.z) >= 180)), "deux barrages trop proches");
    for (const b of l) {
      assert.ok(b.m > PRES && b.m <= LOIN && !estCircuit(b.route)); const r = carte.routes.find((q) => q.id === b.route)!;
      for (const a of b.autos) { const q = voie(a.x, a.z, a.y); assert.ok(q && Math.abs(q.d) < r.largeur / 2 + 0.6, `${b.route} ${q?.d}`); assert.ok(Math.abs(Math.sin(a.cap) * b.tx - Math.cos(a.cap) * b.tz) < 0.3, "en travers"); if (r.terrePlein) assert.ok(Math.abs(q.d) > r.terrePlein.demi); }
      for (const a of b.agents) { const t = (a.x - b.x) * -b.tz + (a.z - b.z) * b.tx; assert.ok(t > r.largeur / 2 + 1 || t < -r.largeur / 2 - 1, "agent hors de la chaussée"); }
    }
  }
  assert.ok(avec > D.length * 0.75, `${avec} / ${D.length}`);
});
const poser = (b: Barrages, j: { x: number; y: number; z: number; cap: number; vitesse: number }) => { b.pas(0.1, AVANT_BARRAGE[1], j, fiche, () => placesBarrage(carte, voie, j).slice(0, 1), () => true); return b.liste[0]; };
const D0 = departs().find((j) => placesBarrage(carte, voie, j)[0]?.autos.length === 2)!;
test("barrage : entre deux et six minutes, au hasard ; levé dès que la fuite est finie et hors de vue", () => {
  const b = new Barrages(() => 0.5), rien = () => { throw new Error("trop tôt"); }; b.pas(0.1, AVANT_BARRAGE[0] - 1, D0, fiche, rien, () => true); assert.equal(b.liste.length, 0);
  for (const [h, t] of [[0, 120], [0.5, 240], [1, 360]]) { const q = new Barrages(() => h); let pris = 0; const la = () => { pris++; return []; }; q.pas(0.1, t - 1, D0, fiche, la, () => true); assert.equal(pris, 0); q.pas(0.1, t, D0, fiche, la, () => true); assert.equal(pris, 1); }
  assert.ok(poser(b, D0)); b.pas(0.1, 0, D0, fiche, rien, () => false); assert.equal(b.liste.length, 1, "pas de disparition sous les yeux"); b.pas(0.1, 0, D0, fiche, rien, () => true); assert.equal(b.liste.length, 0);
});
test("tirs : de près et sur un véhicule lancé seulement, coups comptés, et ils finissent par toucher une fois sur deux au moins", () => {
  let touches = 0; const N = 200; let g = 1; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < N; n++) {
    const b = new Barrages(alea), q = poser(b, D0).place, a = (m: number, v: number) => ({ x: q.x - q.tx * m, y: q.y, z: q.z - q.tz * m, cap: 0, vitesse: v });
    assert.equal(b.pas(1, 400, a(TIR + 40, 30), fiche, () => [], () => false).length, 0, "trop loin"); assert.equal(b.pas(1, 400, a(20, 2), fiche, () => [], () => false).length, 0, "presque arrêté"); assert.equal(b.pas(1, 0, a(20, 30), fiche, () => [], () => false).length, 0, "plus de fuite");
    let l = 0, touche = false; for (let m = TIR; m > -TIR; m -= 25 * 0.05) for (const t of b.pas(0.05, 400, a(m, 25), fiche, () => [], () => false)) { l++; touche ||= t.touche; }
    assert.ok(l > 2 && l <= 2 * COUPS, `${l}`); if (touche) touches++;
  }
  assert.ok(touches > N * 0.5 && touches < N, `${touches} / ${N}`);
});
test("choc : la voiture du barrage a sa masse, elle est poussée puis s'arrête, et celle du joueur ralentit beaucoup", () => {
  const b = new Barrages(() => 0.5), { autos: [a], place: q } = poser(b, D0), o = a.corps, v = new Voiture(VOITURES.find((f) => f.id === "citadine") ?? VOITURES[0]), x0 = o.x, z0 = o.z;
  v.placer(o.x - q.tx * 2.6, o.z - q.tz * 2.6, Math.atan2(q.tx, -q.tz), () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), 20); v.y = o.y ?? 0; const avant = v.vitesse;
  const vn = chocs(v, { usagers: [o], liberer: (u) => { u.libre ||= 1e-3; } }, () => []); assert.ok(vn > 8 && v.vitesse < avant * 0.75, `${vn} ${v.vitesse}`); assert.ok(Math.hypot(o.vx, o.vz) > 4);
  for (let t = 0; t < 6; t += 0.02) b.pas(0.02, 0, D0, fiche, () => [], () => false); assert.ok(Math.hypot(o.vx, o.vz) < 0.05 && Math.hypot(o.x - x0, o.z - z0) > 1);
});
test("circulation : elle s'arrête avant le barrage", () => {
  const T = new TraficReseau(carte.routes, carte.noeuds), b = new Barrages(() => 0.5), q = poser(b, D0).place, j = new Voiture(VOITURES[0]); j.placer(q.x + q.tz * 60, q.z - q.tx * 60, 0, () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), 0); j.y = q.y; T.barrages = b.autos.map((a) => a.corps); T.regler(40, j.x, j.z);
  let pire = Infinity; for (let t = 0; t < 60; t += 0.05) { T.pas(0.05, j, () => {}); if (t > 5) for (const o of T.usagers) for (const { corps: a } of b.autos) if (Math.abs((o.y ?? 0) - (a.y ?? 0)) < 3) pire = Math.min(pire, Math.hypot(o.x - a.x, o.z - a.z)); }
  assert.ok(pire > 2.6, `un usager à ${pire.toFixed(1)} m`);
});
