// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { tirages } from "../src/concessions.ts";
import { choixConseille, type Demande, etablirDevis, totalDevis } from "../src/devis.ts";
import { MOTOS } from "../src/motos.ts";
import { bilanCarnet, direVoyant, elecsDe, type Instant, panneFranche, Pannes, presser, RAPPEL, risque, SANS_ENNUI, tauxPanne, vieillir, voyantsDe, tauxMoteur } from "../src/pannes.ts";
import { NIVEAUX, GOMME_MESURE } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { equipementDe, Regulateur } from "../src/physique/regulateur.ts";
import { COMMANDES_NEUTRES, PAS } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { type Carnet, carnetNeuf, carnetOccasion, lireCarnet, LISTE_ELECS, LISTE_ORGANES, ageMoteur } from "../src/usure.ts";
import { VOITURES } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), TOUT = [...LISTE_ELECS];
const ROULE: Instant = { gaz: 0.5, frein: 0, lateral: 0, rapport: 3, electrique: false, sansBoite: false, elecs: TOUT };
/** Suit les pannes `s` secondes et relève ce qui s'est passé. */
function derouler(c: Carnet, s: number, i: Partial<Instant> = {}, graine = 7) {
  const p = new Pannes(tirages(graine)); let coupe = 0, abs = 0, bascules = 0, avant = false, craques = 0;
  for (let t = 0; t < s; t += 1 / 60) { const e = p.suivre(1 / 60, c, { ...ROULE, rapport: 2 + (Math.floor(t / 6) % 2), ...i }); if (e.gaz < 1) coupe++; if (e.abs) abs++; if (e.abs !== avant) bascules++; avant = e.abs; if (p.craque) craques++; }
  return { coupe, abs: abs / (s * 60), bascules, craques, e: p.ennuis };
}
const use = (k: (typeof LISTE_ORGANES)[number], v: number) => { const c = carnetNeuf(); c.use[k] = v; return c; };

test("véhicule neuf ou entretenu : aucune panne, aucun raté, aucun voyant", () => {
  const juste = carnetNeuf(); for (const k of LISTE_ORGANES) juste.use[k] = 0.99; for (const k of TOUT) juste.elec[k].use = 0.39;
  for (const c of [carnetNeuf(), juste]) { const r = derouler(c, 900); assert.deepEqual({ ...r.e }, { ...SANS_ENNUI }); assert.equal(r.coupe + r.craques + r.bascules, 0); assert.deepEqual(voyantsDe(c, TOUT, false), c === juste ? ["entretien"] : []); assert.equal(risque(c, TOUT), 0); }
  const c = carnetNeuf(); for (let i = 0; i < 600; i++) assert.equal(vieillir(c, 100_000, "voiture", 1, TOUT, () => 1e-9) && c.elec.abs.use < 0.35, null, "panne en début de vie");
});

test("aucune panne sans usure, ni sur une aide que le modèle n'a pas", () => {
  const c = carnetNeuf(); for (const k of TOUT) c.elec[k].use = 2;
  assert.equal(vieillir(c, 1e6, "voiture", 0, TOUT, () => 0), null); assert.equal(c.elec.abs.mal, 0);
  assert.deepEqual(elecsDe("voiture", "quaranta"), []); assert.ok(elecsDe("voiture", "luciole").includes("abs"));
  vieillir(c, 1e6, "voiture", 1, [], () => 0); assert.ok(TOUT.every((k) => c.elec[k].mal === 0));
});

test("taux de panne : neuf, occasion soignée, occasion fatiguée ; un élément réparé retrouve celui du neuf sans toucher aux autres", () => {
  const moy = (f: number, g: "voiture" | "moto") => { let s = 0; for (let k = 0; k < 300; k++) s += risque(carnetOccasion(g, tirages(k * 7919 + 1), f), TOUT); return s / 300; };
  for (const g of ["voiture", "moto"] as const) { const soignee = moy(0, g), lasse = moy(1, g); assert.ok(soignee > 0 && lasse > 5 * soignee, `${g} : ${soignee.toFixed(4)} puis ${lasse.toFixed(4)}`); }
  const c = carnetNeuf(); for (const k of TOUT) c.elec[k].use = 1.2; const autre = tauxPanne(c, "motricite"); c.elec.abs = { use: 0, mal: 0 };
  assert.equal(tauxPanne(c, "abs"), tauxPanne(carnetNeuf(), "abs")); assert.equal(tauxPanne(c, "motricite"), autre); assert.ok(autre > 0.01);
  // Ressenti sans être pénible : à la durée de vie moyenne, un élément sur cinq environ lâche en 300 km ; usure accélérée, pas plus de trois fois plus.
  let nb = 0; for (let k = 0; k < 400; k++) { const d = carnetNeuf(), h = tirages(k * 104729 + 5); d.elec.abs.use = 1; for (let km = 0; km < 300; km++) if (vieillir(d, 1000, "voiture", 1, ["abs"], h)) { nb++; break; } }
  assert.ok(nb > 45 && nb < 120, `${nb} sur 400`);
});

