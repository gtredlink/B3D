// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { creerDegats } from "../src/degats.ts";
import { etablirDevis } from "../src/devis.ts";
import { bruitsTole, exposes, oublierChoc, userParChoc } from "../src/usureChoc.ts";
import { lireCarnet } from "../src/usure.ts";
import { type Allure, bruitsUsure, Clocs, fatigueDe, SANS_BRUIT, synthetiserCloc, synthetiserCoup } from "../src/audio/usure.ts";
import { ageMoteur, type Carnet, carnetNeuf, type Organe } from "../src/usure.ts";
import { offresDe } from "../src/marche.ts";
import { ageReel, AUDIBLE, chercherBruits } from "../src/bruits.ts";
import { AU_CHOIX, choixConseille } from "../src/devis.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { VOITURES } from "../src/voitures.ts";
import { MOTOS } from "../src/motos.ts";
import { prixVehicule } from "../src/valeur.ts";
import { tirages } from "../src/concessions.ts";

const carnet = (km: number, use: Partial<Record<Organe, number>> = {}): Carnet => { const c = carnetNeuf(); c.km = km; Object.assign(c.use, use); return c; };
const A: Allure = { moto: false, vitesse: 14, tours: 1800, gaz: 0.3, freine: 0, travers: 0, braque: 0, rayon: 0.31, traction: true, cylindres: 4, depuis: 300 };

test("bruits d'usure : silence sur un véhicule suivi ; chaque organe a le sien, qui s'installe et part à la réparation", () => {
  for (const g of ["voiture", "moto"] as const) assert.ok(Object.values(fatigueDe(carnet(20_000, { revision: 0.8, pneus: 0.8, freins: 0.8, suspension: 0.8, transmission: 0.8 }), g, 1)).every((x) => x === 0), `${g} suivie : muette`);
  assert.equal(fatigueDe(carnet(900_000, { freins: 3 }), "voiture", 0), SANS_BRUIT, "sans usure, sans bruit");
  const lien: [Organe, "bielle" | "ferraille" | "cloc" | "cardan" | "pneus"][] = [["revision", "bielle"], ["freins", "ferraille"], ["suspension", "cloc"], ["transmission", "cardan"], ["pneus", "pneus"]];
  for (const [o, b] of lien) { let avant = -1; for (const u of [0.5, 1.3, 1.6, 1.9, 3]) { const x = fatigueDe(carnet(30_000, { [o]: u }), "voiture", 1)[b]; assert.ok(x >= avant, `${b} progressif`); avant = x; } assert.ok(avant > 0.4, b); }
  const vieux = fatigueDe(carnet(300_000), "voiture", 1).moteur, neglige = fatigueDe(carnet(300_000, { revision: 1.8 }), "voiture", 1).moteur;
  assert.ok(vieux > 0.2 && neglige > vieux * 1.5, `vieux ${vieux}, négligé ${neglige}`); assert.equal(fatigueDe(carnet(300_000, { revision: 3 }), "voiture", 1, true).moteur, 0, "un moteur électrique ne claque pas");
});

