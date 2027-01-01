// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Bornes de recharge : places peintes, bornes, auvent et totem des grands sites. Quelques centaines de triangles par site. */
import * as THREE from "three";
import { type Etapes, finir } from "./cadence.ts";
import { jourCourant } from "./carburants.ts";
import { AtelierEtale, enseigne, toon } from "./formes.ts";
import { abritee, type Borne, coteSuivant, dessinerEclair, devantPlace, ECLAIR, enPanne, LARGEUR_PLACE, NEZ, piliersDe, RESEAUX, tarif, totemDe } from "./recharge.ts";

const MATIERE_SOL = toon({ vertexColors: true, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
type Sol = (x: number, z: number) => number;
const cssDe = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
/** Totem : éclair, nom du réseau, puissance et prix. */
function textureTotem(b: Borne): THREE.CanvasTexture {
  const R = RESEAUX[b.reseau], t = document.createElement("canvas"); t.width = 128; t.height = 256; const c = t.getContext("2d")!;
  c.fillStyle = "#161b26"; c.fillRect(0, 0, 128, 256); c.fillStyle = cssDe(R.couleur); c.fillRect(0, 0, 128, 104); c.fillStyle = "#fff"; dessinerEclair(c, 64, 44, 5);
  c.textAlign = "center"; const [un, deux] = [R.nom.split(" ")[0], R.nom.split(" ")[1]]; c.font = `800 ${un.length > 7 ? 19 : 22}px system-ui, sans-serif`; c.fillText(deux ? un : R.nom, 64, 98);
  if (deux) { c.font = "700 20px system-ui, sans-serif"; c.fillText(deux, 64, 128); }
  c.fillStyle = "#8fe3b0"; c.font = "800 29px system-ui, sans-serif"; c.fillText(`${String(b.kW).replace(".", ",")} kW`, 64, 178); c.fillStyle = "#fff"; c.font = "700 26px system-ui, sans-serif"; c.fillText(`${tarif(b).toFixed(2).replace(".", ",")} €`, 64, 220); c.font = "600 15px system-ui, sans-serif"; c.fillText("le kWh", 64, 240);
  const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x;
}
let affiche: THREE.MeshBasicMaterial | null = null;
/** Affichette posée sur l'écran d'une place hors service. */
function afficheHS(): THREE.MeshBasicMaterial {
  if (affiche) return affiche; if (typeof document === "undefined") return (affiche = new THREE.MeshBasicMaterial({ color: 0xc8321f }));
  const t = document.createElement("canvas"); t.width = 128; t.height = 128; const c = t.getContext("2d")!; c.fillStyle = "#c8321f"; c.fillRect(0, 0, 128, 128); c.fillStyle = "#fff"; c.textAlign = "center"; c.font = "800 34px system-ui, sans-serif"; c.fillText("HORS", 64, 56); c.font = "800 28px system-ui, sans-serif"; c.fillText("SERVICE", 64, 94);
  const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; return (affiche = new THREE.MeshBasicMaterial({ map: x }));
}
const affiches = new Map<string, { b: Borne; l: THREE.Mesh[] }>(), FORME_AFFICHE = new THREE.PlaneGeometry(0.42, 0.42);
/** Au changement de jour : les places réparées et les nouvelles pannes. */
export function actualiserPannes() { for (const { b, l } of affiches.values()) l.forEach((m, i) => { m.visible = enPanne(b, i, jourCourant()); }); }
export const construireBorne = (b: Borne, sol: Sol) => finir(etapesBorne(b, sol));
export function* etapesBorne(b: Borne, sol: Sol): Etapes<THREE.Group> {
  const g = new THREE.Group(), y0 = sol(b.x, b.z), R = RESEAUX[b.reseau], a = new AtelierEtale(), cap = b.cap; g.position.set(b.x, y0, b.z);
  // Repère du groupe : axes du monde, origine à la première place. Chaque pièce se pose à la hauteur du sol sous elle.
  const en = (q: { x: number; z: number }, h: number): [number, number, number] => [q.x - b.x, sol(q.x, q.z) - y0 + h, q.z - b.z], tour: [number, number, number] = [0, -cap, 0];
  // ----- Peinture au sol : fond vert et bandes, qui suivent la pente -----
  const pos: number[] = [], col: number[] = [], bande = (p: Borne["places"][number], a0: number, a1: number, d0: number, d1: number, h: number, teinte: number) => {
    const c = new THREE.Color(teinte), n = Math.max(1, Math.ceil((a1 - a0) / 1.25)), pt = (u: number, d: number) => en(devantPlace(p, u, d), h);
    for (let i = 0; i < n; i++) { const u = a0 + ((a1 - a0) * i) / n, w = a0 + ((a1 - a0) * (i + 1)) / n, A = pt(u, d0), B = pt(u, d1), C = pt(w, d0), E = pt(w, d1); for (const q of [A, B, C, B, E, C]) { pos.push(...q); c.toArray(col, col.length); } }
  };
  const eclair = (p: Borne["places"][number]) => {
    const c = new THREE.Color(0xf2f3ee), P = ECLAIR.map(([x, y]) => [-y * 0.13, x * 0.13] as const);
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 5], [2, 3, 4], [2, 4, 5]]) { const [A, B, C] = [P[i], P[j], P[k]], haut = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0; for (const [u, d] of haut ? [A, B, C] : [A, C, B]) { pos.push(...en(devantPlace(p, u, d), 0.03)); c.toArray(col, col.length); } }
  };
  const parking = Boolean(!abritee(b) && b.places.length < 4), demi = parking ? 1.12 : LARGEUR_PLACE / 2;
  for (const p of b.places) { bande(p, -2.4, 2.4, -demi + 0.1, demi - 0.1, 0.022, 0x2f7f5c); for (const c of [-1, 1]) bande(p, -2.45, 2.45, c * demi - 0.05, c * demi + 0.05, 0.028, 0xf2f3ee); eclair(p); }
  yield;
  // ----- Bornes : socle, corps clair, écran, bandeau du réseau, câble rangé -----
  const haute = R.continu;
  for (const p of b.places) {
    const q = devantPlace(p, NEZ), h = haute ? 1.95 : 1.35, l = haute ? 0.52 : 0.34, e = haute ? 0.36 : 0.24, face = devantPlace(p, NEZ - e / 2 - 0.012);
    a.boite([l + 0.12, 0.34, e + 0.12], en(q, 0), 0x6d727b, tour); a.boite([l, h, e], en(q, h / 2 + 0.1), 0xeef0f2, tour); a.boite([l + 0.02, 0.16, e + 0.02], en(q, h + 0.1), R.couleur, tour);
    a.boite([l * 0.66, 0.24, 0.03], en(face, h * 0.76), 0x122029, tour); a.boite([l * 0.5, 0.05, 0.035], en(face, h * 0.62), 0x5fe0a0, tour);
    const x = devantPlace(p, NEZ - e / 2 - 0.06, l * 0.3), y = devantPlace(p, NEZ - e / 2 - 0.2, l * 0.1), z = devantPlace(p, NEZ - e / 2 - 0.05, -l * 0.25);
    a.courbe([en(x, h * 0.56), en(y, 0.42), en(z, h * 0.42)], 0.028, 0x1c1f26, 8);
    if (haute) a.boite([0.1, 0.2, 0.12], en(z, h * 0.46), 0x1c1f26, tour);
    yield;
  }
  // ----- Auvent des grands sites -----
  if (abritee(b)) {
    const P = piliersDe(b), n = b.places.length, m = devantPlace(b.places[0], 1.1, coteSuivant(b) * ((n - 1) / 2) * LARGEUR_PLACE), haut = Math.max(...b.places.map((p) => sol(p.x, p.z)), ...P.map((q) => sol(q.x, q.z))) - y0 + 3.7, L = n * LARGEUR_PLACE + 0.6;
    for (const q of P) { const [x, y, z] = en(q, 0); a.boite([0.24, haut - y + 0.3, 0.24], [x, (haut + y - 0.3) / 2, z], 0xc9ced6, tour); }
    a.boite([L, 0.16, 5.4], [m.x - b.x, haut + 0.08, m.z - b.z], 0xf2f3f0, tour); const bord = devantPlace(b.places[0], 1.1 - 2.72, coteSuivant(b) * ((n - 1) / 2) * LARGEUR_PLACE); a.boite([L + 0.06, 0.3, 0.1], [bord.x - b.x, haut + 0.08, bord.z - b.z], R.couleur, tour);
    a.boite([L * 0.86, 0.04, 0.3], [m.x - b.x, haut - 0.02, m.z - b.z], 0xfff6d8, tour);
  }
  const grand = b.places.length > 2, T = totemDe(b);
  if (grand) { a.boite([0.5, 0.5, 0.34], en(T, 0.1), 0x6d727b, tour); a.boite([1.06, 2.1, 0.2], en(T, 1.4), 0x161b26, tour); }
  yield; const maille = yield* a.monter(); g.add(maille);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const sols = new THREE.Mesh(geo, MATIERE_SOL); sols.receiveShadow = true; g.add(sols);
  if (grand) {
    const mat = enseigne(textureTotem(b)), plan = new THREE.PlaneGeometry(1, 2);
    for (const c of [-1, 1]) { const f = new THREE.Mesh(plan, mat); f.position.set(...en(devantPlace({ ...T, cap }, c * 0.106), 1.4)); f.rotation.y = -cap + (c > 0 ? Math.PI : 0); g.add(f); }
  }
  const l = b.places.map((p) => { const e = haute ? 0.36 : 0.24, m = new THREE.Mesh(FORME_AFFICHE, afficheHS()); m.position.set(...en(devantPlace(p, NEZ - e / 2 - 0.05), (haute ? 1.95 : 1.35) * 0.72)); m.rotation.y = -cap; m.visible = false; g.add(m); return m; });
  affiches.set(b.id, { b, l }); l.forEach((m, i) => { m.visible = enPanne(b, i, jourCourant()); });
  return g;
}
