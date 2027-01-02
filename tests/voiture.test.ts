// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { creerDegats } from "../src/degats.ts";
import { NIVEAUX, type Aides, GOMME_MESURE } from "../src/physique/aides.ts";
import { G } from "../src/physique/maths.ts";
import { COMMANDES_NEUTRES, type Commandes } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { capPiste, lireSol, PISTE, projeter } from "../src/piste.ts";
import { COUPE, VOITURES, voitureParId } from "../src/voitures.ts";

function rouler(o: { v?: number; duree: number; mu?: number; niveau?: string; aides?: Partial<Aides>; cmd: (t: number, c: Voiture) => Partial<Commandes>; suivi?: (t: number, c: Voiture) => boolean | void }) {
  const c = new Voiture(COUPE), sol = () => ({ hauteur: 0, mu: o.mu ?? 1, roulement: 0.015 }); c.placer(0, 0, 0, sol, o.v ?? 0); c.tempAv = c.tempAr = 70;
  Object.assign(c.aides, NIVEAUX[o.niveau ?? "simulation"].aides, { adherence: 1, rattrapage: 0 }, o.aides);
  for (let i = 0; i < o.duree * 1000; i++) { c.pas({ ...COMMANDES_NEUTRES, ...o.cmd(i / 1000, c) }, sol); if (o.suivi?.(i / 1000, c)) break; }
  return c;
}

test("voiture : 0 à 100, vitesse maximale et arrêt plausibles pour 200 ch", () => {
  let cent = 0; const c = rouler({ duree: 90, niveau: "route", cmd: () => ({ gaz: 1 }), suivi: (t, c) => { if (!cent && c.u > 100 / 3.6) cent = t; } });
  assert.ok(cent > 5.4 && cent < 8, `${cent} s`); assert.ok(c.u * 3.6 > 205 && c.u * 3.6 < 245, `${c.u * 3.6} km/h`);
  const a = rouler({ v: 100 / 3.6, duree: 6, niveau: "route", cmd: () => ({ freinAvant: 1 }), suivi: (_t, c) => c.u < 0.2 }); assert.ok(-a.z > 34 && -a.z < 43, `${-a.z} m`);
});

test("voiture : l'accélération en virage ne dépasse pas ce que donnent les pneus", () => {
  let g = 0; rouler({ v: 22, duree: 8, niveau: "route", cmd: (_t, c) => ({ gaz: c.u < 22 ? 0.5 : 0, direction: 1 }), suivi: (t, c) => { if (t > 4) g = Math.max(g, (c.u * c.lacet) / G); } });
  assert.ok(g > 0.85 && g < 1.12, `${g} g`);
});

test("voiture : charges égales au poids à l'arrêt, transfert conforme en freinage", () => {
  const c = rouler({ duree: 2, cmd: () => ({}) }); assert.ok(Math.abs(c.chargeAv + c.chargeAr - c.masse * G) < 30);
  const f = rouler({ v: 30, duree: 1.2, aides: { abs: true }, cmd: () => ({ freinAvant: 0.5, embrayage: 1 }) });
  const theorie = (c.masse * -f.accelLong * COUPE.cgHauteur) / COUPE.empattement; assert.ok(Math.abs(f.chargeAv - c.chargeAv - theorie) < theorie * 0.12, `${f.chargeAv - c.chargeAv} contre ${theorie}`);
});

test("voiture : gaz à fond en virage, propulsion en tête-à-queue sans aide, tenue avec", () => {
  const cmd = (t: number) => ({ gaz: 1, direction: t > 0.5 ? 0.45 : 0 }), pire = (niveau: string) => { let p = 0; rouler({ v: 14, duree: 6, niveau, cmd, suivi: (_t, c) => { p = Math.max(p, Math.abs(c.glissade)); } }); return p; };
  assert.ok(pire("simulation") > 0.7); assert.ok(pire("route") < 0.3, `${pire("route")}`);
});

test("voiture : frein à main, burn et marche arrière", () => {
  let g = 0; rouler({ v: 18, duree: 3, niveau: "route", cmd: (t) => ({ freinMain: t > 0.5 && t < 1.3 ? 1 : 0, direction: t > 0.3 ? 1 : 0 }), suivi: (_t, c) => { g = Math.max(g, Math.abs(c.glissade)); } }); assert.ok(g > 0.4);
  const b = rouler({ duree: 3, niveau: "route", aides: { antipatinage: false }, cmd: () => ({ gaz: 1, freinAvant: 1 }) }); assert.ok(b.roues[2].w * COUPE.rayonRoue > 10 && Math.abs(b.z) < 1);
  const r = rouler({ duree: 4, niveau: "route", cmd: () => ({ freinAvant: 1 }) }); assert.ok(r.u < -3 && r.rapport === -1);
});

