// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Maisons, hangars et refuge isolés de l'île d'origine (`DonneesMonde.batiments` sans îlot).
 * La façade regarde l'arrivée du chemin, ou la route la plus proche. L'emprise au sol reste celle de la boîte de collision : seuls le toit, le perron et les pots dépassent.
 */
import * as THREE from "three";
import { type Campagne, campagneDe } from "./campagne.ts";
import type { BatimentMonde, Carte } from "./carte/types.ts";
import { Atelier } from "./formes.ts";

const VOLETS = [0x7f9bb5, 0x6f8f6a, 0x8f4b3b, 0x9db6a5, 0x55779a, 0xa58a5e], PORTES = [0x6b4a32, 0x4d6b57, 0x7a3b30, 0x3f5a73];
const BLANC = 0xf3f1ea, SOMBRE = 0x33475c, PIERRE = 0xb7a98b, METAL = 0x5c6670, BAC = 0xa8623f;
/** Tirage stable d'un bâtiment : les mêmes couleurs à chaque passage. */
const graine = (b: { x: number; z: number }) => Math.abs(Math.round(b.x * 7.3) * 31 + Math.round(b.z * 11.9)) % 100003;

/** Côtés d'un bâtiment, dans son repère : +x, −x, +z, −z ; `tour` amène la façade +z de ce côté. */
export const COTES = [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]] as const;
/** Milieu d'un côté dans le monde, à `e` m du mur. */
export function devant(b: BatimentMonde, cote: number, e = 0) {
  const [x, z] = COTES[cote], u = x * (b.largeur / 2 + e), w = z * (b.profondeur / 2 + e), c = Math.cos(b.cap), s = Math.sin(b.cap);
  return { x: b.x + c * u - s * w, z: b.z + s * u + c * w };
}
/** Chemins par bâtiment, rangés une fois par campagne. */
const DEPARTS = new WeakMap<Campagne, Map<string, { x: number; z: number }>>();
function departDe(b: BatimentMonde, carte: Carte) {
  const C = campagneDe(carte); if (!C) return null; let m = DEPARTS.get(C);
  if (!m) { m = new Map(); for (const a of C.habitations.anciennes) if (a.chemin?.pts.length) m.set(`${a.x},${a.z}`, a.chemin.pts[0]); DEPARTS.set(C, m); }
  return m.get(`${b.x},${b.z}`) ?? null;
}
/** Côté de la porte : celui du chemin, sinon celui de la route. */
export function coteFacade(b: BatimentMonde, carte: Carte): number {
  const d = departDe(b, carte); let choix = 2, mieux = Infinity;
  for (let i = 0; i < 4; i++) { const p = devant(b, i, 1.5), e = d ? Math.hypot(p.x - d.x, p.z - d.z) : carte.bordRoute?.(p.x, p.z) ?? i; if (e < mieux - 0.01) { mieux = e; choix = i; } }
  return choix;
}

/** Pièces opaques et vitres éclairées la nuit, déjà placées dans le monde. */
export interface PiecesMaison { mur: THREE.BufferGeometry; verre: THREE.BufferGeometry | null; /** Hauteur du plancher et nombre de marches. */ plancher: number; marches: number }

