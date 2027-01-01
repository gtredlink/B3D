// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Modèle 3D HD d'un garage / atelier de préparation en bord de route. */
import * as THREE from "three";
import { type Etapes, finir } from "./cadence.ts";
import { AtelierEtale, toon, enseigne } from "./formes.ts";
import { ENSEIGNES, enseigneDe } from "./enseignes.ts";
import type { Garage } from "./garage.ts";
import { charte } from "./charte.ts";
import { dessinerBadgeBd, dessinerEnseigneBd, dessinerTotemBd } from "./logoBd.ts";
import { ANCIEN_AD, COUCHES_ANCIEN_AD, dessinerLogoAd, HAUT_ANCIEN_AD } from "./logoAd.ts";

/** Bandeau d'enseigne : réseau BD avec son sigle, ou enseigne indépendante peinte. */
function textureEnseigne(g: Garage): THREE.CanvasTexture {
  const c = document.createElement("canvas"), W = 1024, H = 256, ctx = c.getContext("2d")!, id = enseigneDe(g), E = ENSEIGNES[id], css = (n: number) => "#" + n.toString(16).padStart(6, "0");
  const texte = (t: string, x: number, y: number, police: string, coul: string, max: number) => { ctx.font = police; ctx.fillStyle = coul; ctx.fillText(t, x, y, max); };
  c.width = W / 2; c.height = H / 2; ctx.scale(0.5, 0.5);
  ctx.textBaseline = "middle"; ctx.textAlign = "left";
  if (id === "ad" && charte() === "bd") dessinerEnseigneBd(ctx, (g.lieu ?? "").toUpperCase(), Boolean(g.epoque));
  else if (g.epoque && id === "ad") {
    ctx.fillStyle = "#f4efe2"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = ANCIEN_AD.rouge; ctx.fillRect(0, H - 34, W, 16); ctx.fillStyle = ANCIEN_AD.bleu; ctx.fillRect(0, H - 14, W, 14);
    dessinerBadgeBd(ctx, 40, 10, 300, true, COUCHES_ANCIEN_AD, HAUT_ANCIEN_AD);
    texte("GARAGE", 400, 82, "800 104px system-ui, sans-serif", ANCIEN_AD.bleu, 590); texte((g.lieu ?? "").toUpperCase(), 404, 168, "700 50px system-ui, sans-serif", ANCIEN_AD.rouge, 586);
  } else if (id === "ad") {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = "#d9000d"; ctx.fillRect(0, H - 16, W, 16);
    dessinerLogoAd(ctx, 30, 14, 400);
    texte("GARAGE", 462, 82, "italic 900 104px system-ui, sans-serif", "#2b2e33", 530);
    texte((g.lieu ?? g.nom.replace(/^Garage [AB]D\s*/i, "")).toUpperCase(), 466, 176, "700 50px system-ui, sans-serif", "#d9000d", 530);
  } else {
    ctx.fillStyle = css(E.auvent); ctx.fillRect(0, 0, W, H); ctx.strokeStyle = css(E.bandeau); ctx.lineWidth = 10; ctx.strokeRect(16, 16, W - 32, H - 32);
    // Emblème : écrou à six pans et clé.
    ctx.save(); ctx.translate(140, 128); ctx.fillStyle = css(E.bandeau); ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(Math.cos((k * Math.PI) / 3) * 78, Math.sin((k * Math.PI) / 3) * 78); ctx.closePath(); ctx.moveTo(36, 0); ctx.arc(0, 0, 36, 0, 6.2832); ctx.fill("evenodd"); ctx.restore();
    if (id === "moto") { ctx.strokeStyle = css(E.auvent); ctx.lineWidth = 9; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(140 + s * 24, 140, 15, 0, 6.2832); ctx.stroke(); } }
    ctx.textAlign = "center"; texte(E.nom, 610, 106, "italic 800 92px Georgia, serif", css(E.bandeau), 740); texte(E.devise, 610, 190, "500 42px Georgia, serif", "#f4f1e6", 740);
  }
  return texturer(c);
}
const totems = new Map<string, THREE.CanvasTexture>();
/** Totem de toit carré, lisible de loin des deux côtés de la route. */
function textureTotem(g: Garage): THREE.CanvasTexture {
  // Une seule par enseigne ; libérée avec un monde, elle se recharge toute seule au suivant.
  const cle = enseigneDe(g) + (g.epoque && enseigneDe(g) === "ad" ? "-ancienne" : ""), deja = totems.get(cle); if (deja) return deja;
  const c = document.createElement("canvas"); c.width = 256; c.height = 256; const ctx = c.getContext("2d")!, id = enseigneDe(g), E = ENSEIGNES[id];
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (id === "ad" && charte() === "bd") dessinerTotemBd(ctx, Boolean(g.epoque));
  else if (cle === "ad-ancienne") { ctx.fillStyle = "#f4efe2"; ctx.fillRect(0, 0, 256, 256); dessinerBadgeBd(ctx, 14, 26, 228, true, COUCHES_ANCIEN_AD, HAUT_ANCIEN_AD); ctx.fillStyle = ANCIEN_AD.rouge; ctx.fillRect(0, 214, 256, 16); ctx.fillStyle = ANCIEN_AD.bleu; ctx.fillRect(0, 236, 256, 20); }
  else if (id === "ad") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 256, 256); dessinerLogoAd(ctx, 14, 26, 228); ctx.fillStyle = "#d9000d"; ctx.font = "italic 900 44px system-ui, sans-serif"; ctx.fillText("C'EST SÛR", 128, 192, 230); ctx.fillRect(0, 232, 256, 24); }
  else { const css = (n: number) => "#" + n.toString(16).padStart(6, "0"); ctx.fillStyle = css(E.bandeau); ctx.fillRect(0, 0, 256, 256); ctx.fillStyle = css(E.auvent); ctx.font = "800 58px Georgia, serif"; const m = E.nom.split(" "), k = Math.ceil(m.length / 2); ctx.fillText(m.slice(0, k).join(" "), 128, 92, 236); ctx.fillText(m.slice(k).join(" "), 128, 164, 236); }
  const t = texturer(c); totems.set(cle, t); return t;
}
function texturer(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
  return t;
}

