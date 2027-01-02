// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Tableaux de bord des motos : une petite fiche par modèle (famille, puis surcharges par identifiant), la forme de l'écran et le dessin de la toile.
 *  Le décor fixe (graduations, zone rouge, libellés) est peint une seule fois ; à chaque mise à jour on ne redessine que les aiguilles, barres et chiffres. */
import * as THREE from "three";
import type { FicheMoto } from "./motos.ts";
import type { Gabarit } from "./motoGabarit.ts";

/** barre, arc : écran couleur · lcd : cristaux liquides · tour : lcd en hauteur · aiguille : compte-tours rond + fenêtre · rond1, rond2 : compteurs ronds · mixte : deux ronds et un écran · epure : électriques. */
export type Affichage = "barre" | "arc" | "lcd" | "tour" | "aiguille" | "rond1" | "rond2" | "mixte" | "epure";
export type Cerclage = "chrome" | "noir" | "alu";
/** Vitre de l'afficheur, en mètres dans le plan de l'écran : rectangle (demi-largeur, demi-hauteur) ou disque (rayon). */
export interface Vitre { x: number; y: number; rx: number; ry: number; rond: boolean }

export interface FicheTableau {
  type: Affichage;
  /** Dimensions de l'ensemble (m) ; la toile les couvre à densité constante. */
  l: number; h: number;
  /** Écrans : fond, encre, encre discrète, couleur vive (barres, rapport). Cadrans : fond, graduations, aiguille. Zone rouge commune. */
  fond: string; encre: string; doux: string; vif: string; cadran: string; trait: string; aiguille: string; rouge: string;
  /** Chiffres à sept segments ; `positif` : encre sombre sur fond clair, sans couleur. */
  segments: boolean; positif: boolean;
  cerclage: Cerclage;
  /** Petite casquette au-dessus du bloc. */
  visiere: boolean;
  /** Té supérieur : brut, noir ou alu taillé ; bouchons de fourche colorés. */
  te: "noir" | "alu"; bouchons: number | null;
  /** Centre de l'écran dans le repère de la fourche : hauteur, avancée. */
  y: number; z: number;
}

const COTES: Record<Affichage, [number, number]> = { barre: [0.15, 0.084], arc: [0.15, 0.084], lcd: [0.124, 0.07], tour: [0.088, 0.112], aiguille: [0.168, 0.088], rond1: [0.104, 0.104], rond2: [0.176, 0.086], mixte: [0.232, 0.07], epure: [0.14, 0.08] };

const COULEUR = { fond: "#080b10", cadran: "#101216", trait: "#f3f5f7", encre: "#f3f5f7", doux: "#7d8792", vif: "#46c8e8", aiguille: "#ff4a2e", rouge: "#f0392b", segments: false, positif: false };
/** Cristaux liquides : positif (encre sombre sur fond gris-vert) ou négatif (clair sur noir). */
const POSITIF = { fond: "#a9b7a6", encre: "#10170f", doux: "#8b9a89", vif: "#10170f", segments: true, positif: true };
const NEGATIF = { fond: "#0a0e13", encre: "#e6f1f5", doux: "#38444e", vif: "#e6f1f5", rouge: "#ff5a45", segments: true };
const IVOIRE = { cadran: "#ddd5bf", trait: "#1d1a16", aiguille: "#c4271b", rouge: "#c4271b" };

/** Bloc relevé quand la selle haute ou le carénage le cacherait au pilote. */
const POSES: Partial<Record<Gabarit["genre"], { y: number; z: number }>> = { sm: { y: 0.15, z: -0.1 } };

type Reglage = Partial<FicheTableau> & { type: Affichage };

