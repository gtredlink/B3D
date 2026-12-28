/** Décor des lieux du taxi : place marquée au sol, abri et panneau à pictogramme, puis un petit élément propre au genre. Deux maillages par lieu. */
import * as THREE from "three";
import { type Etapes, finir } from "./cadence.ts";
import { Atelier, AtelierEtale, type P3 } from "./formes.ts";
import { DECOR_LIEU, dessinerPicto, GENRES, type GenreLieu, type LieuTaxi } from "./lieux.ts";

const BOIS = 0x9a6b3f, METAL = 0x3a4350, GRIS = 0xb9bdc2, BLANC = 0xf3f1ea, VITRE = 0xa9cdd8, VERT = 0x4f8a3c, ROUGE = 0xc8372d, JAUNE = 0xf2b632, BLEU = 0x2b6cb0, SOMBRE = 0x22262e;

/** Outils centrés sur l'élément : x vers les façades, −x vers la route, z le long de la route, y = 0 au sol. */
function outils(a: Atelier, ox: number, oy: number, oz: number) {
  const o = (p: P3): P3 => [p[0] + ox, p[1] + oy, p[2] + oz];
  const b = (t: P3, p: P3, c: number, r?: P3) => { a.boite(t, o(p), c, r); }, t = (p: P3, q: P3, r: number, c: number, r2 = r, n = 8) => { a.tube(o(p), o(q), r, c, r2, n); };
  return {
    b, t,
    s: (r: number, p: P3, c: number, e?: P3) => { a.bille(r, o(p), c, e); },
    /** Disque dressé face à la route. */
    disque: (r: number, ep: number, p: P3, c: number) => { a.rouleau(r, ep, o(p), c, 20); },
    banc: (x: number, z: number, L: number, c = BOIS) => { b([0.42, 0.06, L], [x, 0.46, z], c); b([0.05, 0.36, L], [x + 0.22, 0.76, z], c); for (const k of [-1, 1]) b([0.4, 0.44, 0.06], [x, 0.22, z + k * (L / 2 - 0.15)], METAL); },
    bac: (x: number, z: number, h: number) => { b([0.5, 0.42, 0.5], [x, 0.21, z], 0x8c5a3c); a.bille(0.3, o([x, 0.42 + h / 2, z]), VERT, [1, h / 0.5, 1]); },
    parasol: (x: number, z: number, h: number, c: number, r = 0.95) => { t([x, 0, z], [x, h, z], 0.03, BLANC); a.ajouter(new THREE.ConeGeometry(r, 0.42, 8), c, new THREE.Matrix4().makeTranslation(x + ox, h + oy, z + oz)); },
  };
}
type Outils = ReturnType<typeof outils>;

