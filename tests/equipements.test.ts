// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Électronique d'origine : table complète, effets au seul niveau Réaliste, blocage sans antiblocage, battement avec, et motos nues conduisibles. */
import { interieurDe } from "../src/interieurs.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { bruitFrein, COUP_ABS, CREUX_ABS, prochainCri } from "../src/audio/freinage.ts";
import { doserTouche } from "../src/manette.ts";
import { temoinsAides } from "../src/temoins.ts";
import { MOTOS } from "../src/motos.ts";
import { adopterOrigine, NIVEAU_DEPART, NIVEAUX, suivreAdherence, GOMME_MESURE } from "../src/physique/aides.ts";
import { cadenceAbs, ELECTRONIQUE, electroniqueDe, manquesDe } from "../src/physique/equipements.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES, type Vehicule } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const plat = (mu = 1) => () => ({ hauteur: 0, mu, roulement: 0.012, eau: mu < 0.8 || undefined }) as { hauteur: number; mu: number; roulement: number };
const creer = (g: string, id: string, niveau: string, kmh: number, sol = plat()): Vehicule => {
  const v = g === "moto" ? new Moto(MOTOS.find((m) => m.id === id)!) : new Voiture(voitureParId(id));
  v.aides = { ...NIVEAUX[niveau].aides, ...GOMME_MESURE, boiteAuto: true, modeBoite: niveau === "sport" ? "sport" : NIVEAUX[niveau].aides.modeBoite }; v.placer(0, 0, 0, sol, kmh / 3.6); v.tempAv = v.tempAr = 60; return v;
};
const roueAv = (v: Vehicule) => v instanceof Voiture ? v.roues[0].w * v.fiche.rayonRoue : (v as Moto).roueAv * (v as Moto).fiche.rayonAvant;
/** Freine et rend la part du temps roue avant bloquée, le crissement et le battement moyens, la distance. */
function freiner(v: Vehicule, av: number, ar: number, sol = plat()) {
  let n = 0, bloque = 0, crisse = 0, battement = 0, a = 0, b = 0; const z = v.z;
  for (let i = 0; i < 9000 && v.u > 3 && !v.chute; i++) {
    a = Math.min(av, a + 0.004); b = Math.min(ar, b + 0.003); v.pas({ ...COMMANDES_NEUTRES, freinAvant: a, freinArriere: b }, sol);
    if (i < 300) continue; const s = bruitFrein(v); n++; crisse += s.crisse; battement += s.battement; if (roueAv(v) < 0.4 * v.u) bloque++;
  }
  return { bloque: bloque / n, crisse: crisse / n, battement: battement / n, distance: Math.abs(v.z - z) };
}

test("équipement : chaque fiche du parc est inscrite, chaque inscription existe, et les époques se tiennent", () => {
  for (const [g, l] of [["voiture", VOITURES], ["moto", MOTOS]] as const) {
    const ids = new Set<string>(l.map((f) => f.id));
    for (const id of ids) assert.ok(ELECTRONIQUE[g][id], `${g} ${id} : à inscrire dans equipements.ts`);
    for (const [id, e] of Object.entries(ELECTRONIQUE[g])) {
      assert.ok(ids.has(id) || /^kart/.test(id), `${g} ${id} : fiche inconnue`);
      if (e.abs) assert.ok(e.annee >= (g === "moto" ? 1988 : 1978), `${id} : antiblocage avant l'heure`);
      if (e.esp) assert.ok(g === "voiture" && e.abs && e.tc && e.annee >= 1995, `${id} : pas d'antidérapage sans le reste`);
      if (e.cabrage) assert.ok(g === "moto" && e.tc && e.annee >= 2009, id);
      // Classe 125 (11 kW au plus en continu) : le freinage combiné suffit à la loi, sans antiblocage.
      if (g === "moto" && e.annee >= 2017 && !["gerboise", "supermotard", "klassiker", "shanfeng"].includes(id)) assert.ok(e.abs, `${id} : obligatoire`);
      if (g === "voiture" && e.annee >= 2014 && !["kart390", "kart125", "ccf", "fpt", "citybus", "berl2_270k", "berl2_350k"].includes(id)) assert.ok(e.esp, `${id} : obligatoire`);
    }
  }
  assert.equal(manquesDe("voiture", electroniqueDe("voiture", "gti7")), "");
  assert.equal(manquesDe("voiture", electroniqueDe("voiture", "quaranta")), "Non équipé : ABS, antipatinage, antidérapage");
});

