// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Bâtiment des concessions (verre, enseigne, parking, podium) et suivi à l'approche : rien n'existe au loin, un seul objet construit par image. */
import * as THREE from "three";
import { deuxFaces } from "./variantes.ts";
import { type Concession, exposes, HAIE, PARCELLE } from "./concessions.ts";
import { type Etapes, finir, libre, mener } from "./cadence.ts";
import { AtelierEtale, toon, enseigne } from "./formes.ts";
import { creerMotoExposition } from "./modeleMotoUsager.ts";
import { construireParc } from "./modeleParc.ts";
import { creerExposition } from "./modeleVoiture.ts";
import { annoncesDe, type Parc, placesParc } from "./parcs.ts";
import { prixVehicule } from "./valeur.ts";
import { dessinerLogo } from "./logos.ts";
import { prete } from "./usine.ts";
import { MOTOS } from "./motos.ts";
import { VOITURES, VOITURES_EN_VENTE } from "./voitures.ts";

/** Distances (m) : bâtiment construit puis libéré, modèles exposés construits puis libérés. */
export const PORTEES = { bati: 700, oubli: 900, expo: 170, rangement: 260 } as const;
const VITRE = deuxFaces(new THREE.MeshStandardMaterial({ color: 0xa9cbd6, transparent: true, opacity: 0.2, roughness: 0.06, metalness: 0.5, depthWrite: false, side: THREE.DoubleSide }));
/** Intérieur : la nuit, le hall reste éclairé. */
const HALL = toon({ vertexColors: true, emissive: 0xfff0d6, emissiveIntensity: 0.05 });
const css = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const melanger = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

