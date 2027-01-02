// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { creerDegats } from "../src/degats.ts";
import { MOTOS, ROADSTER } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES, Moto, zoneVerte, type Commandes, type Sol } from "../src/physique/moto.ts";
import type { Aides } from "../src/physique/aides.ts";
import { G } from "../src/physique/maths.ts";

const plat = (mu = 1) => (): Sol => ({ hauteur: 0, mu, roulement: 0.015 });
const DEG = 180 / Math.PI;

function rouler(o: { vitesse?: number; duree: number; mu?: number; aides?: Partial<Aides>; cmd: (t: number, m: Moto) => Partial<Commandes>; suivi?: (t: number, m: Moto) => boolean | void }) {
  const m = new Moto(ROADSTER), sol = plat(o.mu); m.placer(0, 0, 0, sol, o.vitesse ?? 0);
  m.tempAv = m.tempAr = 78; Object.assign(m.aides, { adherence: 1, rattrapage: 0 }, o.aides);
  for (let i = 0; i < o.duree * 1000 && !m.chute; i++) { m.pas({ ...COMMANDES_NEUTRES, ...o.cmd(i / 1000, m) }, sol); if (o.suivi?.(i / 1000, m)) break; }
  return m;
}
const tenir = (v: number, m: Moto) => Math.min(1, Math.max(0, (v - m.u) * 0.6 + 0.12));

for (const vitesse of [12, 22.2, 35]) test(`virage établi à ${Math.round(vitesse * 3.6)} km/h : l'angle correspond au calcul`, () => {
  const m = rouler({ vitesse, duree: 14, cmd: (t, m) => ({ gaz: tenir(vitesse, m), direction: t > 1 ? 0.75 : 0 }) });
  assert.equal(m.chute, false);
  const f = ROADSTER, k = f.cgHauteur - f.arrondiPneu;
  // Angle entre l'appui au sol et le centre de gravité, comparé à atan(v.r / g)
  const reel = Math.atan2(k * Math.sin(m.roulis) + m.decalagePilote * Math.cos(m.roulis), k * Math.cos(m.roulis) + f.arrondiPneu);
  const theorie = Math.atan((m.u * m.lacet) / G);
  assert.ok(Math.abs(reel - theorie) * DEG < 3.5, `réel ${(reel * DEG).toFixed(1)}°, théorie ${(theorie * DEG).toFixed(1)}°`);
});

test("pour pencher à droite, le guidon part d'abord à gauche", () => {
  let mini = 0; const m = rouler({ vitesse: 20, duree: 3, cmd: (t, m) => ({ gaz: tenir(20, m), direction: t > 1 ? 0.6 : 0 }), suivi: (t, m) => { if (t < 1.4) mini = Math.min(mini, m.guidon); } });
  assert.ok(mini * DEG < -0.3); assert.ok(m.roulis > 0.3);
});

const arret = (mu: number, aides: Partial<Aides> = {}) => rouler({ vitesse: 100 / 3.6, duree: 12, mu, aides, cmd: (t) => ({ freinAvant: Math.min(1, t / 0.2), freinArriere: Math.min(0.3, t), embrayage: 1 }), suivi: (_t, m) => m.u < 0.2 });
test("arrêt depuis 100 km/h : 36 à 44 m au sec, au moins 25 % de plus sous la pluie", () => {
  const sec = arret(1), eau = arret(0.65);
  assert.equal(sec.chute || eau.chute, false); assert.ok(-sec.z > 36 && -sec.z < 44, `${-sec.z}`); // Au sec, c'est le décollage de la roue arrière qui limite, pas le pneu : l'écart avec la pluie est donc modéré.
  assert.ok(-eau.z > -sec.z * 1.25, `${-eau.z}`);
});

test("accélération et vitesse maximale plausibles", () => {
  let cent = 0; const m = rouler({ duree: 60, cmd: () => ({ gaz: 1 }), suivi: (t, m) => { if (!cent && m.u > 100 / 3.6) cent = t; } });
  assert.ok(cent > 3 && cent < 4.6, `0 à 100 en ${cent} s`); assert.ok(m.u * 3.6 > 215 && m.u * 3.6 < 250, `${m.u * 3.6} km/h`);
});