/** Signatures des modèles dont le vrai tableau de bord se reconnaît. */
const PARTICULIERS: Record<string, Reglage> = {
  // Roadsters et petites cylindrées.
  mono125: { ...POSITIF, type: "lcd", fond: "#9fb4bd" },
  grillon: { ...NEGATIF, type: "lcd", h: 0.06, encre: "#bfe3ff", vif: "#bfe3ff" },
  cuiniao675r: { type: "barre", vif: "#2fd6c8", bouchons: 0x12b3ad },
  cuiniao675n: { type: "arc", vif: "#2fd6c8" },
  kongque450r: { type: "arc", vif: "#ff4a3a" },
  kongque450rl: { type: "lcd", l: 0.12, h: 0.07, y: 0.17, z: -0.09 },
  kongque800: { type: "barre", vif: "#f2f2f2", y: 0.145, z: -0.09 },
  cuiniao450t: { type: "arc", vif: "#58b7ff", y: 0.14, z: -0.09 },
  mesange_mt18: { ...NEGATIF, type: "lcd", l: 0.132, y: 0.092, z: -0.098 },
  mesange_mt: { ...NEGATIF, type: "lcd", l: 0.132, y: 0.092, z: -0.098 },
  mesange_mt14: { ...POSITIF, type: "lcd", fond: "#a3b5ae", l: 0.132, y: 0.092, z: -0.098 },
  mesange_mt25: { type: "barre", l: 0.145, h: 0.09, vif: "#4ab4ff", y: 0.092, z: -0.098 },
  mesange_mt25a: { type: "barre", l: 0.145, h: 0.09, vif: "#4ab4ff", y: 0.092, z: -0.098 },
  roadster: { ...POSITIF, type: "aiguille" },
  burle_rs: { type: "rond2", cerclage: "chrome", cadran: "#e4e4de", trait: "#1d1a16", aiguille: "#c4271b", rouge: "#c4271b" },
  burle_cr: { type: "rond2", cerclage: "alu", cadran: "#e4e4de", trait: "#1d1a16", aiguille: "#c4271b", rouge: "#c4271b", y: 0.125, z: -0.06 },
  burle_sc: { type: "rond1", cerclage: "chrome", cadran: "#15171b" },
  burle_ss: { type: "rond2", cerclage: "noir", cadran: "#e4e4de", trait: "#1d1a16", aiguille: "#c4271b", rouge: "#c4271b" },
  burle_mn: { type: "rond1", cerclage: "alu", cadran: "#15171b", aiguille: "#ff5a2e" },
  burle_gn: { type: "rond1", cerclage: "alu", cadran: "#e4e4de", trait: "#1d1a16", aiguille: "#c4271b", rouge: "#c4271b", y: 0.12, z: -0.06 },
  triple: { type: "barre", l: 0.124, h: 0.076, vif: "#4aa8ff" },
  guepard: { type: "arc", vif: "#f2f2f2", bouchons: 0xc62828 },
  bourdon: { type: "arc", l: 0.156, vif: "#e8433a", te: "alu" },
  vagabonde: { type: "rond1", cerclage: "noir", aiguille: "#ffcf3a" },
  autour: { type: "barre", vif: "#f4f4f4", bouchons: 0xc79a3c },
  milan900: { type: "barre", l: 0.132, h: 0.074, vif: "#6de046", bouchons: 0x3b8f28, y: 0.112, z: -0.088 },
  // Sportives.
  moineau: { ...POSITIF, type: "aiguille", y: 0.112, cadran: "#d9dad6", trait: "#1d1a16", aiguille: "#c4271b" },
  supersport600: { ...NEGATIF, type: "aiguille", bouchons: 0x2a5bd0 },
  hayase700: { ...NEGATIF, type: "lcd", l: 0.13, h: 0.066, bouchons: 0x2a5bd0 },
  hayase900: { type: "barre", vif: "#4aa8ff", te: "alu", bouchons: 0x2a5bd0 },
  primadonna: { type: "aiguille", vif: "#f2f2f2" },
  nobushi600: { type: "rond2", cerclage: "chrome" },
  guepier600: { type: "rond2", cerclage: "alu", cadran: "#e4e4de", trait: "#1d1a16", aiguille: "#c4271b" },
  fauvette650: { type: "rond1", cerclage: "alu", cadran: "#e4e4de", trait: "#1d1a16", aiguille: "#c4271b" },
  quatuor750: { type: "rond2", cerclage: "chrome", cadran: "#12322f" },
  goeland900: { type: "rond2", cerclage: "noir", cadran: "#16181c" },
  goliath: { type: "rond1", cerclage: "chrome" },
  caravane750: { ...NEGATIF, type: "aiguille", y: 0.162, fond: "#101418" },
  libellule_400: { type: "barre", vif: "#5fd66a" },
  martinet125: { type: "rond2", cerclage: "noir", aiguille: "#ff7a2e", y: 0.125, z: -0.05 },
  colibri125: { ...POSITIF, type: "aiguille", cadran: "#e4e4de", trait: "#1d1a16", aiguille: "#c4271b", y: 0.105, z: -0.034 },
  crecerelle250: { type: "rond2", cerclage: "noir", cadran: "#e4e4de", trait: "#1d1a16", aiguille: "#c4271b", rouge: "#c4271b", y: 0.105, z: -0.034 },
  daytona: { ...POSITIF, type: "aiguille", fond: "#8fb3cf", bouchons: 0xc79a3c },
  sportive: { type: "arc", vif: "#58b7ff", te: "alu", bouchons: 0x2a5bd0 },
  r1_cp4: { type: "barre", vif: "#38d3c4", te: "alu" },
  panigale_v4: { type: "arc", vif: "#ffb52e", te: "alu", bouchons: 0xc79a3c },
  ouragan: { ...NEGATIF, type: "aiguille", vif: "#8fe04a", aiguille: "#8fe04a", l: 0.176 },
  busard: { type: "rond2", cerclage: "alu", aiguille: "#ff4a2e" },
  pelerin: { type: "arc", vif: "#f4f4f4", te: "alu", bouchons: 0xc79a3c },
  gypaete: { ...NEGATIF, type: "lcd", l: 0.15, h: 0.08, te: "alu" },
  hobereau: { ...POSITIF, type: "aiguille", fond: "#b4b49c" },
  circaete: { type: "barre", vif: "#7ee05a", bouchons: 0x2f9644 },
  aspic: { type: "arc", vif: "#ff4d5a", te: "alu", bouchons: 0xc79a3c },
  // Trails et routières.
  chamois1200: { ...POSITIF, type: "aiguille", fond: "#b3b7ae", aiguille: "#f3f5f7", y: 0.142 },
  mouflon: { type: "arc", y: 0.162, l: 0.178, h: 0.1, vif: "#58b7ff", visiere: true },
  epervier: { ...NEGATIF, type: "aiguille", y: 0.162, fond: "#0d1a26" },
  bouquetin: { ...POSITIF, type: "tour", y: 0.132, z: -0.112 },
  gerfaut: { type: "arc", y: 0.258, l: 0.178, h: 0.1, vif: "#ff6a4d" },
  gt: { ...NEGATIF, type: "mixte", cerclage: "alu", fond: "#0c1a2a" },
  cigogne: { type: "mixte", cerclage: "chrome", l: 0.240, h: 0.074, vif: "#e9c37a" },
  grue: { type: "barre", y: 0.183, l: 0.178, h: 0.1, vif: "#ff5648" },
  nagare560: { type: "barre", l: 0.178, h: 0.095, vif: "#4aa8ff", visiere: true, y: 0.165, z: -0.095 },
  courlis500: { ...NEGATIF, type: "lcd", l: 0.132, h: 0.072, y: 0.155, z: -0.095, visiere: true },
  sterne800: { type: "barre", l: 0.155, h: 0.09, vif: "#4aa8ff", te: "alu" },
  fulmar800: { type: "barre", l: 0.155, h: 0.09, vif: "#4aa8ff", y: 0.165, z: -0.095, visiere: true },
  tiercelet650: { ...NEGATIF, type: "lcd", l: 0.15, h: 0.088, y: 0.165, z: -0.095, visiere: true },
  tiercelet650_24: { type: "arc", l: 0.152, h: 0.092, vif: "#ff5648", y: 0.165, z: -0.095, visiere: true },
  cormoran750: { type: "rond2", cerclage: "noir", cadran: "#15171b", aiguille: "#e85d1a", y: 0.13, z: -0.06 },
  albatros1100: { type: "rond2", cerclage: "noir", cadran: "#101418", aiguille: "#c4271b", y: 0.13, z: -0.06 },
  sapajou125: { ...NEGATIF, type: "epure", l: 0.09, h: 0.09 },
  lutin125: { ...NEGATIF, type: "lcd", l: 0.11, h: 0.06 },
  // Monos sportifs et tout-terrain.
  supermotard: { ...POSITIF, type: "lcd", l: 0.104, h: 0.06, fond: "#c2a86a" },
  gerboise: { ...POSITIF, type: "lcd", l: 0.104, h: 0.06 },
  chacal: { type: "barre", l: 0.116, h: 0.07, vif: "#ff8a2a", bouchons: 0xf3761f, y: 0.15, z: -0.085 },
  loup1290: { type: "barre", l: 0.148, h: 0.084, vif: "#ff7a1a", te: "alu", bouchons: 0xf3761f },
  renard390: { type: "barre", l: 0.138, h: 0.078, vif: "#ff8a2a", te: "alu", bouchons: 0xf3761f },
  gipfel990: { ...POSITIF, type: "aiguille", fond: "#d8a86a", aiguille: "#e85d1a", y: 0.155, z: -0.095, te: "alu", bouchons: 0xf3761f },
  hyper950: { type: "arc", y: 0.135, z: -0.072, vif: "#ff5a4a", bouchons: 0xc79a3c },
  // Rétro et customs.
  mono500: { type: "rond2", cerclage: "noir" },
  alouette350: { type: "rond1", cerclage: "chrome", l: 0.112, h: 0.112 },
  hirondelle: { ...IVOIRE, type: "rond1", cerclage: "chrome" },
  butor500: { ...IVOIRE, type: "rond1", cerclage: "chrome", l: 0.098, h: 0.098, y: 0.122, z: -0.172, cadran: "#15161a", trait: "#e9e2cc", aiguille: "#e9e2cc" },
  mainate: { type: "rond1", cerclage: "noir", l: 0.116, h: 0.116, cadran: "#0b0f16", aiguille: "#58b7ff" },
  rollier: { type: "rond2", cerclage: "noir", cadran: "#15171b", l: 0.184, h: 0.09 },
  bonneville: { type: "rond2", cerclage: "chrome", cadran: "#1a2026" },
  fleetway: { type: "rond2", cerclage: "alu", cadran: "#16181c" },
  brightway: { type: "rond2", cerclage: "chrome", cadran: "#1c1d20" },
  merle: { ...IVOIRE, type: "rond2", cerclage: "noir", cadran: "#d9dad6" },
  luchs1200: { type: "rond2", cerclage: "chrome", cadran: "#15171b", l: 0.176, h: 0.086, te: "alu", bouchons: 0xc99c38 },
  trail: { type: "rond1", cerclage: "alu" },
  custom: { type: "rond1", cerclage: "chrome", aiguille: "#ff7a2e" },
  coyote: { type: "rond1", cerclage: "noir", l: 0.098, h: 0.098, aiguille: "#f3f5f7" },
  hibou: { ...IVOIRE, type: "rond1", cerclage: "noir", l: 0.112, h: 0.112 },
  mammouth: { ...IVOIRE, type: "rond1", cerclage: "chrome", l: 0.114, h: 0.114 },
  // Électriques.
  electrique: { type: "epure", vif: "#4fd1ff" },
  etincelle: { type: "epure", vif: "#ffcf4a", l: 0.116, h: 0.07 },
  energica: { type: "epure", vif: "#7ee05a", l: 0.156, h: 0.086 },
  klassiker: { type: "rond1", cerclage: "chrome", l: 0.108, h: 0.108 },
  vidyut: { type: "epure", vif: "#4fa8ff", l: 0.13, h: 0.074 },
  shanfeng: { type: "rond1", cerclage: "noir", l: 0.1, h: 0.1 },
  costaud: { type: "epure", vif: "#ff8a2a", l: 0.116, h: 0.07 },
  ovale: { type: "rond1", cerclage: "noir", l: 0.108, h: 0.108 },
  castorel: { type: "epure", vif: "#34d0b0", l: 0.14, h: 0.08 },
};

