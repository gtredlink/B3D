import assert from "node:assert/strict";
import { test } from "node:test";
import type { StockageSimple } from "../src/carte/memoire.ts";
import {
  appliquerPreparationMoto,
  appliquerPreparationVoiture,
  coutReparation,
  CREDITS_DEPART,
  creerPreparationVide,
  FACTEUR_PRIX_MOTO,
  GestionnaireGarage,
  PRIX_AILERON,
  PRIX_PEINTURE,
} from "../src/garage.ts";
import { ROADSTER } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { COUPE } from "../src/voitures.ts";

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
  prep.pieces = { moteur: 3, turbo: 3, poids: 3, pneus: 3, freins: 3, chassis: 3, emport: 0 };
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
  prep.pieces = { moteur: 3, turbo: 3, poids: 3, pneus: 3, freins: 3, chassis: 3, emport: 0 };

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
  assert.equal(CREDITS_DEPART, 1500);

  // Tarifs moto cohérents avec FACTEUR_PRIX_MOTO (< voiture)
  const prixVoit = g.prixPiece("voiture", "coupe", "moteur", 1);
  const prixMoto = g.prixPiece("moto", "roadster", "moteur", 1);
  assert.equal(prixVoit, 1200);
  assert.equal(prixMoto, Math.round((1200 * FACTEUR_PRIX_MOTO) / 50) * 50);
  assert.ok(prixMoto < prixVoit);

  // Coût de réparation proportionnel aux dégâts
  assert.equal(coutReparation(0.02, "voiture"), 0);
  assert.ok(coutReparation(0.6, "moto") < coutReparation(0.6, "voiture"));
  assert.equal(coutReparation(1.0, "voiture"), 750);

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
