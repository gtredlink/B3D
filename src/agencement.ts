// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Rangement des informations à l'écran : un élément mobile prend la première place libre parmi celles qu'on lui propose, et n'en bouge que si
 * quelque chose vient l'occuper. Logique pure, en pixels CSS.
 */
export interface Zone { x: number; y: number; w: number; h: number }

export const chevauche = (a: Zone, b: Zone, marge = 0) => a.x < b.x + b.w + marge && b.x < a.x + a.w + marge && a.y < b.y + b.h + marge && b.y < a.y + a.h + marge;
const recouvrement = (a: Zone, b: Zone) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** Descend `z` sous tout ce qui l'occupe, jusqu'à `bas` ; null s'il n'y a pas la place. */
export function descendre(z: Zone, occupes: Zone[], bas: number, marge = 4): Zone | null {
  let y = z.y;
  for (let tour = 0; tour <= occupes.length; tour++) {
    const gene = occupes.find((o) => chevauche({ ...z, y }, o, marge)); if (!gene) return y + z.h <= bas ? { ...z, y } : null;
    y = gene.y + gene.h + marge + 0.01;
  }
  return null;
}

/** Remonte `z` au-dessus de tout ce qui l'occupe, jusqu'à `haut` ; null s'il n'y a pas la place. */
export function monter(z: Zone, occupes: Zone[], haut: number, marge = 4): Zone | null {
  let y = z.y;
  for (let tour = 0; tour <= occupes.length; tour++) {
    const gene = occupes.find((o) => chevauche({ ...z, y }, o, marge)); if (!gene) return y >= haut ? { ...z, y } : null;
    y = gene.y - z.h - marge - 0.01;
  }
  return null;
}

/** Place libre la plus proche de `z`, n'importe où à l'écran : contre un bord ou contre une zone occupée ; null si tout est pris. */
export function auPlusPres(z: Zone, occupes: Zone[], ecran: { w: number; h: number }, marge = 4): Zone | null {
  const X = [z.x, marge, ecran.w - z.w - marge], Y = [z.y, marge, ecran.h - z.h - marge], jeu = marge + 1e-6;
  for (const o of occupes) { X.push(o.x + o.w + jeu, o.x - z.w - jeu); Y.push(o.y + o.h + jeu, o.y - z.h - jeu); }
  let mieux: Zone | null = null, d = Infinity;
  for (const x of X) {
    if (x < marge || x + z.w > ecran.w - marge) continue;
    for (const y of Y) {
      const e = Math.hypot(x - z.x, y - z.y), q = { x, y, w: z.w, h: z.h };
      if (e < d && y >= marge && y + z.h <= ecran.h - marge && !occupes.some((o) => chevauche(q, o, marge))) { mieux = q; d = e; }
    }
  }
  return mieux;
}

/** Première place libre, chaque départ glissant vers le bas si besoin, sinon la plus proche du premier. La place actuelle est gardée tant qu'elle est libre ; à défaut de place, la moins gênante. */
export function placer(departs: Zone[], occupes: Zone[], ecran: { w: number; h: number }, actuelle: Zone | null = null, marge = 4): Zone {
  if (actuelle && actuelle.w === departs[0].w && actuelle.h === departs[0].h && actuelle.x + actuelle.w <= ecran.w && actuelle.y + actuelle.h <= ecran.h && !occupes.some((o) => chevauche(actuelle, o, marge - 1))) return actuelle;
  for (const d of departs) { const z = descendre(d, occupes, ecran.h - marge, marge); if (z) return z; }
  const ailleurs = auPlusPres(departs[0], occupes, ecran, marge); if (ailleurs) return ailleurs;
  const gene = (z: Zone) => occupes.reduce((s, o) => s + recouvrement(z, o), 0);
  return departs.reduce((m, d) => (gene(d) < gene(m) ? d : m));
}
