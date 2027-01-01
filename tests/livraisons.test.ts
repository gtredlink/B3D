// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  emportVehicule,
  GestionnaireLivraisons,
  peutEmbarquer,
  delaiRapide,
  aBadge,
  PLAFONDS,
  type MissionLivraison,
  type PointRelais,
} from "../src/livraisons.ts";
import { TRAIL } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { QUATRE4 } from "../src/voitures.ts";

const plat = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });

const RELAIS_TEST: PointRelais[] = [
  { id: "a", nom: "Dépôt A", zone: "Ville", x: 0, z: 0, cap: 0, difficulte: 1.0 },
  { id: "b", nom: "Dépôt B", zone: "Port", x: 1000, z: 0, cap: 0, difficulte: 1.2 },
  { id: "c", nom: "Dépôt C", zone: "Col", x: 0, z: -1500, cap: 0, difficulte: 1.4 },
];

test("emportVehicule : hiérarchie moto/voiture et améliorations Emport / Bagagerie au garage", () => {
  const sport = emportVehicule("moto", "sportive", 0);
  const trail = emportVehicule("moto", "trail", 0);
  const berline = emportVehicule("voiture", "berline_l6", 0);
  const q4 = emportVehicule("voiture", "4x4", 0);

  assert.equal(sport.tailleMax, "S");
  assert.equal(sport.emplacements, 1);
  assert.equal(trail.tailleMax, "M");
  assert.ok(trail.poidsMaxKg > sport.poidsMaxKg);
  assert.equal(berline.tailleMax, "L");
  assert.equal(q4.tailleMax, "XL");
  assert.ok(q4.poidsMaxKg > berline.poidsMaxKg);

  // Kit Emport niveau 2 : monte la taille max d'un cran + slots + poids
  const roadsterN2 = emportVehicule("moto", "roadster", 2);
  assert.equal(roadsterN2.tailleMax, "M");
  assert.ok(roadsterN2.emplacements >= 4);
  assert.ok(roadsterN2.poidsMaxKg > emportVehicule("moto", "roadster", 0).poidsMaxKg * 1.6);

  const q4N3 = emportVehicule("voiture", "4x4", 3);
  assert.equal(q4N3.tailleMax, "XL");
  assert.ok(q4N3.poidsMaxKg >= 1000);
});

test("peutEmbarquer : refuse taille trop grande, surcharge et manque de places", () => {
  const capMoto = emportVehicule("moto", "roadster", 0); // S, 2 pl., 18 kg
  assert.equal(peutEmbarquer({ taille: "M", emplacements: 2, poidsKg: 10 }, [], capMoto).ok, false);
  assert.equal(peutEmbarquer({ taille: "S", emplacements: 1, poidsKg: 25 }, [], capMoto).ok, false);
  assert.equal(peutEmbarquer({ taille: "S", emplacements: 1, poidsKg: 8 }, [{ emplacements: 1, poidsKg: 8 }], capMoto).ok, true);
  assert.equal(peutEmbarquer({ taille: "S", emplacements: 1, poidsKg: 4 }, [{ emplacements: 2, poidsKg: 8 }], capMoto).ok, false);
});

test("GestionnaireLivraisons : cycle complet prise, choc fragile, livraison avec gain et retrait sur changement de véhicule", () => {
  const g = new GestionnaireLivraisons();
  g.definirRelais(RELAIS_TEST);
  assert.equal(g.offres.length, 6);
  for (const o of g.offres) {
    assert.ok(o.recompenseBase >= 250 && o.recompenseBase <= 4500, `récompense hors bornes : ${o.recompenseBase}`);
  }
  const moyParTaille = (t: "S" | "M" | "L" | "XL") => {
    const l = g.offres.filter((m) => m.taille === t);
    return l.reduce((s, m) => s + m.recompenseBase / Math.max(220, m.distanceM), 0) / l.length;
  };
  assert.ok(moyParTaille("S") < moyParTaille("M") && moyParTaille("M") < moyParTaille("L") && moyParTaille("L") < moyParTaille("XL"), "tarif au mètre croissant S < M < L < XL");

  const offreS = g.offres.find((m) => m.taille === "S")!;
  const offreXL = g.offres.find((m) => m.taille === "XL")!;
  const capMoto = emportVehicule("moto", "roadster", 0);
  const cap4x4 = emportVehicule("voiture", "4x4", 0);

  // Moto refuse XL mais accepte S
  assert.equal(g.accepter(offreXL.id, capMoto).ok, false);
  assert.equal(g.accepter(offreS.id, capMoto).ok, true);
  assert.equal(g.masseTotaleEnCours(), 0, "tant que non chargé, masse à 0");

  // Trop vite au point de départ : pas encore chargé
  assert.equal(g.mettreAJour(offreS.depart.x, offreS.depart.z, 15, 0.1).length, 0);
  // À basse vitesse dans le rayon : prise automatique
  const evsPrise = g.mettreAJour(offreS.depart.x, offreS.depart.z, 0.5, 0.1);
  assert.equal(evsPrise.length, 1);
  assert.equal(evsPrise[0].type, "prise");
  assert.equal(g.masseTotaleEnCours(), offreS.poidsKg);

  // Choc violent : réduit l'intégrité
  offreS.fragile = true;
  g.subirChocCargaison(9);
  assert.ok(offreS.integrite < 100);

  // Livraison à l'arrivée
  const evsLiv = g.mettreAJour(offreS.arrivee.x, offreS.arrivee.z, 0.2, 0.5);
  assert.equal(evsLiv.length, 1);
  assert.equal(evsLiv[0].type, "livree");
  if (evsLiv[0].type === "livree") {
    assert.ok(evsLiv[0].gain > 0);
    assert.ok(evsLiv[0].penaliteCasse > 0);
  }
  assert.equal(g.livrees, 1);
  assert.equal(g.masseTotaleEnCours(), 0);
  assert.equal(g.offres.length, 6, "les offres sont automatiquement complétées");

  // Changement de véhicule : un colis XL actif est retiré en repassant sur moto
  assert.equal(g.accepter(offreXL.id, cap4x4).ok, true);
  const retirees = g.verifierCapacite(capMoto);
  assert.equal(retirees.length, 1);
  assert.equal(g.actives.length, 0);
});

