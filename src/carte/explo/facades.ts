// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Façades des lieux réels : portes, fenêtres, portails, soubassements et colombages sont peints dans une seule image, commune à tous
 * les bâtiments. Un mur reste un simple rectangle, de loin comme de près : aucun triangle ni appel de dessin de plus, aucun saut.
 * L'image est une pile de blocs, un par sorte de bâtiment : le pied de mur, puis ses étages. Huit travées en largeur, qui se répètent.
 * `PLAN` décrit chaque ouverture sans rien dessiner : le placement des volets et les tests le lisent sous Node.
 */
import * as THREE from "three";

export type TypeBati = "maison" | "garage" | "grange" | "immeuble" | "hangar" | "ecole" | "commerce" | "eglise" | "tour";
export type Bloc = Exclude<TypeBati, "maison"> | "enduit" | "encadree" | "colombage";
export type Pignon = "enduit" | "colombage" | "ecailles";

export const LARGE = 512, HAUTE = 2048, TRAVEES = 8, CASE = 64, ETAGE_PX = 56, PIED_PX = 32, PIGNON_PX = 64;
/** Une ouverture, en points d'image depuis le coin bas gauche de sa case. */
export interface Baie { genre: "fenetre" | "porte" | "portail" | "vitrine" | "fente"; x: number; y: number; l: number; h: number; clos?: boolean; balcon?: boolean; arc?: boolean }
export interface PlanBloc { /** Bas du rez-de-chaussée, en points depuis le bas de l'image ; le pied de mur est dessous. */ y: number; etages: number; /** Largeur vraie d'une travée (m). */ travee: number; /** [étage][travée]. */ cases: Baie[][][] }

/** Petit tirage déterministe : la même image d'une partie à l'autre. */
function alea(graine: number) { let a = graine >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return (a >>> 8) / 16777216; }; }
const ENTREES = [0, 4];
/** Une façade qui donne sur la rue commence pour montrer la travée 0 ou 4 ; les autres évitent ces deux-là tant qu'elles sont assez courtes. */
const fenetre = (r: () => number, l: number, y: number, h: number): Baie => ({ genre: "fenetre", x: (CASE - l) / 2, y, l, h, ...(r() < 0.1 && { clos: true }) });
const centre = (genre: Baie["genre"], l: number, y: number, h: number, plus: Partial<Baie> = {}): Baie => ({ genre, x: (CASE - l) / 2, y, l, h, ...plus });