test("équipement : il ne joue qu'au niveau Réaliste, et l'ancien réglage Réaliste suit", () => {
  for (const [n, x] of Object.entries(NIVEAUX)) {
    assert.equal(x.aides.origine, n === "sport"); const v = creer("voiture", "quaranta", n, 50);
    assert.equal(v.abs, n === "arcade" || n === "route"); assert.equal(v.tc, v.abs);
  }
  const v = creer("voiture", "quaranta", "sport", 50); v.aides.origine = false; assert.ok(v.abs && v.tc, "le joueur peut tout remettre");
  const { origine: _, ...avant } = { ...NIVEAUX.sport.aides, stabilite: false, boiteAuto: true }, a = { ...NIVEAUX.route.aides, ...avant };
  adopterOrigine(a, avant); assert.ok(a.origine && a.stabilite);
  const perso = { ...avant, rattrapage: 0.9 }, b = { ...NIVEAUX.route.aides, ...perso }; adopterOrigine(b, perso); assert.ok(!b.origine && !b.stabilite);
  // Partie de la 0.1.19 en Réaliste : adhérence d'alors, sans équipement d'origine.
  const vieux = { ...avant, adherence: 1, boiteAuto: false }, c = { ...NIVEAUX.route.aides, ...vieux }; suivreAdherence(c); adopterOrigine(c, vieux); assert.deepEqual({ ...c, boiteAuto: true, modeBoite: "route" }, NIVEAUX.sport.aides); assert.equal(c.boiteAuto, false, "la boîte choisie reste");
});

for (const mu of [1, 0.65]) test(`freinage à fond, sol ${mu} : l'antiblocage bat sans bloquer ni crisser ; sans lui, les roues bloquent et crissent`, () => {
  for (const [g, id] of [["voiture", "gti7"], ["voiture", "luciole"], ["moto", "sportive"], ["moto", mu < 1 ? "mono125" : "roadster"]]) { // sur sol sec, le simple disque de la 125 ne suffit pas à bloquer la roue
    const r = freiner(creer(g, id, "sport", 100, plat(mu)), 1, g === "moto" ? 0.35 : 1, plat(mu));
    assert.ok(r.bloque < 0.03, `${id} : bloquée ${(r.bloque * 100).toFixed(0)} % du temps`); assert.ok(r.crisse < 0.03, `${id} : crisse ${r.crisse.toFixed(2)}`); assert.ok(r.battement > (g === "moto" ? 0.12 : 0.5), `${id} : battement ${r.battement.toFixed(2)}`);
  }
  const r = freiner(creer("voiture", "quaranta", "sport", 100, plat(mu)), 1, 1, plat(mu)), arcade = freiner(creer("voiture", "quaranta", "route", 100, plat(mu)), 1, 1, plat(mu));
  assert.ok(r.bloque > 0.8 && r.crisse > 0.25 && r.battement === 0, JSON.stringify(r)); assert.ok(arcade.bloque < 0.05 && arcade.crisse < 0.05);
});

test("battement : 10 à 20 coups par seconde sur un modèle récent, plus lent sur un ancien ou un poids lourd", () => {
  assert.ok(cadenceAbs(2020, 1400) >= 22 && cadenceAbs(2020, 1400) <= 32); assert.ok(cadenceAbs(1990, 1400) < cadenceAbs(2020, 1400)); assert.ok(cadenceAbs(2014, 12000) < cadenceAbs(1990, 1400));
});

