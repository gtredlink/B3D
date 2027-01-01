// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Parc d'un vendeur d'occasion : hangar de tôle, fanions, pancarte peinte à la main, pneus empilés. Repère : celui des concessions. */
import * as THREE from "three";
import { PARCELLE } from "./concessions.ts";
import { Atelier } from "./formes.ts";
import { HANGAR, MATS, type Parc, placesParc, RECUL_MATS } from "./parcs.ts";

const css = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
function pancarte(p: Parc): THREE.CanvasTexture {
  const toile = document.createElement("canvas"), x = toile.getContext("2d")!; toile.width = 512; toile.height = 128;
  x.fillStyle = css(p.couleur); x.fillRect(0, 0, 512, 128); x.strokeStyle = css(p.accent); x.lineWidth = 5; x.strokeRect(8, 8, 496, 112);
  x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = css(p.accent);
  x.font = p.police.replace("%", "52px"); x.fillText(p.nom, 256, 52, 470); x.font = p.police.replace("800", "500").replace("%", "25px"); x.fillText(p.slogan, 256, 97, 460);
  const t = new THREE.CanvasTexture(toile); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function construireParc(p: Parc, hauteurSol: (x: number, z: number) => number): THREE.Group {
  const g = new THREE.Group(), P = PARCELLE[p.genre], { x0, x1, h: H } = P.bati, D = P.bati.demi * HANGAR, moto = p.genre === "moto";
  const s = Math.sin(p.cap), k = Math.cos(p.cap), y = (la: number, lo: number) => hauteurSol(p.x + k * la + s * lo, p.z + s * la - k * lo);
  g.position.set(p.x, y(0, 0), p.z); g.rotation.order = "YXZ";
  g.rotation.set(Math.atan2(y(0, 12) - y(0, -12), 24), -p.cap, Math.atan2(y(P.podium.x, 0) - y(-4, 0), P.podium.x + 4));
  const a = new Atelier(), xm = (x0 + x1) / 2, prof = x1 - x0, haut = H - 2.1, TOLES = [0x9aa19f, 0x8d9693, 0xa3a59d, 0x95806d];
  // Hangar : tôles verticales dépareillées, dont quelques-unes rouillées, et toit à un pan
  a.boite([prof + 0.3, 0.9, D * 2 + 0.3], [xm, -0.38, 0], 0x8b8a84);
  a.boite([prof, haut, D * 2], [xm, haut / 2, 0], 0x8f9692);
  const n = Math.round((D * 2) / 0.8);
  for (let i = 0; i < n; i++) a.boite([0.1, haut - 0.06 - (i % 3) * 0.05, (D * 2) / n - 0.05], [x0 - 0.05, haut / 2, -D + ((i + 0.5) * 2 * D) / n], TOLES[(i * 7 + 3) % (i % 4 ? 3 : 4)]);
  a.boite([prof + 0.7, 0.16, D * 2 + 0.8], [xm, haut + 0.14, 0], 0x7c6a5c, [0, 0, -0.03]);
  // Porte coulissante entrouverte et bureau vitré
  a.boite([0.1, haut * 0.74, 3], [x0 - 0.14, haut * 0.37, -D * 0.35], 0x3a3f44); a.boite([0.12, haut * 0.76, 2.4], [x0 - 0.2, haut * 0.38, -D * 0.35 - 0.9], p.couleur);
  a.boite([0.12, 1.1, 1.8], [x0 - 0.14, 1.65, D * 0.5], 0x9fc0c9); a.boite([0.16, 0.12, 2], [x0 - 0.16, 1.05, D * 0.5], 0xe8e2d0);
  // Pancarte sur deux poteaux au-dessus du toit
  const le = moto ? 6.2 : 7.4, he = le / 4, hp = H - 0.75;
  for (const e of [-1, 1]) a.boite([0.14, hp + he / 2, 0.14], [x0 - 0.02, (hp + he / 2) / 2, e * le * 0.4], 0x5e5146);
  a.boite([0.1, he + 0.12, le + 0.12], [x0 - 0.06, hp, 0], 0x5e5146);
  // Fanions sur un câble tendu entre deux mâts, côté route, hors du passage
  const COULEURS = [0xd8372f, 0xf4d03f, 0x2f7fc1, 0xf4f1ea], [A, B] = MATS.map((e) => e * P.bati.demi), xf = -P.axe + RECUL_MATS, hf = (u: number) => 4.6 - 3 * u * (1 - u);
  for (const z of [A, B]) a.tube([xf, 0, z], [xf, 4.7, z], 0.05, 0xb9bcb8, 0.04, 6);
  for (let i = 0; i < 24; i++) {
    const u = i / 24, w = (i + 1) / 24, z = (t: number) => A + (B - A) * t;
    a.tube([xf, hf(u), z(u)], [xf, hf(w), z(w)], 0.012, 0x4a4d52, 0.012, 4);
    if (i) a.boite([0.02, 0.34, 0.24], [xf, hf(u) - 0.18, z(u)], COULEURS[i % 4], [0, 0, 0.12 * ((i % 3) - 1)]);
  }
  // Pneus empilés et bidon contre le hangar
  for (const [z, m] of [[D * 0.86, 4], [D * 0.7, 2]] as const) for (let i = 0; i < m; i++) a.ajouter(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 14).translate(x0 - 0.55, 0.16 + i * 0.21, z), i % 2 ? 0x22242a : 0x2b2d33);
  a.ajouter(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 14).translate(x0 - 0.5, 0.5, -D * 0.9), 0x4a6a86);
  // Ardoise de prix devant chaque véhicule
  for (const [la, lo] of placesParc(p.genre)) a.boite([0.05, 0.42, 0.62], [la - (moto ? 1.5 : 2.75), 0.32, lo], 0x23302a, [0, 0, 0.2]);
  g.add(a.maillage());
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(le, he), new THREE.MeshBasicMaterial({ map: pancarte(p) }));
  plan.position.set(x0 - 0.13, hp, 0); plan.rotation.y = -Math.PI / 2; g.add(plan);
  return g;
}
