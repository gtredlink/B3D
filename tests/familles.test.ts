import { test } from "node:test";
import assert from "node:assert/strict";
import { VOITURES } from "../src/voitures.ts";
import { MOTOS } from "../src/motos.ts";
import { FAMILLES, boitesDe, caisseDe, cleFamille, motorisations, regrouper, versionDe } from "../src/familles.ts";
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