test("sans anticabrage, plein gaz en première retourne la moto ; avec, non", () => {
  assert.match(rouler({ duree: 5, aides: { antipatinage: false, cabrage: false }, cmd: () => ({ gaz: 1 }) }).raisonChute, /cabrage/);
  assert.equal(rouler({ duree: 5, cmd: () => ({ gaz: 1 }) }).chute, false);
});

test("freiner à fond sur l'angle : chute sans ABS, tenu avec", () => {
  const cmd = (t: number) => ({ direction: 0.7, freinAvant: t > 2.5 ? 1 : 0 });
  assert.equal(rouler({ vitesse: 28, duree: 5, aides: { abs: false }, cmd }).chute, true);
  assert.equal(rouler({ vitesse: 28, duree: 5, cmd }).chute, false);
});

test("aucune chute au slalom, de 10 à 215 km/h", () => {
  for (const v of [3, 6, 12, 20, 30, 45, 60]) assert.equal(rouler({ vitesse: v, duree: 10, cmd: (t, m) => ({ gaz: tenir(v, m), direction: Math.sin(t * 2) }) }).raisonChute, "", `${v} m/s`);
});

test("au clavier, gaz à fond et virage : les aides évitent la chute", () => {
  for (const debut of [1, 1.6, 2, 2.5, 3, 4, 6]) for (const tenue of [0.3, 0.6, 1.2, 3]) for (const lache of [true, false]) {
    let gaz = 0, dir = 0;
    const m = rouler({ duree: debut + tenue + 2, cmd: (t) => {
      const k = t > debut && t < debut + tenue ? 1 : 0;
      gaz = Math.min(1, gaz + 0.0026); if (lache && t > debut + tenue) gaz = Math.max(0, gaz - 0.0096);
      dir += Math.max(-0.0045, Math.min(k ? 0.0022 : 0.0045, k - dir));
      return { gaz, direction: dir };
    } });
    assert.equal(m.raisonChute, "", `virage à ${debut} s pendant ${tenue} s, gaz ${lache ? "relâchés" : "tenus"}`);
  }
});

test("sans aucune aide, la moto lancée reste stable après une secousse", () => {
  for (const v of [12, 25, 45, 55, 62]) {
    const m = rouler({ vitesse: v, duree: 10, aides: { equilibre: false }, cmd: (t, m) => ({ gaz: tenir(v, m), direction: t > 1 && t < 1.1 ? 0.3 : 0 }) });
    assert.equal(m.chute, false); assert.ok(Math.abs(m.roulis) * DEG < 3, `${v} m/s : ${m.roulis * DEG}°`);
  }
});

test("roue libre : l'énergie ne fait que baisser", () => {
  let e0 = Infinity; rouler({ vitesse: 30, duree: 6, aides: { boiteAuto: false }, cmd: (t) => ({ embrayage: 1, direction: Math.sin(t * 3) * 0.6 }), suivi: (_t, m) => {
    const f = ROADSTER, e = 0.5 * m.masse * (m.u ** 2 + m.v ** 2) + 0.5 * f.inertieRoueAvant * m.roueAv ** 2 + 0.5 * f.inertieRoueArriere * m.roueAr ** 2;
    assert.ok(e < e0 + 60); e0 = Math.min(e0, e);
  } });
});

test("slalom débrayé, sans air ni roulement : aucune énergie n'apparaît", () => {
  const f = { ...ROADSTER, scx: 0 }, m = new Moto(f), sol = (): Sol => ({ hauteur: 0, mu: 1, roulement: 0 }); m.placer(0, 0, 0, sol, 8); Object.assign(m.aides, { rattrapage: 0, adherence: 1 });
  // Buste figé : en se balançant, le pilote fournit un vrai travail (environ 30 W), qu'il faut écarter de la mesure.
  for (let i = 0; i < 30000; i++) { m.pas({ ...COMMANDES_NEUTRES, embrayage: 1, direction: 0.7 * Math.sign(Math.sin(i * 0.0025)) }, sol); m.decalagePilote = 0; }
  assert.equal(m.chute, false); assert.ok(m.vitesse < 8.02, `${m.vitesse} m/s`);
});