test("frein à la touche sans antiblocage : juste avant le blocage, plus court que roues bloquées, et on finit par bloquer en voiture si l'on insiste", () => {
  assert.equal(doserTouche(0.92, null, 9, true), 0.92); assert.equal(doserTouche(0.92, 0.5, 1, true), 0.5); assert.ok(doserTouche(0.92, 0.5, 2.5, true) > 0.9); assert.equal(doserTouche(0.92, 0.5, 5, false), 0.5);
  for (const mu of [1, 0.65]) for (const [g, id] of [["voiture", "quaranta"], ["moto", "merle"], ["moto", "primadonna"], ["moto", "martinet125"], ["moto", "supersport600"], ["moto", "butor500"]]) {
    const sol = plat(mu), v = creer(g, id, "sport", 90, sol), z = v.z; let a = 0, b = 0, bloque = 0;
    for (let i = 0; i < 12000 && v.u > 3 && !v.chute; i++) {
      const [tAv, tAr] = v.freinTenable; a += Math.max(-0.016, Math.min(0.0028, doserTouche(0.92, tAv, 0, g === "voiture") - a)); b += Math.max(-0.02, Math.min(0.003, Math.min(0.35, tAr) - b));
      v.pas({ ...COMMANDES_NEUTRES, freinAvant: a, freinArriere: b }, sol); if (roueAv(v) < 0.6 * v.u) bloque++;
    }
    const d = Math.abs(v.z - z), decel = 25 ** 2 / 2 / d;
    assert.equal(v.raisonChute, "", id); assert.ok(bloque < 150, `${id}, sol ${mu} : ${bloque} ms bloquée`); assert.ok(decel > (id === "butor500" ? 2 : mu < 1 ? 4 : 6), `${id}, sol ${mu} : ${decel.toFixed(1)} m/s²`);
  }
});

test("motos nues : roue avant bloquée puis frein lâché, elle repart aussitôt et la moto tient debout", () => {
  for (const id of ["merle", "primadonna", "martinet125", "supersport600"]) for (const mu of [1, 0.65]) {
    const sol = plat(mu), m = creer("moto", id, "sport", 90, sol) as Moto; let a = 0, b = 0, bloquee = false, delai = 0;
    for (let i = 0; i < 1500; i++) {
      const k = i < 900 && !bloquee; if (!k && !delai) delai = i; a += Math.max(-0.016, Math.min(0.004, (k ? 1 : 0) - a)); b += Math.max(-0.02, Math.min(0.003, (k ? 0.25 : 0) - b));
      m.pas({ ...COMMANDES_NEUTRES, freinAvant: a, freinArriere: b }, sol); if (roueAv(m) < 0.5 * m.u) bloquee = true;
      if (!k && i > delai + 200) assert.ok(roueAv(m) > 0.93 * m.u && m.roueAr * m.fiche.rayonArriere > 0.93 * m.u, `${id}, sol ${mu} : encore freinée ${i - delai} ms après`);
    }
    assert.equal(m.raisonChute, "", id);
  }
});

test("motos sans anticabrage : rien ne retient la roue, insister retourne, 60 % des gaz non", () => {
  for (const id of ["brightway", "chacal", "supermotard"]) for (const [dose, chute] of [[1, true], [0.6, false]] as const) {
    const m = creer("moto", id, "sport", 0) as Moto; let g = 0;
    for (let i = 0; i < 6000 && !m.chute; i++) { g = Math.min(dose, g + 0.0026); m.pas({ ...COMMANDES_NEUTRES, gaz: g }, plat()); }
    assert.equal(/cabrage/.test(m.raisonChute), chute, `${id} à ${dose * 100} % : ${m.raisonChute}`);
  }
});