export function dessinerMaison(b: BatimentMonde, carte: Carte): PiecesMaison {
  const cote = coteFacade(b, carte), long = cote < 2, W = long ? b.profondeur : b.largeur, D = long ? b.largeur : b.profondeur, H = b.hauteur, g = graine(b), hangar = b.style === "hangar", refuge = b.style === "refuge";
  // Plancher au-dessus du terrain sur toute l'emprise de la façade ; le socle descend dans la pente
  const seuil = devant(b, cote, 0.9), ySeuil = carte.hauteurSol(seuil.x, seuil.z), centre = carte.hauteurSol(b.x, b.z), sols = COTES.map((_, i) => { const p = devant(b, i); return carte.hauteurSol(p.x, p.z); });
  const plancher = Math.max(centre, ySeuil, ...sols) + (hangar ? 0.04 : 0.12), fond = plancher - Math.min(centre, ...sols) + 1.6;
  const a = new Atelier(), v = new Atelier(); let vitres = 0, marches = 0; const hw = W / 2, hd = D / 2;
  /** Plaque verticale posée sur un mur : `f` 0 façade, 1 arrière, 2 droite, 3 gauche ; `t` le long du mur. */
  const plaque = (ou: Atelier, f: number, t: number, y: number, l: number, h: number, c: number, e: number) => {
    const m = f === 0 ? new THREE.Matrix4().makeTranslation(t, y, hd + e) : f === 1 ? new THREE.Matrix4().makeRotationY(Math.PI).setPosition(t, y, -hd - e) : f === 2 ? new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(hw + e, y, t) : new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(-hw - e, y, t);
    ou.ajouter(new THREE.PlaneGeometry(l, h), c, m);
  };
  const barre = (f: number, t: number, y: number, l: number, h: number, ep: number, c: number) => f < 2 ? a.boite([l, h, ep], [t, y, (f ? -1 : 1) * (hd + ep / 2)], c) : a.boite([ep, h, l], [(f === 2 ? 1 : -1) * (hw + ep / 2), y, t], c);
  a.boite([W, H, D], [0, H / 2, 0], b.mur); a.boite([W + 0.14, fond, D + 0.14], [0, 0.3 - fond / 2, 0], hangar ? 0x8d9296 : PIERRE);

  // --- Toit à deux pans, faîte dans la longueur, pignons maçonnés
  const enW = W >= D, demi = (enW ? D : W) / 2, L = enW ? W : D, pente = hangar ? 0.2 : refuge ? 0.7 : 0.38, montee = demi * pente, deb = hangar ? 0.25 : 0.55, incl = Math.atan(pente), pan = (demi + deb) / Math.cos(incl), ep = hangar ? 0.12 : 0.2;
  const tri = new THREE.Shape([new THREE.Vector2(-demi, 0), new THREE.Vector2(demi, 0), new THREE.Vector2(0, montee)]), pignon = new THREE.ExtrudeGeometry(tri, { depth: L, bevelEnabled: false }).translate(0, 0, -L / 2);
  a.ajouter(pignon, b.mur, new THREE.Matrix4().makeRotationY(enW ? Math.PI / 2 : 0).setPosition(0, H, 0));
  for (const s of [1, -1]) {
    const d = (demi + deb) / 2, y = H + montee - d * pente + ep / 2;
    if (enW) a.boite([L + 2 * deb, ep, pan], [0, y, s * d], b.toit, [s * incl, 0, 0]); else a.boite([pan, ep, L + 2 * deb], [s * d, y, 0], b.toit, [0, 0, -s * incl]);
  }
  a.boite(enW ? [L + 2 * deb, 0.14, 0.34] : [0.34, 0.14, L + 2 * deb], [0, H + montee + ep, 0], new THREE.Color(b.toit).multiplyScalar(0.86).getHex());

  if (hangar) {
    // Grande porte coulissante, porte de service, bandeau translucide
    const l = Math.min(6.4, W * 0.45), h = Math.min(4.6, H * 0.66); plaque(a, 0, 0, h / 2, l + 0.4, h + 0.2, METAL, 0.03); for (let i = 0; i < 4; i++) plaque(a, 0, -l / 2 + (l * (i + 0.5)) / 4, h / 2, l / 4 - 0.08, h - 0.05, i % 2 ? 0x7f95a6 : 0x8aa0b1, 0.05);
    barre(0, 0, h + 0.2, l * 1.7, 0.16, 0.2, METAL); const t = -hw + 1.7; plaque(a, 0, t, 1.05, 1.1, 2.1, 0x3f5a73, 0.04); a.boite([0.5, 0.16, 0.2], [t, 2.5, hd + 0.1], 0xe9e4d2);
    for (const f of [2, 3]) for (let i = 0, n = Math.max(2, Math.round(D / 5)); i < n; i++) { const ou = (g + i * 7 + f) % 3 ? a : v; if (ou === v) vitres++; plaque(ou, f, -hd + (D * (i + 0.5)) / n, H - 1.1, D / n - 0.9, 0.9, ou === v ? 0x8fa6b5 : 0xa9bcc6, 0.03); }
    // Arrière : même bandeau, une porte sectionnelle plus petite et sa porte de service ; sans cela, un grand mur gris nu borde la route
    for (let i = 0, n = Math.max(2, Math.round(W / 5)); i < n; i++) plaque(a, 1, -hw + (W * (i + 0.5)) / n, H - 1.1, W / n - 0.9, 0.9, 0xa9bcc6, 0.03);
    const la = Math.min(3.6, W * 0.3), ha = Math.min(3.4, H * 0.55), ta = W * (g % 2 ? 0.2 : -0.2); plaque(a, 1, ta, ha / 2, la + 0.3, ha + 0.15, METAL, 0.03); for (let i = 0; i < 4; i++) plaque(a, 1, ta, (ha * (i + 0.5)) / 4, la, ha / 4 - 0.07, i % 2 ? 0x7f95a6 : 0x8aa0b1, 0.05);
    plaque(a, 1, -ta * 1.6, 1.05, 1.1, 2.1, 0x3f5a73, 0.04); for (const f of [1, 2, 3]) plaque(a, f, 0, 0.45, (f < 2 ? W : D) - 0.1, 0.5, 0x8d9296, 0.015);
  } else {
    const volet = refuge ? 0x8f3f34 : VOLETS[g % 6], etages = H >= 5.7 ? 2 : 1, hautF = 1.35, yRdc = 1.55, yEt = H - 1.35, porte = W > 11 && g % 3 === 0 ? -W * 0.18 : 0;
    const fenetre = (f: number, t: number, y: number, n: number, simple = false) => {
      const l = simple ? 0.8 : 1.05, allume = (g + n * 13 + f * 5) % 5 < 2; plaque(a, f, t, y, l + 0.24, hautF + 0.24, BLANC, 0.02); if (allume) vitres++; plaque(allume ? v : a, f, t, y, l, hautF, allume ? 0x4b647c : SOMBRE, 0.035); plaque(a, f, t, y, 0.06, hautF, BLANC, 0.045);
      if (simple) return; barre(f, t, y - hautF / 2 - 0.14, l + 0.4, 0.09, 0.14, 0xd9d2c3); for (const s of [-1, 1]) barre(f, t + s * (l / 2 + 0.42), y, 0.52, hautF + 0.1, 0.06, volet);
    };
    // Façade : travées régulières ; celle de la porte n'a de fenêtre qu'à l'étage
    let k = 0; for (const f of [0, 1, 2, 3]) {
      const l = f < 2 ? W : D, n = Math.max(1, Math.floor((l - 1) / 3.3));
      for (let i = 0; i < n; i++) for (let e = 0; e < etages; e++) { const t = -l / 2 + (l * (i + 0.5)) / n; k++; if (f === 0 && e === 0 && Math.abs(t - porte) < 1.75) continue; if (f > 1 && (i + e + g) % 2) continue; fenetre(f, t, e ? yEt : yRdc, k, f > 1); }
    }
    // Grenier : une petite fenêtre dans chaque pignon
    for (const f of enW ? [2, 3] : [0, 1]) { const y = H + montee * 0.2; plaque(a, f, 0, y, 0.94, 1.04, BLANC, 0.02); plaque(a, f, 0, y, 0.7, 0.8, SOMBRE, 0.035); plaque(a, f, 0, y, 0.05, 0.8, BLANC, 0.045); }
    // Porte, linteau, lanterne et auvent
    plaque(a, 0, porte, 1.1, 1.4, 2.3, BLANC, 0.025); plaque(a, 0, porte, 1.05, 1.06, 2.1, refuge ? 0x5d4c41 : PORTES[(g >> 3) % 4], 0.05); plaque(a, 0, porte, 1.7, 0.6, 0.42, 0x4b647c, 0.06); a.boite([0.05, 0.05, 0.09], [porte + 0.4, 1.02, hd + 0.09], 0xd8c06a);
    if ((g >> 2) % 2 || refuge) a.boite([2, 0.1, 1.1], [porte, 2.55, hd + 0.5], b.toit, [0.24, 0, 0]);
    a.boite([0.14, 0.24, 0.16], [porte + 0.95, 2.05, hd + 0.08], METAL); v.boite([0.1, 0.14, 0.1], [porte + 0.95, 2.03, hd + 0.17], 0xf6e3b0); vitres++;
    for (const s of [-1, 1]) { const x = porte + s * 1.15, y = ySeuil - plancher; a.boite([0.42, 0.42, 0.42], [x, y + 0.2, hd + 0.4], BAC).ajouter(new THREE.IcosahedronGeometry(0.34, 0), [0x5f8f3f, 0xa77fc0, 0xd98aa0][(g + s + 1) % 3], new THREE.Matrix4().makeTranslation(x, y + 0.6, hd + 0.4)); }
    // Cheminée sur le faîte, vers un pignon
    const c = (L / 2 - 1.6) * ((g >> 4) % 2 ? 1 : -1), yc = H + montee + 0.35; a.boite([0.75, 1.7, 0.75], enW ? [c, yc, 0] : [0, yc, c], refuge ? 0x9a917f : b.mur).boite([0.95, 0.14, 0.95], enW ? [c, yc + 0.9, 0] : [0, yc + 0.9, c], b.toit);
    // Marches jusqu'au seuil
    marches = Math.max(1, Math.min(8, Math.ceil((plancher - ySeuil) / 0.18))); const pas = (plancher - ySeuil) / marches;
    for (let i = 0; i < marches; i++) { const h = plancher - ySeuil - i * pas + 0.5; a.boite([1.9, h, 0.34 * (i ? 1 : 2)], [porte, -i * pas - h / 2, hd + (i ? 0.51 + 0.34 * i : 0.34)], 0xcfc6b2); }
  }
  const M = new THREE.Matrix4().makeRotationY(-b.cap + COTES[cote][2]).setPosition(b.x, plancher, b.z), finir = (q: Atelier) => q.maillage().geometry.applyMatrix4(M);
  return { mur: finir(a), verre: vitres ? finir(v) : null, plancher, marches };
}