test("en dévers, la moto pilotée tient sa ligne et ses pneus portent la pente", () => {
  const d = 4 / DEG, m = new Moto(ROADSTER), sol = (x: number): Sol => ({ hauteur: Math.tan(d) * x, mu: 1, roulement: 0.015 }); m.placer(0, 0, 0, sol, 25);
  let fy = 0; for (let i = 0; i < 12000; i++) { m.pas({ ...COMMANDES_NEUTRES, gaz: tenir(25, m) }, sol); if (i > 8000) fy += (m.effortAv.fy + m.effortAr.fy) / 4000; }
  assert.ok(Math.abs(m.x) < 14, `dérive ${m.x} m`); assert.ok(Math.abs(fy - m.masse * G * Math.sin(d)) < 60, `${fy} N`);
});

test("sans ABS sur sol très accrocheur, frein avant à fond : la moto passe par-dessus", () => {
  assert.match(rouler({ vitesse: 30, duree: 4, mu: 1.3, aides: { abs: false }, cmd: (t) => ({ freinAvant: Math.min(1, t * 5) }) }).raisonChute, /par-dessus/);
});

test("figures : wheeling, stoppie et burn tenus sans chute", () => {
  let cabre = 0, pique = 0;
  assert.equal(rouler({ duree: 6, cmd: (_t, m) => (m.tangage + m.tangageV * 0.3 < 0.52 ? { gaz: 1, poids: -1, leve: 1 } : {}), suivi: (_t, m) => { if (m.chargeAv === 0 && m.tangage > 0.3) cabre++; } }).chute, false);
  assert.equal(rouler({ vitesse: 25, duree: 4, cmd: (t) => ({ freinAvant: Math.min(0.92, t * 2.8), poids: Math.min(1, t * 4) }), suivi: (_t, m) => { if (m.chargeAr === 0 && m.tangage < -0.15) pique++; } }).chute, false);
  const b = rouler({ duree: 4, aides: { antipatinage: false }, cmd: (t) => ({ gaz: Math.min(1, t * 2.6), freinAvant: 1, freinArriere: 0.35 }) });
  assert.ok(cabre > 2500, `${cabre} ms cabré`); assert.ok(pique > 900, `${pique} ms en stoppie`);
  assert.ok(b.roueAr * ROADSTER.rayonArriere > 15 && Math.abs(b.z) < 1.5 && !b.chute, `${b.z} m`);
});

test("moto à 45 km/h : tourne dans un rayon serré réaliste (< 18 m) sans tomber", () => {
  const m = rouler({ vitesse: 12.5, duree: 6, cmd: (t, m) => ({ gaz: tenir(12.5, m), direction: t > 0.5 ? 1 : 0 }) });
  assert.equal(m.chute, false, `tombée : ${m.raisonChute}`);
  const rayon = Math.abs(m.u / Math.max(0.01, Math.abs(m.lacet)));
  assert.ok(rayon < 18, `rayon trop large à 45 km/h : ${rayon.toFixed(1)} m (lacet=${m.lacet.toFixed(3)})`);
});

test("boîte automatique : la sportive passe tous ses rapports", () => {
  const f = MOTOS.find((m) => m.rapports.length === 6 && /1000|rr|v4/i.test(m.id + m.nom))!;
  const m = new Moto(f), sol = plat(); m.placer(0, 0, 0, sol, 20); m.tempAv = m.tempAr = 78;
  Object.assign(m.aides, NIVEAUX.route.aides);
  for (let i = 0; i < 40000 && !m.chute; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol);
  assert.equal(m.chute, false);
  assert.equal(m.rapport, 6, `${f.nom} bloquée en ${m.rapport}e à ${(m.u * 3.6).toFixed(0)} km/h`);
});

test("moto : moteur cassé, elle n'avance plus", () => {
  const m = new Moto(ROADSTER), sol = plat(); m.placer(0, 0, 0, sol, 15);
  m.degats = creerDegats(); m.degats.moteurCasse = true; Object.assign(m.aides, NIVEAUX.route.aides);
  for (let i = 0; i < 5000; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol);
  assert.ok(m.u < 13, `${m.u.toFixed(1)} m/s`);
});