/** Façade d'un garage BD d'avant : crépi crème, auvent bleu, liseré rouge. */
const FACADE_ANCIENNE = { murs: 0xe9e2cf, auvent: 0x1d3163, bandeau: 0xc62a30, portes: 0x7b8a9c };
export const construireGarage = (g: Garage, hauteurSol: (x: number, z: number) => number): THREE.Group => finir(etapesGarage(g, hauteurSol));
export function* etapesGarage(g: Garage, hauteurSol: (x: number, z: number) => number): Etapes<THREE.Group> {
  const grp = new THREE.Group();
  const y = hauteurSol(g.x, g.z);
  grp.position.set(g.x, y, g.z);
  // Le garage est posé sur sa bretelle bitumée : il en épouse la pente longitudinale
  const sin = Math.sin(g.cap), cos = Math.cos(g.cap);
  const pente = Math.atan2(hauteurSol(g.x + sin * 5, g.z - cos * 5) - hauteurSol(g.x - sin * 5, g.z + cos * 5), 10);
  grp.rotation.order = "YXZ";
  grp.rotation.set(pente, -g.cap, 0);

  const a = new AtelierEtale(), ad = enseigneDe(g) === "ad", E = ad && g.epoque ? { ...ENSEIGNES.ad, ...FACADE_ANCIENNE, ...(charte() === "ad" ? { auvent: 0x4f4d68 } : {}) } : ENSEIGNES[enseigneDe(g)];
  // Seuil béton sous l'atelier (la baie d'accueil est sur le bitume de la bretelle)
  a.boite([4.6, 0.5, 11.2], [5.2, -0.15, 0], 0x8d959e);
  // Marquage de la baie de stationnement centrée sur (0, 0)
  a.boite([4.2, 0.02, 0.18], [0, 0.05, -3.2], E.auvent);
  a.boite([4.2, 0.02, 0.18], [0, 0.05, 3.2], E.auvent);
  a.boite([0.18, 0.02, 6.6], [-2.1, 0.05, 0], E.bandeau);
  a.boite([0.18, 0.02, 6.6], [2.1, 0.05, 0], E.bandeau);

  // Bâtiment principal de l'atelier à droite (correspond à obstaclesGarage : la = 5.2, dl = 1.9, dL = 5.2)
  a.boite([3.8, 5.2, 10.4], [5.2, 2.6, 0], E.murs);
  // Deux grandes portes de garage sectionnelles
  for (const z of [-2.4, 2.4]) {
    a.boite([0.14, 3.3, 3.4], [3.28, 1.65, z], E.portes);
    for (let h = 0.6; h <= 2.9; h += 0.55) {
      a.boite([0.18, 0.06, 3.3], [3.27, h, z], 0x1d2633);
    }
  }
  // Établi rouge et pile de pneus sous l'auvent
  a.boite([0.85, 1.0, 2.4], [2.85, 0.5, -4.4], E.auvent);
  for (let i = 0; i < 4; i++) a.rouleau(0.36, 0.24, [2.75, 0.25 + i * 0.25, 4.5], 0x24262c, 14);
  // Colonnes de pont élévateur décoratives contre le mur
  a.boite([0.32, 3.6, 0.32], [2.5, 1.8, -1.6], E.bandeau);
  a.boite([0.32, 3.6, 0.32], [2.5, 1.8, 1.6], E.bandeau);

  // Deux piliers d'auvent à gauche (correspond à obstaclesGarage : la = -3.4)
  for (const z of [-4.8, 4.8]) {
    a.boite([0.46, 4.8, 0.46], [-3.4, 2.4, z], E.auvent);
    a.boite([0.56, 0.65, 0.56], [-3.4, 0.35, z], E.bandeau);
  }

  // Grand auvent aux couleurs de l'enseigne
  a.boite([11.8, 0.48, 11.4], [1.9, 5.05, 0], E.auvent);
  a.boite([12.0, 0.28, 11.6], [1.9, 4.78, 0], E.bandeau);
  // Néons sous plafond
  for (const z of [-2.4, 2.4]) a.boite([4.0, 0.08, 0.36], [0, 4.76, z], 0xfff6d8);

  grp.add(yield* a.monter());

  // Enseignes HD sur les deux façades (avant et arrière)
  const tex = textureEnseigne(g);
  const matSign = enseigne(tex);
  const signAv = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4), matSign);
  signAv.position.set(1.2, 5.85, 5.55);
  const signAr = signAv.clone();
  signAr.position.z = -5.55;
  signAr.rotation.y = Math.PI;
  grp.add(signAv, signAr);

  // Petite bande lumineuse d'accueil
  const bord = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.56, 0.14), toon({ color: E.auvent }));
  bord.position.set(1.2, 5.85, 5.46);
  const bord2 = bord.clone();
  bord2.position.z = -5.46;
  grp.add(bord, bord2);
  // Totem sur l'atelier, face aux deux sens de circulation.
  const totem = enseigne(textureTotem(g)), mat = toon({ color: E.auvent }), caisson = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.9, 0.34), mat), mats = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6, 0.3), mat);
  caisson.position.set(5.4, 7.9, 0); mats.position.set(5.4, 5.9, 0); caisson.castShadow = true; grp.add(caisson, mats);
  for (const c of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), totem); f.position.set(5.4, 7.9, c * 0.18); if (c < 0) f.rotation.y = Math.PI; grp.add(f); }

  return grp;
}
