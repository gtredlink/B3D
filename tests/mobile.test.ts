// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { angleDepuisAcceleration, angleDepuisOrientation, ControleMobile, viseCommande } from "../src/mobile.ts";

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

  // Zone neutre (à peine plus d'un degré)
  m.angleBrut = 1.0;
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

/** Navigateur minimal : réponse de requestPermission choisie, événements émis à la main. */
async function avecNavigateur(
  demande: (() => Promise<string>) | undefined,
  corps: (emettre: (type: string, e: object) => void, appels: () => number) => Promise<void>,
) {
  const g = globalThis as unknown as Record<string, unknown>;
  const noms = ["window", "screen", "DeviceOrientationEvent", "DeviceMotionEvent"];
  const avant = noms.map((n) => Object.getOwnPropertyDescriptor(g, n));
  const ecoutes = new Map<string, (e: object) => void>();
  let appels = 0;
  const ctor = demande ? { requestPermission: () => { appels++; return demande(); } } : {};
  const valeurs: Record<string, unknown> = {
    DeviceOrientationEvent: ctor, DeviceMotionEvent: ctor, screen: { orientation: { angle: 90 } },
    window: {
      isSecureContext: true, DeviceOrientationEvent: ctor, DeviceMotionEvent: ctor,
      addEventListener: (t: string, f: (e: object) => void) => ecoutes.set(t, f),
    },
  };
  for (const n of noms) Object.defineProperty(g, n, { value: valeurs[n], configurable: true, writable: true });
  try { await corps((t, e) => ecoutes.get(t)?.(e), () => appels); } finally {
    noms.forEach((n, i) => { if (avant[i]) Object.defineProperty(g, n, avant[i]!); else delete g[n]; });
  }
}

test("capteurs : les deux permissions sont demandées dans le geste, avant toute attente", async () => {
  await avecNavigateur(async () => "granted", async (emettre, appels) => {
    const m = new ControleMobile();
    m.mode = "accelero";
    const fin = m.activerCapteurs();
    assert.equal(appels(), 2);
    assert.equal(m.utiliseAccelero, false, "sans mesure, les flèches tactiles doivent rester");
    emettre("deviceorientation", { beta: 25, gamma: -60 });
    assert.equal(await fin, "ok");
    assert.equal(m.utiliseAccelero, true);
    assert.ok(m.inclinaisonInstant() > 0.5);
  });
});

test("capteurs : refus sans question signalé, puis levé si les mesures arrivent", async () => {
  for (const refus of [async () => "denied", async () => { throw new Error("NotAllowedError"); }]) {
    await avecNavigateur(refus, async (emettre) => {
      const m = new ControleMobile();
      m.mode = "accelero";
      assert.equal(await m.activerCapteurs(), "refuse");
      assert.equal(m.utiliseAccelero, false);
      emettre("devicemotion", { accelerationIncludingGravity: { x: 0, y: 5, z: 8 } });
      assert.equal(m.capteurEtat, "actif");
    });
  }
});

test("capteurs : appareil sans mesure déclaré absent, sans jamais couper les flèches", async () => {
  await avecNavigateur(undefined, async (emettre) => {
    const m = new ControleMobile();
    m.mode = "accelero";
    const fin = m.activerCapteurs();
    emettre("deviceorientation", { beta: null, gamma: null });
    assert.equal(m.utiliseAccelero, false);
    assert.equal(await fin, "indispo");
    assert.equal(m.utiliseAccelero, false);
  });
});

test("curseur de direction : neutre au centre, progressif, franc au bout, symétrique", async () => {
  const { doserCurseur } = await import("../src/mobile.ts");
  assert.equal(doserCurseur(0.03), 0);
  assert.equal(doserCurseur(1), 1); assert.equal(doserCurseur(-1), -1);
  assert.ok(doserCurseur(0.5) > 0.3 && doserCurseur(0.5) < 0.5);
  let av = 0; for (let x = 0; x <= 1; x += 0.01) { const y = doserCurseur(x); assert.ok(y >= av && Math.abs(y + doserCurseur(-x)) < 1e-12); av = y; }
});

test("curseur gaz et frein : rien au centre, gaz en haut, frein en bas, jamais les deux, progressif", async () => {
  const { doserGazFrein } = await import("../src/mobile.ts");
  assert.deepEqual(doserGazFrein(0.05), { gaz: 0, frein: 0 }); assert.deepEqual(doserGazFrein(1), { gaz: 1, frein: 0 }); assert.deepEqual(doserGazFrein(-1), { gaz: 0, frein: 1 });
  let av = -1; for (let y = -1; y <= 1; y += 0.01) { const q = doserGazFrein(y), v = q.gaz - q.frein; assert.ok(q.gaz * q.frein === 0 && v >= av - 1e-9 && v - av < 0.03 + (y < -0.99 ? 1 : 0)); av = v; }
});

test("capteurs : une source figée ou muette est remplacée par celle qui bouge vraiment", () => {
  const m = new ControleMobile();
  m.mode = "accelero"; m.sensibilite = 30;
  // Téléphone sans gyroscope : l'orientation répète zéro, la gravité suit la main.
  for (let i = 0; i < 200; i++) {
    m.mesurer("orientation", 0, "0,0", 1000 + i * 16);
    m.mesurer("gravite", 20 + Math.sin(i) * 0.2, `g${i}`, 1005 + i * 16);
  }
  assert.equal(m.sourceActive, "gravite");
  assert.ok(m.utiliseAccelero && m.inclinaisonInstant() > 0.5, `direction ${m.inclinaisonInstant()}`);
  // Capteurs complets : l'orientation, plus propre, reste prioritaire.
  const c = new ControleMobile();
  c.mode = "accelero";
  for (let i = 0; i < 200; i++) { c.mesurer("gravite", 18, `g${i}`, 1000 + i * 16); c.mesurer("orientation", -12, `o${i}`, 1005 + i * 16); }
  assert.equal(c.sourceActive, "orientation");
  assert.equal(c.angleBrut, -12);
});