test("wheeling : il se dose. Appui continu = moto retournée, relâcher la repose, un pilote attentif le tient", () => {
  const sol = plat();
  // `appui` reçoit ce que le pilote voyait 200 ms plus tôt : son temps de réaction.
  const essai = (f: (typeof MOTOS)[number], duree: number, appui: (t: number, cabre: number, vitesse: number) => boolean) => {
    const m = new Moto(f), vu: [number, number][] = []; Object.assign(m.aides, NIVEAUX.route.aides); m.placer(0, 0, 0, sol, 10); m.tempAv = m.tempAr = 70;
    let p = 0, haut = 0, tenu = 0;
    for (let i = 0; i < duree * 1000 && !m.chute; i++) {
      vu.push([m.tangage, m.tangageV]);
      const on = appui(i / 1000, ...vu[Math.max(0, i - 200)]);
      p += Math.min(0.004, Math.max(-0.004, (on ? -1 : 0) - p));
      m.pas({ ...COMMANDES_NEUTRES, gaz: on ? 0.95 : 0, poids: p, leve: on ? 1 : 0 }, sol);
      haut = Math.max(haut, m.tangage); if (m.chargeAv <= 0 && m.tangage > 0.14) tenu++;
    }
    return { m, haut, tenu: tenu / 1000 };
  };
  for (const f of MOTOS.filter((_, i) => i % 3 === 0)) {
    const continu = essai(f, 6, () => true); assert.match(continu.m.raisonChute, /retournée/, `${f.nom} ne se retourne pas en insistant`);
    let assez = false; const bref = essai(f, 5, (_t, c) => !(assez ||= c > 0.4));
    assert.ok(!bref.m.chute && bref.haut > 0.35 && bref.m.chargeAv > 0, `${f.nom} : relâchée à ${(bref.haut * DEG).toFixed(0)}°, ${bref.m.raisonChute}`);
    const eq = bref.m.pointEquilibre, dose = essai(f, 8, (_t, c, w) => c + w * 0.28 < eq - 0.33);
    assert.ok(!dose.m.chute && dose.tenu > 3.5, `${f.nom} : ${dose.tenu.toFixed(1)} s tenues, ${dose.m.raisonChute}`);
  }
});

test("wheeling demandé en plein virage : la moto ne bascule pas de l'autre côté", () => {
  for (const f of MOTOS.filter((_, i) => i % 5 === 0)) for (const v of [10, 20]) {
    const m = new Moto(f), sol = plat(); Object.assign(m.aides, NIVEAUX.route.aides); m.placer(0, 0, 0, sol, v); m.tempAv = m.tempAr = 65;
    let mini = 9;
    for (let i = 0; i < 3500 && !m.chute; i++) { const on = i > 1500 && i < 2600; m.pas({ ...COMMANDES_NEUTRES, direction: i > 200 ? 0.8 : 0, gaz: on ? 0.95 : 0.2, poids: on ? -1 : 0, leve: on ? 1 : 0 }, sol); if (i > 1500) mini = Math.min(mini, m.roulis); }
    assert.ok(!m.chute && mini > 0, `${f.nom} à ${v} m/s : ${(mini * DEG).toFixed(0)}° ${m.raisonChute}`);
  }
});

test("jamais frustrant : ni un wheeling un peu tordu ni une manœuvre lente ne mettent la moto par terre", () => {
  const sol = plat();
  const essai = (f: (typeof MOTOS)[number], v: number, cmd: (t: number, m: Moto) => object) => {
    const m = new Moto(f); Object.assign(m.aides, NIVEAUX.route.aides); m.placer(0, 0, 0, sol, v); m.tempAv = m.tempAr = 60; let p = 0;
    for (let i = 0; i < 5000 && !m.chute; i++) { const c = cmd(i / 1000, m) as { leve?: number }; p += Math.min(0.004, Math.max(-0.004, (c.leve ? -1 : 0) - p)); m.pas({ ...COMMANDES_NEUTRES, ...c, poids: p }, sol); }
    return m;
  };
  for (const f of MOTOS.filter((_, i) => i % 6 === 0)) {
    for (const direction of [0.25, 1]) assert.ok(!essai(f, 12, (t, m) => { const on = m.tangage + m.tangageV * 0.3 < 0.55; return { gaz: on ? 0.95 : 0, leve: on ? 1 : 0, direction: t > 0.6 ? direction : 0 }; }).chute, `${f.nom} : wheeling, direction ${direction}`);
    assert.ok(!essai(f, 7, (t) => ({ direction: 1, freinAvant: t > 1 && t < 2.5 ? 0.5 : 0, gaz: t > 3 ? 0.5 : 0 })).chute, `${f.nom} : demi-tour freiné`);
    assert.ok(!essai(f, 0, () => ({ direction: 1, gaz: 1 })).chute, `${f.nom} : départ braqué`);
  }
});

