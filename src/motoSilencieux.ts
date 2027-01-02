// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Silencieux d'accessoiriste, posé à la place de celui du portrait : mêmes points d'entrée et de sortie, donc mêmes collecteurs et mêmes flammes. Données : `echappements.ts`. */
import * as THREE from "three";
import { LIGNES, type IdLigne } from "./echappements.ts";
import { Bouche } from "./flammes.ts";
import { ACIER, CARBONE, NOIRMAT, matiere, type Forge, type Matiere, type P3 } from "./motoFormes.ts";

const TITANE_BROSSE = matiere(0xa9a8a4, 0.3, 0.92), CREUX = matiere(0x050506, 0.9), SOUDURE = matiere(0x8b8378, 0.35, 0.9), INOX_BROSSE = matiere(0xbcb8b0, 0.26, 0.95);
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
  /** Sortie ronde : tube d'acier en retrait, fond noir et bouche à flamme, décalée de `x` vers l'extérieur et de `y` vers le haut. */
  const sortie = (t: number, r: number, x = 0, y = 0, m: Matiere = ACIER) => {
    const o = A.clone().addScaledVector(u, t * L).addScaledVector(X, x).addScaledVector(Y, y), P = (d: number): P3 => { const q = o.clone().addScaledVector(u, d); return [q.x, q.y, q.z]; };
    F.de(m).tube([P(-0.014), P(0.006)], [r, r], { n: 16, bouts: false }); F.de(CREUX).tube([P(0.001), P(0.0015)], [r * 0.9, r * 0.9], { n: 16 }); F.bouches.push(new Bouche(...P(0.006), r, D));
  };
  const cote = a[0] + b[0] >= 0 ? 0 : Math.PI;
  /** Collier et patte qui tiennent le silencieux au cadre. */
  const collier = (t: number, l: number, h: number) => { gaine(NOIRMAT, [[t - 0.025, l + 0.0015, h + 0.0015], [t - 0.02, l + 0.003, h + 0.003], [t + 0.02, l + 0.003, h + 0.003], [t + 0.025, l + 0.0015, h + 0.0015]]); const p = pt([t, l, h], Math.PI / 2); F.de(NOIRMAT).barre([p.x, p.y - 0.006, p.z], [p.x - Math.sign(a[0] + b[0]) * 0.012, p.y + 0.04, p.z - 0.01], 0.011, 0.004, 6); };
  /** Filets de couleur abstraits sur le flanc extérieur, sans lettre. */
  const filets = (T: Tranche, q: Tranche, m: Matiere, v0: number, v1: number) => F.de(m).grille(Array.from({ length: 4 }, (_, i) => Array.from({ length: 3 }, (_, j) => pt(lerp(T, q, i / 3), cote + v0 + ((v1 - v0) * j) / 2, 0, 0.0016))));
  switch (LIGNES[id].forme) {
    case "cone": {
      // Cône rond en inox brossé qui s'ouvre vers l'arrière, soudure à l'entrée, embout court en carbone.
      const R = r1 * 1.08, C: Tranche[] = [[-0.05, r0 * 0.8, r0 * 0.8], [0.05, r0, r0], [0.14, r0 * 1.12, r0 * 1.12], [0.55, (r0 + R) / 2 * 1.02, (r0 + R) / 2 * 1.02], [0.86, R * 0.97, R * 0.97]];
      gaine(INOX_BROSSE, C); gaine(SOUDURE, [[0.03, r0 * 1.1, r0 * 1.1], [0.055, r0 * 1.12, r0 * 1.12]]);
      const E: Tranche[] = [[0.85, R * 1.01, R * 1.01], [0.95, R * 1.03, R * 1.03], [1, R * 0.95, R * 0.95]];
      gaine(CARBONE, E); gaine(CARBONE, [E[2], [0.985, R * 0.66, R * 0.66], [0.984, 0.0005, 0.0005]]);
      sortie(0.99, R * 0.55); collier(0.66, lerp(C[3], C[4], 0.35)[1], lerp(C[3], C[4], 0.35)[2]);
      filets([0.3, ...lerp(C[2], C[3], 0.39).slice(1)] as Tranche, [0.5, ...lerp(C[2], C[3], 0.878).slice(1)] as Tranche, ROUGE, 0.02, 0.16);
      break;
    }
    case "hexagone": {
      // Boîtier à six pans en carbone, cerclé de titane aux deux bouts, sortie unique.
      const l = r1 * 1.06, h = r1 * 1.2, pan = (T: readonly Tranche[], m: Matiere, biais: (i: number) => number = () => 0) => F.de(m).grille(T.map((t, i) => Array.from({ length: 24 }, (_, j) => { const an = (j / 24) * Math.PI * 2, k = Math.cos(Math.PI / 6) / Math.cos((((an % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6), v = Math.sin(an) * k; return A.clone().addScaledVector(u, t[0] * L - biais(i) * v).addScaledVector(X, Math.cos(an) * k * t[1]).addScaledVector(Y, v * t[2]); })), { fermeV: true, vif: true });
      const B = 0.012; gaine(TITANE_BROSSE, [[-0.05, r0 * 0.8, r0 * 0.8], [0.06, r0, r0], [0.12, r0 * 1.1, r0 * 1.1]]);
      pan([[0.1, r0 * 1.02, r0 * 1.02], [0.24, l * 0.96, h * 0.96]], TITANE_BROSSE); pan([[0.235, l, h], [0.86, l, h]], CARBONE, (i) => i * B);
      pan([[0.85, l * 1.03, h * 1.03], [0.95, l * 1.02, h * 1.02], [1, l * 0.86, h * 0.86], [0.985, l * 0.6, h * 0.6], [0.984, 0.0005, 0.0005]], TITANE_BROSSE, () => B);
      sortie(0.995, r1 * 0.5); collier(0.58, l, h);
      break;
    }
    case "canons": {
      // Deux canons noirs l'un au-dessus de l'autre, tenus par une bride, bouts d'acier taillés droit.
      const r = r1 * 0.62, e = r1 * 0.68, un = (dy: number) => { const q = (t: number, k: number, d = dy): Tranche => [t, k, k, d]; gaine(NOIR, [q(0.18, r0 * 0.7, dy * 0.45), q(0.34, r * 0.94), q(0.42, r), q(0.95, r), q(0.97, r * 0.97)]); gaine(ACIER, [q(0.965, r * 1.02), q(1, r * 1.02), q(0.997, r * 0.86), q(0.97, r * 0.84)]); sortie(0.985, r * 0.82, 0, dy, CREUX); };
      gaine(TITANE_BROSSE, [[-0.05, r0 * 0.8, r0 * 0.8], [0.06, r0, r0], [0.2, r0 * 0.9, r0 * 1.3], [0.27, r0 * 0.6, r0 * 1.2]]);
      un(e); un(-e);
      gaine(ACIER, [[0.62, r * 1.04, r + e + 0.002], [0.625, r * 1.07, r + e + 0.004], [0.66, r * 1.07, r + e + 0.004], [0.665, r * 1.04, r + e + 0.002]]);
      const p = pt([0.64, r, r + e], Math.PI / 2); F.de(ACIER).barre([p.x, p.y - 0.006, p.z], [p.x - Math.sign(a[0] + b[0]) * 0.012, p.y + 0.04, p.z - 0.01], 0.011, 0.004, 6);
      break;
    }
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
      plaque(JAUNE, 0.45, 0.75, cote - 0.2, cote + 0.3, 0.0018); plaque(NOIR, 0.525, 0.742, cote - 0.16, cote + 0.26, 0.0026); plaque(ROUGE, 0.458, 0.525, cote - 0.16, cote + 0.26, 0.0026);
      for (let i = 0; i < 5; i++) plaque(JAUNE, 0.548 + i * 0.037, 0.568 + i * 0.037, cote - 0.03, cote + 0.14, 0.0032);
      // Patte de fixation.
      const p = pt([0.62, l * 0.9, h * 0.94], Math.PI * 0.5), q = p.clone().add(new THREE.Vector3(-0.01, 0.028, -0.008));
      F.de(ACIER).barre([p.x, p.y - 0.006, p.z], [q.x, q.y, q.z], 0.012, 0.004, 6);
      break;
    }
  }
}