const SORTES: [Bloc, number, number, (etage: number, travee: number, r: () => number) => Baie[]][] = [
  ["enduit", 3, 3.2, (e, t, r) => (!e && ENTREES.includes(t) ? [{ genre: "porte", x: 14, y: 2, l: 20, h: 40 }, { genre: "fenetre", x: 44, y: 22, l: 12, h: 18 }] : [fenetre(r, r() < 0.3 ? 34 : r() < 0.4 ? 20 : 26, 17, 28)])],
  ["encadree", 2, 3.2, (e, t, r) => (!e && ENTREES.includes(t) ? [centre("porte", 22, 2, 42, { arc: t === 4 })] : [fenetre(r, 24, 16, 30)])],
  ["colombage", 2, 3.2, (e, t, r) => (!e && ENTREES.includes(t) ? [centre("porte", 20, 2, 40)] : [fenetre(r, r() < 0.4 ? 30 : 22, 20, 24)])],
  ["immeuble", 7, 3.2, (e, t, r) => (!e && ENTREES.includes(t) ? [centre("porte", 30, 1, 44)] : [{ ...fenetre(r, r() < 0.3 ? 38 : 28, 14, 32), ...(e && r() < 0.28 && { balcon: true }) }])],
  ["hangar", 2, 5, (e, t) => (e ? [centre("fenetre", 54, 24, 11)] : ENTREES.includes(t) ? [centre("portail", 52, 0, 62)] : t % 4 === 2 ? [{ genre: "porte", x: 12, y: 1, l: 13, h: 38 }, { genre: "fenetre", x: 34, y: 22, l: 20, h: 14 }] : [centre("fenetre", 40, 26, 13)])],
  ["grange", 2, 4, (e, t) => (e ? [t % 2 ? centre("fente", 8, 14, 22) : centre("fenetre", 15, 14, 18)] : ENTREES.includes(t) ? [centre("portail", 46, 0, 50)] : [centre("fenetre", 16, 24, 15)])],
  ["garage", 1, 3.2, (_, t) => (ENTREES.includes(t) ? [centre("portail", 50, 0, 40)] : t % 4 === 1 ? [{ genre: "porte", x: 10, y: 1, l: 18, h: 39 }, { genre: "fenetre", x: 38, y: 22, l: 16, h: 16 }] : [centre("fenetre", 22, 22, 17)])],
  ["eglise", 2, 4, (e, t) => (ENTREES.includes(t) ? [e ? centre("fenetre", 20, 16, 20, { arc: true }) : centre("porte", 28, 2, 46, { arc: true })] : e ? [] : [centre("fenetre", 16, 24, 66, { arc: true })])],
  ["tour", 2, 3.5, (e, t) => [e ? centre("fente", 28, 16, 30, { arc: true }) : ENTREES.includes(t) ? centre("porte", 22, 1, 34, { arc: true }) : centre("fenetre", 7, 18, 24)]],
  ["ecole", 2, 3.6, (e, t) => [!e && ENTREES.includes(t) ? centre("porte", 42, 1, 45) : centre("fenetre", 54, 17, 29)]],
  ["commerce", 1, 5, (_, t) => [t === 0 ? centre("porte", 30, 1, 38) : t < 4 ? centre("vitrine", 56, 6, 33) : t === 4 ? { genre: "porte", x: 24, y: 1, l: 13, h: 38 } : centre("fenetre", 34, 24, 13)]],
];
export const PLAN = {} as Record<Bloc, PlanBloc>;
let bas = 0; for (const [nom, etages, travee, baies] of SORTES) {
  const r = alea(20270102 + bas); bas += PIED_PX;
  PLAN[nom] = { y: bas, etages, travee, cases: Array.from({ length: etages }, (_, e) => Array.from({ length: TRAVEES }, (_, t) => baies(e, t, r))) }; bas += etages * ETAGE_PX;
}
/** Pignons : bas de chaque rangée. Une fenêtre de comble au milieu de la travée 0, un œil-de-bœuf à la travée 4, rien entre les deux. */
export const PIGNONS: Record<Pignon, number> = { enduit: bas, colombage: bas + PIGNON_PX, ecailles: bas + 2 * PIGNON_PX };
/** Haut de la pile : il doit tenir dans l'image. */
export const HAUT_OCCUPE = bas + 3 * PIGNON_PX;

/** Sorte de bâtiment d'après le style de la carte (0 maison, 1 immeuble, 2 activité, 3 tour, 4 église), la taille et un tirage de 0 à 1. */
export function typeBati(style: number, largeur: number, profondeur: number, hauteur: number, tirage: number): TypeBati {
  const aire = largeur * profondeur, long = Math.max(largeur, profondeur), court = Math.min(largeur, profondeur);
  if (style >= 3) return long < 11 ? "tour" : "eglise";
  if (style === 1) return "immeuble";
  // Grand et bas : long et étroit, une école, un hôtel ou des bureaux ; ramassé, un magasin ou un hangar.
  const barre = aire >= 380 && court <= 24 && long > court * 1.6 && hauteur > 4;
  if (style === 2) return barre && tirage < 0.65 ? "ecole" : aire >= 420 && hauteur <= 7 && tirage > 0.72 ? "commerce" : "hangar";
  if (aire < 42 || (hauteur <= 3.2 && aire < 75)) return "garage";
  if (barre && hauteur < 9 && tirage < 0.5) return "ecole";
  return aire > 130 && hauteur <= 7 && tirage > 0.82 ? "grange" : "maison";
}