test("demi-tour lent freiné : aucune moto du parc ne se couche à l'arrêt, le pilote pose le pied", () => {
  const sol = plat();
  for (const f of MOTOS) {
    const m = new Moto(f); Object.assign(m.aides, NIVEAUX.route.aides); m.placer(0, 0, 0, sol, 7); m.tempAv = m.tempAr = 60;
    for (let i = 0; i < 3000 && !m.chute; i++) { const t = i / 1000; m.pas({ ...COMMANDES_NEUTRES, direction: 1, freinAvant: t > 1 && t < 2.5 ? 0.5 : 0 }, sol); }
    assert.ok(!m.chute && Math.abs(m.roulis) * DEG < 25, `${f.nom} : ${(m.roulis * DEG).toFixed(0)}° à l'arrêt ${m.raisonChute}`);
  }
});

test("wheeling : zone verte posée pour un joueur ordinaire, et la moto y tourne encore", () => {
  const sol = plat();
  /** `reaction` en ms ; `anticipe` = part de la vitesse de tangage que le joueur prend en compte. */
  const tenir = (f: (typeof MOTOS)[number], reaction: number, anticipe: number, direction: number) => {
    const m = new Moto(f), vu: number[] = []; Object.assign(m.aides, NIVEAUX.route.aides); m.placer(0, 0, 0, sol, 12); m.tempAv = m.tempAr = 70;
    const eq = m.pointEquilibre; let vert = 0, entree = 0, p = 0, i = 0;
    for (; i < 8000 && !m.chute; i++) {
      vu.push(m.tangage + m.tangageV * anticipe); const on = vu[Math.max(0, i - reaction)] < eq - 0.27; p += Math.min(0.004, Math.max(-0.004, (on ? -1 : 0) - p));
      m.pas({ ...COMMANDES_NEUTRES, gaz: on ? 0.95 : 0, poids: p, leve: on ? 1 : 0, direction: i > 2500 ? direction : 0 }, sol);
      if (m.tangage > eq - 0.42 && m.tangage < eq - 0.08) { vert++; entree ||= i; }
    }
    return { m, part: vert / Math.max(1, i - entree) };
  };
  for (const f of MOTOS.filter((_, i) => i % 5 === 0)) {
    const lent = tenir(f, 300, 0, 0); // ne regarde que la position du curseur
    assert.ok(!lent.m.chute && lent.part > 0.45, `${f.nom} : ${(lent.part * 100).toFixed(0)} % du temps en vert, ${lent.m.raisonChute}`);
    const vire = tenir(f, 0, 0.3, 0.6);
    assert.ok(!vire.m.chute && vire.m.cap * DEG > 5, `${f.nom} : cap ${(vire.m.cap * DEG).toFixed(0)}°, ${vire.m.raisonChute}`);
  }
});

test("plein gaz, la moto reste assise : l'arrière s'enfonce peu et le nez ne se lève pas", () => {
  const sol = plat();
  for (const f of MOTOS) {
    const m = new Moto(f); m.placer(0, 0, 0, sol, 12); Object.assign(m.aides, NIVEAUX.route.aides);
    let angle = 0, enfonce = 0;
    for (let i = 0; i < 2300; i++) { m.pas({ ...COMMANDES_NEUTRES, gaz: i < 800 ? 0.2 : 1 }, sol); if (i > 800) { angle = Math.max(angle, m.tangage * DEG); enfonce = Math.max(enfonce, m.compAr); } }
    assert.ok(enfonce < 0.042, `${f.nom} : arrière écrasé de ${(enfonce * 1000).toFixed(0)} mm`);
    assert.ok(angle < 6, `${f.nom} : nez levé de ${angle.toFixed(1)}°`);
  }
});

