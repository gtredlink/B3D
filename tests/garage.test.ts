// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { StockageSimple } from "../src/carte/memoire.ts";
import {
  appliquerPreparationMoto,
  appliquerPreparationVoiture,
  CREDITS_DEPART,
  creerPreparationVide,
  FACTEUR_PRIX_MOTO,
  GestionnaireGarage,
  PRIX_AILERON,
  PRIX_PEINTURE,
} from "../src/garage.ts";
import { MOTOS, ROADSTER } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { DIFFICULTES, prixReprise, prixVehicule } from "../src/valeur.ts";
import { COUPE, VOITURES } from "../src/voitures.ts";

const plat = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });

function stockageMemoire(): StockageSimple {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } };
}

test("préparation garage : immuabilité des fiches d'origine et vrais gains chiffrés", () => {
  const masseMoto0 = ROADSTER.masse;
  const ruptMoto0 = ROADSTER.rupteur;
  const muMoto0 = ROADSTER.pneuAvant.mu;
  const masseVoit0 = COUPE.masse;
  const turboVoit0 = COUPE.turbo;

  const prep = creerPreparationVide();
  prep.pieces = { moteur: 3, turbo: 3, transmission: 3, poids: 3, pneus: 3, freins: 3, chassis: 3, emport: 0 };
  prep.couleur = 0xc92a2a;
  prep.jantes = 0xd9a12b;
  prep.aileron = true;

  const mPrep = appliquerPreparationMoto(ROADSTER, prep);
  const vPrep = appliquerPreparationVoiture(COUPE, prep);

  // Aucune mutation des objets catalogue
  assert.equal(ROADSTER.masse, masseMoto0);
  assert.equal(ROADSTER.rupteur, ruptMoto0);
  assert.equal(ROADSTER.pneuAvant.mu, muMoto0);
  assert.equal(COUPE.masse, masseVoit0);
  assert.equal(COUPE.turbo, turboVoit0);

  // Gains réels sur moto
  assert.ok(mPrep.masse < ROADSTER.masse * 0.85);
  assert.equal(mPrep.rupteur, ROADSTER.rupteur + 1000);
  assert.ok(mPrep.pneuAvant.mu > ROADSTER.pneuAvant.mu * 1.15);
  assert.ok(mPrep.freinAvant > ROADSTER.freinAvant * 1.3);
  assert.ok(mPrep.angleMax <= 1.06);
  assert.equal(mPrep.visuel.couleur, 0xc92a2a);
  assert.equal(mPrep.visuel.jantes, 0xd9a12b);

  // Gains réels + ajout turbo sur voiture atmo
  assert.ok(vPrep.masse < COUPE.masse * 0.85);
  assert.equal(vPrep.rupteur, COUPE.rupteur + 1000);
  assert.ok(vPrep.turbo && vPrep.turbo.boost > 0.8);
  assert.ok(vPrep.appuiAero && vPrep.appuiAero > 0.9);
  assert.equal(vPrep.visuel.aileron, true);
});

