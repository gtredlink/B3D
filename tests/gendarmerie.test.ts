// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Autoroute à la gendarmerie : même fréquence de contrôles qu'avant, trois véhicules, et une moto qui en est vraiment une. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Poste } from "../src/carte/radars.ts";
import { degatsPolice } from "../src/courrier.ts";
import { CHARGEURS, definirDictionnaire, t as traduit } from "../src/langues.ts";
import { Moto } from "../src/physique/moto.ts";
import { corpsDe, heurter, contactBoites, partChoc, rendre } from "../src/physique/collisions.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { type EvenementPolice, Patrouille } from "../src/police.ts";
import { PART_EMBUSCADE } from "../src/viePolice.ts";
import { voitureParId } from "../src/voitures.ts";
import { auNom, enGendarmerie, estMoto, type FichePolice, intercepteur, nomDe, parcPolice, PART_COUPE, PART_MOTO, patrouilleur, serviceDe } from "../src/voituresPolice.ts";
import { mondePlat } from "./solPolice.ts";

const suiteAlea = (g: number) => () => (g = (g * 16807) % 2147483647) / 2147483647;
const mesure: Poste = { route: "essai", s: 0, sens: 1, limite: 130, x: 0, y: 0, z: 0, tx: 0, tz: -1, demi: 5, px: 7, py: 0, pz: 0 }, aire: Poste = { ...mesure, z: -1500, pz: -1500 };

test("tirage : autant d'embuscades, aux mêmes endroits, et autant de coupés ; seule la part des breaks se partage avec la moto", () => {
  // Le tirage d'avant : un nombre, le coupé sous 0,25, le break au-delà.
  const avant = (a: () => number): FichePolice => (a() < 0.25 ? parcPolice().coupe : parcPolice().break);
  const rouler = (choix: (a: () => number) => FichePolice, graine: number) => {
    const alea = suiteAlea(graine), p = new Patrouille(alea), ou: number[] = [], id: string[] = []; let z = 0;
    const j = { x: 0, y: 0, z: 0, vitesse: 36 };
    for (let k = 0; k < 60000; k++) {
      z -= 12; j.z = z; const etat = p.etat;
      p.pas(1 / 3, j, () => 130, () => { if (alea() >= PART_EMBUSCADE) return null; p.poserEmbuscade({ mesure: { ...mesure, z: z - 600, pz: z - 600 }, aire: { ...aire, z: z - 2100, pz: z - 2100 } }, choix(alea)); return null; });
      if (etat === "loin" && p.fiche && p.etat === "poste") { ou.push(k); id.push(p.fiche.id); }
    }
    return { ou, id };
  };
  assert.equal(PART_EMBUSCADE, 0.5); let n = 0, motos = 0;
  for (const g of [7, 11, 2027]) {
    const a = rouler(avant, g), b = rouler(intercepteur, g); assert.deepEqual(b.ou, a.ou); n += b.ou.length; motos += b.id.filter((i) => i === "police_moto").length;
    assert.deepEqual(b.id.map((i) => (i === "police_moto" ? "police_break" : i)), a.id);
  }
  assert.ok(n > 60, `${n} embuscades`); assert.ok(motos / n > 0.12 && motos / n < 0.4, `${motos} motos sur ${n}`);
  const T: Record<string, number> = {}, alea = suiteAlea(5); for (let k = 0; k < 8000; k++) { const f = intercepteur(alea); T[f.id] = (T[f.id] ?? 0) + 1 / 8000; }
  assert.ok(Math.abs(T.police_coupe - PART_COUPE) < 0.02 && Math.abs(T.police_moto - PART_MOTO) < 0.02 && Math.abs(T.police_break - 0.5) < 0.02, JSON.stringify(T));
});

test("autoroute à la gendarmerie, le reste à la police ; le coupé et la moto n'existent qu'en gendarmerie", () => {
  const alea = suiteAlea(3); for (let k = 0; k < 200; k++) { assert.equal(serviceDe(intercepteur(alea)), "gendarmerie"); assert.equal(serviceDe(patrouilleur(alea)), "police"); assert.equal(serviceDe(enGendarmerie(patrouilleur(alea))), "gendarmerie"); }
  const p = new Patrouille(() => 0.4); p.poser(mesure); assert.equal(p.service, "police"); p.poserEmbuscade({ mesure, aire }); assert.equal(p.service, "gendarmerie"); p.annuler(); assert.equal(p.service, "gendarmerie", "gardé pour le courrier");
  // Même véhicule sous l'autre livrée : la facture d'un barrage ne change pas.
  const { suv, suvGendarme } = parcPolice(); assert.equal(suvGendarme.masse, suv.masse); assert.equal(suvGendarme.prix, suv.prix);
});