test("bruits d'usure : au bon moment seulement", () => {
  const tout = { moteur: 1, bielle: 1, temoin: 1, ferraille: 1, cloc: 1, roulement: 1, cardan: 1, pneus: 1, frotte: 1, tole: 1, courroie: 1, fuite: 1, boite: 1 }, b = (a: Partial<Allure>) => bruitsUsure(tout, { ...A, ...a });
  assert.equal(b({}).ferraille, 0); assert.ok(b({ freine: 4 }).ferraille > 0.7); assert.equal(b({ freine: 0.9 }).ferraille, 0, "le frein moteur ne racle pas"); assert.equal(b({ freine: 4, vitesse: 0 }).ferraille, 0);
  assert.equal(b({}).claque, 0); assert.ok(b({ braque: 0.4, vitesse: 5, gaz: 0.5 }).claque > 0.5); assert.equal(b({ braque: 0.4, vitesse: 5, gaz: 0.5, traction: false }).claque, 0, "propulsion : pas de cardan avant");
  assert.ok(b({ depuis: 0 }).cliquetis > 0 && bruitsUsure({ ...tout, moteur: 0.5 }, { ...A, depuis: 0 }).cliquetis > bruitsUsure({ ...tout, moteur: 0.5 }, A).cliquetis * 1.3, "plus marqué à froid");
  assert.equal(b({ tours: 0 }).cliquetis, 0); assert.ok(b({ gaz: 1 }).cogne > b({ gaz: 0 }).cogne * 2, "cogne en charge"); assert.equal(b({ tours: 3000 }).cadenceVilebrequin, 50);
  assert.equal(b({ vitesse: 0 }).ronron, 0); assert.ok(b({ vitesse: 30, travers: 5 }).ronron > b({ vitesse: 30 }).ronron);
});

test("cloc de suspension : sur les bosses, de temps en temps, jamais sur route lisse ni en rafale", () => {
  const compter = (f: number, bosse: number) => { const g = new Clocs(), h = tirages(5); let n = 0, dernier = -9, court = 9; for (let i = 0; i < 60 * 60; i++) { const c = bosse * Math.sin(i * 0.21); if (g.suivre(f, [c, c * 0.8, 0, 0], 1 / 60, h) > 0) { n++; court = Math.min(court, i / 60 - dernier); dernier = i / 60; } } return { n, court }; };
  assert.equal(compter(0, 0.05).n, 0); assert.equal(compter(1, 0.003).n, 0); const a = compter(0.3, 0.05), b = compter(1, 0.05); assert.ok(b.n > a.n && a.n > 3 && b.n < 120, `${a.n} puis ${b.n} par minute`); assert.ok(b.court > 0.28);
  const g = new Clocs(); g.suivre(1, [0, 0], 0.016); assert.equal(g.suivre(1, [0.3, 0.3], 0.016, () => 0), 0, "réapparition : pas de bruit");
  const s = synthetiserCloc(48_000, false, tirages(3)), crete = s.reduce((m, x) => Math.max(m, Math.abs(x)), 0); assert.ok(crete > 0.3 && crete < 1); assert.ok(Math.abs(s[s.length - 1]) < 0.01 && Math.abs(s[0]) < 0.01, "sans clic");
});

test("choc léger : la pièce touchée s'use d'un coup et s'entend, la réparation remet tout comme avant sans la facturer deux fois", () => {
  const c = carnet(20_000, { revision: 0.3, pneus: 0.3, freins: 0.3, suspension: 0.3, transmission: 0.3 }), avant = { ...c.use }, p = { vn: 6, x: -0.85, z: -1.3, demiLongueur: 2.1 };
  assert.equal(userParChoc(c, "voiture", { ...p, vn: 2.5 }), null); assert.deepEqual(c.use, avant, "à 9 km/h, rien");
  assert.equal(userParChoc(c, "voiture", p, false, () => 0), "suspension"); assert.ok(c.use.suspension > 1.1 && c.use.transmission > 0.4 && c.use.freins === 0.3); assert.ok(fatigueDe(c, "voiture", 1).cloc > 0.05, "on l'entend");
  assert.equal(userParChoc(c, "voiture", p, false, () => 1), null, "déjà annoncé");
  assert.deepEqual(lireCarnet(JSON.parse(JSON.stringify(c))).choc, c.choc);
  const d = { carnet: c, elecs: [], electrique: false, sansEmbrayage: false, neuf: 20_000, credits: 9_000, difficulte: "moyen" as const, tarifs: { reparation: 1, entretien: 1, organes: {} } };
  const avec = etablirDevis({ ...d, facture: { total: 500, aPayer: 500, lignes: [{ nom: "Aile", cout: 500, piece: 300, main: 200 }] } as never }), sans = etablirDevis({ ...d, facture: { total: 0, aPayer: 0, lignes: [] } as never });
  assert.ok(!avec.some((l) => l.cle === "suspension") && avec.find((l) => l.cle === "choc")!.etat.includes("Amortisseurs")); assert.equal(sans.find((l) => l.cle === "suspension")!.etat, "Abîmé par un choc");
  oublierChoc(c); for (const k of Object.keys(avant) as Organe[]) assert.ok(Math.abs(c.use[k] - avant[k]) < 1e-9, k); assert.equal(c.choc, undefined);
  assert.equal(exposes("moto", { ...p, z: -1 })[0], "suspension"); assert.equal(exposes("voiture", { ...p, z: 2.1 })[1], "transmission");
  const e = carnet(1000); for (let i = 0; i < 20; i++) userParChoc(e, "voiture", { ...p, z: -2.1, vn: 9 }, true, () => 0); assert.equal(e.use.revision, 0, "électrique : pas de vidange abîmée"); assert.ok(Object.values(e.use).every((x) => x <= 3));
});

