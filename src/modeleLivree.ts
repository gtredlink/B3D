// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Dessin des livrées de service sur une caisse ordinaire : bandes peintes dans la tôle (elles se froissent avec elle), rampe bleue sur le pavillon. */
import * as THREE from "three";
import type { Caisse } from "./autoCaisse.ts";
import { type Carene, M, N, type Soupe } from "./autoCoque.ts";
import type { Cotes } from "./autoStyles.ts";
import { SERVICES, type Service } from "./livrees.ts";

const NOIR = 0x0b0c0e;

export function peindreService(so: Soupe, carene: Carene, c: Cotes, s: Service) {
  const l = SERVICES[s], v = () => so.v, flanc = (t: number) => so.n[t] === N.FLANC && so.m[t] === M.PEINTURE, dessus = (t: number) => so.n[t] === N.DESSUS && so.m[t] === M.PEINTURE;
  const y = (k: number) => v()[k + 1], z = (k: number) => v()[k + 2], ligne = (k: number) => carene.p.caractere(z(k)), z0 = c.zAv + 0.16, z1 = c.zAr - 0.14;
  /** Bande de flanc entre deux hauteurs comptées depuis la ligne de caractère. */
  const bande = (bas: number, haut: number, coul: number, a = z0, b = z1) => so.inter([(k) => ligne(k) + bas - y(k), (k) => y(k) - ligne(k) - haut, (k) => a - z(k), (k) => z(k) - b], flanc, 0, (t) => { so.m[t] = M.LAQUE; so.c[t] = coul; });
  if (s === "taxi") {
    // Damier sur deux rangs : chaque rang est découpé une seule fois dans la tôle, puis débité en carreaux par des plans droits.
    const n = Math.max(12, Math.round((z1 - z0) / 0.075)), pas = (z1 - z0) / n, rangs = [0xfe0001, 0xfe0002];
    rangs.forEach((r, i) => bande(-0.13 + i * 0.055, -0.075 + i * 0.055, r));
    for (let i = 1; i < n; i++) so.couper((k) => z(k) - z0 - i * pas, (t) => rangs.includes(so.c[t]));
    for (let t = 0; t < so.nt; t++) { const r = rangs.indexOf(so.c[t]); if (r >= 0) { const o = t * 27; so.c[t] = (Math.floor(((z(o) + z(o + 9) + z(o + 18)) / 3 - z0) / pas) + r) % 2 ? l.couleur : l.bande; } }
    return;
  }
  bande(-0.155, -0.02, l.bande); bande(-0.205, -0.165, l.filet);
  // Capot : croix générique pour l'ambulance, chevron plein pour les pompiers.
  const zc = (c.zAv + c.zBaie) / 2 + 0.05, r = Math.min(0.24, (c.zBaie - c.zAv) * 0.28), rect = (dx: number, dz: number) => so.inter([(k) => v()[k] - dx, (k) => Math.abs(v()[k + 7] - zc) - dz], dessus, 0, (t) => { so.c[t] = l.bande; });
  if (s === "ambulance") { rect(r * 0.34, r); rect(r, r * 0.34); }
  else so.inter([(k) => v()[k] * 0.5 - (v()[k + 7] - zc) - 0.02, (k) => v()[k + 7] - zc - v()[k] * 0.5 - 0.13], dessus, 0, (t) => { so.c[t] = l.bande; });
}

/** Rampe de toit : deux feux bleus sur un socle, et la buse de la lance juste au-dessus. */
export function equiperToit(ca: Caisse): NonNullable<Caisse["toitService"]> {
  const z = ca.c.zSommet, p = new THREE.Vector3(), centre = ca.carene.surDessus(z, 0, p).y, demi = Math.min(0.56, ca.carene.demi(z) * 0.62), bord = ca.carene.surDessus(z, demi, p).y;
  const haut = centre + 0.035, bas = Math.min(bord, centre) - 0.01;
  ca.so.geo(new THREE.BoxGeometry(demi * 2, 0.03, 0.22), M.LAQUE, NOIR, new THREE.Matrix4().makeTranslation(0, haut - 0.015, z));
  for (const s of [-1, 1]) ca.so.geo(new THREE.BoxGeometry(0.05, haut - bas, 0.12), M.LAQUE, NOIR, new THREE.Matrix4().makeTranslation(s * (demi - 0.04), (haut + bas) / 2, z));
  return { gyros: [-1, 1].map((s) => ({ x: s * demi * 0.55, y: haut, z, l: demi * 0.8 })), lance: [0, haut + 0.16, z] };
}