const ELEMENTS: Record<GenreLieu, (o: Outils) => void> = {
  gare: ({ b, t, disque, banc }) => { // Horloge à deux faces, banc et valises
    t([0, 0, -1.1], [0, 3.1, -1.1], 0.07, METAL); disque(0.5, 0.2, [0, 3.3, -1.1], SOMBRE);
    for (const k of [-1, 1]) { disque(0.43, 0.02, [k * 0.11, 3.3, -1.1], BLANC); b([0.02, 0.3, 0.05], [k * 0.13, 3.44, -1.1], SOMBRE); b([0.02, 0.05, 0.24], [k * 0.13, 3.3, -1.1 + 0.1], ROUGE); }
    banc(0.1, 0.35, 1.5); b([0.28, 0.62, 0.42], [-0.2, 0.33, 1.4], BLEU); b([0.24, 0.42, 0.34], [0.2, 0.23, 1.5], ROUGE); b([0.03, 0.25, 0.2], [-0.2, 0.75, 1.4], METAL);
  },
  hopital: ({ b, t, disque, s }) => { // Grand H bleu, fauteuil roulant, bornes blanches
    b([0.22, 2.9, 1.7], [0.3, 1.45, -1.1], BLANC); b([0.04, 1.6, 1.4], [0.17, 1.95, -1.1], 0x1d6fb8); b([0.03, 1.1, 0.22], [0.14, 1.95, -1.45], BLANC); b([0.03, 1.1, 0.22], [0.14, 1.95, -0.75], BLANC); b([0.03, 0.22, 0.6], [0.14, 1.95, -1.1], BLANC);
    b([0.5, 0.07, 0.46], [0, 0.52, 0.7], 0x274b7a); b([0.06, 0.5, 0.46], [0.26, 0.8, 0.7], 0x274b7a); for (const k of [-1, 1]) { t([0.12, 0.31, 0.7 + k * 0.29 - 0.02], [0.12, 0.31, 0.7 + k * 0.29 + 0.02], 0.31, SOMBRE, 0.31, 16); t([-0.32, 0.08, 0.7 + k * 0.2 - 0.02], [-0.32, 0.08, 0.7 + k * 0.2 + 0.02], 0.08, SOMBRE); b([0.4, 0.04, 0.04], [0, 0.74, 0.7 + k * 0.25], GRIS); }
    disque(0.02, 0.4, [-0.25, 0.2, 0.7], GRIS); for (const z of [1.45, 2.0]) { t([-0.35, 0, z], [-0.35, 0.8, z], 0.07, BLANC); s(0.08, [-0.35, 0.82, z], ROUGE); }
  },
  medecin: ({ b, banc, bac, disque }) => { // Plaque à la croix bleue, banc d'attente
    b([0.18, 2.2, 1.3], [0.3, 1.1, -1.0], 0xe6dcc6); b([0.24, 0.12, 1.45], [0.3, 2.26, -1.0], 0x2a93a8); disque(0.42, 0.04, [0.19, 1.5, -1.0], BLANC); b([0.03, 0.55, 0.18], [0.16, 1.5, -1.0], 0x2a93a8); b([0.03, 0.18, 0.55], [0.16, 1.5, -1.0], 0x2a93a8); b([0.02, 0.3, 0.7], [0.2, 0.75, -1.0], 0xc9a24a);
    banc(0.1, 0.55, 1.5); bac(0.15, 1.5, 0.7);
  },
  pharmacie: ({ b, t, bac }) => { // Croix verte sur mât et comptoir vitré
    t([0, 0, -0.9], [0, 2.3, -0.9], 0.06, METAL); for (const [h, l] of [[1.2, 0.42], [0.42, 1.2]]) { b([0.2, h, l], [0, 2.9, -0.9], 0x1f9d4d); b([0.24, h - 0.16, l - 0.16], [0, 2.9, -0.9], 0x5be08a); }
    b([0.5, 0.9, 1.5], [0.15, 0.45, 0.5], BLANC); b([0.52, 0.1, 1.54], [0.15, 0.95, 0.5], 0x1f9d4d); for (let i = 0; i < 5; i++) b([0.12, 0.2, 0.14], [0.05, 1.1, -0.05 + i * 0.27], [BLANC, BLEU, JAUNE, 0x5be08a, ROUGE][i]); bac(0, 1.35, 0.6);
  },
  supermarche: ({ b, t }) => { // Abri à chariots emboîtés
    for (const x of [-0.65, 0.65]) for (const z of [-1.9, 1.9]) t([x, 0, z], [x, 2.1, z], 0.04, METAL); b([1.5, 0.08, 4.0], [0, 2.14, 0], 0xc2562a, [0, 0, 0.06]); for (const x of [-0.65, 0.65]) b([0.04, 0.04, 3.8], [x, 1.0, 0], GRIS);
    for (let i = 0; i < 6; i++) {
      const z = -1.35 + i * 0.42; b([0.52, 0.04, 0.8], [0, 0.55, z], GRIS); for (const k of [-1, 1]) { b([0.03, 0.4, 0.8], [k * 0.26, 0.74, z], GRIS); b([0.04, 0.5, 0.04], [k * 0.22, 0.28, z + 0.3], METAL); }
      b([0.52, 0.36, 0.03], [0, 0.74, z - 0.4], GRIS); b([0.56, 0.05, 0.06], [0, 1.0, z + 0.45], ROUGE);
    }
  },
  marche: ({ b, t, s }) => { // Étal à toile rayée, cageots de fruits
    for (const x of [-0.6, 0.6]) for (const z of [-1.8, 1.8]) t([x, 0, z], [x, x < 0 ? 2.05 : 2.45, z], 0.04, BOIS); for (let i = 0; i < 10; i++) { b([1.55, 0.05, 0.4], [-0.02, 2.28, -1.8 + i * 0.4], i % 2 ? BLANC : ROUGE, [0, 0, 0.32]); b([0.04, 0.24, 0.4], [-0.74, 1.93, -1.8 + i * 0.4], i % 2 ? BLANC : ROUGE); }
    b([0.95, 0.75, 3.5], [0.1, 0.38, 0], BOIS); for (let i = 0; i < 5; i++) { const z = -1.36 + i * 0.68, c = [ROUGE, 0xe88a2a, 0x7ab648, JAUNE, 0x7b3f8c][i]; b([0.7, 0.14, 0.6], [0, 0.84, z], 0xcaa06a, [0, 0, 0.14]); for (const x of [-0.2, 0.02, 0.24]) for (const w of [-0.17, 0.04, 0.2]) s(0.11, [x, 0.93 + x * 0.14, z + w], c); }
  },
  hotel: ({ b, t, s, bac }) => { // Tapis rouge, auvent et chariot à bagages
    b([1.25, 0.03, 1.5], [0, 0.03, -0.9], 0xa8232f); for (const z of [-1.7, -0.1]) t([-0.5, 0, z], [-0.5, 2.3, z], 0.04, 0xd8b04a); for (const z of [-1.7, -0.1]) t([0.55, 0, z], [0.55, 2.3, z], 0.04, 0xd8b04a); b([1.3, 0.3, 1.9], [0, 2.45, -0.9], 0x7a4a9a); b([1.34, 0.06, 1.94], [0, 2.3, -0.9], 0xd8b04a);
    b([0.6, 0.08, 1.0], [0, 0.2, 1.0], 0xd8b04a); for (const k of [-1, 1]) { t([0, 0.2, 1.0 + k * 0.45], [0, 1.45, 1.0 + k * 0.45], 0.025, 0xd8b04a); s(0.07, [-0.2, 0.08, 1.0 + k * 0.4], SOMBRE); s(0.07, [0.2, 0.08, 1.0 + k * 0.4], SOMBRE); } b([0.04, 0.04, 0.9], [0, 1.45, 1.0], 0xd8b04a); b([0.4, 0.5, 0.35], [0, 0.5, 0.8], 0x6b3f2a); b([0.36, 0.3, 0.42], [0, 0.4, 1.2], BLEU);
    bac(0, 1.75, 0.8);
  },
  restaurant: ({ b, t, parasol }) => { // Deux tables sous parasol et l'ardoise du jour
    for (const [z, c] of [[-1.05, ROUGE], [0.85, 0xe9dfc6]] as const) {
      t([0, 0, z], [0, 0.72, z], 0.05, METAL); t([0, 0.72, z], [0, 0.76, z], 0.42, BLANC, 0.42, 16); parasol(0, z, 2.35, c, 0.98);
      for (const k of [-1, 1]) { b([0.36, 0.05, 0.36], [0, 0.45, z + k * 0.65], BOIS); b([0.36, 0.45, 0.04], [0, 0.7, z + k * 0.82], BOIS); for (const x of [-0.15, 0.15]) b([0.04, 0.45, 0.32], [x, 0.22, z + k * 0.65], METAL); }
      t([0.12, 0.76, z], [0.12, 1.0, z], 0.035, 0x2d5a34); b([0.16, 0.02, 0.16], [-0.12, 0.77, z], 0xd8e2e6);
    }
    b([0.05, 0.95, 0.6], [-0.45, 0.5, 1.8], SOMBRE, [0, 0, -0.18]); for (let i = 0; i < 4; i++) b([0.02, 0.03, 0.36 - i * 0.05], [-0.5 + (0.8 - i * 0.15) * 0.17 - 0.06, 0.78 - i * 0.15, 1.8], BLANC, [0, 0, -0.18]);
  },
  plage: ({ b, t, s, parasol }) => { // Parasols, serviettes, planches de surf et bouée
    b([1.5, 0.05, 4.1], [0, 0.03, 0], 0xe6d2a0); for (const [z, c, d] of [[-0.9, JAUNE, BLEU], [0.75, 0x1ba3b5, ROUGE]] as const) { parasol(0.25, z, 2.0, c); b([1.2, 0.03, 0.55], [-0.05, 0.08, z + 0.45], d); b([0.2, 0.035, 0.55], [-0.35, 0.085, z + 0.45], BLANC); }
    b([0.05, 0.08, 1.0], [0.5, 1.2, 1.7], BOIS); for (const [z, c] of [[1.5, ROUGE], [1.92, BLANC]] as const) s(0.3, [0.38, 0.95, z], c, [0.14, 3.1, 0.72]);
    for (const z of [1.25, 2.05]) t([0.55, 0, z], [0.55, 1.3, z], 0.04, BOIS); t([-0.5, 0.06, 1.55], [-0.5, 0.2, 1.55], 0.3, BLANC, 0.3, 14); t([-0.5, 0.1, 1.55], [-0.5, 0.22, 1.55], 0.15, ROUGE, 0.15, 12);
  },
  musee: ({ b, t, s }) => { // Portique à colonnes et buste sur socle
    b([1.1, 0.18, 2.5], [0, 0.09, -0.7], 0xd8cdb4); for (const z of [-1.7, -1.03, -0.37, 0.3]) { t([0, 0.18, z], [0, 2.2, z], 0.13, 0xe9dfc8, 0.11, 12); b([0.34, 0.1, 0.34], [0, 2.22, z], 0xe9dfc8); }
    b([0.6, 0.2, 2.5], [0, 2.38, -0.7], 0xd8cdb4); for (let i = 0; i < 4; i++) b([0.55, 0.13, 2.5 - (i + 0.6) * 0.6], [0, 2.54 + i * 0.13, -0.7], 0xe9dfc8);
    b([0.5, 1.0, 0.5], [0, 0.5, 1.3], 0xcfc6b0); s(0.24, [0, 1.12, 1.3], 0x6d8f7f, [0.75, 0.8, 1.1]); s(0.14, [0, 1.48, 1.3], 0x6d8f7f, [1, 1.25, 0.95]); t([0, 1.15, 1.3], [0, 1.42, 1.3], 0.06, 0x6d8f7f);
  },
  panorama: ({ b, t, s, banc }) => { // Longue-vue, table d'orientation, garde-corps
    for (let i = 0; i < 5; i++) t([0.45, 0, -1.9 + i * 0.95], [0.45, 1.05, -1.9 + i * 0.95], 0.045, BOIS); for (const y of [0.55, 1.05]) b([0.06, 0.09, 3.9], [0.45, y, 0], BOIS);
    t([0, 0, -1.2], [0, 1.15, -1.2], 0.07, METAL); s(0.12, [0, 1.2, -1.2], METAL); t([-0.38, 1.24, -1.2], [0.36, 1.4, -1.2], 0.085, 0x2f6fb0, 0.13, 12); t([0.33, 1.393, -1.2], [0.4, 1.408, -1.2], 0.15, SOMBRE, 0.15, 12);
    t([-0.05, 0, 0], [-0.05, 0.85, 0], 0.16, 0x9a958a); t([-0.05, 0.85, 0], [-0.05, 0.93, 0], 0.42, 0xd8cdb4, 0.42, 16); b([0.5, 0.02, 0.06], [-0.05, 0.945, 0], ROUGE, [0, 0.6, 0]); banc(0, 1.35, 1.1);
  },
  refuge: ({ b, t, s }) => { // Poteau à flèches, tas de bois, skis
    t([0, 0, -1.3], [0, 2.7, -1.3], 0.07, 0x6b4a2e); for (const [y, k, c] of [[2.4, 1, JAUNE], [2.05, -1, 0xd8b98a], [1.7, 1, 0xd8b98a]] as const) { b([0.06, 0.24, 0.95], [-0.08, y, -1.3 + k * 0.3], c); b([0.06, 0.17, 0.17], [-0.08, y, -1.3 + k * 0.78], c, [Math.PI / 4, 0, 0]); }
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) t([-0.4, 0.13 + r * 0.21, -0.1 + i * 0.24 + r * 0.12], [0.4, 0.13 + r * 0.21, -0.1 + i * 0.24 + r * 0.12], 0.115, r % 2 ? BOIS : 0x7d5532, 0.115, 7);
    for (const [z, c] of [[1.5, ROUGE], [1.64, ROUGE]] as const) b([0.04, 1.75, 0.09], [0.3, 0.9, z], c, [0, 0, -0.12]); for (const z of [1.4, 1.76]) { t([0.2, 0, z], [0.36, 1.25, z], 0.015, GRIS); s(0.05, [0.36, 1.27, z], SOMBRE); }
  },
  phare: ({ b, t, s }) => { // Phare miniature et bittes d'amarrage
    b([1.4, 0.35, 1.7], [0, 0.17, -0.7], 0x8f8a80); const y = [0.35, 0.95, 1.55, 2.15, 2.75], r = [0.55, 0.49, 0.43, 0.37, 0.32]; for (let i = 0; i < 4; i++) t([0, y[i], -0.7], [0, y[i + 1], -0.7], r[i], i % 2 ? BLANC : ROUGE, r[i + 1], 16);
    t([0, 2.75, -0.7], [0, 2.82, -0.7], 0.45, SOMBRE, 0.45, 16); t([0, 2.82, -0.7], [0, 3.2, -0.7], 0.22, 0xffe9a0, 0.22, 12); t([0, 3.2, -0.7], [0, 3.5, -0.7], 0.32, ROUGE, 0.02, 12);
    for (const z of [0.7, 1.6]) { t([-0.2, 0, z], [-0.2, 0.5, z], 0.13, SOMBRE); s(0.17, [-0.2, 0.52, z], SOMBRE, [1, 0.5, 1]); } t([-0.2, 0.42, 0.7], [-0.2, 0.3, 1.15], 0.03, 0xd8c79a); t([-0.2, 0.3, 1.15], [-0.2, 0.42, 1.6], 0.03, 0xd8c79a);
  },
  port: ({ b, t, s }) => { // Ancre dressée, bouées et bittes
    b([0.7, 0.25, 1.6], [0.1, 0.12, -1.0], 0x9a958a); t([0.1, 0.35, -1.0], [0.1, 2.15, -1.0], 0.07, SOMBRE); b([0.1, 0.1, 0.95], [0.1, 1.85, -1.0], SOMBRE); s(0.13, [0.1, 2.25, -1.0], SOMBRE, [0.5, 1, 1]);
    for (const k of [-1, 1]) { t([0.1, 0.35, -1.0], [0.1, 0.55, -1.0 + k * 0.45], 0.08, SOMBRE); t([0.1, 0.55, -1.0 + k * 0.45], [0.1, 0.98, -1.0 + k * 0.68], 0.07, SOMBRE, 0.03); }
    for (const [z, c] of [[0.35, ROUGE], [0.95, JAUNE]] as const) { t([0.15, 0, z], [0.15, 0.6, z], 0.27, c, 0.22, 12); t([0.15, 0.6, z], [0.15, 1.05, z], 0.2, c, 0.03, 10); t([0.15, 0.3, z], [0.15, 0.42, z], 0.27, BLANC, 0.26, 12); }
    t([-0.15, 0, 1.65], [-0.15, 0.5, 1.65], 0.14, SOMBRE); s(0.19, [-0.15, 0.52, 1.65], SOMBRE, [1, 0.5, 1]);
  },
  ecole: ({ b, t }) => { // Barrière de crayons géants et marelle
    const c = [ROUGE, JAUNE, BLEU, 0x4fa04a, 0xe07b2a, 0x7a4a9a]; for (let i = 0; i < 12; i++) { const z = -1.85 + i * 0.335, h = 1.0 + (i % 3) * 0.12; t([0.35, 0, z], [0.35, h, z], 0.12, c[i % 6], 0.12, 6); t([0.35, h, z], [0.35, h + 0.18, z], 0.12, 0xe8c79a, 0.04, 6); t([0.35, h + 0.18, z], [0.35, h + 0.25, z], 0.04, c[i % 6], 0.005, 6); }
    for (let i = 0; i < 5; i++) for (const k of i % 2 ? [-1, 1] : [0]) b([0.36, 0.02, 0.36], [-0.2 + k * 0.19 * (i % 2), 0.05, -1.3 + i * 0.4], [BLANC, JAUNE][(i + (k > 0 ? 1 : 0)) % 2]);
  },
  cinema: ({ b, t, s }) => { // Fronton à ampoules et deux affiches
    b([0.3, 2.3, 3.6], [0.3, 1.15, 0], 0x4a1526); b([1.1, 0.7, 3.8], [0, 2.6, 0], 0x8a1f3d); b([0.04, 0.42, 3.2], [-0.57, 2.6, 0], 0xfff3cf); for (let i = 0; i < 7; i++) b([0.03, 0.24, 0.16 + (i % 3) * 0.08], [-0.6, 2.6, -1.25 + i * 0.42], SOMBRE);
    for (let i = 0; i < 13; i++) for (const y of [2.3, 2.92]) s(0.045, [-0.57, y, -1.8 + i * 0.3], 0xffe07a); for (const [z, c, d] of [[-0.9, 0x1f4e79, JAUNE], [0.9, 0xe07b2a, SOMBRE]] as const) { b([0.05, 1.5, 1.1], [0.13, 1.2, z], 0xd8b04a); b([0.04, 1.36, 0.96], [0.1, 1.2, z], c); s(0.26, [0.09, 1.4, z], d, [0.1, 1, 1]); b([0.03, 0.12, 0.7], [0.08, 0.75, z], BLANC); }
    for (const z of [-1.75, 1.75]) t([-0.45, 0, z], [-0.45, 2.3, z], 0.05, 0xd8b04a);
  },
  stade: ({ b, t }) => { // Petite tribune et drapeau à damier
    for (let i = 0; i < 3; i++) { b([0.4, 0.4 * (i + 1), 2.7], [-0.4 + i * 0.4, 0.2 * (i + 1), 0.6], 0x9da3ab); for (let k = 0; k < 6; k++) b([0.3, 0.07, 0.36], [-0.4 + i * 0.4, 0.4 * (i + 1) + 0.04, -0.52 + k * 0.45], (i + k) % 2 ? ROUGE : BLANC); }
    t([0, 0, -1.55], [0, 3.4, -1.55], 0.045, GRIS); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) b([0.02, 0.22, 0.22], [Math.sin(i * 0.9) * 0.05, 3.25 - j * 0.22, -1.42 + i * 0.22], (i + j) % 2 ? SOMBRE : BLANC);
  },
  mairie: ({ b, t, s, bac }) => { // Trois drapeaux, fronton et panneau d'affichage
    [0x2f6fb0, BLANC, ROUGE].forEach((c, i) => { const z = -1.6 + i * 0.75; t([0.2, 0, z], [0.2, 3.2, z], 0.035, GRIS); s(0.06, [0.2, 3.24, z], 0xd8b04a); b([0.02, 0.42, 0.62], [0.2, 2.95, z + 0.32], c); b([0.025, 0.14, 0.62], [0.2, 2.95, z + 0.32], JAUNE); });
    b([0.12, 1.2, 1.3], [0.25, 1.25, 0.95], 0x35557d); b([0.04, 1.0, 1.1], [0.17, 1.25, 0.95], BLANC); for (const [y, z] of [[1.5, 0.65], [1.5, 1.2], [1.0, 0.9]]) b([0.02, 0.36, 0.3], [0.14, y, z], 0xe8dcae); for (const z of [0.4, 1.5]) t([0.25, 0, z], [0.25, 0.7, z], 0.04, METAL); bac(-0.2, -0.1, 0.6);
  },
  quartier: ({ b, t, s }) => { // Clôture, boîtes aux lettres et petit arbre
    for (let i = 0; i < 9; i++) { b([0.05, 0.85, 0.13], [0.42, 0.43, -1.9 + i * 0.25], BLANC); b([0.05, 0.09, 0.09], [0.42, 0.86, -1.9 + i * 0.25], BLANC, [Math.PI / 4, 0, 0]); } for (const y of [0.3, 0.65]) b([0.04, 0.07, 2.2], [0.45, y, -0.9], BLANC);
    b([0.1, 0.75, 1.1], [0.15, 0.37, 1.35], METAL); [ROUGE, JAUNE, BLEU, VERT].forEach((c, i) => { b([0.32, 0.26, 0.42], [0.15, 0.92 + (i >> 1) * 0.3, 1.1 + (i % 2) * 0.48], c); b([0.02, 0.03, 0.26], [-0.02, 0.98 + (i >> 1) * 0.3, 1.1 + (i % 2) * 0.48], SOMBRE); });
    t([0, 0, 0.35], [0, 1.4, 0.35], 0.07, 0x6b4a2e); s(0.5, [0, 1.85, 0.35], VERT, [1, 1.15, 1]); s(0.35, [0, 2.4, 0.3], 0x5f9c48);
  },
  bureaux: ({ b, t, disque }) => { // Totem vitré et vélos rangés
    b([0.45, 3.3, 1.1], [0.15, 1.65, -1.35], 0x4d5a6b); for (let i = 0; i < 6; i++) b([0.03, 0.36, 0.9], [-0.09, 0.55 + i * 0.5, -1.35], i % 2 ? VITRE : 0xd7ecf2);
    for (let i = 0; i < 4; i++) { const z = -0.2 + i * 0.6; b([0.05, 0.75, 0.05], [0.45, 0.37, z + 0.15], GRIS); const c = [ROUGE, BLEU, VERT, JAUNE][i]; for (const x of [-0.3, 0.32]) for (const [r, k] of [[0.26, SOMBRE], [0.2, GRIS]] as const) t([x, 0.27, z - (r > 0.22 ? 0.015 : 0.02)], [x, 0.27, z + (r > 0.22 ? 0.015 : 0.02)], r, k, r, 14); t([-0.3, 0.27, z], [-0.2, 0.75, z], 0.02, c); t([-0.2, 0.68, z], [0.12, 0.62, z], 0.02, c); t([-0.2, 0.68, z], [0.05, 0.27, z], 0.02, c); t([0.12, 0.7, z], [0.05, 0.27, z], 0.02, c); t([0.05, 0.27, z], [0.32, 0.27, z], 0.02, c); b([0.2, 0.05, 0.09], [0.13, 0.72, z], SOMBRE); b([0.04, 0.04, 0.4], [-0.2, 0.78, z], SOMBRE); }
    disque(0.02, 0.02, [0.45, 0.75, 1.75], GRIS);
  },
};

