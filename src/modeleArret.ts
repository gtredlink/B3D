// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Arrêts de bus : abri, banc, poteau et plaque de ligne, corbeille, arbre ou massif, quai et zigzag jaune sur la chaussée.
 * Quatre allures d'abri selon l'endroit. Mêmes cotes que les obstacles de `lignesBus.ts`. Trois ou quatre maillages par arrêt, construits à l'approche.
 */
import * as THREE from "three";
import type { Carte } from "./carte/types.ts";
import type { Fond } from "./fondLieux.ts";
import { ABRI, ARBRE, CORBEILLE, POTEAU, QUAI, type Quai } from "./lignesBus.ts";
import { Chantier, MAT, MAT_SOL, MAT_VITRE, textureEnseignes } from "./modeleFonds.ts";

const METAL = 0x3a4350, GRIS = 0xaab0b6, BOIS = 0x9a6b3f, SOMBRE = 0x23272f, BLANC = 0xf3f1ea, JAUNE = 0xf2c230, VITRE = 0x9fc3cf, PIERRE = 0xcfc3a8, TUILE = 0xa9553b, HAIE = 0x4b7f3d;
/** Ce que la plaque annonce : numéros et couleurs des lignes qui s'arrêtent là. */
export interface Desserte { quai: Quai; lignes: { numero: string; teinte: number }[] }
type Style = "verre" | "bois" | "pierre" | "acier";
export function styleAbri(q: Quai): Style {
  if (q.urbain) return q.variante % 2 ? "acier" : "verre";
  if (q.biome === "foret" || q.biome === "montagne" || q.biome === "neige") return "bois";
  return (["pierre", "bois", "acier", "pierre"] as const)[q.variante];
}

