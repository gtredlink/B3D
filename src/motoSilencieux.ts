// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Silencieux d'accessoiriste, posé à la place de celui du portrait : mêmes points d'entrée et de sortie, donc mêmes collecteurs et mêmes flammes. Données : `echappements.ts`. */
import * as THREE from "three";
import { LIGNES, type IdLigne } from "./echappements.ts";
import { Bouche } from "./flammes.ts";
import { ACIER, CARBONE, matiere, type Forge, type Matiere, type P3 } from "./motoFormes.ts";

const TITANE_BROSSE = matiere(0xa9a8a4, 0.3, 0.92), CREUX = matiere(0x050506, 0.9), SOUDURE = matiere(0x8b8378, 0.35, 0.9);
const ROUGE = matiere(0xc2201f, 0.35, 0.1), JAUNE = matiere(0xe8c22a, 0.35, 0.1), NOIR = matiere(0x0d0e10, 0.35, 0.1);

/** Section d'une gaine : avance (0 à 1), demi-largeur, demi-hauteur, décalage vers le haut. */
type Tranche = [t: number, l: number, h: number, dy?: number];

export function silencieuxLigne(F: Forge, id: IdLigne, a: P3, b: P3, r0: number, r1: number) {
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(), u = D.clone().normalize();
  const X = new THREE.Vector3(1, 0, 0).addScaledVector(u, -u.x).normalize(), Y = new THREE.Vector3().crossVectors(u, X).normalize(), N = 22;
  // Point de la gaine : angle 0 vers l'extérieur, `biais` recule le haut de la tranche, `jeu` décolle de la peau.
  const pt = ([t, l, h, dy = 0]: Tranche, an: number, biais = 0, jeu = 0) => { const c = Math.cos(an), s = Math.sin(an), e = 0.86, v = Math.sign(s) * Math.abs(s) ** e; return A.clone().addScaledVector(u, t * L - biais * v).addScaledVector(X, Math.sign(c) * Math.abs(c) ** e * (l + jeu)).addScaledVector(Y, v * (h + jeu) + dy); };
  const gaine = (m: Matiere, T: readonly Tranche[], biais: (i: number) => number = () => 0) => F.de(m).grille(T.map((t, i) => Array.from({ length: N }, (_, j) => pt(t, (j / N) * Math.PI * 2, biais(i)))), { fermeV: true });
  const lerp = (p: Tranche, q: Tranche, k: number): Tranche => [0, 1, 2, 3].map((i) => (p[i] ?? 0) + ((q[i] ?? 0) - (p[i] ?? 0)) * k) as Tranche;
  switch (LIGNES[id].forme) {
    case "evase": {
      // Corps de titane qui s'évase, calotte de carbone taillée en biais, deux petites sorties côte à côte.
      const l = r1 * 1.02, h = r1 * 1.26, B = 0.024, corps: Tranche[] = [[-0.06, r0 * 0.8, r0 * 0.8, -0.004], [0.05, r0, r0, -0.003], [0.22, r0 * 1.22, r0 * 1.3], [0.45, l * 0.82, h * 0.8], [0.66, l * 0.97, h * 0.96], [0.8, l, h]];
      gaine(TITANE_BROSSE, corps, (i) => [0, 0, 0, 0, 0.3, 1][i] * B);
      gaine(SOUDURE, [[0.03, r0 * 1.12, r0 * 1.12, -0.003], [0.06, r0 * 1.14, r0 * 1.14, -0.003]]);
      const bout: Tranche[] = [[0.785, l * 1.03, h * 1.03], [0.9, l * 1.02, h * 1.01], [0.965, l * 0.93, h * 0.92], [1, l * 0.78, h * 0.78]];
      gaine(CARBONE, bout, () => B);
      // Fond en retrait et ses deux tubes.
      gaine(CARBONE, [bout[3], [0.985, l * 0.68, h * 0.68], [0.984, 0.0005, 0.0005]], () => B);
      for (const s of [-1, 1]) {
        const o = A.clone().addScaledVector(u, 0.985 * L).addScaledVector(X, s * l * 0.33), P = (d: number): P3 => { const q = o.clone().addScaledVector(u, d); return [q.x, q.y, q.z]; }, r = l * 0.27;
        F.de(ACIER).tube([P(-0.012), P(0.012)], [r, r], { n: 14, bouts: false }); F.de(CREUX).tube([P(0.009), P(0.0095)], [r * 0.86, r * 0.86], { n: 14 });
        F.bouches.push(new Bouche(...P(0.012), r, D));
      }
      // Plaque émaillée sur le flanc extérieur : coin rouge, champ noir bordé de jaune, traits sans lettre.
      const plaque = (m: Matiere, t0: number, t1: number, v0: number, v1: number, jeu: number) => {
        const sur = (t: number, v: number) => { const i = t < 0.66 ? 3 : 4, k = (t - corps[i][0]) / (corps[i + 1][0] - corps[i][0]), q = lerp(corps[i], corps[i + 1], k); q[0] = t; return pt(q, v, 0, jeu); };
        F.de(m).grille(Array.from({ length: 5 }, (_, i) => Array.from({ length: 4 }, (_, j) => sur(t0 + ((t1 - t0) * i) / 4, v0 + ((v1 - v0) * j) / 3))));
      };
      const cote = a[0] + b[0] >= 0 ? 0 : Math.PI;
      plaque(JAUNE, 0.45, 0.75, cote - 0.2, cote + 0.3, 0.0018); plaque(NOIR, 0.525, 0.742, cote - 0.16, cote + 0.26, 0.0026); plaque(ROUGE, 0.458, 0.525, cote - 0.16, cote + 0.26, 0.0026);
      for (let i = 0; i < 5; i++) plaque(JAUNE, 0.548 + i * 0.037, 0.568 + i * 0.037, cote - 0.03, cote + 0.14, 0.0032);
      // Patte de fixation.
      const p = pt([0.62, l * 0.9, h * 0.94], Math.PI * 0.5), q = p.clone().add(new THREE.Vector3(-0.012, 0.045, -0.012));
      F.de(ACIER).barre([p.x, p.y - 0.006, p.z], [q.x, q.y, q.z], 0.012, 0.004, 6);
      break;
    }
  }
}