test("antidérapage : il freine l'avant extérieur en survirage, l'arrière intérieur en sous-virage, réduit les gaz et fait clignoter ESP", () => {
  const sol = () => ({ hauteur: 0, mu: 0.45, roulement: 0.015 }), essai = (esp: boolean, sousvire: boolean) => {
    const v = new Voiture(voitureParId("gti7")!); v.placer(0, 0, 0, sol, 25); v.tempAv = v.tempAr = 70; Object.assign(v.aides, NIVEAUX.sport.aides, GOMME_MESURE, { origine: false, stabilite: esp, rattrapage: 0, equilibre: false });
    let roue = -1, ailleurs = 0, max = 0; if (!sousvire) v.lacet = 0.9; else Object.defineProperty(v, "butee", { value: 0.25 }); // roues braquées bien au-delà de ce que le jeu laisse faire à cette allure : l'avant ripe pour de bon
    for (let i = 0; i < 1500; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: 0.3, direction: sousvire ? 1 : 0.02 }, sol); const f = v.roues.map((r) => r.frein), k = f.indexOf(Math.max(...f)); if (f[k] > 0) { if (roue < 0) roue = k; if (f.filter((x) => x > 0).length > 1) ailleurs++; } max = Math.max(max, v.stabActive); if (i === 200 && !sousvire) break; }
    return { roue, ailleurs, max, glissade: Math.abs(v.glissade), v };
  };
  const s = essai(true, false), u = essai(true, true), n = essai(false, true);
  assert.equal(s.roue, 0, "tête-à-queue à droite : avant gauche"); assert.equal(u.roue, 3, "sous-virage à droite : arrière droite"); assert.equal(s.ailleurs + u.ailleurs, 0); assert.ok(s.max > 0.3 && u.max > 0.015, `${s.max} ${u.max}`); assert.equal(n.max, 0);
  const etat = (v: Voiture, ms: number) => temoinsAides(v, ms).find((t) => t.nom === "ESP")!; s.v.stabActive = 1;
  assert.deepEqual([0, 110, 220].map((t) => etat(s.v, 11000 + t).allume), [true, false, true].map((x) => (Math.floor(11000 / 110) % 2 === 0) === x)); s.v.aides.stabilite = false; s.v.stabActive = 0; assert.equal(etat(s.v, 20000).etat, "coupe");
});

test("antidérapage : silencieux en conduite normale sur le sec", () => {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
  for (const id of ["gti7", "berline_l6", "citadine"]) for (const [u, d] of [[14, 0.4], [25, 0.15], [36, 0.06]]) {
    const v = new Voiture(voitureParId(id)!); v.placer(0, 0, 0, sol, u); v.tempAv = v.tempAr = 70; Object.assign(v.aides, NIVEAUX.sport.aides, GOMME_MESURE, { origine: false }); let agit = 0;
    for (let i = 0; i < 3000; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: v.u < u ? 0.4 : 0.1, direction: d * Math.min(1, i / 400) }, sol); if (v.stabActive > 0.08) agit++; }
    assert.ok(agit < 60, `${id} à ${u} m/s : ${agit} ms`);
  }
});

test("antiblocage : la gomme crie un silence sur deux ou trois, jamais pendant le coup", () => {
  const l = Array.from({ length: 400 }, (_, k) => prochainCri(() => ((k * 7919) % 400) / 400)), moy = l.reduce((a, b) => a + b, 0) / l.length;
  assert.ok(l.every((n) => n === 2 || n === 3) && moy > 2.3 && moy < 2.7);
  COUP_ABS.forEach((c, i) => assert.ok(c * CREUX_ABS[i] === 0, "coup et crissement se chevauchent"));
});

test("pneus : la gomme se plaint avant de lâcher, et le crissement ne vient qu'ensuite", () => {
  for (const id of ["fleuret430", "s16", "mx"]) {
    const v = creer("voiture", id, "route", 130) as Voiture; let avertie = 0, calme = 0;
    for (let i = 0; i < 9000; i++) {
      const cible = Math.min(1, i / 7000); v.pas({ ...COMMANDES_NEUTRES, direction: cible, gaz: Math.max(0, Math.min(1, (130 / 3.6 - v.u) * 0.3 + 0.3)) }, plat()); const s = bruitFrein(v);
      if (Math.abs(v.accelLat) < 4) calme = Math.max(calme, s.plainte); if (!avertie && s.plainte > 0.3) { avertie = i; assert.ok(s.crisse < 0.02, `${id} : crisse déjà`); }
    }
    assert.equal(calme, 0, `${id} : muet en appui tranquille`); assert.ok(avertie > 0, `${id} : aucun avertissement`);
  }
});