const ficheFamille = (G: Gabarit): Reglage => {
  if (G.arch === "elec") return { type: "epure" };
  switch (G.genre) {
    case "retro": return { type: "rond2", cerclage: "chrome" };
    case "custom": case "scrambler": return { type: "rond1", cerclage: "chrome" };
    case "sport": return { type: "arc" };
    case "trail": case "gt": return { type: "barre", l: 0.178, h: 0.1 };
    case "sm": return { ...NEGATIF, type: "lcd" };
    default: return { ...NEGATIF, type: "lcd" };
  }
};

export function ficheTableau(G: Gabarit): FicheTableau {
  const r = PARTICULIERS[G.f.id] ?? ficheFamille(G), [l, h] = COTES[r.type];
  return { ...COULEUR, l, h, cerclage: "noir", visiere: false, te: "noir", bouchons: null, y: 0.1225, z: -0.0795, ...POSES[G.genre], ...r };
}

/** Vitres de l'afficheur : à la fois la découpe de l'écran, celle du bloc compteur et la mise en page de la toile. */
export function vitres(T: FicheTableau): Vitre[] {
  const { l, h } = T, r = h / 2, rect = (x: number, y: number, rx: number, ry: number): Vitre => ({ x, y, rx, ry, rond: false }), disque = (x: number, y = 0): Vitre => ({ x, y, rx: r, ry: r, rond: true });
  switch (T.type) {
    case "rond1": return [disque(0)];
    case "rond2": return [disque(-l / 2 + r), disque(l / 2 - r)];
    case "aiguille": return [disque(-l / 2 + r), rect(l / 2 - (l - h - 0.006) / 2, 0, (l - h - 0.006) / 2, h * 0.36)];
    case "mixte": return [disque(-l / 2 + r), rect(0, 0, l / 2 - h - 0.006, h * 0.43), disque(l / 2 - r)];
    default: return [rect(0, 0, l / 2, h / 2)];
  }
}