test("véhicules préparés niveau 3 : accélèrent plus fort et restent 100 % stables", () => {
  const prep = creerPreparationVide();
  prep.pieces = { moteur: 3, turbo: 3, transmission: 3, poids: 3, pneus: 3, freins: 3, chassis: 3, emport: 0 };

  // Moto stock vs préparée
  const mStock = new Moto(ROADSTER);
  const mPrep = new Moto(appliquerPreparationMoto(ROADSTER, prep));
  mStock.placer(0, 0, 0, plat, 0);
  mPrep.placer(0, 0, 0, plat, 0);
  for (let i = 0; i < 4000; i++) {
    mStock.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat);
    mPrep.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat);
  }
  assert.equal(mPrep.chute, false, `moto préparée tombée à l'accélération : ${mPrep.raisonChute}`);
  assert.ok(mPrep.vitesse > mStock.vitesse + 3, `moto prép=${mPrep.vitesse.toFixed(1)} vs stock=${mStock.vitesse.toFixed(1)}`);

  // Slalom à 120 km/h sur la moto préparée
  mPrep.placer(0, 0, 0, plat, 33);
  for (let i = 0; i < 6000; i++) {
    mPrep.pas({ ...COMMANDES_NEUTRES, gaz: 0.25, direction: Math.sin((i / 1000) * 2) * 0.85 }, plat);
  }
  assert.equal(mPrep.chute, false, `moto préparée tombée au slalom : ${mPrep.raisonChute}`);
  assert.ok(Number.isFinite(mPrep.x) && Number.isFinite(mPrep.vitesse));

  // Voiture stock vs préparée
  const vStock = new Voiture(COUPE);
  const vPrep = new Voiture(appliquerPreparationVoiture(COUPE, prep));
  vStock.placer(0, 0, 0, plat, 0);
  vPrep.placer(0, 0, 0, plat, 0);
  for (let i = 0; i < 4000; i++) {
    vStock.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat);
    vPrep.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat);
  }
  assert.equal(vPrep.chute, false);
  assert.ok(vPrep.vitesse > vStock.vitesse + 4, `voiture prép=${vPrep.vitesse.toFixed(1)} vs stock=${vStock.vitesse.toFixed(1)}`);
  assert.ok(vPrep.pressionTurbo > 0.5, `turbo actif sur voiture atmo préparée : ${vPrep.pressionTurbo}`);
});

test("GestionnaireGarage : crédits, tarifs moto/voiture, réparation, pièces acquises gratuites, visuels et persistance", () => {
  const store = stockageMemoire();
  const g = new GestionnaireGarage(store);
  assert.equal(g.credits, CREDITS_DEPART);

  // Tarifs moto cohérents avec FACTEUR_PRIX_MOTO (< voiture)
  const prixVoit = g.prixPiece("voiture", "coupe", "moteur", 1);
  const prixMoto = g.prixPiece("moto", "roadster", "moteur", 1);
  assert.equal(prixVoit, 1200);
  assert.equal(prixMoto, Math.round((1200 * FACTEUR_PRIX_MOTO) / 50) * 50);
  assert.ok(prixMoto < prixVoit);

  // Argent de départ réglable, borné et gardé
  assert.equal(g.reglerDepart(-5), 0);
  assert.equal(g.reglerDepart(Number.NaN), 0);
  assert.equal(new GestionnaireGarage(store).depart, 0);
  assert.equal(g.reglerDepart(1500), 1500);

  // On crédite suffisamment pour tester toute la séquence d'achats
  g.ajouterCredits(2500); // 4000 €
  assert.equal(g.acheterPiece("voiture", "coupe", "moteur", 1).ok, true);
  assert.equal(g.credits, 4000 - 1200);
  assert.equal(g.acheterPiece("voiture", "coupe", "moteur", 0).ok, true);
  assert.equal(g.prixPiece("voiture", "coupe", "moteur", 1), 0);
  assert.equal(g.acheterPiece("voiture", "coupe", "moteur", 1).ok, true);
  assert.equal(g.credits, 4000 - 1200);

  // Achats visuels (peinture + aileron) + emport niveau 1 (550 €)
  assert.equal(g.acheterVisuel("voiture", "coupe", "couleur", 0xc92a2a).ok, true);
  assert.equal(g.acheterVisuel("voiture", "coupe", "aileron", true).ok, true);
  assert.equal(g.acheterPiece("voiture", "coupe", "emport", 1).ok, true);
  assert.equal(g.preparation("voiture", "coupe").pieces.emport, 1);
  assert.equal(g.credits, 4000 - 1200 - 550 - PRIX_PEINTURE - PRIX_AILERON);

  // Rejet si crédits insuffisants
  g.depenser(g.credits - 100);
  const refus = g.acheterPiece("voiture", "coupe", "turbo", 3);
  assert.equal(refus.ok, false);

  // Gain et persistance JSON aller-retour
  g.ajouterCredits(2500);
  const g2 = new GestionnaireGarage(store);
  assert.equal(g2.credits, 2600);
  assert.equal(g2.preparation("voiture", "coupe").pieces.moteur, 1);
  assert.equal(g2.preparation("voiture", "coupe").couleur, 0xc92a2a);
  assert.equal(g2.preparation("voiture", "coupe").aileronAchete, true);

  // Reset remet à 0 sans effacer les débloqués
  g2.reinitialiserVehicule("voiture", "coupe");
  assert.equal(g2.preparation("voiture", "coupe").pieces.moteur, 0);
  assert.equal(g2.preparation("voiture", "coupe").debloque.moteur, 1);
});