test("transfert de charge : freiner en braquant fait partir l'arrière, d'autant plus que le geste est vif ; l'antidérapage le retient, et droit la voiture reste droite", () => {
  const derive = (id: string, frein: number, volant: number, esp: boolean, kmh = 90) => {
    const v = creer("voiture", id, "sport", kmh) as Voiture; v.aides = { ...v.aides, stabilite: esp }; let m = 0;
    for (let i = 0; i < 2600; i++) { v.pas({ ...COMMANDES_NEUTRES, freinAvant: i < 1600 ? frein : 0, direction: i > 300 ? volant : 0 }, plat()); if (v.u > 4) m = Math.max(m, Math.abs(v.glissade) * 57.3); }
    return m;
  };
  for (const id of ["isar343", "kitsune_370", "brise", "gti7", "muscle_v8"]) {
    const seul = derive(id, 0, 0.5, false), doux = derive(id, 0.15, 0.3, false), vif = derive(id, 0.5, 1, false), aide = derive(id, 0.5, 1, true);
    assert.ok(seul < 3 && doux < 5, `${id} : tient en conduite normale (${seul.toFixed(1)}, ${doux.toFixed(1)})`);
    assert.ok(vif > 10 && vif < 70, `${id} : l'arrière part (${vif.toFixed(1)}°)`); assert.ok(aide < 19 && aide < vif, `${id} : antidérapage ${aide.toFixed(1)}° contre ${vif.toFixed(1)}°`);
    assert.ok(derive(id, 1, 0, false, 130) < 0.5, `${id} : freinage droit`);
  }
});

test("lever de pied en courbe : l'arrière d'une vieille traction sportive passe devant près de la limite et reste rattrapable ; les autres se contentent de resserrer", () => {
  const lever = (id: string, part: number) => {
    const v = creer("voiture", id, "sport", 90) as Voiture; v.aides = { ...v.aides, stabilite: false }; const vise = part * v.fiche.pneuAvant.mu * 9.81; let d = 0, m = 0;
    for (let i = 0; i < 6500; i++) {
      if (i < 5000) d = Math.max(0, Math.min(1, d + (vise - Math.abs(v.accelLat)) * 0.00012));
      v.pas({ ...COMMANDES_NEUTRES, direction: d, gaz: i < 5000 ? Math.max(0, Math.min(1, 0.25 + (25 - v.u) * 0.5)) : 0 }, plat()); if (i >= 5000) m = Math.max(m, Math.abs(v.glissade) * 57.3);
    }
    return m;
  };
  for (const id of ["griffe19", "berlinette"]) { const calme = lever(id, 0.6), limite = lever(id, 0.92); assert.ok(calme < 3 && limite > 6 && limite < 25, `${id} : ${calme.toFixed(1)}° puis ${limite.toFixed(1)}°`); }
  for (const id of ["s16", "swift"]) { const calme = lever(id, 0.6), limite = lever(id, 1); assert.ok(calme < 3 && limite > 5 && limite < 29, `${id} : ${calme.toFixed(1)}° puis ${limite.toFixed(1)}°`); }
  for (const id of ["isar343", "kitsune_370", "brise"]) { const x = lever(id, 0.92); assert.ok(x < 5, `${id} : ${x.toFixed(1)}°`); }
});