test("physique cargaison : Trail + 55 kg et 4×4 + 480 kg restent stables et plus lourds", () => {
  const m = new Moto(TRAIL);
  const m0 = m.masse;
  m.masseCargaison = 55;
  assert.equal(m.masse, m0 + 55);
  m.placer(0, 0, 0, plat, 18);
  for (let i = 0; i < 3000; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 0.3, direction: Math.sin(i / 500) * 0.45 }, plat);
  assert.equal(m.chute, false, `Trail chargé tombé : ${m.raisonChute}`);

  const v = new Voiture(QUATRE4);
  const v0 = v.masse;
  v.masseCargaison = 480;
  assert.equal(v.masse, v0 + 480);
  v.placer(0, 0, 0, plat, 18);
  for (let i = 0; i < 3000; i++) v.pas({ ...COMMANDES_NEUTRES, gaz: 0.35, direction: Math.sin(i / 600) * 0.4 }, plat);
  assert.equal(v.chute, false, `4x4 chargé retourné : ${v.raisonChute}`);
});

test("mission suivie : une seule à la fois, au choix du joueur, puis la plus proche quand elle est finie, gardée dans la sauvegarde", () => {
  const cap = { tailleMax: "XL", emplacements: 20, poidsMaxKg: 5000, passagers: 0 } as const, g = new GestionnaireLivraisons();
  g.definirRelais(RELAIS_TEST); assert.equal(g.suivie, undefined);
  for (const m of g.offres.slice(0, 3)) assert.ok(g.accepter(m.id, cap as never).ok);
  const [a, b] = g.actives; g.suivre(b.id); assert.equal(g.suivie, b);
  g.mettreAJour(a.depart.x + 200, a.depart.z, 20, 0.1); assert.equal(g.suivie, b, "elle ne change pas en route");
  const h = new GestionnaireLivraisons(); h.definirRelais(RELAIS_TEST); h.restaurer(g.exporter()); assert.equal(h.suivie!.titre, b.titre); assert.equal(h.suivie!.depart.id, b.depart.id);
  g.abandonner(b.id); const s = g.suivie!, loin = (m: typeof s) => Math.hypot(m.depart.x - a.depart.x - 200, m.depart.z - a.depart.z);
  assert.ok(s !== b && g.actives.every((m) => loin(s) <= loin(m)));
});

test("prime de rapidité : le délai suit le vrai trajet et reste tenable aux limitations", () => {
  const g = new GestionnaireLivraisons(5), vaste = emportVehicule("voiture", "4x4", 0); g.definirRelais(RELAIS_TEST); g.trajet = () => ({ duree: 200 });
  const m = g.offres.find((q) => q.taille === "S")!; assert.ok(m.tempsCible > (m.distanceM * 1.4) / 18, "sans itinéraire, pas de course à plus de 65 km/h de moyenne");
  assert.ok(g.accepter(m.id, vaste).ok); assert.equal(m.tempsCible, delaiRapide(200, m.distanceM, "S")); assert.ok(m.tempsCible > 200 * 1.2 && m.tempsCible < 200 * 1.5);
  assert.ok(delaiRapide(200, 0, "XL") > delaiRapide(200, 0, "L") && delaiRapide(200, 0, "L") > delaiRapide(200, 0, "S"));
});

test("épreuve : la balise d'arrivée n'a pas de badge à l'écran", () => {
  const colis = { id: "c" } as MissionLivraison, arrivee = { id: "epreuve-x", balise: true } as MissionLivraison;
  assert.deepEqual(aBadge([arrivee, colis]), [colis]); assert.deepEqual(aBadge([arrivee]), []); assert.deepEqual(aBadge(undefined), []);
});

test("mission relue : masse et prime hors de toute mesure, ou taille héritée d'un objet, sont ignorées", () => {
  const saine = { titre: "Colis", taille: "M", statut: "en_cours", depart: RELAIS_TEST[0].id, arrivee: RELAIS_TEST[1].id, emplacements: 2, poidsKg: 20, distanceM: 900, recompenseBase: 400, tempsCible: 90, integrite: 100, tempsEcoule: 3, passagers: 0 };
  const g = new GestionnaireLivraisons(); g.definirRelais(RELAIS_TEST);
  g.restaurer([saine]); assert.equal(g.actives.length, 1);
  for (const faux of [{ poidsKg: PLAFONDS.poidsKg + 1 }, { poidsKg: 1e999 }, { recompenseBase: 1e12 }, { recompenseBase: -1 }, { taille: "constructor" }]) g.restaurer([{ ...saine, ...faux }]);
  assert.equal(g.actives.length, 1);
});