test("voiture : roue libre en virage, l'énergie ne fait que baisser", () => {
  let e = Infinity; const E = (c: Voiture) => 0.5 * c.masse * c.vitesse ** 2 + 0.5 * COUPE.inertieLacet * c.lacet ** 2 + c.roues.reduce((t, r) => t + 0.5 * COUPE.inertieRoue * r.w ** 2, 0);
  rouler({ v: 25, duree: 10, cmd: (t) => ({ embrayage: 1, direction: 0.12 * Math.sin(t * 2) }), suivi: (t, c) => { if (Math.round(t * 1000) % 500 === 0) { const n = E(c); assert.ok(n < e + 5, `${n} après ${e}`); e = n; } } });
});

test("voiture : un pilote automatique boucle la piste sans sortir", () => {
  const c = new Voiture(COUPE), n = PISTE.length, q = PISTE[0]; c.placer(q.x, q.z, capPiste(0), lireSol); let fait = 0, prec = 0, pire = 0;
  for (let i = 0, cmd = { ...COMMANDES_NEUTRES }; i < 240000 && fait < n; i++) {
    if (i % 20 === 0) {
      const p = projeter(c.x, c.z)!; let d = p.index - prec; if (d < -n / 2) d += n; else if (d > n / 2) d -= n; fait += d; prec = p.index; pire = Math.max(pire, Math.abs(p.d));
      const v = PISTE[(p.index + Math.round((6 + c.u * 0.5) / 2)) % n], e = Math.atan2(v.x - c.x, -(v.z - c.z)) - c.cap, a = Math.atan2(Math.sin(e), Math.cos(e));
      let vit = 45; for (let k = 0; k < 60; k++) vit = Math.min(vit, Math.sqrt(6 / Math.max(1e-4, Math.abs(PISTE[(p.index + k) % n].courbure)) + k * 2 * 9));
      cmd = { ...COMMANDES_NEUTRES, direction: Math.max(-1, Math.min(1, a * 4)), gaz: c.u < vit ? 0.8 : 0, freinAvant: c.u > vit + 1 ? 0.5 : 0 };
    }
    c.pas(cmd, lireSol); assert.equal(c.chute, false);
  }
  assert.ok(fait >= n - 5); assert.ok(pire < 4.5, `écart ${pire} m`);
});

test("voiture : freiner jusqu'à l'arrêt ne part pas en marche arrière ; un second appui, si", () => {
  const c = rouler({ v: 15, duree: 8, niveau: "route", cmd: () => ({ freinAvant: 1 }) });
  assert.ok(Math.abs(c.u) < 0.3 && c.rapport > 0, `u ${c.u.toFixed(2)}, rapport ${c.rapport}`);
  const r = rouler({ v: 15, duree: 10, niveau: "route", cmd: (t) => ({ freinAvant: t < 5 || t > 5.4 ? 1 : 0 }) });
  assert.ok(r.u < -1 && r.rapport === -1, `u ${r.u.toFixed(2)}`);
});

test("voiture : le point mort n'immobilise pas une boîte automatique", () => {
  const c = rouler({ duree: 3, niveau: "route", cmd: (t, c) => { if (t === 0) c.rapport = 0; return { gaz: 1 }; } });
  assert.ok(c.u > 5, `u ${c.u.toFixed(1)}`);
});

test("voiture : la s16 à l'arrêt, plein gaz et braquage plein, manoeuvre au lieu de caler", () => {
  const fiche = voitureParId("s16"), c = new Voiture(fiche), sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
  c.placer(0, 0, 0, sol, 0); c.tempAv = c.tempAr = 70;
  Object.assign(c.aides, NIVEAUX.simulation.aides, { adherence: 1, rattrapage: 0 });
  let mini = 0;
  for (let i = 0; i < 3000; i++) {
    c.pas({ ...COMMANDES_NEUTRES, gaz: 1, direction: 1 }, sol);
    mini = Math.min(mini, c.u);
  }
  assert.ok(mini > -0.1, `recul ${mini.toFixed(2)} m/s`);
  assert.ok(c.u > 3, `u ${c.u.toFixed(2)} m/s`);
  assert.ok(c.cap > 1, `cap ${c.cap.toFixed(2)} rad`);
  assert.ok(c.x > 1, `x ${c.x.toFixed(2)} m`);
});