test("aides : en conduite normale, aucune voiture ne fait clignoter l'antidérapage, l'antipatinage ou l'ABS", () => {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), rates: string[] = [];
  for (const f of VOITURES) {
    if (f.kart || f.bus) continue;
    // Écart d'une file à l'autre à 80 km/h, quart d'accélération latérale : les coups de volant s'enchaînent sans rien forcer.
    const v = new Voiture(f); v.consoFacteur = 0; v.aides = { ...NIVEAUX.sport.aides, ...GOMME_MESURE }; v.placer(0, 0, 0, sol, 80 / 3.6); let esp = 0, tc = 0, abs = 0;
    for (let t = 0; t < 4; t += 0.001) {
      const u = Math.max(5, v.u), d = Math.atan((2.5 * (f.empattement + v.sousVirage * u * u)) / (u * u)) / v.butee;
      v.pas({ ...COMMANDES_NEUTRES, gaz: v.u < 80 / 3.6 ? 0.3 : 0.08, direction: t < 0.6 ? 0 : t < 1.4 ? d : t < 2.4 ? -d : 0 }, sol, 0.001); esp = Math.max(esp, v.stabActive);
    }
    for (let t = 0; t < 1.5; t += 0.001) { v.pas({ ...COMMANDES_NEUTRES, freinAvant: 0.25 }, sol, 0.001); abs = Math.max(abs, v.absActif); }
    v.placer(0, 0, 0, sol, 30 / 3.6); for (let t = 0; t < 2; t += 0.001) { v.pas({ ...COMMANDES_NEUTRES, gaz: 0.35 }, sol, 0.001); tc = Math.max(tc, v.tcActif); }
    if (esp > 0.08 || tc > 0.08 || abs > 0.08) rates.push(`${f.id} esp ${esp.toFixed(2)} tc ${tc.toFixed(2)} abs ${abs.toFixed(2)}`);
  }
  assert.deepEqual(rates, []);
});

test("poste de conduite d'époque : aucun écran avant 1998, sur tout le parc", () => {
  for (const f of VOITURES) if (electroniqueDe("voiture", f.id).annee < 1998) assert.equal(interieurDe({ id: f.id, carrosserie: f.visuel.carrosserie }, { electrique: Boolean(f.electrique), meplat: false }, 0).ecran, "aucun", f.id);
});

test("répartition des masses : chaque voiture pèse là où sont ses organes", () => {
  for (const f of VOITURES) {
    if (f.kart || f.bus || f.secours) continue;
    const av = f.cgArriere / f.empattement, central = /central(?! avant)|arrière/.test(f.architecture), [a, b] = f.electrique ? [0.35, 0.58] : central ? [0.36, 0.46] : f.transmission === "traction" ? [0.57, 0.65] : f.transmission === "propulsion" ? [0.37, 0.58] : [0.38, 0.6];
    assert.ok(av > a - 0.001 && av < b + 0.001, `${f.id} : ${(av * 100).toFixed(0)} % sur l'avant, attendu ${a * 100} à ${b * 100} ; régler « avant » dans voituresReglages.ts`);
  }
});

test("rond-point pris trop vite, volant à fond : au lever de pied, le pilote rend de l'angle et l'avant ne ripe pas loin de son sommet", () => {
  const rates: string[] = [];
  for (const f of VOITURES) {
    if (f.kart || f.bus || f.secours) continue;
    for (const frein of [0, 0.25]) {
      const v = creer("voiture", f.id, "sport", 3.6 * 1.1 * Math.sqrt(f.pneuAvant.mu * 9.81 * 18)) as Voiture; v.aides = { ...v.aides, stabilite: false }; let n = 0, u = 0;
      for (let i = 0; i < 1800; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: Math.min(1, i / 250), freinAvant: i > 200 ? frein : 0 }, plat()); if (i > 600 && v.u > 5 && Math.abs(v.glissade) < 0.08) { n++; u += v.effortAv.usage; } }
      if (n > 100 && u / n > (frein ? 2.95 : 2)) rates.push(`${f.id} ${frein ? "frein" : "lever"} ${(u / n).toFixed(2)}`);
    }
  }
  assert.deepEqual(rates, []);
});

test("première partie : niveau Réaliste, boîte automatique", () => {
  const a = NIVEAUX[NIVEAU_DEPART].aides; assert.equal(NIVEAUX[NIVEAU_DEPART].nom, "Réaliste"); assert.ok(a.boiteAuto && a.embrayageAuto && a.origine); assert.equal(a.modeBoite, "route");
});