test("aide électronique : elle va et vient, puis lâche pour de bon ; jamais en freinant ni en virage", () => {
  const c = carnetNeuf(); c.elec.abs.mal = 0.4; const r = derouler(c, 1800); assert.ok(r.bascules > 6 && r.abs > 0.05 && r.abs < 0.6, JSON.stringify(r)); assert.deepEqual(voyantsDe(c, TOUT, false), ["abs"]);
  assert.equal(derouler(c, 1800, { frein: 0.6 }).abs, 0); assert.equal(derouler(c, 1800, { lateral: 5 }).abs, 0);
  c.elec.abs.mal = 1; assert.ok(derouler(c, 60).abs > 0.99); vieillir(c, 1e6, "voiture", 1, TOUT); assert.equal(c.elec.abs.mal, 1);
});

test("moteur : ratés brefs et espacés, sous charge seulement ; un électrique n'en a pas", () => {
  const c = use("revision", 2), r = derouler(c, 600); assert.ok(r.coupe > 40 && r.coupe < 600 * 60 * 0.03, `${r.coupe} images coupées`); assert.ok(r.e.conso > 1.04);
  assert.equal(derouler(c, 600, { gaz: 0 }).coupe, 0); assert.equal(derouler(c, 600, { lateral: 5 }).coupe, 0); assert.equal(derouler(c, 600, { electrique: true, sansBoite: true }).coupe, 0);
  assert.ok(derouler(use("revision", 1.3), 600).coupe < r.coupe); assert.deepEqual(voyantsDe(c, TOUT, true), ["entretien"]); assert.deepEqual(voyantsDe(c, TOUT, false), ["moteur", "entretien"]);
  assert.deepEqual(voyantsDe(use("revision", RAPPEL - 0.01), TOUT, false), []); assert.match(direVoyant(use("revision", RAPPEL), "entretien"), /à prévoir/); assert.match(direVoyant(c, "entretien"), /en retard/);
});

test("boîte, freins et pneus fatigués", () => {
  const b = derouler(use("transmission", 2), 1200); assert.ok(b.craques > 10 && b.craques < 100, `${b.craques} sur 200 passages`); assert.ok(b.e.passage >= 0.2); assert.equal(derouler(use("transmission", 2), 600, { sansBoite: true }).e.passage, 0);
  const f = derouler(use("freins", 2), 1).e; assert.ok(f.course > 0.3); assert.equal(presser(1, f.course), 1); assert.equal(presser(0, f.course), 0); assert.ok(presser(0.5, f.course) < 0.42); assert.equal(presser(0.5, 0), 0.5);
  assert.ok(derouler(use("pneus", 2), 1).e.pluie > 0.1);
});

test("effets sentis : raté qui retient la voiture, ABS en panne qui bloque, pneus usés plus longs sur l'eau", () => {
  const luciole = VOITURES.find((f) => f.id === "luciole")!, faire = (ennuis: object, frein: number, eau = false) => {
    const v = new Voiture(luciole); Object.assign(v.aides, NIVEAUX.sport.aides, GOMME_MESURE); const s = () => (eau ? { ...sol(), mu: 0.7, eau: true } : sol()); v.placer(0, 0, 0, s, 25); v.ennuis = { ...SANS_ENNUI, ...ennuis };
    let bloque = 0; const x = v.x, z = v.z; for (let t = 0; t < 1.5; t += PAS) { v.pas({ ...COMMANDES_NEUTRES, gaz: frein ? 0 : 1, freinAvant: frein }, s); if (v.roues[0].glis < -0.8) bloque += PAS; }
    return { u: v.u, d: Math.hypot(v.x - x, v.z - z), bloque };
  };
  assert.ok(faire({ gaz: 0.25 }, 0).u < faire({}, 0).u - 0.3); assert.ok(faire({ abs: true }, 1).bloque > 1 && faire({}, 1).bloque < 0.2);
  assert.ok(faire({ pluie: 0.15 }, 1, true).d > faire({}, 1, true).d + 0.3); assert.ok(Math.abs(faire({ pluie: 0.15 }, 1).d - faire({}, 1).d) < 1e-9);
});

