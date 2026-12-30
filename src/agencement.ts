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

/** Première place libre, chaque départ glissant vers le bas si besoin. La place actuelle est gardée tant qu'elle est libre ; à défaut de place, la moins gênante. */
export function placer(departs: Zone[], occupes: Zone[], ecran: { w: number; h: number }, actuelle: Zone | null = null, marge = 4): Zone {
  if (actuelle && actuelle.w === departs[0].w && actuelle.h === departs[0].h && actuelle.x + actuelle.w <= ecran.w && actuelle.y + actuelle.h <= ecran.h && !occupes.some((o) => chevauche(actuelle, o, marge - 1))) return actuelle;
  for (const d of departs) { const z = descendre(d, occupes, ecran.h - marge, marge); if (z) return z; }
  const gene = (z: Zone) => occupes.reduce((s, o) => s + recouvrement(z, o), 0);
  return departs.reduce((m, d) => (gene(d) < gene(m) ? d : m));
}