/** Pilote simple sans anticabrage : réaction de 0,2 s, doigt qui monte et lâche comme sur un écran. `gaz` reçoit le cabrage (rad) et sa vitesse tels qu'il les voyait. */
function doser(f: (typeof MOTOS)[number], aides: Aides, vitesse: number, gaz: (c: number, w: number, t: number) => number, duree = 8, geste: (m: Moto, t: number) => Partial<Commandes> = () => ({})) {
  const m = new Moto(f), sol = plat(), vus: [number, number][] = []; m.placer(0, 0, 0, sol, vitesse); m.tempAv = m.tempAr = 78; Object.assign(m.aides, aides);
  const eq = m.pointEquilibre, [bas, haut] = zoneVerte(eq); let g = 0, zone = 0, max = 0, leve = -1, depasse = -1;
  for (let i = 0; i < duree * 1000 && !m.chute; i++) {
    const c = m.tangage - m.penteLong; vus.push([c, m.tangageV]);
    g += Math.max(-0.007, Math.min(0.0026, gaz(...vus[Math.max(0, i - 200)], i / 1000) - g));
    m.pas({ ...COMMANDES_NEUTRES, ...geste(m, i / 1000), gaz: g }, sol); max = Math.max(max, m.tangage);
    if (m.chargeAv <= 0) { if (leve < 0 && m.tangage > 0.08) leve = i; if (depasse < 0 && m.tangage > eq) depasse = i; if (c > bas && c < haut) zone++; }
  }
  return { m, eq, max, zone: zone / 1000, montee: depasse < 0 ? Infinity : (depasse - leve) / 1000 };
}

test("aide coupée, équilibre tenu : la roue se dose aux gaz sur toutes les motos, et insister retourne", () => {
  const aides = { ...NIVEAUX.sport.aides, antipatinage: false, cabrage: false };
  let puissantes = 0;
  for (const f of MOTOS) {
    assert.equal(doser(f, aides, 0, () => 0.6, 5).m.raisonChute, "", `${f.nom} : départ franc à 60 % des gaz`);
    const plein = doser(f, aides, 3, () => 1, 6);
    // Les motos dont la roue ne peut pas atteindre le point d'équilibre (puissance ou première trop courte) ne se retournent pas : rien d'autre à vérifier.
    if (plein.max < plein.eq) { assert.equal(plein.m.raisonChute, "", f.nom); continue; }
    puissantes++;
    assert.match(plein.m.raisonChute, /cabrage/, `${f.nom} : plein gaz maintenu`);
    assert.ok(plein.montee > 0.85, /* gomme du jeu : un quart plus vite qu'avec un vrai pneu, gaz en grand maintenus */ `${f.nom} : du décollage au point de non-retour en ${plein.montee.toFixed(2)} s`);
    const tenue = (moins: number, v: number, marge = 0.2) => { const e = doser(f, aides, v, (c, w) => (c + 0.3 * w < plein.eq - marge ? 1 : moins)); return e.m.chute ? 0 : e.zone; };
    // Départ arrêté, sinon lancé à 3 m/s : la longueur de la première décide de la durée.
    const essayer = (moins: number, assez: number) => { const a = tenue(moins, 0); return a >= assez ? a : Math.max(a, tenue(moins, 3)); };
    const dose = essayer(0.15, 4), clavier = Math.max(essayer(0, 2), ...[0.12, 0.16, 0.25].map((k) => tenue(0, 3, k))); // tout ou rien : chaque moto a son instant pour relâcher
    assert.ok(dose >= 4, `${f.nom} : ${dose.toFixed(1)} s en zone verte en dosant`);
    assert.ok(clavier >= 2, `${f.nom} : ${clavier.toFixed(1)} s en zone verte au clavier`);
    let lache = false;
    const repose = doser(f, aides, 3, (c, w) => ((lache ||= c + 0.3 * w > plein.eq - 0.3) ? 0 : 1), 6);
    assert.ok(!repose.m.chute && repose.max > 0.25 && repose.m.chargeAv > 0, `${f.nom} : gaz relâchés, ${repose.m.raisonChute}`);
  }
  assert.ok(puissantes >= 20, `${puissantes} motos se cabrent jusqu'à l'équilibre`);
});