interface Cas { duree: number; kmh(t: number, p: Patrouille): number; chaque?(p: Patrouille, t: number, j: { x: number; z: number }): void; fin?(p: Patrouille): boolean }
/** Autoroute droite : le joueur passe à la mesure, la moto s'élance de l'aire. */
function poursuite(o: Cas) {
  const p = new Patrouille(() => 0.5), j = { x: 2, z: 250, y: 0, vitesse: 0, gabarit: { demiLargeur: 0.9, demiLongueur: 2.2 } }, faits: EvenementPolice[] = [];
  const w = mondePlat({ voie: ((x: number) => ({ route: "essai", d: x + 4.75, s: 0, tx: 0, tz: -1, trace: { r: { largeur: 21.4, terrePlein: { demi: 1.5 } } } })) as never, suite: (n) => Array.from({ length: Math.ceil(n / 4) }, (_, i) => ({ x: 2, y: 0, z: j.z - 4 - i * 4 })) });
  p.poserEmbuscade({ mesure, aire }, parcPolice().moto); let t = 0, haut = 0, pres = Infinity, penche = 0, ecart = 0;
  for (; t < o.duree && !o.fin?.(p); t += 1 / 60) {
    j.vitesse = o.kmh(t, p) / 3.6; j.z -= j.vitesse / 60; p.pas(1 / 60, j, (q) => q.limite, () => null, w); p.rouler(1 / 60, j, w); faits.push(...p.evenements.splice(0)); o.chaque?.(p, t, j);
    if (p.auto && !p.auto.voiture.chute) { haut = Math.max(haut, p.vit * 3.6); penche = Math.max(penche, Math.abs(p.auto.voiture.roulis)); pres = Math.min(pres, Math.hypot(p.x - j.x, p.z - j.z)); if (p.auto.manoeuvre === "suit" && p.vit > 40) ecart = Math.max(ecart, Math.abs(p.x - j.x)); }
  }
  return { p, j, t, faits, haut, pres, penche, ecart };
}
test("moto : une vraie, qui part de l'aire, penche, rattrape à 170, double, se rabat et s'arrête pour le contrôle sans toucher", () => {
  let k = 170; const r = poursuite({ duree: 170, fin: (p) => p.etat === "controle", kmh: (_, p) => { if (p.auto?.manoeuvre === "coupe") k = Math.max(0, Math.min(k, p.vit * 3.6 - 5)); return k; } }), m = r.p.auto!.voiture;
  assert.ok(m instanceof Moto && estMoto(r.p.fiche!)); assert.ok(m.gabarit.demiLargeur < 0.5, "étroite"); assert.equal(r.p.etat, "controle"); assert.deepEqual(r.faits.slice(0, 2), ["ordre", "refus"]);
  assert.ok(r.haut > 172 && r.haut < 250, `${r.haut.toFixed(0)} km/h`); assert.ok(r.penche > 0.05 && r.penche < 0.7, `${(r.penche * 57.3).toFixed(0)}°`); assert.ok(r.pres > 1.3, `à ${r.pres.toFixed(2)} m`); assert.ok(!m.chute); assert.equal(nomDe(r.p.fiche!), "une moto de gendarmerie");
});
test("moto : le joueur qui pile à 170 ou à 200 n'est pas percuté par le motard", () => {
  for (const v0 of [170, 200]) {
    let k = v0, suit = 0, ecart = 99; const r = poursuite({ duree: 170, fin: (p) => p.etat === "controle", kmh: () => k, chaque: (p, _, j) => {
      if (p.auto?.manoeuvre === "suit" && p.vit * 3.6 > v0 - 25) suit += 1 / 60; if (suit > 5) k = Math.max(0, k - (8.5 * 3.6) / 60);
      if (suit > 5 && p.auto) ecart = Math.min(ecart, Math.max(Math.abs(p.z - j.z) - 2.2 - p.auto.voiture.gabarit.demiLongueur, Math.abs(p.x - j.x) - 0.9 - p.auto.voiture.gabarit.demiLargeur));
    } });
    assert.ok(suit > 5, "jamais suivi"); assert.equal(r.p.etat, "controle"); assert.ok(ecart > 0.3, `à ${v0} : ${ecart.toFixed(2)} m`); assert.ok(!r.p.auto!.voiture.chute);
  }
});
test("moto percutée : un frôlement passe, un vrai choc la couche, et la poursuite s'arrête pour elle", () => {
  for (const [rapproche, tombe] of [[1.5, false], [8, true]] as const) {
    let fait = 0, vn = 0; const r = poursuite({ duree: 130, kmh: () => 150, fin: (p) => fait > 0 && (p.etat === "epave" || !p.auto), chaque: (p, t) => {
      if (fait || !p.auto || p.auto.manoeuvre !== "suit" || p.vit < 38 || !p.refus) return; fait = t;
      // Une berline la heurte par l'arrière, comme le fait le joueur : mêmes corps, même échange de quantité de mouvement.
      const a = p.auto, v = new Voiture(voitureParId("gti")); v.placer(a.voiture.x, a.voiture.z + 3, 0, () => ({ hauteur: 0, mu: 1, roulement: 0.013 }), a.voiture.u + rapproche); const A = corpsDe(v), B = corpsDe(a.voiture); A.z = B.z + A.dL + B.dL - 0.03;
      const c = contactBoites(A, B)!; vn = heurter(A, B, c); a.encaisser(c.px, c.pz, vn * partChoc(B.m, A.m)); const u = a.voiture.u, w = a.voiture.v; rendre(a.voiture, B); a.voiture.subirChoc(a.voiture.u - u, a.voiture.v - w, 0, vn);
    } });
    assert.ok(fait > 0, "jamais rattrapé"); assert.ok(Math.abs(vn - rapproche) < 0.6, `${vn}`); const m = r.p.chasse!.voiture;
    assert.equal(m.chute, tombe, `choc de ${rapproche} m/s`); assert.equal(r.faits.includes("panne"), tombe);
    if (tombe) { assert.equal(r.p.etat, "epave"); for (let t = 0; t < 12; t += 1 / 60) r.p.rouler(1 / 60, r.j, mondePlat()); assert.ok(Math.abs(m.roulis) > 1.2, "couchée"); assert.ok(m.vitesse < 0.5, "arrêtée"); assert.ok(!r.p.enFuite && !r.p.sirene); } else assert.equal(r.p.etat, "poursuite");
  }
});

