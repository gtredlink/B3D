// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { VOITURES } from "../src/voitures.ts";
import { MOTOS } from "../src/motos.ts";
import { FAMILLES, boitesDe, caisseDe, cleFamille, motorisations, parGeneration, regrouper, versionDe } from "../src/familles.ts";
import { AUTO_DORIGINE } from "../src/boiteOrigine.ts";
import { voixDe } from "../src/audio/voix.ts";
import { aShifter } from "../src/petarades.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { paletteUsine } from "../src/teintesUsine.ts";
import { COTES } from "../src/cotes.ts";
import { electroniqueDe } from "../src/physique/equipements.ts";

test("familles : chaque version inscrite est au catalogue et porte sa famille", () => {
  for (const [genre, liste] of [["voiture", VOITURES], ["moto", MOTOS]] as const) for (const [id, f] of Object.entries(FAMILLES[genre])) {
    assert.equal(liste.find((v) => v.id === id)?.famille, f, id);
  }
});

test("familles : un groupe par famille, versions rangées, une fiche seule reste seule", () => {
  const g = regrouper(VOITURES);
  assert.equal(new Set(g.map((l) => cleFamille(l[0]))).size, g.length);
  assert.equal(g.reduce((n, l) => n + l.length, 0), VOITURES.length);
  for (const l of g) {
    if (!l[0].famille) { assert.equal(l.length, 1, l[0].id); continue; }
    assert.ok(l.length > 1, `${l[0].famille.nom} n'a qu'une version`);
    assert.deepEqual(l.map((f) => f.famille!.rang), l.map((f) => f.famille!.rang).sort((a, b) => a - b));
    // Une même combinaison moteur et boîte n'est proposée qu'une fois.
    assert.equal(new Set(l.map((f) => `${f.famille!.version}|${f.famille!.boite}|${caisseDe(f)}`)).size, l.length, l[0].famille.nom);
  }
});

test("familles : le choix du moteur garde la boîte quand elle existe", () => {
  const tarn = regrouper(VOITURES).find((l) => l[0].famille?.nom === "Tarn 7")!;
  assert.deepEqual(motorisations(tarn), ["1.0 essence 110", "1.5 essence 150", "1.6 diesel 115", "2.0 diesel 150", "Électrique 136", "Sport diesel 184", "Sport 220", "Sport 230", "Sport 245", "Sport 265 Piste", "Sport 290 Coupe", "X 310"]);
  for (const v of motorisations(tarn)) assert.equal(boitesDe(tarn, v).filter((f) => caisseDe(f) === "5 portes").length, /Électrique|290/.test(v) ? 1 : 2, v);
  // Le break va avec sa caisse, plus longue ; changer de moteur garde la caisse quand elle existe.
  const breaks = tarn.filter((f) => caisseDe(f) === "Break");
  assert.deepEqual(breaks.map((f) => f.famille!.version), ["1.5 essence 150", "2.0 diesel 150", "X 310"]);
  for (const b of breaks) { assert.ok(b.longueur > 4.5 && b.visuel.signature?.endsWith("sw"), b.id); assert.equal(versionDe(tarn, "2.0 diesel 150", b.famille!.boite, "Break").id, "tarn7_20sw"); }
  assert.equal(versionDe(tarn, "Sport 245", "Double embrayage 7", "Break").id, "gti7_245");
  assert.equal(versionDe(tarn, "2.0 diesel 150", "Double embrayage 7").id, "tarn7_20da");
  assert.equal(versionDe(tarn, "1.6 diesel 115", "Manuelle 6").id, "tarn7_16d");
});

test("familles : la boîte annoncée est celle de la fiche", () => {
  for (const f of VOITURES) {
    const b = f.famille?.boite; if (!b || b === "Directe") continue;
    assert.equal(f.rapports.length, Number(b.match(/\d+$/)![0]), f.id);
    assert.equal(Boolean(f.doubleEmbrayage), b.startsWith("Double"), f.id);
    assert.equal(AUTO_DORIGINE.has(f.id), /^(Double|Automatique)/.test(b), f.id);
  }
});

test("teintes d'usine : gratuites à l'achat seulement, et rien hors du nuancier", () => {
  const notes = new Map<string, string>(), g = new GestionnaireGarage({ getItem: (k: string) => notes.get(k) ?? null, setItem: (k: string, x: string) => { notes.set(k, x); } });
  g.ajouterCredits(100_000);
  const p = paletteUsine("voiture", "tarn7_10"), teinte = p.couleurs[1].hex, jantes = p.jantes[1].hex, lazuli = paletteUsine("voiture", "tarn7_x").couleurs[0].hex;
  g.acheterVehicule("voiture", "tarn7_10", 1000, { couleur: teinte, jantes });
  assert.deepEqual([g.preparation("voiture", "tarn7_10").couleur, g.preparation("voiture", "tarn7_10").jantes], [teinte, jantes]);
  // Déjà possédé : ni nouvel achat ni nouvelle peinture ; la teinte du bac à sable ne sert pas en carrière.
  const autre = p.couleurs[2].hex;
  g.acheterVehicule("voiture", "tarn7_10", 1000, { couleur: autre, jantes: null }); g.choisirUsine("voiture", "tarn7_10", { couleur: autre, jantes: null });
  assert.equal(g.preparation("voiture", "tarn7_10").couleur, teinte);
  // Le bleu de l'intégrale ne s'obtient pas sur une version courante.
  g.acheterVehicule("voiture", "tarn7_16d", 1000, { couleur: lazuli, jantes: null });
  assert.equal(g.preparation("voiture", "tarn7_16d").couleur, null);
});