test("régulateur en panne : il refuse, et lâche en le disant s'il était en marche", () => {
  const f = VOITURES.find((q) => equipementDe("voiture", q.id).regulateur === "adaptatif")!, v = new Voiture(f); v.placer(0, 0, 0, sol, 28); v.rapport = 1;
  const r = new Regulateur(equipementDe("voiture", f.id)); assert.match(r.basculer(v, 0.2), /km\/h/); r.conduire({ ...COMMANDES_NEUTRES }, v, 1 / 60); assert.ok(r.actif);
  v.ennuis = { ...SANS_ENNUI, regulateur: true }; r.conduire({ ...COMMANDES_NEUTRES }, v, 1 / 60); assert.ok(!r.actif); assert.match(r.avis, /défaillant/); assert.equal(r.basculer(v, 0.2), "Régulateur en panne");
});

test("moto à bout d'entretien : elle démarre, passe ses rapports et ne tombe pas", () => {
  const f = MOTOS.find((q) => q.id === "roadster")!, m = new Moto(f), c = carnetNeuf(), p = new Pannes(tirages(3)); for (const k of LISTE_ORGANES) c.use[k] = 3; for (const k of TOUT) c.elec[k].mal = 1;
  Object.assign(m.aides, NIVEAUX.sport.aides, GOMME_MESURE, { boiteAuto: true, embrayageAuto: true }); m.placer(0, 0, 0, sol, 0);
  for (let t = 0; t < 14; t += PAS) { if (Math.round(t / PAS) % 16 === 0) m.ennuis = p.suivre(0.016, c, { ...ROULE, gaz: 0.7, rapport: m.rapport, lateral: m.accelLat }); m.pas({ ...COMMANDES_NEUTRES, gaz: 0.7 }, sol); }
  assert.ok(!m.chute && m.u > 22 && m.rapport > 2, `${m.u} m/s, rapport ${m.rapport}`);
});

test("sauvegardes : ancien carnet repris avec l'âge du compteur, sans panne ; nouveau relu tel quel", () => {
  const a = lireCarnet({ km: 110_000, use: { freins: 0.5 } }); assert.equal(a.elec.abs.use, 0.5); assert.equal(a.elec.abs.mal, 0); assert.ok(lireCarnet({ km: 45_000 }, "moto").elec.abs.use === 0.5);
  const c = carnetOccasion("voiture", tirages(9), 1); assert.deepEqual(lireCarnet(JSON.parse(JSON.stringify(c))), { ...c, elec: Object.fromEntries(TOUT.map((k) => [k, { use: Math.min(3, c.elec[k].use), mal: Math.min(1, c.elec[k].mal) }])) });
});