/** Une image par concession : bandeau de façade en haut (4:1), totem en bas à gauche (carré), affiche du parking à droite. */
function textureConcession(c: Concession): THREE.CanvasTexture {
  const toile = document.createElement("canvas"), x = toile.getContext("2d")!; toile.width = 512; toile.height = 256;
  const ecrire = (t: string, cx: number, cy: number, taille: number, max: number, coul: string) => {
    let k = taille; x.font = c.police.replace("%", `${k}px`);
    const l = x.measureText(t).width; if (l > max) { k = Math.floor((k * max) / l); x.font = c.police.replace("%", `${k}px`); }
    x.fillStyle = coul; x.fillText(t, cx, cy, max);
  };
  const fond = css(c.couleur), clair = css(c.accent), marque = c.marques.length === 1 ? c.marques[0] : c.nom, genre = c.genre === "moto" ? "MOTOS" : "AUTOMOBILES";
  x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = fond; x.fillRect(0, 0, 512, 128);
  const seule = c.marques.length === 1 && dessinerLogo(x, marque, 14, 14, 100, clair); ecrire(marque, seule ? 312 : 256, 66, 84, seule ? 370 : 470, clair);
  x.fillStyle = fond; x.fillRect(0, 128, 128, 128); x.fillStyle = clair; x.fillRect(0, 236, 128, 20);
  const mots = marque.length > 11 && marque.includes(" ") ? [marque.slice(0, marque.lastIndexOf(" ")), marque.slice(marque.lastIndexOf(" ") + 1)] : [marque];
  if (seule) { dessinerLogo(x, marque, 30, 132, 68, clair); ecrire(marque, 64, 212, 26, 118, clair); }
  else {
    mots.forEach((m, i) => ecrire(m, 64, 160 + (i - (mots.length - 1) / 2) * 26, 30, 116, clair));
    const l = c.marques.slice(0, 6), t = Math.min(28, 112 / l.length - 3); l.forEach((m, i) => dessinerLogo(x, m, 64 + (i - (l.length - 1) / 2) * (t + 4) - t / 2, 189, t, clair));
  } ecrire(genre, 64, seule ? 228 : 230, seule ? 10 : 12, 112, clair);
  x.fillStyle = "#f3f5f7"; x.fillRect(128, 128, 384, 128); x.fillStyle = fond; x.fillRect(128, 128, 384, 10);
  // Multimarque : l'emblème de chaque marque vendue ; sinon l'emblème et le genre.
  const n = Math.min(c.marques.length, 8);
  if (n > 1) { const pas = Math.min(88, 364 / n), t = Math.min(66, pas - 6); c.marques.slice(0, n).forEach((m, i) => { const cx = 320 + (i - (n - 1) / 2) * pas; dessinerLogo(x, m, cx - t / 2, 186 - t / 2, t); ecrire(m, cx, 238, 15, pas - 4, fond); }); }
  else { dessinerLogo(x, marque, 146, 152, 88); ecrire(genre, 372, 197, 36, 250, fond); }
  const t = new THREE.CanvasTexture(toile); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Rectangles texturés réunis en une géométrie. `u` : zone de l'image [x0, y0, x1, y1] en parts, origine en haut. */
function panneaux(l: { p: [number, number, number]; t: [number, number]; ry: number; u: [number, number, number, number] }[]) {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [];
  for (const { p, t, ry, u } of l) {
    const c = Math.cos(ry), s = Math.sin(ry), P = (a: number, b: number) => [p[0] + a * t[0] * 0.5 * c, p[1] + b * t[1] * 0.5, p[2] - a * t[0] * 0.5 * s], U = (a: number, b: number) => [a < 0 ? u[0] : u[2], 1 - (b < 0 ? u[3] : u[1])];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(...P(a, b)); uv.push(...U(a, b)); nor.push(s, 0, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Repère du groupe : x vers le fond de la parcelle, z vers l'arrière du cap, origine au milieu du parking. */
export const construireConcession = (c: Concession, hauteurSol: (x: number, z: number) => number): THREE.Group => finir(etapesConcession(c, hauteurSol));
function* etapesConcession(c: Concession, hauteurSol: (x: number, z: number) => number): Etapes<THREE.Group> {
  const g = new THREE.Group(), P = PARCELLE[c.genre], { x0, x1, demi: D, h: H } = P.bati, moto = c.genre === "moto", rive = -P.axe, clair = c.accent, fonce = c.couleur;
  // Posée sur sa parcelle : elle en suit la pente, comme les garages.
  const s = Math.sin(c.cap), k = Math.cos(c.cap), y = (la: number, lo: number) => hauteurSol(c.x + k * la + s * lo, c.z + s * la - k * lo);
  g.position.set(c.x, y(0, 0), c.z); g.rotation.order = "YXZ";
  g.rotation.set(Math.atan2(y(0, 12) - y(0, -12), 24), -c.cap, Math.atan2(y(P.podium.x, 0) - y(-4, 0), P.podium.x + 4));

  const a = new AtelierEtale(), blanc = 0xe9ecee, gris = 0x8b939b, mur = melanger(0xe4e6e6, fonce, 0.12), prof = x1 - x0, xm = (x0 + x1) / 2;
  // ----- Sol : soubassement, trottoir de vitrine, places peintes, aire d'arrêt -----
  a.boite([prof + 0.6, 1, D * 2 + 0.6], [xm, -0.38, 0], gris);
  a.boite([1.5, 0.16, D * 2 + 0.6], [x0 - 0.9, 0.04, 0], 0xc4c9cc);
  const pas = moto ? 1.6 : 2.9, lp = moto ? 2.4 : 4.8, nb = Math.floor((D * 2 - 1) / pas);
  for (let i = 0; i <= nb; i++) a.boite([lp, 0.02, 0.11], [x0 - 1.9 - lp / 2, 0.06, (i - nb / 2) * pas], blanc);
  const zp = moto ? 5 : 8;
  for (const z of [-zp, zp]) a.boite([3.4, 0.02, 0.14], [-1.4, 0.06, z], clair);
  for (const x of [-3.1, 0.3]) a.boite([0.14, 0.02, zp * 2], [x, 0.06, 0], clair);
  yield;
  // ----- Haie basse, drapeaux et totem côté route ; deux accès, un à chaque bout -----
  const xh = rive + HAIE.recul, dh = HAIE.demi[c.genre];
  a.boite([1.3, 0.24, dh * 2 + 0.7], [xh, 0.08, 0], 0xb9bcb8);
  for (let i = 0; i < 6; i++) { const l = (dh * 2) / 6; a.galet([0.9, 0.62 + (i % 2) * 0.08, l - 0.12], [xh, 0.46, -dh + l * (i + 0.5)], i % 2 ? 0x4d7a3e : 0x557f43, [0, 0, 0], 0.12); }
  for (const z of [-dh * 0.2, dh * 0.22, dh * 0.64]) { a.tube([xh, 0.2, z], [xh, 6.2, z], 0.055, 0xd5d9dc, 0.035, 6); a.boite([0.03, 2.9, 0.85], [xh, 4.6, z + 0.47], z > dh * 0.4 ? clair : fonce); a.boite([0.04, 0.5, 0.85], [xh, 3.35, z + 0.47], z > dh * 0.4 ? fonce : clair); }
  const zt = -dh * 0.72;
  a.boite([0.42, 5.6, 1.9], [xh, 2.8, zt], fonce); a.boite([0.5, 0.35, 2.05], [xh, 5.75, zt], clair);
  yield;
  // ----- Volume : mur du fond, pignons, poteaux fins, toit propre à la marque -----
  a.boite([0.3, H, D * 2], [x1 - 0.15, H / 2, 0], mur);
  for (const e of [-1, 1]) { a.boite([prof * 0.42, H, 0.3], [x1 - prof * 0.21, H / 2, e * (D - 0.15)], mur); a.boite([0.22, H, 0.22], [x0 + 0.11, H / 2, e * (D - 0.11)], fonce); }
  const travees = moto ? 4 : 6; for (let i = 1; i < travees; i++) a.boite([0.12, H - 0.9, 0.12], [x0 + 0.1, (H - 0.9) / 2, -D + (i * 2 * D) / travees], 0x49515a);
  a.boite([0.1, 0.1, D * 2], [x0 + 0.1, 2.9, 0], 0x49515a);
  const bandeau = H - 0.05;
  if (c.style === "boite") {
    a.boite([prof + 1, 0.45, D * 2 + 1], [xm - 0.2, H + 0.2, 0], fonce); a.boite([prof + 1.06, 0.1, D * 2 + 1.06], [xm - 0.2, H - 0.02, 0], clair);
    a.boite([3, 0.9, 4], [x1 - 2.4, H + 0.8, D * 0.45], gris);
  } else if (c.style === "aile") {
    a.boite([prof + 3.4, 0.36, D * 2 + 1.6], [xm - 1.1, H + 0.75, 0], fonce, [0, 0, -0.14]); a.boite([0.16, 0.42, D * 2 + 1.7], [x0 - 2.75, H + 1.32, 0], clair, [0, 0, -0.14]);
    for (const e of [-1, 1]) a.tube([x0 - 1.7, 0.1, e * (D - 1)], [x0 - 2.1, H + 1.15, e * (D - 1)], 0.11, clair, 0.11, 6);
    a.boite([0.16, 1.1, D * 2], [x0 + 0.1, H + 0.5, 0], 0x5d7480);
  } else if (c.style === "portique") {
    a.boite([prof + 0.6, 0.4, D * 2 + 0.4], [xm, H + 0.18, 0], gris);
    for (const e of [-1, 1]) a.boite([1.5, H + 1.7, 0.8], [x0 - 0.4, (H + 1.7) / 2, e * (D + 0.1)], fonce);
    a.boite([1.5, 1.25, D * 2 + 1], [x0 - 0.4, H + 1.05, 0], fonce); a.boite([1.56, 0.14, D * 2 + 1.06], [x0 - 0.4, H + 0.42, 0], clair);
  } else {
    a.boite([prof + 0.5, 0.35, D * 2 + 0.5], [xm, H + 0.12, 0], fonce);
    const n = moto ? 3 : 4, l = (D * 2) / n;
    for (let i = 0; i < n; i++) { const z = -D + l * (i + 0.5); a.boite([prof - 0.4, 0.2, l * 1.04], [xm, H + 0.95, z], melanger(fonce, 0x9aa3aa, 0.35), [-0.32, 0, 0]); a.boite([prof - 0.6, 1.25, 0.12], [xm, H + 0.85, z + l * 0.46], 0x7fa3b0); }
    a.boite([0.14, 0.12, D * 2 + 0.6], [x0 - 0.22, H - 0.12, 0], clair);
  }
  // Podium extérieur
  const o = P.podium; a.ajouter(new THREE.CylinderGeometry(o.r, o.r + 0.12, 0.3, 28).translate(o.x, 0.15, o.z), fonce); a.ajouter(new THREE.CylinderGeometry(o.r - 0.12, o.r - 0.12, 0.06, 28).translate(o.x, 0.31, o.z), blanc);
  yield; g.add(yield* a.monter()); yield;

  // ----- Hall éclairé : sol clair, mur d'accent, comptoir, salon, rampes lumineuses -----
  const b = new AtelierEtale();
  b.boite([prof - 0.4, 0.06, D * 2 - 0.4], [xm, 0.15, 0], 0xd9dcdd); b.boite([prof - 0.4, 0.06, D * 2 - 0.4], [xm, H - 0.1, 0], 0xf1f2f0);
  b.boite([0.08, H - 0.4, D * 2 - 0.6], [x1 - 0.36, H / 2, 0], 0xdfe3e4); b.boite([0.1, H - 0.4, D * 0.7], [x1 - 0.42, H / 2, 0], fonce);
  b.boite([0.8, 1.05, 3], [x1 - 1.6, 0.68, D * 0.22], blanc); b.boite([0.9, 0.08, 3.1], [x1 - 1.6, 1.22, D * 0.22], clair);
  for (const z of [-D * 0.5, -D * 0.38]) { b.galet([0.8, 0.45, 0.8], [x1 - 1.5, 0.4, z], clair, [0, 0, 0], 0.1); b.galet([0.2, 0.8, 0.8], [x1 - 1.1, 0.6, z], clair, [0, 0, 0], 0.08); }
  for (const x of [x0 + 1.8, x0 + prof * 0.55]) b.boite([0.18, 0.06, D * 1.8], [x, H - 0.16, 0], 0xffffff);
  const hall = new THREE.Mesh(yield* b.fondre(), HALL); hall.receiveShadow = true; g.add(hall);

  // ----- Verre : façade et retours -----
  const v = new AtelierEtale();
  v.boite([0.05, H - 0.25, D * 2 - 0.3], [x0 + 0.05, H / 2, 0], 0xffffff);
  for (const e of [-1, 1]) v.boite([prof * 0.58 - 0.2, H - 0.25, 0.05], [x0 + prof * 0.29, H / 2, e * (D - 0.08)], 0xffffff);
  const verre = new THREE.Mesh(yield* v.fondre(), VITRE); verre.renderOrder = 3; g.add(verre);

  yield;
  // ----- Enseignes -----
  const F = -Math.PI / 2, haut = c.style === "aile" ? H - 0.65 : c.style === "portique" ? H + 1.05 : H - 0.75, xf = c.style === "portique" ? x0 - 1.18 : x0 - 0.1, le = moto ? 6.4 : 9;
  const he = c.style === "portique" ? 1.05 : 1.3;
  g.add(new THREE.Mesh(panneaux([
    { p: [xf, haut, 0], t: [he * 4, he], ry: F, u: [0, 0, 1, 0.5] },
    { p: [x1 - 0.5, bandeau * 0.62, 0], t: [le * 0.6, le * 0.15], ry: F, u: [0, 0, 1, 0.5] },
    { p: [xh - 0.23, 4.1, zt], t: [1.86, 1.86], ry: F, u: [0, 0.5, 0.25, 1] }, { p: [xh + 0.23, 4.1, zt], t: [1.86, 1.86], ry: -F, u: [0, 0.5, 0.25, 1] },
    { p: [xh, 4.1, zt - 0.96], t: [0.4, 1.86], ry: Math.PI, u: [0.02, 0.92, 0.04, 0.99] },
    { p: [x1 + 0.02, H * 0.62, 0], t: [he * 4, he], ry: -F, u: [0, 0, 1, 0.5] },
    ...[-1, 1].map((e) => ({ p: [x1 - prof * 0.21, H * 0.62, e * (D + 0.02)] as [number, number, number], t: [prof * 0.4, prof * 0.133] as [number, number], ry: e > 0 ? 0 : Math.PI, u: [0.25, 0.5, 1, 1] as [number, number, number, number] })),
  ]), enseigne(textureConcession(c))));
  return g;
}

/** Places des modèles : derrière la vitrine, puis le podium. [x, z, hauteur, angle]. */
export function placesExposition(genre: Concession["genre"], n: number): [number, number, number, number][] {
  const { bati: B, podium: o } = PARCELLE[genre], dedans = Math.max(0, n - 1), x = B.x0 + (genre === "moto" ? 2.3 : 3.6);
  return [...Array.from({ length: dedans }, (_, i): [number, number, number, number] => [x, (i - (dedans - 1) / 2) * (B.demi * 0.62), 0.18, 0.95]), [o.x, o.z, 0.34, 1.15]];
}

interface Vue { travail?: Etapes<THREE.Group>; c: Concession; bati: THREE.Group | null; expo: { racine: THREE.Group; liberer: () => void }[]; attendus: { genre: Concession["genre"]; id: string }[] }
const estParc = (c: Concession): c is Parc => "slogan" in c;
/** Construit et libère les concessions selon la distance du joueur. */
export class SuiviConcessions {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private vues: Vue[]; private attente = 0; private hote: THREE.Group; private sol: (x: number, z: number) => number;
  constructor(hote: THREE.Group, l: readonly Concession[], sol: (x: number, z: number) => number) {
    this.hote = hote; this.sol = sol;
    this.vues = l.map((c) => ({ c, bati: null, expo: [], attendus: estParc(c) ? annoncesDe(c, c.genre === "moto" ? MOTOS : VOITURES_EN_VENTE, prixVehicule, Date.now()).map((a) => ({ genre: c.genre, id: a.id })) : (c.genre === "moto" ? exposes(c, MOTOS) : exposes(c, VOITURES_EN_VENTE)).map((f) => ({ genre: c.genre, id: f.id })) }));
  }
  /** Un bâtiment à la fois, par étapes ; les modèles exposés espacés de quelques images. */
  suivre(x: number, z: number) {
    if (this.attente > 0) this.attente--;
    let proche: Vue | null = null, d0 = Infinity;
    // Dans une zone de cinq enseignes, seules les trois plus proches gardent leurs modèles : assez pour ce qu'on voit, supportable au téléphone.
    const rangs = this.vues.map((v) => Math.hypot(v.c.x - x, v.c.z - z)).sort((a, b) => a - b), ici = Math.min(PORTEES.expo, rangs[1] ?? Infinity), loin = Math.min(PORTEES.rangement, rangs[3] ?? Infinity);
    for (const v of this.vues) {
      const d = Math.hypot(v.c.x - x, v.c.z - z);
      if (v.bati && d > PORTEES.oubli) this.demolir(v);
      else if (v.expo.length && d >= loin) this.ranger(v);
      if (d < d0 && (d < PORTEES.bati && !v.bati || d <= ici && v.expo.length < v.attendus.length)) { proche = v; d0 = d; }
    }
    if (!proche || (proche.bati && this.attente > 0)) return;
    if (!proche.bati) {
      // Un parc d'occasion est petit : il se construit d'un bloc.
      if (estParc(proche.c)) { this.hote.add((proche.bati = construireParc(proche.c, this.sol))); return; }
      const r = mener((proche.travail ??= etapesConcession(proche.c, this.sol))); if (r) { this.hote.add((proche.bati = r.fini)); proche.travail = undefined; } return;
    }
    const i = proche.expo.length, { genre, id } = proche.attendus[i]; if (!prete({ genre: genre === "moto" ? "motoExpo" : "expo", id }, d0 + i) || !libre()) return;
    const m = genre === "moto" ? creerMotoExposition(MOTOS.find((f) => f.id === id)!) : creerExposition(VOITURES.find((f) => f.id === id)!);
    const parc = estParc(proche.c) ? placesParc(genre)[i] : null, [px, pz, py, angle] = parc ? [parc[0], parc[1], 0.05, Math.PI / 2] : placesExposition(genre, proche.attendus.length)[i];
    m.racine.position.set(px, py, pz); m.racine.rotation.y = angle; if (py < 0.3) m.racine.traverse((o) => { o.castShadow = false; }); proche.bati.add(m.racine); proche.expo.push(m); this.attente = 12;
  }
  nuit(n: number) { HALL.emissiveIntensity = 0.05 + n * 0.5; }
  private ranger(v: Vue) { for (const m of v.expo) { m.racine.removeFromParent(); m.liberer(); } v.expo = []; }
  private demolir(v: Vue) {
    this.ranger(v); if (!v.bati) return;
    v.bati.removeFromParent();
    v.bati.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; o.geometry.dispose(); const m = o.material as THREE.MeshBasicMaterial; if (m.map) { m.map.dispose(); m.dispose(); } });
    v.bati = null;
  }
  vider() { for (const v of this.vues) this.demolir(v); }
}