test("tôle froissée : l'aile frotte et la caisse bat, plus rien une fois réparé ; une roue perdue ne frotte pas", () => {
  const d = creerDegats(); assert.deepEqual(bruitsTole(d), { frotte: 0, fuite: 0, tole: 0 }); d.roues[0] = 0.5; d.avant = 0.35; const b = bruitsTole(d); assert.ok(b.frotte > 0.6 && b.tole > 0.4, JSON.stringify(b)); d.roues[0] = 1; assert.equal(bruitsTole(d).frotte, 0);
});

test("courroie, échappement, boîte : la courroie se tait une fois chaude, l'électrique ne garde que les bruits de roulage et de réducteur", () => {
  const f = fatigueDe(carnet(400_000, { revision: 3, transmission: 3, freins: 2, suspension: 3, pneus: 3 }), "voiture", 1), e = fatigueDe(carnet(400_000, { revision: 3, transmission: 3, freins: 2, suspension: 3, pneus: 3 }), "voiture", 1, true);
  assert.ok(f.courroie > 0.9 && f.fuite > 0.4 && f.boite > 0.9); for (const k of ["moteur", "bielle", "courroie", "fuite"] as const) assert.equal(e[k], 0, `électrique : ${k}`); assert.ok(e.boite > 0.9 && e.cloc > 0.9 && e.ferraille > 0.9 && e.roulement > 0.9);
  assert.ok(bruitsUsure(f, { ...A, depuis: 1 }).courroie > 0.5); assert.equal(bruitsUsure(f, A).courroie, 0); assert.ok(bruitsUsure(f, { ...A, gaz: 1 }).fuite > 1.5 * bruitsUsure(f, { ...A, gaz: 0 }).fuite); assert.equal(bruitsUsure(f, { ...A, tours: 3000 }).cadenceFuite, 100);
  const l = bruitsUsure(f, { ...A, vitesse: 8 }).hzBoite, r = bruitsUsure(f, { ...A, vitesse: 25 }).hzBoite; assert.ok(r > l * 2 && bruitsUsure(f, { ...A, vitesse: 80 }).hzBoite <= 950); assert.equal(fatigueDe(carnet(100, { revision: 3 }), "moto", 1).courroie, 0);
});