export function construireArret({ quai: q, lignes }: Desserte, carte: Carte): THREE.Group {
  const k = new Chantier({ l: q, x0: 0, z0: 0, m: -1 } as unknown as Fond, carte), teinte = lignes[0]?.teinte ?? 0x2f7de0, style = styleAbri(q), { u: ua, w: wa, du, dw } = ABRI;
  const g = new THREE.Group(); g.position.set(q.x, k.y0, q.z); g.rotation.y = -q.cap;
  // --- Au sol : quai, bande de guidage, zigzag jaune où le bus se range
  if (!q.urbain) { const sable = q.biome === "cote" || q.biome === "canyon"; k.nappe([0.02, 2.75, -QUAI.avant, QUAI.arriere], sable ? 0xd9c79c : 0xb9b6ac, 0.05, 2.5); k.nappe([2.75, 2.9, -QUAI.avant, QUAI.arriere], 0x8f8a80, 0.07, 2.5); }
  k.peint(0.28, 0.5, -QUAI.arriere + 0.3, QUAI.avant - 0.3, BLANC, q.urbain ? 0.02 : 0.065);
  // Le revêtement est dessiné quelques centimètres au-dessus du sol physique : la peinture passe par-dessus.
  const pos: number[] = [], bande = (u0: number, w0: number, u1: number, w1: number, e = 0.07) => {
    const L = Math.hypot(u1 - u0, w1 - w0), nu = ((w1 - w0) / L) * e, nw = (-(u1 - u0) / L) * e, n = Math.max(1, Math.ceil(L / 2.5)), P = (u: number, w: number) => [u, k.sol(u, w) + 0.05, -w];
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, ua = u0 + (u1 - u0) * a, wa = w0 + (w1 - w0) * a, ub = u0 + (u1 - u0) * b, wb = w0 + (w1 - w0) * b, A = P(ua - nu, wa - nw), B = P(ua + nu, wa + nw), C = P(ub + nu, wb + nw), D = P(ub - nu, wb - nw); pos.push(...A, ...B, ...C, ...A, ...C, ...D); }
  };
  const DEB = -QUAI.arriere, FIN = 1.4, N0 = 6, pasZ = (FIN - DEB) / N0; bande(-0.2, DEB, -0.2, FIN); bande(-2.7, DEB, -2.7, FIN); bande(-2.7, DEB, -0.2, DEB); bande(-2.7, FIN, -0.2, FIN); for (let i = 0; i < N0; i++) bande(i % 2 ? -0.6 : -2.3, DEB + i * pasZ, i % 2 ? -2.3 : -0.6, DEB + (i + 1) * pasZ);
  const z = new THREE.BufferGeometry(); z.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); z.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); k.s.ajouter(z, JAUNE);
  // --- Abri, ouvert vers la route
  k.au(ua, wa); const fond = ua + du - 0.06, avant = ua - du + 0.06, cotes = [wa - dw + 0.06, wa + dw - 0.06];
  if (style === "bois" || style === "pierre") {
    const mur = style === "bois" ? BOIS : PIERRE;
    k.b([0.12, 2.15, 2 * dw], fond, 1.07, wa, mur); for (const w of cotes) { k.b([2 * du - 0.15, 1.05, 0.12], ua + 0.06, 0.52, w, mur); k.t([avant, 0, w], [avant, 2.2, w], 0.055, style === "bois" ? 0x7d5532 : BOIS); }
    if (style === "bois") for (let i = 0; i < 6; i++) k.b([0.02, 2.1, 0.03], fond - 0.07, 1.05, wa - dw + 0.35 + i * 0.56, 0x7d5532);
    // Toit à deux pentes, débordant côté route.
    const h = 0.5, P = 2 * du + 0.5, a = Math.atan2(h, P / 2), L = Math.hypot(h, P / 2) + 0.05; for (const s of [-1, 1]) k.b([L, 0.07, 2 * dw + 0.5], ua + (s * P) / 4, 2.2 + h / 2, wa, style === "bois" ? 0x5b4a3a : TUILE, [0, 0, -s * a]);
    for (const w of cotes) k.b([P - 0.35, 0.22, 0.08], ua, 2.26, w, mur);
  } else {
    const t = style === "acier" ? teinte : METAL; for (const w of cotes) for (const u of [avant, fond]) k.t([u, 0, w], [u, 2.32, w], 0.035, t);
    k.b([2 * du + 0.22, 0.09, 2 * dw + 0.3], ua - 0.04, 2.38, wa, t); k.b([0.05, 0.2, 2 * dw + 0.3], ua - du - 0.13, 2.36, wa, teinte);
    k.vitre("a", fond, wa, 0.45, 2 * dw - 0.2, 1.7, VITRE, 0.03, -1); k.vitre("r", fond, wa, 0.45, 2 * dw - 0.2, 1.7, VITRE, 0.03, -1); for (const y of [0.42, 2.17]) k.b([0.05, 0.05, 2 * dw - 0.1], fond, y, wa, t);
    for (const w of cotes) { k.vitre("g", w, ua + 0.02, 0.45, 0.72, 1.7, VITRE, 0.02, -1); k.vitre("d", w, ua + 0.02, 0.45, 0.72, 1.7, VITRE, 0.02, -1); }
    // Affiche rétroéclairée sur le pignon arrière.
    k.b([0.8, 1.5, 0.08], ua, 1.2, cotes[0], SOMBRE); k.vitre("d", cotes[0], ua + 0.02, 0.55, 0.72, 1.3, [0xf3d9a4, 0xbfe0d2, 0xf2b8a0, 0xc9d6f2][q.variante], 0.06, -1);
  }
  // Banc et plan de ligne.
  for (const w of [-0.95, 0.95]) k.b([0.3, 0.42, 0.06], ua + 0.22, 0.21, wa + 0.3 + w * 0.85, METAL); k.b([0.36, 0.05, 2.1], ua + 0.22, 0.45, wa + 0.3, BOIS); if (style === "bois" || style === "pierre") k.plaque("a", fond - 0.06, wa - 0.6, 1.05, 0.7, 0.8, BLANC); for (let i = 0; i < 4 && (style === "bois" || style === "pierre"); i++) k.plaque("a", fond - 0.06, wa - 0.6, 1.72 - i * 0.16, 0.5, 0.04, i ? 0x8b929a : teinte, 0.045);
  k.enseigne("a", ua - du - (style === "verre" || style === "acier" ? 0.1 : 0.2), wa, style === "verre" || style === "acier" ? 2.44 : 2.02, 2.5, 0.27, q.nom, 0x1f2a37, 0xffffff, undefined, 0.06);
  // --- Poteau : plaque des deux côtés, numéros des lignes, horaires
  k.au(POTEAU.u, POTEAU.w); k.t([POTEAU.u, 0, POTEAU.w], [POTEAU.u, 2.85, POTEAU.w], 0.04, METAL); k.b([0.5, 0.5, 0.05], POTEAU.u, 2.62, POTEAU.w, teinte);
  for (const f of ["g", "d"] as const) { k.enseigne(f, POTEAU.w, POTEAU.u, 2.38, 0.48, 0.48, "BUS", teinte, 0xffffff, undefined, 0.07); lignes.slice(0, 3).forEach((l, i) => k.enseigne(f, POTEAU.w, POTEAU.u, 2.04 - i * 0.3, 0.42, 0.24, l.numero, l.teinte, l.teinte === 0xf2b632 ? 0x1b1d21 : 0xffffff, undefined, 0.07)); }
  k.b([0.34, 0.5, 0.06], POTEAU.u, 1.12, POTEAU.w, SOMBRE); for (const f of ["g", "d"] as const) k.plaque(f, POTEAU.w, POTEAU.u, 0.9, 0.29, 0.44, BLANC, 0.036);
  // Corbeille.
  k.au(CORBEILLE.u, CORBEILLE.w); k.t([CORBEILLE.u, 0.12, CORBEILLE.w], [CORBEILLE.u, 0.85, CORBEILLE.w], 0.2, style === "bois" ? BOIS : 0x3f6b4a, 0.24, 10); k.t([CORBEILLE.u, 0.85, CORBEILLE.w], [CORBEILLE.u, 0.9, CORBEILLE.w], 0.25, GRIS, 0.25, 10); k.t([CORBEILLE.u, 0, CORBEILLE.w], [CORBEILLE.u, 0.14, CORBEILLE.w], 0.05, METAL);
  // --- Verdure de campagne : un arbre du pays et un massif fleuri derrière l'abri
  if (!q.urbain) {
    const { u, w } = ARBRE; k.au(u, w);
    if (style === "bois") { k.t([u, 0, w], [u, 0.9, w], 0.13, 0x6b4a2e); for (let i = 0; i < 3; i++) k.cone(1.15 - i * 0.28, 1.6, u, 0.7 + i * 0.95, w, [0x2f5d38, 0x376b40, 0x417a49][i], 8, i); }
    else if (q.biome === "cote") { k.t([u, 0, w], [u + 0.2, 3.1, w], 0.13, 0x8a6a48, 0.09); for (let i = 0; i < 3; i++) k.boule(0.85, u + 0.2 + Math.cos(i * 2.1) * 0.6, 3.35, w + Math.sin(i * 2.1) * 0.6, i % 2 ? 0x4f8a4a : 0x457d43, [1, 0.42, 1]); }
    else { k.t([u, 0, w], [u, 1.9, w], 0.11, 0x6b4a2e, 0.08); k.boule(0.95, u, 2.6, w, 0x5a9447, [1, 1.1, 1]); k.boule(0.65, u + 0.25, 3.3, w - 0.25, 0x6aa653); }
    for (let i = 0; i < 6; i++) { const wb = -8.4 + i * 1.25, ub = 3.35 + (i % 2) * 0.18; k.au(ub, wb); k.boule(0.36 + (i % 3) * 0.06, ub, 0.24, wb, i % 2 ? HAIE : 0x5a9447, [1, 0.8, 1.2]); if (i % 2) for (let j = 0; j < 3; j++) k.boule(0.07, ub - 0.22 + j * 0.16, 0.52, wb - 0.2 + j * 0.2, [0xe8537a, 0xf2c230, 0xf3f1ea][(i + j) % 3], [1, 1, 1], 0); }
  } else if (q.variante < 2) { const u = 2.15, w = 2.5; k.au(u, w); k.b([0.5, 0.42, 1.0], u, 0.21, w, 0x8a8378); for (let i = 0; i < 3; i++) { k.boule(0.22, u, 0.5, w - 0.3 + i * 0.3, HAIE); k.boule(0.07, u - 0.08, 0.7, w - 0.3 + i * 0.3, [0xe8537a, 0xf2c230, 0xf3f1ea][i], [1, 1, 1], 0); } }
  const poser = (geo: THREE.BufferGeometry | null, mat: THREE.Material, ombre: boolean) => { if (!geo) return; const m = new THREE.Mesh(geo, mat); m.castShadow = ombre; m.receiveShadow = true; g.add(m); };
  poser(k.s.geometrie(), MAT_SOL, false); poser(k.a.geometrie(), MAT, true); if (k.verre) poser(k.v.geometrie(), MAT_VITRE, false);
  const uv: number[] = [], N = k.panneaux.length; k.panneaux.forEach((_, i) => { const v0 = 1 - (i + 0.98) / N, v1 = 1 - (i + 0.02) / N; uv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1); });
  const e = new THREE.BufferGeometry(); e.setAttribute("position", new THREE.Float32BufferAttribute(k.posPan.flat(), 3)); e.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.add(new THREE.Mesh(e, new THREE.MeshBasicMaterial({ map: textureEnseignes(k.panneaux), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })));
  return g;
}

const VUE = 380, OUBLI = 460;
/** Arrêts d'un monde : un par image au plus, le plus proche d'abord ; libérés au loin. */
export class DecorArrets {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly racine = new THREE.Group(); private faits = new Map<Desserte, THREE.Group>(); private carte: Carte | null = null; private l: readonly Desserte[] = [];
  installer(carte: Carte | null, l: readonly Desserte[]) { for (const d of [...this.faits.keys()]) this.liberer(d); this.carte = carte; this.l = l; }
  suivre(x: number, z: number) {
    if (!this.carte) return; let proche: Desserte | null = null, dp = VUE;
    for (const d of this.l) { const e = Math.hypot(d.quai.x - x, d.quai.z - z); if (this.faits.has(d)) { if (e > OUBLI) this.liberer(d); } else if (e < dp) { dp = e; proche = d; } }
    if (proche) { const g = construireArret(proche, this.carte); this.faits.set(proche, g); this.racine.add(g); }
  }
  private liberer(d: Desserte) { const g = this.faits.get(d)!; this.faits.delete(d); this.racine.remove(g); g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); const t = m.material as THREE.MeshBasicMaterial; if (t.map) { t.map.dispose(); t.dispose(); } }); }
}