test("familles : le son de chaque déclinaison suit son moteur et sa boîte", () => {
  for (const f of VOITURES.filter((v) => v.famille)) {
    const elec = Boolean(f.electrique), diesel = /diesel/i.test(f.architecture), turbo = diesel || /turbo/i.test(f.architecture);
    // Un atmosphérique ou un électrique ne siffle jamais ; un turbo, diesel compris, siffle.
    assert.equal(Boolean(f.turbo), !elec && turbo, `${f.id} : turbo`);
    assert.equal(f.typeSon === "diesel", diesel, `${f.id} : ${f.typeSon}`);
    assert.equal(f.typeSon, voixDe(f.architecture, "voiture").type, f.id);
    assert.equal(f.typeSon === "triple", !diesel && /3 cyl/.test(f.architecture), f.id);
    // La courbe et le rupteur sont ceux du moteur : un diesel s'arrête tôt, et la puissance annoncée est celle de la courbe.
    if (diesel) assert.ok(f.rupteur <= 5000, `${f.id} : rupteur ${f.rupteur}`);
    const ch = Math.max(...f.couple.map(([t, n]) => (t * n) / 7023.5)), texte = f.famille!.version.match(/\b(\d{3})\b/);
    if (texte) assert.ok(Math.abs(ch / Number(texte[1]) - 1) < 0.025, `${f.id} : ${ch.toFixed(0)} ch`);
    // Le bruit de double embrayage (`passer`, son.ts) demande à la fois une double embrayage et une version sportive.
    if (f.famille!.boite?.startsWith("Manuelle")) assert.ok(!f.doubleEmbrayage && !aShifter(f), f.id);
  }
});

test("familles : la Griffe II propose ses moteurs, boîtes et caisses, d'occasion seulement", () => {
  const g = regrouper(VOITURES).find((l) => l[0].famille?.nom === "Griffe II")!;
  assert.equal(g.length, 17);
  assert.ok(g.some((f) => f.id === "s16"));
  for (const f of g) assert.equal(COTES.voiture[f.id].neuf, null, f.id);
  // Trois portes, cinq portes, break, découvrable : chacun sa longueur et son dessin.
  assert.deepEqual([...new Set(g.map(caisseDe))].sort(), ["3 portes", "5 portes", "Break", "Coupé-cabriolet"]);
  for (const f of g.filter((x) => caisseDe(x) === "Break")) assert.ok(f.longueur > 4 && f.visuel.signature === "griffe2sw", f.id);
  for (const f of g.filter((x) => caisseDe(x) === "Coupé-cabriolet")) assert.ok(f.visuel.carrosserie === "cabriolet" && f.visuel.signature === "griffe2cc", f.id);
  for (const f of g) assert.ok(f.visuel.signature === "s16" || f.visuel.signature?.startsWith("griffe2"), f.id);
  // Changer de moteur garde la caisse quand elle existe ; l'automatique n'est qu'une autre boîte du même moteur.
  assert.equal(versionDe(g, "1.6 essence 110", "Automatique 4").id, "griffe2_16a");
  assert.equal(versionDe(g, "1.6 essence 110", "Automatique 4", "Coupé-cabriolet").id, "griffe2_cc16a");
  assert.equal(versionDe(g, "2.0 diesel 90", "Manuelle 5", "Break").id, "griffe2_sw20d");
  assert.equal(versionDe(g, "Sport 137", "Manuelle 5", "3 portes").id, "s16");
  for (const f of g) assert.equal(electroniqueDe("voiture", f.id).esp, f.id === "griffe2_rc", f.id);
});

test("familles : une moto à plusieurs générations se choisit par l'année, avec ses propres chiffres", () => {
  const g = regrouper(MOTOS).find((l) => l[0].famille?.nom === "Mésange 700")!;
  assert.deepEqual(g.map((f) => f.id), ["mesange_mt14", "mesange_mt18", "mesange_mt", "mesange_mt25", "mesange_mt25a"]);
  assert.ok(parGeneration(g) && !parGeneration(regrouper(VOITURES).find((l) => l[0].famille?.nom === "Arc")!));
  for (const f of g) {
    const ch = Math.max(...f.couple.map(([t, n]) => (t * n) / 7023.5)), dit = Number(f.famille!.version.match(/(\d+) ch/)![1]), c = COTES.moto[f.id];
    assert.ok(Math.abs(ch - dit) < 1, `${f.id} : ${ch.toFixed(1)} ch`); assert.ok(f.famille!.version.includes(String(c.debut)), f.id); assert.equal(f.rapports.length, 6);
  }
  // Les anciennes ne se trouvent plus que d'occasion.
  for (const id of ["mesange_mt14", "mesange_mt18", "mesange_mt"]) assert.equal(COTES.moto[id].neuf, null, id);
  assert.ok(COTES.moto.mesange_mt25.neuf && COTES.moto.mesange_mt25a.neuf);
});