/** Écran découpé selon les vitres ; la toile est plaquée à plat sur l'ensemble. */
export function geometrieEcran(T: FicheTableau) {
  const g = new THREE.BufferGeometry(), pos: number[] = [], uv: number[] = [];
  const point = (x: number, y: number) => { pos.push(x, y, 0); uv.push(x / T.l + 0.5, y / T.h + 0.5); };
  for (const v of vitres(T)) {
    const n = v.rond ? 32 : 4;
    for (let i = 0; i < n; i++) {
      point(v.x, v.y);
      for (const k of [i, i + 1]) {
        const a = (k / n) * Math.PI * 2 + (v.rond ? 0 : Math.PI / 4), e = v.rond ? 1 : Math.SQRT2;
        point(v.x + Math.cos(a) * e * v.rx, v.y + Math.sin(a) * e * v.ry);
      }
    }
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}

/** Texels par mètre : 160 × 90 pour un écran courant, assez peu pour que la toile reste en mémoire centrale. */
const DENSITE = 1067;
export const tailleToile = (T: FicheTableau): [number, number] => [Math.round(T.l * DENSITE), Math.round(T.h * DENSITE)];

/** Fond d'échelle du compteur de vitesse : vitesse au rupteur sur le dernier rapport, arrondie aux 20 km/h supérieurs. */
export function echelles(f: FicheMoto) {
  const vmax = (f.rupteur / (f.primaire * f.rapports[f.rapports.length - 1] * f.finale)) * (Math.PI / 30) * f.rayonArriere * 3.6;
  const tours = Math.ceil((f.rupteur + 300) / 1000) * 1000;
  return { vitesse: Math.min(320, Math.max(120, Math.ceil(vmax / 20) * 20)), tours, rouge: Math.min(0.97, (f.zoneRouge ?? f.rupteur * 0.94) / tours) };
}

type Ctx = CanvasRenderingContext2D;
interface Zone { x: number; y: number; rx: number; ry: number }
const TAU = Math.PI * 2, A0 = Math.PI * 0.75, ARC = Math.PI * 1.5, POLICE = "system-ui, 'Segoe UI', Roboto, sans-serif";

/** Segments a b c d e f g (bits 6 à 0). */
const SEGMENTS: Record<string, number> = { "0": 126, "1": 48, "2": 109, "3": 121, "4": 51, "5": 91, "6": 95, "7": 112, "8": 127, "9": 123, N: 21, D: 61, " ": 0 };
/** Texte à sept segments aligné à droite en x, centré en y. */
function segments(c: Ctx, s: string, x: number, y: number, h: number, coul: string) {
  const w = h * 0.52, e = h * 0.13, pas = w + h * 0.17, m = h / 2;
  c.fillStyle = coul;
  for (let i = 0; i < s.length; i++) {
    const b = SEGMENTS[s[i]] ?? 0, X = x - (s.length - i) * pas + pas - w, Y = y - m;
    if (b & 64) c.fillRect(X + e * 0.6, Y, w - e * 1.2, e);
    if (b & 32) c.fillRect(X + w - e, Y + e * 0.6, e, m - e * 0.8);
    if (b & 16) c.fillRect(X + w - e, Y + m + e * 0.2, e, m - e * 0.8);
    if (b & 8) c.fillRect(X + e * 0.6, Y + h - e, w - e * 1.2, e);
    if (b & 4) c.fillRect(X, Y + m + e * 0.2, e, m - e * 0.8);
    if (b & 2) c.fillRect(X, Y + e * 0.6, e, m - e * 0.8);
    if (b & 1) c.fillRect(X + e * 0.6, Y + m - e / 2, w - e * 1.2, e);
  }
}
function texte(c: Ctx, s: string, x: number, y: number, h: number, coul: string, cote: CanvasTextAlign = "center", gras = 700) {
  c.fillStyle = coul; c.font = `${gras} ${Math.round(h)}px ${POLICE}`; c.textAlign = cote; c.textBaseline = "middle"; c.fillText(s, x, y);
}

/** Dessine et tient à jour la toile d'un tableau de bord. */
export class ToileTableau {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly toile: HTMLCanvasElement;
  private c: Ctx | null;
  private fixe: HTMLCanvasElement;
  private z: Zone[];
  private T: FicheTableau;
  private ech: ReturnType<typeof echelles>;
  private electrique: boolean;
  private affiche = "";
  private dernier = -1e9;

  constructor(T: FicheTableau, f: FicheMoto) {
    const [W, H] = tailleToile(T), creer = () => { const t = document.createElement("canvas"); t.width = W; t.height = H; return t; };
    this.T = T; this.ech = echelles(f); this.electrique = !!f.electrique;
    this.z = vitres(T).map((v) => ({ x: (v.x / T.l + 0.5) * W, y: (0.5 - v.y / T.h) * H, rx: v.rx * DENSITE, ry: v.ry * DENSITE }));
    this.toile = creer(); this.fixe = creer();
    // Toile gardée en mémoire centrale : l'envoi à la carte graphique ne demande pas de relecture.
    this.c = this.toile.getContext("2d", { willReadFrequently: true });
    const c = this.fixe.getContext("2d", { willReadFrequently: true });
    if (c) this.decor(c, W, H);
  }

  /** Redessine si l'affichage a changé, au plus tous les `delai` ms. Renvoie vrai quand la texture est à renvoyer. */
  actualiser(kmh: number, tours: number, rapport: string, delai: number, maintenant = performance.now()) {
    if (!this.c || (this.affiche && maintenant - this.dernier < delai)) return false;
    const t = Math.round(Math.min(1, Math.max(0, tours / this.ech.tours)) * 90) / 90, v = Math.min(999, Math.round(Math.abs(kmh))), cle = `${v} ${rapport} ${t}`;
    if (cle === this.affiche) return false;
    this.affiche = cle; this.dernier = maintenant;
    this.c.drawImage(this.fixe, 0, 0);
    this.vif(this.c, String(v), v, t, rapport);
    return true;
  }

  private cadran(c: Ctx, z: Zone, max: number, pas: number, diviseur: number, rouge: number | null, unite: string, bouts = true) {
    const T = this.T, r = z.rx, n = Math.round(max / pas), g = c.createRadialGradient(z.x, z.y - r * 0.3, r * 0.1, z.x, z.y, r);
    c.fillStyle = T.cadran; c.fillRect(z.x - r - 1, z.y - r - 1, 2 * r + 2, 2 * r + 2);
    g.addColorStop(0, "rgba(255,255,255,0.10)"); g.addColorStop(1, "rgba(0,0,0,0.22)"); c.fillStyle = g; c.fillRect(z.x - r - 1, z.y - r - 1, 2 * r + 2, 2 * r + 2);
    if (rouge !== null) { c.strokeStyle = T.rouge; c.lineWidth = r * 0.13; c.beginPath(); c.arc(z.x, z.y, r * 0.87, A0 + rouge * ARC, A0 + ARC); c.stroke(); }
    const saut = Math.max(1, Math.ceil(n / 6));
    for (let i = 0; i <= n * 2; i++) {
      const a = A0 + (i / (n * 2)) * ARC, gros = i % 2 === 0, co = Math.cos(a), si = Math.sin(a), k = gros ? 0.76 : 0.85;
      c.strokeStyle = T.trait; c.lineWidth = gros ? 2.2 : 1.1; c.beginPath(); c.moveTo(z.x + co * r * k, z.y + si * r * k); c.lineTo(z.x + co * r * 0.94, z.y + si * r * 0.94); c.stroke();
      if (gros && (i / 2) % saut === 0 && (bouts || (i > 0 && i < n * 2))) texte(c, String(Math.round(((i / 2) * pas) / diviseur)), z.x + co * r * 0.58, z.y + si * r * 0.58, r * 0.19, T.trait, "center", 600);
    }
    c.globalAlpha = 0.65; texte(c, unite, z.x, z.y - r * 0.3, r * 0.15, T.trait, "center", 600); c.globalAlpha = 1;
  }

  private aiguille(c: Ctx, z: Zone, f: number) {
    const a = A0 + Math.min(1, f) * ARC, r = z.rx, co = Math.cos(a), si = Math.sin(a), w = r * 0.05;
    c.fillStyle = this.T.aiguille; c.beginPath();
    c.moveTo(z.x - co * r * 0.2 - si * w, z.y - si * r * 0.2 + co * w); c.lineTo(z.x + co * r * 0.86 - si * 0.8, z.y + si * r * 0.86 + co * 0.8);
    c.lineTo(z.x + co * r * 0.86 + si * 0.8, z.y + si * r * 0.86 - co * 0.8); c.lineTo(z.x - co * r * 0.2 + si * w, z.y - si * r * 0.2 - co * w); c.fill();
    c.fillStyle = "#23262b"; c.beginPath(); c.arc(z.x, z.y, r * 0.13, 0, TAU); c.fill();
  }

  /** Petite fenêtre sombre au bas d'un cadran rond, pour les chiffres. */
  private fenetre(c: Ctx, z: Zone, l: number) {
    c.fillStyle = "#07090c"; c.fillRect(z.x - z.rx * l, z.y + z.rx * 0.36, z.rx * l * 2, z.rx * 0.46);
  }
  private chiffres(c: Ctx, s: string, z: Zone, coul = "#f6f3e8") { texte(c, s, z.x, z.y + z.rx * 0.605, z.rx * 0.48, coul); }

  private nombre(c: Ctx, s: string, x: number, y: number, h: number, coul: string) {
    if (this.T.segments) segments(c, s, x, y, h, coul); else texte(c, s, x, y + h * 0.04, h * 1.34, coul, "right");
  }

  /** Barre de régime segmentée : éteinte dans le décor, allumée jusqu'à `t` ensuite. */
  private barre(c: Ctx, x: number, y: number, l: number, h: number, t: number, eteinte: boolean) {
    const n = Math.max(12, Math.round(l / 5)), pas = l / n;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      if (!eteinte && f > t) break;
      const rouge = f >= this.ech.rouge && !this.T.positif;
      c.globalAlpha = eteinte ? (rouge ? 0.42 : 0.3) : 1; c.fillStyle = rouge ? this.T.rouge : eteinte ? this.T.doux : this.T.vif;
      c.fillRect(x + i * pas, y, pas - 1.2, h);
    }
    c.globalAlpha = 1;
  }

  private arc(c: Ctx, x: number, y: number, r: number, e: number, f0: number, f1: number, coul: string) {
    if (f1 <= f0) return;
    c.strokeStyle = coul; c.lineWidth = e; c.beginPath(); c.arc(x, y, r, Math.PI * (1 + f0), Math.PI * (1 + f1)); c.stroke();
  }

  /** Mise en page des fenêtres à chiffres : bord droit et hauteur de la vitesse, centre et hauteur du rapport. */
  private decor(c: Ctx, W: number, H: number) {
    const T = this.T, e = this.ech, [a, b, d] = this.z;
    c.fillStyle = T.fond; c.fillRect(0, 0, W, H);
    const pasV = e.vitesse > 200 ? 40 : 20;
    const fantome = (n: number, x: number, y: number, h: number) => { if (T.segments) { c.globalAlpha = 0.28; segments(c, "8".repeat(n), x, y, h, T.doux); c.globalAlpha = 1; } };
    switch (T.type) {
      case "barre":
        this.barre(c, W * 0.05, H * 0.08, W * 0.9, H * 0.22, 1, true);
        texte(c, "km/h", W * 0.6, H * 0.88, H * 0.13, T.doux, "right", 600);
        c.fillStyle = T.doux; c.globalAlpha = 0.5; c.fillRect(W * 0.66, H * 0.42, 1.5, H * 0.48); c.globalAlpha = 1;
        break;
      case "arc": {
        const R = this.rayonArc(W, H);
        this.arc(c, W / 2, H * 0.94, R, H * 0.15, 0, e.rouge, "#28303a"); this.arc(c, W / 2, H * 0.94, R, H * 0.15, e.rouge, 1, "#7c211b");
        const n = e.tours / 1000;
        for (let i = 0; i <= n; i++) { const f = Math.PI * (1 + i / n), r0 = R - H * 0.13, r1 = R - H * 0.085; c.strokeStyle = T.doux; c.lineWidth = 1.4; c.beginPath(); c.moveTo(W / 2 + Math.cos(f) * r0, H * 0.94 + Math.sin(f) * r0); c.lineTo(W / 2 + Math.cos(f) * r1, H * 0.94 + Math.sin(f) * r1); c.stroke(); }
        break;
      }
      case "lcd":
        this.barre(c, W * 0.06, H * 0.1, W * 0.88, H * 0.17, 1, true); fantome(3, W * 0.68, H * 0.62, H * 0.5); fantome(1, W * 0.93, H * 0.66, H * 0.42);
        break;
      case "tour":
        this.barre(c, W * 0.08, H * 0.07, W * 0.84, H * 0.13, 1, true); fantome(3, W * 0.92, H * 0.45, H * 0.34); fantome(1, W * 0.92, H * 0.82, H * 0.22);
        c.fillStyle = T.encre; c.fillRect(W * 0.08, H * 0.665, W * 0.84, 1.5); texte(c, "km/h", W * 0.1, H * 0.75, H * 0.09, T.encre, "left", 600);
        break;
      case "aiguille":
        this.cadran(c, a, e.tours, 1000, 1000, e.rouge, "×1000");
        fantome(3, b.x + b.rx * 0.9, b.y + b.ry * 0.42, b.ry * 0.84); fantome(1, b.x + b.rx * 0.9, b.y - b.ry * 0.52, b.ry * 0.66);
        texte(c, "km/h", b.x - b.rx * 0.88, b.y - b.ry * 0.5, b.ry * 0.36, T.positif ? T.encre : "#9aa5af", "left", 600);
        break;
      case "rond1": this.cadran(c, a, e.vitesse, pasV, 1, null, "km/h", false); this.fenetre(c, a, 0.58); break;
      case "rond2": this.cadran(c, a, e.vitesse, pasV, 1, null, "km/h", false); this.fenetre(c, a, 0.5); this.cadran(c, b, e.tours, 1000, 1000, e.rouge, "×1000"); this.fenetre(c, b, 0.26); break;
      case "mixte":
        this.cadran(c, a, e.vitesse, pasV, 1, null, "km/h"); this.cadran(c, d, e.tours, 1000, 1000, e.rouge, "×1000");
        fantome(3, b.x + b.rx * 0.36, b.y + b.ry * 0.14, b.ry * 1.05); texte(c, "km/h", b.x + b.rx * 0.3, b.y + b.ry * 0.82, b.ry * 0.28, "#9aa5af", "right", 600);
        break;
      case "epure":
        c.fillStyle = "#26303a"; c.fillRect(W * 0.08, H * 0.84, W * 0.84, H * 0.07); texte(c, "km/h", W * 0.92, H * 0.66, H * 0.13, T.doux, "right", 600);
        break;
    }
  }

  private rayonArc(W: number, H: number) { return Math.min(W * 0.455, H * 0.84); }

  private vif(c: Ctx, s: string, v: number, t: number, r: string) {
    const T = this.T, e = this.ech, W = this.toile.width, H = this.toile.height, [a, b, d] = this.z, chaud = t >= e.rouge && !this.electrique;
    switch (T.type) {
      case "barre":
        this.barre(c, W * 0.05, H * 0.08, W * 0.9, H * 0.22, t, false);
        this.nombre(c, s, W * 0.61, H * 0.6, H * 0.36, T.encre); texte(c, r, W * 0.82, H * 0.67, H * 0.6, chaud ? T.rouge : T.vif);
        break;
      case "arc": {
        const R = this.rayonArc(W, H);
        this.arc(c, W / 2, H * 0.94, R, H * 0.15, 0, Math.min(t, e.rouge), T.vif); this.arc(c, W / 2, H * 0.94, R, H * 0.15, e.rouge, t, T.rouge);
        texte(c, r, W / 2, H * 0.4, H * 0.34, chaud ? T.rouge : T.vif); texte(c, s, W / 2, H * 0.77, H * 0.42, T.encre);
        break;
      }
      case "lcd":
        this.barre(c, W * 0.06, H * 0.1, W * 0.88, H * 0.17, t, false);
        this.nombre(c, s, W * 0.68, H * 0.62, H * 0.5, T.encre); this.nombre(c, r, W * 0.93, H * 0.66, H * 0.42, T.encre);
        break;
      case "tour":
        this.barre(c, W * 0.08, H * 0.07, W * 0.84, H * 0.13, t, false);
        this.nombre(c, s, W * 0.92, H * 0.45, H * 0.34, T.encre); this.nombre(c, r, W * 0.92, H * 0.82, H * 0.22, T.encre);
        break;
      case "aiguille":
        this.nombre(c, s, b.x + b.rx * 0.9, b.y + b.ry * 0.42, b.ry * 0.84, T.encre); this.nombre(c, r, b.x + b.rx * 0.9, b.y - b.ry * 0.52, b.ry * 0.66, T.vif);
        this.aiguille(c, a, t);
        break;
      case "rond1": {
        // Un seul cadran : l'aiguille donne la vitesse, la fenêtre le rapport, l'arc intérieur le régime.
        texte(c, s, a.x + a.rx * 0.18, a.y + a.rx * 0.605, a.rx * 0.41, "#f6f3e8", "right"); texte(c, r, a.x + a.rx * 0.41, a.y + a.rx * 0.605, a.rx * 0.41, "#ffb84a");
        c.strokeStyle = chaud ? T.rouge : T.aiguille; c.lineWidth = a.rx * 0.06; c.beginPath(); c.arc(a.x, a.y, a.rx * 0.38, A0, A0 + t * ARC); c.stroke();
        this.aiguille(c, a, v / e.vitesse);
        break;
      }
      case "rond2":
        this.chiffres(c, s, a); this.chiffres(c, r, b, "#ffb84a"); this.aiguille(c, a, v / e.vitesse); this.aiguille(c, b, t);
        break;
      case "mixte":
        this.nombre(c, s, b.x + b.rx * 0.36, b.y + b.ry * 0.14, b.ry * 1.05, T.encre); texte(c, r, b.x + b.rx * 0.7, b.y + b.ry * 0.16, b.ry * 1.1, T.segments ? "#ffb84a" : T.vif);
        this.aiguille(c, a, v / e.vitesse); this.aiguille(c, d, t);
        break;
      case "epure":
        texte(c, s, W * 0.7, H * 0.42, H * 0.66, T.encre, "right"); texte(c, r, W * 0.92, H * 0.3, H * 0.3, T.vif, "right");
        c.fillStyle = T.vif; c.fillRect(W * 0.08, H * 0.84, W * 0.84 * t, H * 0.07);
        break;
    }
  }
}