test("campagne : budget de départ, achat, vente, ancienne partie et bac à sable", () => {
  const store = stockageMemoire(), g = new GestionnaireGarage(store), parc = [...MOTOS.map((f) => ["moto", f] as const), ...VOITURES.map((f) => ["voiture", f] as const)];
  assert.equal(g.ancienne, false); assert.equal(g.parc.length, 0);
  // Chaque budget proposé permet un vrai choix de premier véhicule.
  for (const [d, mini] of [["difficile", 3], ["moyen", 20], ["facile", 40]] as const) {
    const n = parc.filter(([, f]) => prixVehicule(f) <= DIFFICULTES[d].somme).length;
    assert.ok(n >= mini, `${d} : ${n} véhicules à portée`);
  }
  assert.ok(VOITURES.some((f) => prixVehicule(f) <= DIFFICULTES.moyen.somme), "au moins une voiture en moyen");
  g.nouvellePartie(20_000);
  assert.equal(g.possede("moto", "mono500"), false);
  assert.equal(g.acheterVehicule("voiture", "absolue", 749_000).ok, false); assert.equal(g.credits, 20_000);
  g.acheterMaison({ id: "appart:centre", prix: 0 }); assert.equal(g.acheterVehicule("moto", "mono500", 5000).ok, true); assert.equal(g.credits, 15_000);
  assert.equal(g.acheterVehicule("moto", "mono500", 5000).ok, true); assert.equal(g.credits, 15_000, "pas payé deux fois");
  assert.equal(g.vendreVehicule("moto", "mono500", 3000), false, "le dernier véhicule ne se vend pas");
  g.acheterVehicule("voiture", "puce", 13_800);
  assert.deepEqual(new GestionnaireGarage(store).parc, [{ genre: "moto", id: "mono500" }, { genre: "voiture", id: "puce" }]);
  assert.equal(g.vendreVehicule("moto", "mono500", 3000), true); assert.equal(g.credits, 4200); assert.equal(g.possede("moto", "mono500"), false);
  assert.ok(prixReprise(10_000) < 10_000 && prixReprise(10_000, 1) < prixReprise(10_000) && prixReprise(10_000, 1) > 0);
  // Une partie d'avant la campagne garde ses véhicules du moment et ceux qu'elle a préparés, pas ceux seulement regardés.
  const vieux = stockageMemoire(), prep = creerPreparationVide(); prep.debloque.moteur = 2;
  vieux.setItem("b3d.garage.v1", JSON.stringify({ credits: 9000, preparations: { "voiture:gti": prep, "voiture:urus": creerPreparationVide() } }));
  const a = new GestionnaireGarage(vieux);
  assert.equal(a.ancienne, true); a.convertir([["moto", "roadster"], ["voiture", "coupe"]]);
  assert.equal(a.ancienne, false); assert.equal(a.credits, 9000);
  assert.ok(a.possede("voiture", "gti") && a.possede("moto", "roadster") && !a.possede("voiture", "urus"));
  // Bac à sable : tout est débloqué, et la partie normale ne bouge pas.
  a.utiliser("b3d.garage.v1.bac", true);
  assert.ok(parc.every(([t, f]) => a.possede(t, f.id)));
  a.utiliser("b3d.garage.v1", false); assert.equal(a.possede("voiture", "urus"), false);
});