test("familles : la Burle 1000 habille un seul moteur de six façons, sans électronique et d'occasion seulement", () => {
  const g = regrouper(MOTOS).find((l) => l[0].famille?.nom === "Burle 1000")!;
  assert.deepEqual(g.map((f) => f.id), ["burle_rs", "burle_cr", "burle_sc", "burle_ss", "burle_mn", "burle_gn"]);
  assert.ok(!parGeneration(g)); assert.equal(new Set(g.map((f) => f.visuel.couleur)).size, 6);
  for (const f of g) {
    assert.equal(f.architecture, "V-Twin 72° 996 cm³"); assert.deepEqual(f.rapports, g[0].rapports); assert.equal(f.primaire, g[0].primaire);
    assert.equal(COTES.moto[f.id].neuf, null); const e = electroniqueDe("moto", f.id); assert.ok(!e.abs && !e.tc, f.id);
  }
});

test("familles : la Berlinette II réunit quinze versions, de 252 à 350 ch, sans toucher à l'ancienne ni au coupé de service", () => {
  const g = regrouper(VOITURES).find((l) => l[0].famille?.nom === "Berlinette II")!, de = (id: string) => g.find((f) => f.id === id)!;
  assert.equal(g.length, 15);
  assert.ok(de("berlinette250"), "l'identifiant des anciennes parties reste en vente");
  assert.ok(!VOITURES.find((v) => v.id === "berlinette")!.famille, "la berlinette classique garde sa carte");
  for (const f of g) assert.equal(COTES.voiture[f.id].neuf, null, f.id);
  // Le coupé de service et la version d'origine gardent la caisse sans équipement ; les autres prennent leur kit selon la fiche.
  for (const id of ["berlinette250", "police_coupe"]) assert.equal(VOITURES.find((v) => v.id === id)?.visuel.signature, undefined, id);
  for (const f of g) if (f.id !== "berlinette250") assert.equal(f.visuel.signature, "berl2", f.id);
  // Châssis : la Sport est plus ferme et plus basse que la Voyage, la Piste encore plus, et l'appui suit les ailerons.
  const [voyage, sport, piste, apogee] = ["berl2_300v", "berl2_300", "berl2_300p", "berl2_345"].map(de);
  assert.ok(voyage.raideurAvant < sport.raideurAvant && sport.raideurAvant < piste.raideurAvant);
  assert.ok(voyage.cgHauteur > sport.cgHauteur && sport.cgHauteur > piste.cgHauteur);
  assert.ok(sport.appuiAero! < de("berl2_300a").appuiAero! && piste.appuiAero! < apogee.appuiAero!);
  // Voitures de course : boîte séquentielle, donc jamais automatique d'origine, et pas d'antidérapage.
  for (const id of ["berl2_270k", "berl2_350k"]) { assert.ok(!AUTO_DORIGINE.has(id), id); assert.equal(electroniqueDe("voiture", id).esp, false, id); }
});

test("familles : la Boxer a une carte par génération, et ses deux anciennes fiches y entrent sans rien perdre", () => {
  const de = (n: string) => VOITURES.filter((f) => f.famille?.nom === n);
  assert.deepEqual(["I", "II", "III", "IV", "V", "VI", "VII", "VIII"].map((n) => de(`Boxer ${n}`).length), [3, 3, 3, 4, 4, 5, 5, 7]);
  for (const id of ["gt3rs", "endurance"]) { const f = de("Boxer VIII").find((x) => x.id === id)!; assert.ok(f, id); assert.equal(f.famille!.boite, undefined, `${id} : boîte inchangée`); }
  assert.equal(VOITURES.find((f) => f.id === "heritage")!.famille, undefined);
  // À air jusqu'à la quatrième génération, à eau ensuite.
  for (const f of VOITURES) { const n = /^Boxer (.*)$/.exec(f.famille?.nom ?? "")?.[1]; if (n) assert.equal(/à air/.test(f.architecture), ["I", "II", "III", "IV"].includes(n), f.id); }
});

test("version mise en avant : une seule au plus par modèle, la plus radicale pour le Boxer VIII", () => {
  for (const g of [...regrouper(VOITURES), ...regrouper(MOTOS)]) assert.ok(g.filter((f) => f.famille?.vedette).length <= 1, g[0].id);
  assert.equal(VOITURES.find((f) => f.famille?.nom === "Boxer VIII" && f.famille.vedette)?.id, "gt3rs");
});