const facture = { total: 2000, aPayer: 600, epave: false, lignes: [{ nom: "carrosserie", cout: 1500, piece: 900, main: 600 }, { nom: "roues", cout: 500, piece: 300, main: 200 }] }, RIEN = { total: 0, aPayer: 0, epave: false, lignes: [] };
const demande = (p: Partial<Demande> = {}): Demande => ({ carnet: carnetNeuf(), elecs: TOUT, electrique: false, sansEmbrayage: false, neuf: 20_000, facture: RIEN, credits: 50_000, difficulte: "difficile", tarifs: { reparation: 1, entretien: 1 }, ...p });
test("devis : vide au neuf ; montants justes, remise et assurance comprises ; seul ce qui presse est coché", () => {
  assert.deepEqual(etablirDevis(demande()), []);
  const c = carnetNeuf(); c.use.freins = 1.2; c.use.pneus = 0.85; c.use.suspension = 0.5; c.elec.abs.mal = 1; c.elec.regulateur.mal = 0.3;
  for (const tarifs of [{ reparation: 1, entretien: 1 }, { reparation: 0.8, entretien: 0.85 }]) {
    const l = etablirDevis(demande({ carnet: c, facture, tarifs })); assert.deepEqual(l.map((x) => x.cle), ["choc", "freins", "abs", "pneus", "regulateur", "suspension"]);
    for (const x of l) { assert.equal(x.piece + x.main - x.remise - x.assurance, x.prix, x.nom); assert.ok(x.prix > 0 && x.etat && x.effet && x.remise >= 0 && x.assurance >= 0); }
    const choix = choixConseille(l); assert.ok(!choix.has("suspension") && choix.size === 5); assert.equal(totalDevis(l, choix), l.slice(0, 5).reduce((s, x) => s + x.prix, 0)); assert.equal(totalDevis(l, new Set()), 0);
  }
  const plein = etablirDevis(demande({ carnet: c })), ad = etablirDevis(demande({ carnet: c, tarifs: { reparation: 0.8, entretien: 0.85 } })); assert.ok(ad.every((x, i) => x.prix < plein[i].prix));
  const e = carnetNeuf(); e.use.revision = 1.1; e.use.transmission = 1.1; assert.deepEqual(etablirDevis(demande({ carnet: e, electrique: true, sansEmbrayage: true })).map((x) => x.nom), ["Révision", "Transmission"]);
});

test("annonce d'occasion : le bilan montre ce qui est fatigué et ce qui a été refait", () => {
  const c = carnetNeuf(); c.km = 180_000; for (const k of LISTE_ORGANES) c.use[k] = 0.6; for (const k of TOUT) c.elec[k].use = 0.8; c.use.pneus = 1.1; c.use.freins = 0.05; c.elec.abs = { use: 0.05, mal: 0 }; c.elec.motricite.mal = 0.5;
  assert.deepEqual(bilanCarnet(c, "voiture", TOUT), { fatigues: ["pneus", "motricite"], refaits: ["freins", "abs"] }); assert.deepEqual(bilanCarnet(carnetNeuf(), "voiture", TOUT), { fatigues: [], refaits: [] });
});

test("voyant : le message distingue la coupure passagère de la panne franche", () => {
  const c = carnetNeuf(); c.elec.regulateur.mal = 0.3; assert.equal(panneFranche(c, "regulateur"), false); assert.match(direVoyant(c, "regulateur"), /coupures passagères/);
  c.elec.regulateur.mal = 1; assert.equal(panneFranche(c, "regulateur"), true); assert.match(direVoyant(c, "regulateur"), /ne marche plus/);
});

test("kilométrage : moteur suivi mais usé, pannes plus fréquentes ; refait, changé ou organes entretenus, non", () => {
  const de = (km: number, x: Partial<Carnet> = {}) => Object.assign(carnetNeuf(), { km, moteur: ageMoteur(km, "voiture"), ...x });
  assert.equal(tauxMoteur(de(80_000), "voiture"), 0); const vieux = tauxMoteur(de(330_000), "voiture"); assert.ok(vieux > tauxMoteur(de(220_000), "voiture") && vieux > 0.4);
  assert.equal(tauxMoteur(de(330_000, { refait: 330_000, moteur: 0.1 }), "voiture"), 0); const sec = de(330_000); sec.use.revision = 2; assert.ok(tauxMoteur(sec, "voiture") > vieux * 1.5);
  const freins = de(330_000); freins.use.freins = freins.use.suspension = 2; assert.equal(tauxMoteur(freins, "voiture"), vieux);
  const c = de(330_000); assert.equal(vieillir(c, 1000, "voiture", 1, [], () => 0, 1, true), "allumage"); vieillir(c, 70_000, "voiture", 1, [], () => 0.99, 1, true); assert.equal(c.allumage, 1);
  assert.ok(voyantsDe(c, [], false).includes("moteur") && derouler(c, 900).coupe > 0 && lireCarnet(JSON.parse(JSON.stringify(c))).allumage === 1);
  const e = de(330_000); assert.equal(vieillir(e, 1e6, "voiture", 1, [], () => 0, 1, false), null); assert.equal(lireCarnet({ ...c, causes: { ancien: 0.1 } }).causes?.ancien, 0.1);
});