const COL = 4, CELL = 256, HAUT = 128;
/** Un seul atlas pour tous les panneaux du monde : pictogramme à gauche, nom sur deux lignes, bandeau « TAXI ». */
function atlasPanneaux(lieux: readonly LieuTaxi[]) {
  const lignes = Math.max(1, Math.ceil(lieux.length / COL)), toile = document.createElement("canvas"); toile.width = COL * CELL; toile.height = lignes * HAUT;
  const c = toile.getContext("2d")!; c.textBaseline = "middle"; c.textAlign = "center";
  lieux.forEach((l, i) => {
    const x = (i % COL) * CELL, y = Math.floor(i / COL) * HAUT, teinte = `#${GENRES[l.genre].teinte.toString(16).padStart(6, "0")}`;
    c.fillStyle = "#f7f5ee"; c.fillRect(x, y, CELL, HAUT); c.fillStyle = teinte; c.fillRect(x, y, 100, HAUT); c.fillStyle = "#fff"; dessinerPicto(c, l.genre, x + 50, y + HAUT / 2, 78);
    c.fillStyle = "#f2b632"; c.fillRect(x + 100, y + 96, CELL - 100, 32); c.fillStyle = "#1b2027"; c.font = "800 22px system-ui, sans-serif"; c.fillText("TAXI", x + 178, y + 113);
    // Nom coupé au mot le plus proche du milieu, puis réduit s'il déborde encore
    const mots = l.nom.split(" "); let coupe = mots.length, mieux = l.nom.length;
    for (let k = 1; k < mots.length; k++) { const m = Math.max(mots.slice(0, k).join(" ").length, mots.slice(k).join(" ").length); if (m < mieux) { mieux = m; coupe = k; } }
    const textes = [mots.slice(0, coupe).join(" "), mots.slice(coupe).join(" ")].filter(Boolean); let t = 26;
    do c.font = `800 ${t}px system-ui, sans-serif`; while (Math.max(...textes.map((s) => c.measureText(s).width)) > 144 && t-- > 12);
    textes.forEach((s, k) => c.fillText(s, x + 178, y + 50 + (k - (textes.length - 1) / 2) * 32));
  });
  const t = new THREE.CanvasTexture(toile); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return { mat: new THREE.MeshBasicMaterial({ map: t }), lignes };
}

