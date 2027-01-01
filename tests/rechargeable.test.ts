// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Hybride rechargeable : sources d'énergie, réserve, recharge en roulant et à la borne, position B, autonomie, mémoire. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { autonomieElectrique, consommation } from "../outils/parcours.ts";
import { texteAutonomie, Trajet } from "../src/autonomie.ts";
import { chargeVisible, etatEnergie, garderEnergie, rappelerEnergie } from "../src/panneauEnergie.ts";
import type { SourceEnergie } from "../src/physique/energie.ts";
import { COMMANDES_NEUTRES, type Commandes, type LecteurSol } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { PRIX_ENERGIE, ravitailler, type Station } from "../src/stations.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const sol: LecteurSol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
const IDS = VOITURES.filter((f) => f.hybride?.prise).map((f) => f.id);
const creer = (id: string, kmh = 0, source: SourceEnergie = "ve", batterie = 0.8) => { const v = new Voiture(voitureParId(id)); v.placer(0, 0, 0, sol, kmh / 3.6); v.batterie = batterie; v.energie!.source = source; return v; };
const rouler = (v: Voiture, s: number, cmd: Partial<Commandes> = {}, suivi?: () => void, s0 = sol) => { for (let i = 0; i < s * 500; i++) { v.pas({ ...COMMANDES_NEUTRES, ...cmd }, s0, 0.002); suivi?.(); } };
const tenir = (v: Voiture, kmh: number, s: number, suivi?: () => void) => { let I = 0.15; for (let i = 0; i < s * 500; i++) { const x = kmh / 3.6 - v.u; I = Math.max(0, Math.min(1, I + x * 0.0008)); v.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(1, x * 0.35 + I)) }, sol, 0.002); suivi?.(); } };
const suivante = (v: Voiture) => v.energie!.sourceSuivante((s) => v.refusSource(s));

test("rechargeable : la Shizuku en est une, batterie pleine et tout électrique à la livraison", () => {
  assert.deepEqual(IDS, ["shizuku_r", "farallon_hr", "estu3_hr180", "estu3_hr225"]);
  for (const id of IDS) { const v = new Voiture(voitureParId(id)); assert.equal(v.batterie, 1); assert.equal(v.energie!.source, "ve"); assert.equal(chargeVisible({ batterie: 0.37, fiche: v.fiche }), 0.37, "vraie charge affichée"); }
  assert.equal(new Voiture(voitureParId("shizuku")).prise, null); assert.equal(new Voiture(voitureParId("shizuku")).energie!.sourceSuivante(() => ""), "");
});

/** Autonomie électrique (km) et consommation batterie vide (L/100), à 15 % près. Coupé haut : 54 km et 5 à 6 L relevés sur le modèle visé. */
const ATTENDU: Record<string, { km: [number, number]; vide: number }> = { shizuku_r: { km: [60, 82], vide: 4.6 }, farallon_hr: { km: [44, 62], vide: 5.8 }, estu3_hr180: { km: [52, 70], vide: 5.2 }, estu3_hr225: { km: [52, 70], vide: 5.8 } };