test("cloc : un cahot sourd et bref, sans hauteur de note, avec de quoi l'entendre sur un petit haut-parleur", () => {
  const sr = 24_000;
  for (const moto of [false, true]) for (let k = 1; k <= 8; k++) {
    const x = synthetiserCloc(sr, moto, tirages(k)), raies: number[] = [];
    for (let f = 20; f < 2000; f += 10) { let a = 0, b = 0; for (let i = 0; i < x.length; i++) { a += x[i] * Math.cos((6.2832 * f * i) / sr); b += x[i] * Math.sin((6.2832 * f * i) / sr); } raies.push(a * a + b * b); }
    const part = (a: number, b: number) => raies.reduce((q, e, i) => q + (20 + i * 10 >= a && 20 + i * 10 < b ? e : 0), 0) / raies.reduce((q, e) => q + e, 0), haut = raies.slice(13), m = haut.indexOf(Math.max(...haut));
    const pointe = haut.slice(Math.max(0, m - 1), m + 2).reduce((a, b) => a + b) / haut.reduce((a, b) => a + b), energie = x.reduce((a, y) => a + y * y, 0); let e = 0, n = 0; while (e < 0.9 * energie) e += x[n++] ** 2;
    const nom = `${moto ? "moto" : "voiture"} ${k}`;
    assert.ok(part(20, 150) > 0.6, `${nom} : pas assez grave`); assert.ok(part(150, 700) > 0.03, `${nom} : inaudible au téléphone`); assert.ok(part(700, 2000) < 0.01, `${nom} : claque`);
    assert.ok(pointe < 0.5, `${nom} : une note sort`); assert.ok(n / sr < 0.15, `${nom} : traîne`);
  }
});

test("vieux moteur : des coups ronds et séparés, jamais un grésillement", () => {
  const sr = 48_000, bande = (s: Float32Array, a: number, b: number) => { let e = 0; for (let f = a; f < b; f += 50) { let x = 0, y = 0; for (let i = 0; i < s.length; i++) { x += s[i] * Math.cos((6.28319 * f * i) / sr); y += s[i] * Math.sin((6.28319 * f * i) / sr); } e += x * x + y * y; } return e; };
  for (const q of ["tic", "toc"] as const) { const s = synthetiserCoup(sr, q, tirages(4)), aigu = bande(s, 3000, 12_000) / bande(s, 60, 3000), fin = s.subarray(Math.round(sr * 0.04)); assert.ok(aigu < 0.02, `${q} : ${(aigu * 100).toFixed(1)} % au-dessus de 3 kHz`); assert.ok(Math.max(...fin.map(Math.abs)) < (q === "tic" ? 0.08 : 0.35), `${q} : éteint avant le suivant`); assert.ok(Math.abs(s[s.length - 1]) < 0.01); }
  const f = fatigueDe(carnet(240_000, { revision: 0.1 }), "voiture", 50); assert.ok(f.moteur > 0.1, "le grand âge s'entend même révisé"); assert.equal(f.fuite, 0); assert.equal(f.bielle, 0);
  assert.equal(bruitsUsure(f, A).cadenceCames, 15, "un coup par tour d'arbre à cames"); assert.equal(bruitsUsure(f, { ...A, tours: 4500 }).cliquetis, 0, "couvert quand le moteur chante");
});

test("occasions : le moteur a l'âge du compteur affiché ; à kilométrage modéré et révisé, il ne fait aucun bruit", () => {
  let vus = 0, rudes = 0;
  for (const [g, L] of [["voiture", VOITURES], ["moto", MOTOS]] as const) for (const f of L) for (let t = 0; t < 4; t++) for (const o of offresDe(g, f.id, prixVehicule(f), t * 1800)) {
    if (!o.carnet || f.electrique) continue; const c = structuredClone(o.carnet), age = ageMoteur(c.km, g); assert.ok(c.moteur! >= age - 1e-9 && c.moteur! <= age + 0.151 + (c.causes?.ancien ?? 0) || o.etat === "restaure", `${f.id} ${o.etat} : ${c.km} km, ${c.moteur}`);
    if (c.causes?.ancien) { rudes++; assert.equal(o.etat, "fatiguee"); assert.ok(c.moteur! < 0.79); continue; }
    c.use.revision = 0; const b = fatigueDe(c, g, 50); if (c.km < (g === "moto" ? 30_000 : 90_000)) { vus++; assert.equal(b.moteur, 0, `${f.id} ${o.etat} ${c.km} km`); assert.equal(b.bielle, 0); }
  }
  assert.ok(vus > 200, String(vus)); assert.ok(rudes > 40 && rudes < 400, `${rudes} moteurs maltraités`);
  // Une partie déjà commencée est corrigée ; les excès du joueur, eux, restent.
  const abime = { ...carnetNeuf(), km: 77_000, moteur: 0.68 }; assert.equal(fatigueDe(lireCarnet(abime), "voiture", 50).moteur, 0); assert.ok(lireCarnet({ ...abime, causes: { rupteur: 0.5 } }).moteur! > 0.6); assert.equal(lireCarnet({ ...abime, moteur: 1, casse: true }).moteur, 1);
});