// ----- Dessin -----
type C2 = CanvasRenderingContext2D;
const FOND = 232;
/** Peint l'image de jour et celle des lumières de la nuit (moitié moins fine), d'après `PLAN`. */
function peindre(): { jour: HTMLCanvasElement; nuit: HTMLCanvasElement } {
  const cj = document.createElement("canvas"), cn = document.createElement("canvas"); cj.width = LARGE; cj.height = HAUTE; cn.width = LARGE / 2; cn.height = HAUTE / 2;
  const j = cj.getContext("2d")!, n = cn.getContext("2d")!; n.scale(0.5, 0.5); n.fillStyle = "#000"; n.fillRect(0, 0, LARGE, HAUTE); j.fillStyle = `rgb(${FOND},${FOND - 2},${FOND - 6})`; j.fillRect(0, 0, LARGE, HAUTE);
  const r = alea(8537);
  /** Rectangle compté depuis le bas de l'image. */
  const R = (c: C2, teinte: string, x: number, y: number, l: number, h: number) => { c.fillStyle = teinte; c.fillRect(x, HAUTE - y - h, l, h); };
  /** Trait oblique, pour les écharpes de colombage. */
  const trait = (teinte: string, x0: number, y0: number, x1: number, y1: number, ep: number) => { j.strokeStyle = teinte; j.lineWidth = ep; j.beginPath(); j.moveTo(x0, HAUTE - y0); j.lineTo(x1, HAUTE - y1); j.stroke(); };
  const grain = (y: number, h: number, nb: number) => { for (let k = 0; k < nb; k++) { const l = 8 + r() * 46, v = r() < 0.5 ? "96,88,74" : "255,255,255"; R(j, `rgba(${v},${0.03 + r() * 0.04})`, r() * (LARGE - l), y + r() * (h - 8), l, 3 + r() * 9); } };
  const moellons = (y: number, h: number, base: number) => { R(j, `rgb(${base - 20},${base - 23},${base - 30})`, 0, y, LARGE, h); for (let v = 0; v < h; v += 8) for (let x = ((v / 8) % 2) * -7; x < LARGE; x += 14) { const g = base + r() * 26; R(j, `rgb(${g},${g - 4},${g - 12})`, x, y + v, 13, Math.min(7, h - v)); } };
  const tole = (y: number, h: number) => { for (let x = 0; x < LARGE; x += 8) { R(j, "rgba(60,70,80,0.20)", x, y, 2, h); R(j, "rgba(255,255,255,0.22)", x + 3, y, 2, h); } };
  const planches = (y: number, h: number, g: number) => { for (let x = 0; x < LARGE; x += 8) { const v = g + r() * 22; R(j, `rgb(${v},${v * 0.84},${v * 0.68})`, x, y, 7, h); R(j, `rgb(${g * 0.62},${g * 0.5},${g * 0.4})`, x + 7, y, 1, h); } };
  const POUTRE = "#5b4230", CADRES: Partial<Record<Bloc, string>> = { encadree: "#b49a7c", eglise: "#c2b49c", tour: "#c2b49c", grange: "#6a5240", hangar: "#6e7a84", commerce: "#59636c" };
  const PORTES: Record<number, string> = { 0: "#7a5238", 4: "#3f6456" }, arrondi = (c: C2, teinte: string, x: number, y: number, l: number, h: number) => { c.fillStyle = teinte; c.beginPath(); c.moveTo(x, HAUTE - y); c.lineTo(x, HAUTE - y - h + l / 2); c.arc(x + l / 2, HAUTE - y - h + l / 2, l / 2, Math.PI, 0); c.lineTo(x + l, HAUTE - y); c.fill(); };

  const baie = (nom: Bloc, b: Baie, x0: number, y0: number, t: number) => {
    const x = x0 + b.x, y = y0 + b.y, forme = b.arc ? arrondi : R, cadre = CADRES[nom] ?? "#fbf9f3", ep = nom === "encadree" ? 4 : nom === "hangar" ? 1.5 : 3; forme(j, cadre, x - ep, b.genre === "fenetre" ? y - ep : y, b.l + 2 * ep, b.h + (b.genre === "fenetre" ? 2 * ep : ep));
    const lueur = (part: number, teinte: string) => { if (r() < part) { const k = 0.55 + r() * 0.45, [a, v, w] = teinte.split(",").map(Number); forme(n, `rgb(${a * k},${v * k},${w * k})`, x, y, b.l, b.h); return true; } return false; };
    if (b.genre === "portail") {
      const bois = nom === "grange"; R(j, bois ? "#6d4a33" : nom === "garage" ? (t ? "#8d9793" : "#9c7d5e") : t ? "#7e9097" : "#56697a", x, y, b.l, b.h);
      if (bois) { for (let k = 5; k < b.l; k += 5) R(j, "rgba(30,18,10,0.35)", x + k, y, 1, b.h); R(j, "#3c281b", x + b.l / 2 - 1, y, 2, b.h); R(j, "rgba(40,24,14,0.6)", x, y + b.h - 9, b.l, 3); R(j, "rgba(40,24,14,0.6)", x, y + 9, b.l, 3); } else for (let k = 6; k < b.h; k += 7) { R(j, "rgba(20,28,34,0.35)", x, y + k, b.l, 1); R(j, "rgba(255,255,255,0.16)", x, y + k + 1, b.l, 1); }
      return;
    }
    if (b.genre === "fente") { forme(j, "#3b3a38", x, y, b.l, b.h); for (let k = 3; k < b.h - (b.arc ? b.l / 3 : 0); k += 4) R(j, "#77695a", x, y + k, b.l, 1.5); return; }
    if (b.genre === "porte" && nom !== "immeuble" && nom !== "ecole" && !(nom === "commerce" && t === 0)) {
      R(j, "#a8a197", x - 4, y - 2, b.l + 8, 3); forme(j, PORTES[t] ?? "#66707a", x, y, b.l, b.h);
      if (b.l >= 26) { R(j, "rgba(25,16,10,0.6)", x + b.l / 2 - 1, y, 2, b.h - 4); for (let k = 8; k < b.h - 10; k += 9) R(j, "rgba(25,16,10,0.25)", x, y + k, b.l, 1); } else { R(j, "rgba(20,14,10,0.22)", x + 3, y + 4, b.l - 6, b.h * 0.34); if (b.l > 15) R(j, "#3a4a58", x + 4, y + b.h * 0.56, b.l - 8, b.h * 0.26); R(j, "#d9c98f", x + b.l - 4, y + b.h * 0.46, 2, 2); } return;
    }
    if (b.clos) { R(j, "#a9aca6", x, y, b.l, b.h); for (let k = 2; k < b.h; k += 3) R(j, "rgba(40,48,50,0.28)", x, y + k, b.l, 1); R(j, "#b9b2a6", x - 4, y - 6, b.l + 8, 3); return; }
    forme(j, nom === "eglise" ? "#3a4654" : "#33475c", x, y, b.l, b.h); R(j, "rgba(170,200,225,0.28)", x + 2, y + b.h * 0.5, b.l * 0.42, b.h * (b.arc ? 0.3 : 0.44));
    const montants = b.l > 40 ? Math.round(b.l / 14) : b.l > 16 ? 2 : 1; for (let k = 1; k < montants; k++) R(j, cadre, x + (b.l * k) / montants - 1, y, 2, b.arc ? b.h - b.l / 2 : b.h); if (b.h > 22 && b.genre !== "vitrine") R(j, cadre, x, y + b.h * (b.arc ? 0.5 : 0.62), b.l, 2);
    if (b.genre === "fenetre" && nom !== "hangar" && nom !== "eglise") R(j, nom === "encadree" ? "#a88d70" : "#bab3a7", x - 5, y - 6, b.l + 10, 3);
    if (b.balcon) { R(j, "#aaa59b", x - 8, y - 6, b.l + 16, 4); R(j, "#3d4450", x - 7, y + 12, b.l + 14, 2); for (let k = 0; k <= b.l + 14; k += 4) R(j, "#3d4450", x - 7 + k, y - 2, 1, 15); }
    const part = nom === "commerce" ? (b.genre === "vitrine" || b.genre === "porte" ? 1 : 0) : nom === "hangar" || nom === "garage" || nom === "grange" || nom === "eglise" || nom === "tour" ? 0 : nom === "ecole" ? 0.12 : b.genre === "porte" ? 0.7 : 0.37;
    if (lueur(part, r() < 0.1 && b.genre === "fenetre" ? "120,150,210" : nom === "commerce" ? "245,214,160" : "255,196,120")) for (let k = 1; k < montants; k++) R(n, "rgba(0,0,0,0.55)", x + (b.l * k) / montants - 1, y, 2, b.h);
  };

  for (const [nom, p] of Object.entries(PLAN) as [Bloc, PlanBloc][]) {
    const h = p.etages * ETAGE_PX; grain(p.y, h, 24 * p.etages);
    if (nom === "hangar") { tole(p.y, h); R(j, "rgba(70,80,90,0.5)", 0, p.y + h - 4, LARGE, 4); } else if (nom === "grange") { planches(p.y + ETAGE_PX - 8, h - ETAGE_PX + 8, 150); moellons(p.y, ETAGE_PX - 8, 168); } else if (nom === "eglise" || nom === "tour") moellons(p.y, h, 196);
    else if (nom === "ecole") for (let e = 0; e < p.etages; e++) R(j, "rgba(120,126,130,0.35)", 0, p.y + e * ETAGE_PX + 50, LARGE, 6); else if (nom === "immeuble") for (let e = 1; e < p.etages; e++) R(j, "rgba(120,112,100,0.30)", 0, p.y + e * ETAGE_PX - 2, LARGE, 3);
    else if (nom === "commerce") { R(j, "#6c7f86", 0, p.y + 44, LARGE / 2, 9); R(j, "rgba(70,78,84,0.5)", LARGE / 2, p.y + 50, LARGE / 2, 3); }
    if (nom === "encadree") R(j, "#c4ae90", 0, p.y + ETAGE_PX - 3, LARGE, 4);
    if (nom === "colombage") for (let e = 0; e < p.etages; e++) { const y = p.y + e * ETAGE_PX; for (let t = 0; t < TRAVEES; t++) { const x = t * CASE; R(j, POUTRE, x - 2, y, 4, ETAGE_PX); if (x === 0) R(j, POUTRE, LARGE - 2, y, 2, ETAGE_PX); if (e || t % 4) { trait(POUTRE, x + 3, y + 3, x + 13, y + ETAGE_PX - 4, 3); trait(POUTRE, x + CASE - 3, y + 3, x + CASE - 13, y + ETAGE_PX - 4, 3); R(j, POUTRE, x + 10, y + 15, CASE - 20, 3); } } R(j, POUTRE, 0, y + ETAGE_PX - 4, LARGE, 4); }
    // Pied de mur : il descend dans la pente, plus sombre que l'enduit ; le rez-de-chaussée en garde une plinthe, salie par la pluie.
    const plinthe = nom === "hangar" || nom === "commerce" ? 5 : nom === "garage" ? 4 : nom === "grange" || nom === "eglise" || nom === "tour" ? 0 : 9;
    moellons(p.y - PIED_PX, PIED_PX + plinthe, nom === "hangar" || nom === "commerce" || nom === "garage" || nom === "ecole" ? 160 : 142); R(j, "rgba(90,82,66,0.14)", 0, p.y + plinthe, LARGE, 7); R(j, "rgba(60,58,54,0.16)", 0, p.y + h - 3, LARGE, 3);
    p.cases.forEach((l, e) => l.forEach((c, t) => { for (const b of c) baie(nom, b, t * CASE, p.y + e * ETAGE_PX, t); }));
  }
  for (const [nom, y] of Object.entries(PIGNONS) as [Pignon, number][]) {
    if (nom === "ecailles") for (let v = 0; v < PIGNON_PX; v += 6) for (let x = ((v / 6) % 2) * -4; x < LARGE; x += 8) { const g = 205 + r() * 36; R(j, `rgb(${g},${g},${g})`, x, y + v, 8, 6); R(j, "rgba(30,34,40,0.30)", x, y + v, 8, 1); R(j, "rgba(30,34,40,0.18)", x, y + v, 1, 6); }
    else grain(y, PIGNON_PX, 20);
    if (nom === "colombage") { for (let x = 0; x < LARGE; x += 32) R(j, POUTRE, x - 2, y, 4, PIGNON_PX); R(j, POUTRE, 0, y, LARGE, 4); R(j, POUTRE, 0, y + 36, LARGE, 4); for (let x = 0; x < LARGE; x += 64) if (x % 256) { trait(POUTRE, x + 3, y + 4, x + 28, y + 36, 3); trait(POUTRE, x - 3, y + 4, x - 28, y + 36, 3); } }
    for (const [x, rond] of [[32, 0], [288, 1]]) { if (rond) { for (const [q, c] of [[11, "#c2b49c"], [8, "#3a4654"]] as const) { j.fillStyle = c; j.beginPath(); j.arc(x, HAUTE - y - 24, q, 0, 7); j.fill(); } } else { if (nom === "colombage") R(j, `rgb(${FOND},${FOND - 2},${FOND - 6})`, x - 14, y + 4, 28, 32); baie("enduit", { genre: "fenetre", x: 0, y: 0, l: 18, h: 22 }, x - 9, y + 12, 1); } }
  }
  return { jour: cj, nuit: cn };
}

let matiere: THREE.MeshStandardMaterial | null = null;
/** La matière commune à tous les lieux réels, peinte à la première demande. */
export function matiereFacades(): THREE.MeshStandardMaterial {
  if (matiere) return matiere; const { jour, nuit } = peindre(), tex = (c: HTMLCanvasElement, a: number) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = a; return t; };
  return (matiere = new THREE.MeshStandardMaterial({ map: tex(jour, 8), emissiveMap: tex(nuit, 1), emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: 0.84, metalness: 0.02 }));
}
export const estMatiereFacades = (m: THREE.Material) => m === matiere;
/** Lumières aux fenêtres, sans rien peindre si aucun lieu réel n'est ouvert. */
export function eclairerFacades(force: number) { if (matiere) matiere.emissiveIntensity = force; }
/** Rend la mémoire graphique ; l'image revient toute seule au prochain lieu réel. */
export function libererFacades() { matiere?.map!.dispose(); matiere?.emissiveMap!.dispose(); matiere?.dispose(); }