test("voiture : braquage cohérent, la roue intérieure braque plus que l'extérieure", () => {
  const f = voitureParId("s16"), c = new Voiture(f), sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
  c.placer(0, 0, 0, sol, 0); c.tempAv = c.tempAr = 70;
  Object.assign(c.aides, NIVEAUX.simulation.aides, { adherence: 1, rattrapage: 0 });
  for (let i = 0; i < 1000; i++) c.pas({ ...COMMANDES_NEUTRES, gaz: 1, direction: 1 }, sol);
  assert.ok(c.braquage > 0.1, `braquage ${c.braquage.toFixed(3)} rad`);
  const angle = (l: number) => Math.atan(f.empattement / (f.empattement / Math.tan(c.braquage) - l));
  const ext = angle(-f.voie / 2), int = angle(f.voie / 2);
  assert.ok(int > ext && ext > 0, `int ${int.toFixed(3)} rad, ext ${ext.toFixed(3)} rad`);
  assert.ok(c.lacet > 0 && c.cap > 0, `lacet ${c.lacet.toFixed(3)} rad/s, cap ${c.cap.toFixed(3)} rad`);

  // Sens opposé : la trajectoire et le lacet changent de signe, les roues restent cohérentes.
  const d = new Voiture(f), g = new Voiture(f);
  d.placer(0, 0, 0, sol, 0); g.placer(0, 0, 0, sol, 0); d.tempAv = d.tempAr = g.tempAv = g.tempAr = 70;
  Object.assign(d.aides, NIVEAUX.simulation.aides, { adherence: 1, rattrapage: 0 });
  Object.assign(g.aides, NIVEAUX.simulation.aides, { adherence: 1, rattrapage: 0 });
  for (let i = 0; i < 1000; i++) {
    d.pas({ ...COMMANDES_NEUTRES, gaz: 1, direction: 1 }, sol);
    g.pas({ ...COMMANDES_NEUTRES, gaz: 1, direction: -1 }, sol);
  }
  assert.ok(d.cap > 0.3 && g.cap < -0.3, `caps ${d.cap.toFixed(2)} / ${g.cap.toFixed(2)} rad`);
  assert.ok(Math.abs(d.cap + g.cap) < 0.05, `asymétrie ${(d.cap + g.cap).toFixed(3)} rad`);
});

test("voiture : une roue avant arrachée allonge le freinage", () => {
  const arret = (abime: boolean) => {
    const c = rouler({ v: 25, duree: 8, niveau: "route", cmd: (t, c) => { if (t === 0 && abime) { c.degats = creerDegats(); c.degats.roues[0] = 1; } return { freinAvant: 1 }; }, suivi: (_t, c) => c.u < 0.3 });
    return Math.hypot(c.x, c.z);
  };
  assert.ok(arret(true) > arret(false) * 1.1);
});

test("Arcade, propulsion sans antipatinage : aucun tête-à-queue gaz ouverts, et la voiture se redresse en levant le pied", () => {
  for (const f of VOITURES.filter((v) => v.transmission === "propulsion" && v.masse < 3500).filter((_, i) => i % 5 === 0)) for (const cote of [1, -1]) {
    const c = new Voiture(f), sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }); Object.assign(c.aides, NIVEAUX.arcade.aides, { antipatinage: false }); c.placer(0, 0, 0, sol, 14); c.tempAv = c.tempAr = 65;
    let derive = 0, maxi = 0;
    for (let i = 0; i < 6500; i++) {
      const on = i < 4500; c.pas({ ...COMMANDES_NEUTRES, gaz: i < 300 ? 0 : on ? 0.9 : 0, freinMain: i < 500 ? 1 : 0, direction: on ? 0.6 * cote : 0 }, sol);
      const a = Math.abs(c.glissade); maxi = Math.max(maxi, a); if (a > 0.2) derive++;
    }
    assert.ok(maxi < 0.95, `${f.nom} : ${derive} ms en dérive, ${(maxi * 57.3).toFixed(0)}° au plus`);
    assert.ok(Math.abs(c.glissade) < 0.06, `${f.nom} : encore ${(c.glissade * 57.3).toFixed(0)}° après avoir levé`);
  }
});

test("conduite normale : aucune voiture ne se met à glisser toute seule, même antipatinage coupé", () => {
  for (const f of VOITURES.filter((_, i) => i % 4 === 0)) for (const antipatinage of [true, false]) for (const evite of [false, true]) {
    const v = evite ? 33 : 22, c = new Voiture(f), sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }); Object.assign(c.aides, NIVEAUX.route.aides, GOMME_MESURE, { antipatinage }); c.placer(0, 0, 0, sol, v); c.tempAv = c.tempAr = 55;
    let maxi = 0;
    for (let i = 0; i < 3000; i++) {
      const direction = evite ? (i < 500 ? 0 : i < 1100 ? 0.6 : i < 1800 ? -0.6 : 0) : 0.6;
      c.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(0.6, (v - c.u) * 0.4 + 0.1)), direction }, sol); maxi = Math.max(maxi, Math.abs(c.glissade));
    }
    assert.ok(maxi < 0.16, `${f.nom}, antipatinage ${antipatinage}, ${evite ? "évitement" : "virage"} : ${(maxi * 57.3).toFixed(0)}°`);
  }
});