test("bruit signalé : tout bruit audible a une cause et un travail au devis, qui le fait taire", () => {
  const MUET = { frotte: 0, tole: 0, fuite: 0 }, sans = { total: 0, aPayer: 0, lignes: [] } as never;
  const cas: [string, Partial<Carnet>, Partial<Record<Organe, number>>][] = [["maltraité", { km: 77_000, moteur: 0.5, causes: { ancien: 0.3 } }, {}], ["cogne", { km: 90_000, moteur: 0.75, causes: { rupteur: 0.5 } }, {}], ["âgé", { km: 330_000, moteur: 0.45 }, {}], ["huile", { km: 60_000 }, { revision: 2.6 }], ["freins", { km: 60_000 }, { freins: 1.6 }], ["trains", { km: 60_000 }, { suspension: 2.4 }], ["cardan", { km: 60_000 }, { transmission: 2.4 }], ["pneus", { km: 60_000 }, { pneus: 1.8 }]];
  for (const genre of ["voiture", "moto"] as const) for (const [nom, c0, use] of cas) {
    const g = new GestionnaireGarage({ getItem: () => null, setItem: () => {} } as never, "k"); g.nouvellePartie(500_000); const c = g.carnet(genre, genre === "voiture" ? "shizuku" : "roadster"), id = genre === "voiture" ? "shizuku" : "roadster"; Object.assign(c, structuredClone(c0)); Object.assign(c.use, use);
    const bruits = () => chercherBruits(c, genre, fatigueDe(c, genre, 50), MUET), devis = () => { const b = bruits(); return etablirDevis({ carnet: c, elecs: [], electrique: false, sansEmbrayage: false, neuf: 28_000, genre, facture: sans, credits: 5e5, difficulte: "moyen", tarifs: { reparation: 1, entretien: 1, organes: {} }, bruits: new Set(b.map((x) => x.cle)) }); };
    const B = bruits(), D = devis(), coches = choixConseille(D); assert.ok(B.length, `${genre} ${nom} : rien entendu`); for (const b of B) assert.ok(D.some((l) => l.cle === b.cle), `${genre} ${nom} : ${b.bruit} sans travail`);
    assert.ok(AU_CHOIX.filter((k) => coches.has(k)).length <= 1, `${genre} ${nom} : un seul travail moteur conseillé`);
    // Les travaux conseillés, faits, il ne reste rien à entendre.
    for (const l of D) if (coches.has(l.cle)) g.entretenir(genre, id, l.cle as never, l.prix); assert.deepEqual(bruits(), [], `${genre} ${nom}`);
    assert.deepEqual(lireCarnet(JSON.parse(JSON.stringify(c)), genre).refait, c.refait);
  }
  const m = { ...carnetNeuf(), km: 77_000, moteur: 0.5, causes: { ancien: 0.3 } }; assert.equal(ageReel(m, "voiture"), 320_000); assert.ok(chercherBruits(m, "voiture", fatigueDe(m, "voiture", 50), MUET)[0].cause.includes("maltraité avant vous")); assert.equal(ageReel({ ...m, moteur: 0.15 }, "voiture"), null);
  assert.deepEqual(chercherBruits({ ...carnetNeuf(), km: 50_000 }, "voiture", fatigueDe({ ...carnetNeuf(), km: 50_000 }, "voiture", 50), MUET), []); assert.ok(AUDIBLE < 0.05);
});