for (const id of IDS) {
  test(`${id} : en électrique, l'essence dort jusqu'à 135 km/h, même pied au plancher, puis entraîne au-delà`, () => {
    const v = creer(id); rouler(v, 12, { gaz: 1 }); assert.ok(v.u * 3.6 > 80, `${(v.u * 3.6).toFixed(0)} km/h en 12 s`); assert.equal(v.tours, 0); assert.equal(v.carburant, v.fiche.reservoir); assert.equal(v.modeVe, true);
    const r = creer(id, 125); tenir(r, 128, 20); assert.equal(r.tours, 0);
    const a = creer(id, 138); tenir(a, 145, 8); assert.ok(a.tours > 900 && a.carburant < a.fiche.reservoir); tenir(a, 110, 14); assert.equal(a.tours, 0, "redescendue, elle repasse en électrique");
  });

  test(`${id} : en automatique, le pied au plancher appelle l'essence et les deux moteurs poussent ensemble`, () => {
    const v = creer(id, 50, "auto"); rouler(v, 6, { gaz: 0.45 }); assert.equal(v.tours, 0);
    let deux = false; rouler(v, 4, { gaz: 1 }, () => { deux ||= etatEnergie(v.energie!, v.tours) === "LES DEUX"; }); assert.ok(deux && v.tours > 3000, `${v.tours}`);
    tenir(v, 80, 14); assert.equal(v.tours, 0);
    const chrono = (s: SourceEnergie) => { const c = creer(id, 0, s); let t = 0; while (c.u < 100 / 3.6 && t < 30) { rouler(c, 0.02, { gaz: 1 }); t += 0.02; } return t; };
    const [ve, auto] = [chrono("ve"), chrono("auto")]; assert.ok(ve > auto * 1.15 && ve < 12, `0 à 100 : ${ve.toFixed(1)} s sur batterie, ${auto.toFixed(1)} s à deux`);
  });

  test(`${id} : à la réserve elle roule en hybride d'elle-même, refuse l'électrique, et y revient après une longue descente`, () => {
    const v = creer(id, 70, "ve", 0.203); const e = v.energie!; tenir(v, 80, 60); assert.equal(e.repli, true); assert.equal(e.sourceActive, "hv"); assert.match(e.avis, /réserve/); assert.ok(v.carburant < v.fiche.reservoir);
    assert.match(v.refusSource("ve"), /réserve/); assert.match(v.refusSource("auto"), /réserve/);
    let min = 1, max = 0; tenir(v, 80, 240, () => { min = Math.min(min, v.batterie); max = Math.max(max, v.batterie); }); assert.ok(min > 0.17 && max < 0.23, `réserve tenue : ${min.toFixed(3)} à ${max.toFixed(3)}`);
    const descente: LecteurSol = (_, z) => ({ hauteur: z * 0.09, mu: 1, roulement: 0.012 });
    const d = creer(id, 60, "ve", 0.199); d.placer(0, 0, 0, descente, 60 / 3.6); d.energie!.niveau = d.energie!.options.retenue.length - 1; let s = 0;
    while (s++ < 600 && (s < 3 || d.energie!.repli)) { rouler(d, 1, { gaz: 0, freinAvant: d.u > 17 ? 0.12 : 0 }, undefined, descente); if (d.u < 8) d.u = 12; }
    assert.equal(d.energie!.repli, false); assert.equal(d.energie!.sourceActive, "ve"); assert.match(d.energie!.avis, /retour/); assert.ok(d.batterie > 0.25);
  });

  test(`${id} : en hybride, la charge du moment est tenue comme sur l'hybride simple, avec un moteur qui s'arrête en ville`, () => {
    for (const b of [0.6, 0.35]) { const v = creer(id, 0, "hv", b); let arrets = 0, avant = v.modeVe; for (let k = 0; k < 8; k++) { tenir(v, 50, 25, () => { if (v.modeVe && !avant) arrets++; avant = v.modeVe; }); rouler(v, 6, { freinAvant: 0.3 }); } assert.ok(Math.abs(v.batterie - b) < 0.03, `${b} devient ${v.batterie.toFixed(3)}`); assert.ok(arrets >= 1); }
  });

  test(`${id} : la recharge en roulant monte à 80 % puis rend la main à l'hybride, qui garde cette charge`, () => {
    const v = creer(id, 90, "charge", 0.5), c = v.carburant; tenir(v, 90, 120); const kWh = (v.batterie - 0.5) * 13.6; assert.ok(kWh > 0.25 && kWh < 0.8, `${kWh.toFixed(2)} kWh en deux minutes`); assert.ok(c - v.carburant > 0.12);
    const f = creer(id, 90, "charge", 0.7995); tenir(f, 90, 60); assert.equal(f.energie!.source, "hv"); assert.match(f.energie!.avis, /80 %/); assert.ok(Math.abs(f.batterie - 0.8) < 0.02, `${f.batterie}`);
    assert.match(creer(id, 0, "ve", 0.9).refusSource("charge"), /déjà/);
  });

  test(`${id} : le bouton suit EV, AUTO, HV, CHG, et saute ce qui est impossible en le disant`, () => {
    const v = creer(id, 0, "ve", 0.6); const suite = [0, 1, 2, 3].map(() => { suivante(v); return v.energie!.source; }); assert.deepEqual(suite, ["auto", "hv", "charge", "ve"]);
    const b = creer(id, 0, "ve", 0.15); rouler(b, 0.1); assert.equal(suivante(b), "Recharge en roulant"); assert.match(suivante(b), /conservée \(EV : batterie à la réserve\)/); assert.equal(b.energie!.source, "hv");
    const p = creer(id, 0, "hv", 0.95); assert.match(suivante(p), /^Tout électrique \(CHG : batterie déjà chargée\)/);
  });

  // Seulement les voitures à trois forces en position B ; les doubles embrayages n'ont que D et B.
  if (new Voiture(voitureParId(id)).energie!.options.retenue.length === 4) test(`${id} : position B, trois forces croissantes, jamais jusqu'à l'arrêt, réduite et moteur entraîné batterie pleine`, () => {
    const lever = (niveau: number, b = 0.6) => { const v = creer(id, 80, "ve", b); v.energie!.niveau = niveau; rouler(v, 6); return v; };
    const u = [0, 1, 2, 3].map((n) => lever(n).u * 3.6); for (let i = 1; i < 4; i++) assert.ok(u[i] < u[i - 1] - 4, u.map((x) => x.toFixed(0)).join(" "));
    const long = creer(id, 40); long.energie!.niveau = 3; rouler(long, 9); assert.ok(long.u > 0.5, `${long.u}`);
    const plein = lever(3, 1); assert.ok(plein.u * 3.6 > u[3] + 3, "force réduite"); assert.ok(plein.tours > 1500); assert.equal(plein.carburant, plein.fiche.reservoir); assert.equal(etatEnergie(plein.energie!, plein.tours), "FREIN MOT."); assert.ok(plein.batterie <= 1);
    assert.equal(lever(3).tours, 0);
  });

  test(`${id} : sans essence elle finit sa batterie, puis la panne sèche`, () => {
    const v = creer(id, 0, "hv", 0.5); v.carburant = 0; rouler(v, 5, { gaz: 0.5 }); assert.equal(v.panneSeche, false); assert.ok(v.u > 5); assert.equal(v.tours, 0); assert.match(v.refusSource("hv"), /réservoir/);
    v.batterie = 0.17; assert.equal(v.panneSeche, true);
  });

  test(`${id} : à une station équipée d'une prise, plein d'essence et recharge ensemble, chacun à son prix ; elle repart en électrique`, () => {
    const s: Station = { id: "s", nom: "s", x: 0, z: 0, cap: 0, prise: true }, v = creer(id, 0, "hv", 0.2); v.carburant = 10;
    let l = 0, k = 0, c = 0, t = 0, fin = false; while (!fin && t < 200) { const r = ravitailler(v, [s], 0.05); l += r.litresAjoutes; k += r.kWhAjoutes; c += r.coutAjoute; fin = r.pleinFait; t += 0.05; }
    assert.ok(fin && Math.abs(l - 30) < 0.2 && Math.abs(k - 0.8 * voitureParId(id).hybride!.batterieWh / 1000) < 0.1, `${l} L, ${k} kWh`); assert.ok(Math.abs(c - (l * PRIX_ENERGIE.essence + k * PRIX_ENERGIE.kWh)) < 0.01); assert.ok(t > 10 && t < 25, `${t.toFixed(0)} s`);
    assert.equal(v.energie!.source, "ve"); assert.equal(ravitailler(v, [s], 0.05).enCours, false);
    const simple = new Voiture(voitureParId("shizuku")); simple.placer(0, 0, 0, sol); simple.carburant = 10; assert.equal(ravitailler(simple, [s], 0.05).kWhAjoutes, 0); assert.equal(simple.batterie, 0.6);
  });

  test(`${id} : autonomie électrique et essence comptées à part, sans se fausser l'une l'autre`, () => {
    const v = creer(id, 60, "ve", 1), t = new Trajet(); t.suivre(v, 0); const depart = t.surBatterie(v)!, total = t.autonomie(v)!; assert.ok(depart > ATTENDU[id].km[0] - 5 && depart < ATTENDU[id].km[1] + 8, `${depart}`); assert.ok(total - depart > 550 && total - depart < 1000, `${total - depart}`);
    let i = 0; tenir(v, 60, 120, () => { if (i++ % 8 === 0) t.suivre(v, v.vitesse * 0.016); }); assert.ok(t.surBatterie(v)! > 45 && t.surBatterie(v)! < 125); assert.ok(Math.abs(t.autonomie(v)! - t.surBatterie(v)! - (total - depart)) < 5, "rouler sur batterie n'apprend rien sur l'essence");
    const avant = t.surBatterie(v)!; v.batterie = 0.6; t.suivre(v, 0.3); assert.ok(t.surBatterie(v)! < avant * 0.6);
    assert.equal(texteAutonomie(690, 52.3), "EV 52 + 640 km"); assert.equal(texteAutonomie(640, 0), "640 km"); v.consoFacteur = 0; assert.equal(t.surBatterie(v), null);
  });

  test(`${id} : hybride et recharge oubliés à la coupure, automatique gardé`, () => {
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, x: string) => void m.set(k, x) };
    for (const [choix, relu] of [["auto", "auto"], ["hv", "ve"], ["charge", "ve"], ["ve", "ve"]] as const) { garderEnergie(s, creer(id, 0, choix)); const v = new Voiture(voitureParId(id)); rappelerEnergie(s, v); assert.equal(v.energie!.source, relu, choix); }
  });

  test(`${id} : le réglage de consommation du jeu vaut aussi pour la batterie, et un plein infini ne la vide pas`, () => {
    const baisse = (f: number) => { const v = creer(id, 80); v.consoFacteur = f; tenir(v, 80, 20); return 0.8 - v.batterie; };
    assert.equal(baisse(0), 0); const [un, trois] = [baisse(1), baisse(3)]; assert.ok(un > 0.002 && Math.abs(trois / un - 3) < 0.1, `${un} ${trois}`);
  });

  test(`${id} : autonomie sur batterie et consommation une fois vide`, () => {
    const a = autonomieElectrique(id); assert.ok(a.km > ATTENDU[id].km[0] && a.km < ATTENDU[id].km[1], `${a.km.toFixed(0)} km, ${a.kWh100.toFixed(1)} kWh/100`);
    const c = consommation(id, (v) => { v.batterie = 0.2; v.energie!.source = "hv"; }); console.log(`# ${id} ${a.km.toFixed(0)} km, ${a.kWh100.toFixed(1)} kWh/100 ; vide ${c.mixte.toFixed(2)} L/100`);
    assert.ok(Math.abs(c.mixte / ATTENDU[id].vide - 1) < 0.15, `${c.mixte.toFixed(2)} L/100`);
  });
}