test("textes : la gendarmerie est nommée partout où elle agit, dans les six langues", async () => {
  const E = ["Police : arrêtez-vous sur le côté. En cas de fuite, aucune assurance ne paiera les dégâts", "Police : rangez-vous sur le côté et arrêtez-vous", "Vous avez semé la police, mais elle a votre plaque : amende majorée de 900 € par courrier • Dégâts de la police : 1 200 €, facture par courrier", "La voiture de police est hors d'usage, mais votre plaque est relevée : amende majorée de 900 € par courrier", "Vous avez semé la police, mais votre plaque est relevée", "La voiture de police ne roule plus, mais votre plaque est relevée", "La police a relevé votre plaque", "La police a relevé votre plaque : l'avis arrivera par courrier", "Contrôle de police", "Dégâts du véhicule de police : 1 200 €, facture par courrier", "Dégâts du véhicule de police", "vous fuyiez la police", "Pas pendant une poursuite : semez la police ou arrêtez-vous"];
  try {
    for (const l of ["fr", "en", "es", "it", "de", "pt"] as const) {
      definirDictionnaire(l, l === "fr" ? {} : (await CHARGEURS[l]()).default);
      for (const moto of [false, true]) for (const e of [...E.map((x) => auNom(x, "gendarmerie", moto)), nomDe(parcPolice().moto), nomDe(parcPolice().break)]) { const r = traduit(e); assert.match(r, /[Gg]endarm/, `${l} : ${r}`); assert.doesNotMatch(r, /[Pp]oli[czt]/, `${l} : ${r}`); if (l !== "fr") { assert.notEqual(r, e); assert.doesNotMatch(r, /votre|plaque|courrier|véhicule de/, `${l} : ${r}`); } }
    }
  } finally { definirDictionnaire("fr", {}); }

  for (const e of E) assert.equal(auNom(e, "police", false), e); assert.equal(auNom(E[3], "gendarmerie", true).slice(0, 23), "La moto de gendarmerie "); assert.equal(degatsPolice(900, "gendarmerie").titre, "Dégâts du véhicule de gendarmerie");
});