/** Géométrie des trois panneaux d'un lieu : deux sur le mât (chaque sens de la route), un au fond de l'abri. */
function geoPanneaux(i: number, lignes: number, poses: { x: number; y: number; z: number; l: number; ry: number }[]) {
  const pos: number[] = [], uv: number[] = [], u0 = (i % COL) / COL, v1 = 1 - Math.floor(i / COL) / lignes, m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const p of poses) {
    m.makeRotationY(p.ry).setPosition(p.x, p.y, p.z);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((a - 0.5) * p.l, (b - 0.5) * p.l * 0.5, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); uv.push(u0 + (a * 0.992 + 0.004) / COL, v1 - (1 - (b * 0.984 + 0.008)) / lignes); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); return g;
}

/** Décor de tous les lieux d'un monde ; les obstacles correspondants viennent de `obstaclesLieu`. */
export const construireLieux = (lieux: readonly LieuTaxi[], hauteurSol: (x: number, z: number) => number): THREE.Group => finir(etapesLieux(lieux, hauteurSol));
export function* etapesLieux(lieux: readonly LieuTaxi[], hauteurSol: (x: number, z: number) => number): Etapes<THREE.Group> {
  const tout = new THREE.Group(); if (!lieux.length) return tout;
  const { mat, lignes } = atlasPanneaux(lieux), { recul, abri, element } = DECOR_LIEU;
  for (const [i, l] of lieux.entries()) {
    yield; const g = new THREE.Group(), y0 = hauteurSol(l.x, l.z), s = Math.sin(l.cap), c = Math.cos(l.cap), G = GENRES[l.genre], a = new AtelierEtale();
    g.position.set(l.x, y0, l.z); g.rotation.y = -l.cap;
    const sol = (x: number, z: number) => hauteurSol(l.x + c * x - s * z, l.z + s * x + c * z) - y0;
    // Emplacement peint : il épouse la pente, tronçon par tronçon
    const bande = (x0: number, z0: number, x1: number, z1: number, w: number) => {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 1.5), nx = (-(z1 - z0) / L) * w / 2, nz = ((x1 - x0) / L) * w / 2, pos: number[] = [];
      const P = (f: number, k: number) => { const x = x0 + (x1 - x0) * f + nx * k, z = z0 + (z1 - z0) * f + nz * k; return [x, sol(x, z) + 0.06, z]; };
      for (let q = 0; q < n; q++) pos.push(...P(q / n, 1), ...P((q + 1) / n, 1), ...P((q + 1) / n, -1), ...P(q / n, 1), ...P((q + 1) / n, -1), ...P(q / n, -1));
      const h = new THREE.BufferGeometry(); h.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); h.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, q) => (q % 3 === 1 ? 1 : 0)), 3)); a.ajouter(h, JAUNE);
    };
    const r = Math.min(l.bord - 0.15, 1.6);
    bande(-r, -4, r, -4, 0.14); bande(-r, 4, r, 4, 0.14); bande(r, -4, r, 4, 0.14); for (let k = 0; k < 4; k++) { bande(-r, -4 + k * 2, -r + 0.45, -3 + k * 2, 0.12); bande(-r + 0.45, -3 + k * 2, -r, -2 + k * 2, 0.12); }
    // Socle de niveau sous chaque élément
    const socle = (x: number, z: number, dl: number, dL: number) => { const y = Math.max(...[-1, 1].flatMap((p) => [-1, 1].map((q) => sol(x + p * dl, z + q * dL)))) + 0.05; a.boite([dl * 2 + 0.16, 0.9, dL * 2 + 0.16], [x, y - 0.45, z], 0xb4afa4); return y; };
    const xA = l.bord + recul + abri.dl, zA = abri.z, yA = socle(xA, zA, abri.dl, abri.dL), o = outils(a, xA, yA, zA);
    for (const z of [-2.0, 0.6]) { o.t([-0.5, 0, z], [-0.5, 2.3, z], 0.045, METAL); o.t([0.58, 0, z], [0.58, 2.3, z], 0.045, METAL); }
    o.b([0.05, 1.0, 2.5], [0.6, 1.72, -0.7], GRIS); o.b([0.04, 0.8, 2.5], [0.6, 0.72, -0.7], VITRE); o.b([0.9, 1.7, 0.04], [0.12, 1.2, -2.0], VITRE); o.b([1.5, 0.09, 2.95], [0, 2.36, -0.7], G.teinte, [0, 0, -0.05]); o.b([1.54, 0.05, 2.99], [0, 2.43, -0.7], BLANC, [0, 0, -0.05]); o.banc(0.28, -0.7, 2.0);
    o.t([0, 0, 1.75], [0, 2.6, 1.75], 0.06, METAL); o.b([2.06, 1.06, 0.08], [0, 3.05, 1.75], METAL);
    const xE = l.bord + recul + G.dl; ELEMENTS[l.genre](outils(a, xE, socle(xE, element.z, G.dl, G.dL), element.z));
    g.add(yield* a.monter());
    const pan = new THREE.Mesh(geoPanneaux(i, lignes, [{ x: xA, y: yA + 3.05, z: zA + 1.80, l: 2, ry: 0 }, { x: xA, y: yA + 3.05, z: zA + 1.70, l: 2, ry: Math.PI }, { x: xA + 0.56, y: yA + 1.72, z: zA - 0.7, l: 1.9, ry: -Math.PI / 2 }]), mat);
    g.add(pan); tout.add(g);
  }
  return tout;
}
