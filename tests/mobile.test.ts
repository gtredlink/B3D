import assert from "node:assert/strict";
import { test } from "node:test";
import { angleDepuisAcceleration, angleDepuisOrientation, ControleMobile } from "../src/mobile.ts";

test("angleDepuisOrientation : zéro gimbal lock et signe cohérent sur les 4 orientations", () => {
  // Portrait (0°) : incliner à droite (gamma > 0) -> angle > 0
  assert.ok(Math.abs(angleDepuisOrientation(45, 0, 0)) < 0.01);
  assert.ok(angleDepuisOrientation(45, 25, 0) > 12);
  assert.ok(angleDepuisOrientation(45, -25, 0) < -12);

  // Portrait inversé (180°) : signe inversé
  assert.ok(angleDepuisOrientation(45, 25, 180) < -12);

  // Paysage gauche (90°) : téléphone tenu incliné à droite -> beta > 0
  assert.ok(Math.abs(angleDepuisOrientation(0, -60, 90)) < 0.01);
  assert.ok(angleDepuisOrientation(25, -60, 90) > 20);
  assert.ok(angleDepuisOrientation(-25, -60, 90) < -20);

  // Paysage droit (270° / -90°) : opposé à 90°
  const a90 = angleDepuisOrientation(22, -55, 90);
  const a270 = angleDepuisOrientation(22, 55, -90);
  assert.ok(Math.abs(a90 + a270) < 0.01);

  // Continuité stricte près de gamma = -90° en paysage (aucun saut de signe !)
  const pres1 = angleDepuisOrientation(15, -88, 90);
  const pres2 = angleDepuisOrientation(15, -90, 90);
  const pres3 = angleDepuisOrientation(15, -92, 90);
  assert.ok(Math.abs(pres2 - pres1) < 2 && Math.abs(pres3 - pres2) < 2, `discontinuité : ${pres1}, ${pres2}, ${pres3}`);
});

test("angleDepuisAcceleration : repli gravité cohérent (Android et iOS)", () => {
  // Portrait neutre : gravité sur +Y (0, 9.81, 0)
  assert.ok(Math.abs(angleDepuisAcceleration(0, 9.81, 0, 0)) < 0.01);
  // Paysage 90° incliné
  const gA = angleDepuisAcceleration(-8, 4.2, 4, 90, false);
  const gI = angleDepuisAcceleration(8, -4.2, -4, 90, true);
  assert.ok(Math.abs(gA - gI) < 0.01);
  assert.ok(gA > 18 && gA < 35, `angle gravité inattendu : ${gA}`);
  // Vecteur nul ignoré proprement
  assert.equal(angleDepuisAcceleration(0, 0, 0, 0), 0);
});

test("ControleMobile : calibration, sensibilité, inversion et orientation", () => {
  const m = new ControleMobile();
  m.mode = "accelero";
  m.capteurEtat = "actif";
  m.sensibilite = 30;
  m.inverser = false;

  // Neutre = 0° par défaut
  m.angleBrut = 0;
  assert.equal(m.inclinaisonInstant(), 0);

  // Zone morte (< 2.5°)
  m.angleBrut = 2.0;
  assert.equal(m.inclinaisonInstant(), 0);

  // Inclinaison droite à fond
  m.angleBrut = 35;
  assert.equal(m.inclinaisonInstant(), 1);

  // Inversion
  m.inverser = true;
  assert.equal(m.inclinaisonInstant(), -1);
  m.inverser = false;

  // Calibration sur position courante
  m.angleBrut = 15;
  m.calibrer();
  assert.equal(m.inclinaisonInstant(), 0);
  m.angleBrut = 30;
  assert.ok(m.inclinaisonInstant() > 0.4);

  // Mode d'orientation explicite
  m.orientationMode = "portrait";
  assert.equal(m.orientationEffective, "portrait");
  m.orientationMode = "paysage";
  assert.equal(m.orientationEffective, "paysage");
});