test("inclinaison : précise au centre, rapide sur un vrai geste, et sans changement de capteur quand la main ne bouge plus", async () => {
  const { doserInclinaison } = await import("../src/mobile.ts");
  assert.equal(doserInclinaison(1, 30), 0); assert.equal(doserInclinaison(30, 30), 1); assert.equal(doserInclinaison(-45, 30), -1);
  assert.ok(doserInclinaison(5, 30) > 0.07 && doserInclinaison(15, 30) > 0.4 && doserInclinaison(15, 30) < 0.5);
  const m = new ControleMobile(); m.mode = "accelero"; m.sensibilite = 30;
  // Main immobile 5 s : l'orientation répète la même valeur, la gravité tremble autour. On garde l'orientation.
  for (let i = 0; i < 300; i++) { m.mesurer("orientation", 12, "fixe", 1000 + i * 16); m.mesurer("gravite", 12 + Math.sin(i) * 3, `g${i}`, 1005 + i * 16); }
  assert.equal(m.sourceActive, "orientation"); assert.equal(m.angleBrut, 12);
  // Geste franc : 90 % de la consigne en moins de 80 ms à 60 images par seconde.
  for (let i = 0; i < 60; i++) m.directionAccelero(1 / 60);
  m.mesurer("orientation", 28, "geste", 9000);
  let n = 0; while (m.directionAccelero(1 / 60) < doserInclinaison(28, 30) * 0.9 && n < 60) n++;
  assert.ok(n < 5, `${n} images`);
});

test("inclinaison : une main qui tremble ne secoue ni la direction ni l'image, et la consigne tenue reste la même", async () => {
  const { doserInclinaison } = await import("../src/mobile.ts");
  const m = new ControleMobile(); m.mode = "accelero"; m.sensibilite = 30; m.capteurEtat = "actif";
  let avant = 0, vue = 0, saut = 0, sautVue = 0, somme = 0; const N = 900;
  for (let i = 0; i < N; i++) {
    m.mesurer("orientation", 12 + 0.6 * Math.sin(i / 60 * 2 * Math.PI * 8), `t${i}`, 1000 + i * 16); const d = m.directionAccelero(1 / 60), p = m.penche * 57.3;
    if (i > 120) { saut = Math.max(saut, Math.abs(d - avant)); sautVue = Math.max(sautVue, Math.abs(p - vue)); somme += d; } avant = d; vue = p;
  }
  assert.ok(saut < 0.009, `direction : ${(saut * 100).toFixed(2)} % par image`); assert.ok(sautVue < 0.12, `image : ${sautVue.toFixed(3)}° par image`);
  assert.ok(Math.abs(somme / (N - 121) - doserInclinaison(12, 30)) < 0.005, "même sensibilité");
});

test("regard tactile : la bande des pédales et les abords des boutons ne font pas tourner la vue, le centre si", () => {
  const c = (left: number, top: number, w: number, h: number) => ({ left, top, right: left + w, bottom: top + h }), H = 390, L = 844;
  const pedales = [c(12, 316, 64, 64), c(80, 316, 64, 64), c(680, 276, 72, 104), c(760, 276, 72, 104)], autres = [c(780, 210, 42, 36)];
  for (const [x, y] of [[40, 340], [160, 300], [L / 2, 370], [L / 2, 260], [700, 260], [760, 220]]) assert.ok(viseCommande(x, y, H, pedales, autres), `${x}, ${y}`);
  for (const [x, y] of [[L / 2, 190], [200, 150], [600, 200]]) assert.ok(!viseCommande(x, y, H, pedales, autres), `${x}, ${y}`);
  assert.ok(!viseCommande(L / 2, 380, H, [], []), "aucune commande affichée : toute l'image sert au regard");
  assert.ok(!viseCommande(L / 2, H * 0.5, H, [c(0, 40, 60, 60)], []), "la bande ne monte pas au-delà de 45 %");
});

test("rotation au bouton : le paysage choisi est gardé au retour du menu, jusqu'à un autre choix", async () => {
  const verrous: string[] = [], g = globalThis as Record<string, unknown>, avant = ["screen", "document", "innerWidth", "innerHeight"].map((k) => [k, Object.getOwnPropertyDescriptor(g, k)] as const);
  const mettre = (k: string, value: unknown) => Object.defineProperty(g, k, { value, configurable: true, writable: true });
  mettre("screen", { orientation: { angle: 0, lock: async (o: string) => { verrous.push(o); }, unlock: () => { verrous.push("libre"); } } }); mettre("document", { fullscreenElement: {}, documentElement: {}, exitFullscreen: async () => {} }); mettre("innerWidth", 390); mettre("innerHeight", 844);
  try {
    const m = new ControleMobile(); m.orientationMode = "auto";
    await m.appliquerOrientation(); assert.equal(verrous.at(-1), "any", "sans rotation demandée, l'écran suit la main");
    assert.equal(await m.pivoter(), true); await m.appliquerOrientation(); assert.equal(verrous.at(-1), "landscape", "retour du menu");
    m.choisirOrientation("portrait"); assert.equal(verrous.at(-1), "portrait"); m.choisirOrientation("auto"); assert.equal(verrous.at(-1), "any");
    await m.pivoter("landscape"); await m.basculerPleinEcran(); await m.appliquerOrientation(); assert.equal(verrous.at(-1), "any", "plein écran quitté : on oublie");
  } finally { for (const [k, d] of avant) if (d) Object.defineProperty(g, k, d); else delete g[k]; }
});