test("aide coupée : frein arrière ou rapport supérieur reposent la roue ; en Simulation pure, plein gaz retourne sans aucune facilité", () => {
  const aides = { ...NIVEAUX.sport.aides, antipatinage: false, cabrage: false };
  for (const geste of ["frein", "rapport"]) {
    const eq = new Moto(ROADSTER).pointEquilibre;
    // La roue est dosée trois secondes, puis le geste : frein arrière gaz coupés, ou rapport supérieur sans toucher à la poignée.
    let fait = false;
    const e = doser(ROADSTER, aides, 0, (c, w, t) => {
      if (t < 3) return c + 0.3 * w < eq - 0.25 ? 1 : 0.15;
      return geste === "rapport" ? 0.3 : 0;
    }, 7.2, // embrayage lâché, la roue se pose en trois à quatre secondes sur un filet de gaz
      (m, t) => { if (t >= 3 && !fait) { fait = true; assert.ok(m.tangage > 0.25, `${geste} : roue à ${m.tangage.toFixed(2)} rad avant le geste`); if (geste === "rapport") m.changerRapport(1); } return { freinArriere: fait && geste === "frein" ? 0.6 : 0 }; });
    assert.ok(!e.m.chute && e.m.chargeAv > 0, `${geste} : ${e.m.tangage.toFixed(2)} rad ${e.m.raisonChute}`);
  }
  const retournees = MOTOS.filter((f, i) => i % 6 === 0 && /cabrage/.test(doser(f, NIVEAUX.simulation.aides, 3, () => 1, 6).m.raisonChute));
  assert.ok(retournees.length >= 1);
});

test("wheeling : la boîte passe le rapport suivant avant le rupteur, avec ou sans aides, et la roue reste en l'air", () => {
  const sol = plat();
  for (const f of MOTOS.filter((m, i) => i % 9 === 0 && m.rapports.length > 3)) for (const niveau of ["route", "sport"] as const) for (const auto of [true, false]) {
    if (!NIVEAUX[niveau]) continue;
    const m = new Moto(f); Object.assign(m.aides, NIVEAUX[niveau].aides, { boiteAuto: auto }); m.placer(0, 0, 0, sol, 14); m.tempAv = m.tempAr = 70; m.rapport = 1;
    let p = 0, rup = 0, monte = 0, posee = -1, haute = 0;
    // Douze secondes : une 125, face au vent, met plus de dix secondes à finir sa troisième roue levée.
    for (let i = 0; i < 12000 && !m.chute; i++) {
      const on = m.tangage + m.tangageV * 0.3 < m.pointEquilibre - 0.27; p += Math.min(0.004, Math.max(-0.004, (on ? -1 : 0) - p)); const levee = m.chargeAv <= 0 && m.tangage > 0.3; if (levee) haute++;
      const r = m.rapport; if (!auto && m.tours > f.rupteur * 0.92) m.changerRapport(1);
      m.pas({ ...COMMANDES_NEUTRES, gaz: on ? 1 : 0.9, poids: p, leve: on ? 1 : 0 }, sol);
      if (levee && m.rapport > r) { monte++; posee = i + 400; } if (posee === i && m.chargeAv > 0) assert.fail(`${f.nom} (${niveau}, ${auto ? "auto" : "manuelle"}, ${i} ms, rapport ${m.rapport}, ${(m.tangage * 57.3).toFixed(0)}°, ${(m.u * 3.6).toFixed(0)} km/h) : la roue retombe au passage`);
      if (m.tours > f.rupteur * 0.99) rup++;
    }
    assert.ok(rup < 250, `${f.nom} (${niveau}, ${auto ? "auto" : "manuelle"}) : ${rup} ms au rupteur`);
    if (haute > 5000 && m.u * m.fiche.rapports[0] > 0) assert.ok(monte > 0 || m.tours < f.rupteur * 0.93, `${f.nom} : jamais de rapport supérieur roue levée`);
  }
});
