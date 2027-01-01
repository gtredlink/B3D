// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Badges BD, tracés à la main dans un cadre centré de 400 de large : carré rouge à bord chromé, ou ancien badge bleu à coins coupés. Servent aux enseignes peintes comme aux logos en triangles des fourgons. */
type P = [number, number];
export interface Forme { contour: readonly P[]; trous?: readonly (readonly P[])[] }
const courbe = (a: P, b: P, c: P, d: P, n = 5): P[] => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t, k = (j: 0 | 1) => u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t * t * t * d[j]; return [k(0), k(1)]; });
/** Lettre droite de 150 de haut, posée en `x` et penchée. */
const pencher = (x: number, l: readonly P[]): P[] => l.map(([a, b]) => [x + a + (75 - b) * 0.2, b - 75]);
export const LETTRES_BD: readonly Forme[] = [
  { contour: pencher(-119, [[0, 0], [66, 0], ...courbe([66, 0], [94, 0], [106, 16], [106, 37]), ...courbe([106, 37], [106, 56], [98, 68], [84, 73]), ...courbe([84, 73], [102, 79], [112, 93], [112, 110]), ...courbe([112, 110], [112, 136], [94, 150], [66, 150]), [0, 150]]),
    trous: [pencher(-119, [[36, 30], [58, 30], ...courbe([58, 30], [68, 30], [72, 36], [72, 44]), ...courbe([72, 44], [72, 53], [67, 59], [58, 59]), [36, 59]]), pencher(-119, [[36, 88], [62, 88], ...courbe([62, 88], [72, 88], [77, 94], [77, 103]), ...courbe([77, 103], [77, 113], [71, 119], [62, 119]), [36, 119]])] },
  { contour: pencher(3, [[0, 0], [52, 0], ...courbe([52, 0], [94, 0], [116, 28], [116, 75]), ...courbe([116, 75], [116, 122], [94, 150], [52, 150]), [0, 150]]),
    trous: [pencher(3, [[36, 32], [50, 32], ...courbe([50, 32], [70, 32], [79, 48], [79, 75]), ...courbe([79, 75], [79, 102], [70, 118], [50, 118]), [36, 118]])] },
];
/** Rectangle centré aux coins arrondis. */
export const carre = (l: number, h: number, r: number, n = 4): P[] => { const a = l / 2, b = h / 2, q = r * 0.45; return [[-a + r, -b], [a - r, -b], ...courbe([a - r, -b], [a - q, -b], [a, -b + q], [a, -b + r], n), [a, b - r], ...courbe([a, b - r], [a, b - q], [a - q, b], [a - r, b], n), [-a + r, b], ...courbe([-a + r, b], [-a + q, b], [-a, b - q], [-a, b - r], n), [-a, -b + r], ...courbe([-a, -b + r], [-a, -b + q], [-a + q, -b], [-a + r, -b], n).slice(0, -1)] as P[]; };
export const rond = (x: number, y: number, r: number, n = 20): P[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
export const BD = { rouge: "#d3151c", nuit: "#1b2550", vif: "#f0281e", chrome: "#c9ccd0", noir: "#161615", clair: "#f6f6f4" } as const;
/** Hauteur des badges pour 400 de large. */
export const HAUT_BD = 306, HAUT_ANCIEN_BD = 250;
/** Badge actuel, du fond vers le dessus. */
export const COUCHES_BD: readonly { formes: readonly Forme[]; coul: string; ombre?: boolean }[] = [
  { formes: [{ contour: carre(400, 306, 40) }], coul: BD.noir }, { formes: [{ contour: carre(388, 294, 36) }], coul: BD.chrome }, { formes: [{ contour: carre(336, 242, 20) }], coul: BD.rouge },
  { formes: LETTRES_BD, coul: BD.noir, ombre: true }, { formes: LETTRES_BD, coul: BD.clair },
];
/** Ancien badge : « bd » blanc aux ronds rouges, sur un octogone bleu nuit. */
export const COUCHES_ANCIEN_BD: typeof COUCHES_BD = [
  { formes: [{ contour: [[-152, -125], [152, -125], [200, -77], [200, 77], [152, 125], [-152, 125], [-200, 77], [-200, -77]] }], coul: BD.nuit },
  { formes: [{ contour: [[-134, -92], [-92, -92], [-92, 34], [-134, 34]] }, { contour: rond(-74, 26, 60) }, { contour: rond(66, 26, 60) }, { contour: [[80, -92], [113, -92], [155, 86], [118, 86]] }, { contour: [[-20, -92], [66, -92], [75, -58], [-11, -58]] }], coul: BD.clair },
  { formes: [{ contour: rond(-74, 26, 29) }, { contour: rond(66, 26, 29) }], coul: BD.vif },
];
/** Badge peint (BD, ou les `couches` données) dans le coin (`x`, `y`), de largeur `w`. */
export function dessinerBadgeBd(c: CanvasRenderingContext2D, x: number, y: number, w: number, ancien = false, couches = ancien ? COUCHES_ANCIEN_BD : COUCHES_BD, H = ancien ? HAUT_ANCIEN_BD : HAUT_BD) {
  c.save(); c.translate(x, y); c.scale(w / 400, w / 400); c.translate(200, H / 2); c.lineJoin = "round";
  const degrade = (l: readonly [number, string][]) => { const g = c.createLinearGradient(-60, -H / 2, 60, H / 2); for (const [t, k] of l) g.addColorStop(t, k); return g; };
  couches.forEach(({ formes, coul, ombre }, k) => {
    c.save(); if (ombre) c.translate(5, 6);
    c.fillStyle = ancien ? coul : k === 1 ? degrade([[0, "#8d9094"], [0.18, "#ffffff"], [0.42, "#a4a8ac"], [0.6, "#f4f5f6"], [0.82, "#83878b"], [1, "#d8dadc"]]) : k === 2 ? degrade([[0, "#e8332c"], [0.5, BD.rouge], [1, "#9d0a10"]]) : k === 4 ? degrade([[0, "#ffffff"], [0.6, "#ffffff"], [1, "#cfd2d5"]]) : coul;
    c.beginPath(); for (const { contour, trous = [] } of formes) for (const p of [contour, ...trous]) { p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); if (ancien) { c.fill(); c.beginPath(); } }
    c.fill("evenodd"); c.restore();
  });
  c.restore();
}
const ITALIQUE = "'Arial Narrow', 'Helvetica Neue', system-ui, sans-serif", SLOGAN = "BD, C'EST CARRÉ !";
/** Slogan sur son bandeau rouge chromé qui se relève à droite, dans un cadre `w` × `h`. */
export function dessinerBandeauBd(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const forme = (m: number) => { c.beginPath(); c.moveTo(x + w * 0.045 + m, y + h * 0.3 + m); c.quadraticCurveTo(x + w * 0.62, y + h * 0.3 + m, x + w - m * 1.6, y + m * 2.2); c.lineTo(x + w * 0.95 - m, y + h - m); c.lineTo(x + m * 1.4, y + h - m); c.closePath(); };
  const g = c.createLinearGradient(x, y, x, y + h); for (const [t, k] of [[0, "#ffffff"], [0.5, "#8b8f94"], [1, "#e4e6e8"]] as const) g.addColorStop(t, k);
  c.save(); c.fillStyle = g; forme(0); c.fill(); c.fillStyle = BD.rouge; forme(h * 0.055); c.fill();
  c.textAlign = "center"; c.textBaseline = "middle"; c.font = `italic 900 ${h * 0.5}px ${ITALIQUE}`; c.fillStyle = "#ffffff"; c.fillText(SLOGAN, x + w * 0.5, y + h * 0.66, w * 0.82); c.restore();
}
/** Bandeau de façade, 1024 × 256. */
export function dessinerEnseigneBd(c: CanvasRenderingContext2D, lieu: string, ancien: boolean) {
  const texte = (t: string, x: number, y: number, police: string, coul: string, max: number, bord = "") => { c.font = police; if (bord) { c.strokeStyle = bord; c.lineWidth = 7; c.lineJoin = "round"; c.strokeText(t, x, y, max); } c.fillStyle = coul; c.fillText(t, x, y, max); };
  c.textAlign = "left"; c.textBaseline = "middle";
  if (ancien) {
    c.fillStyle = "#f4efe2"; c.fillRect(0, 0, 1024, 256); c.fillStyle = BD.nuit; c.fillRect(0, 242, 1024, 14); dessinerBadgeBd(c, 26, 18, 336, true);
    texte(`GARAGE ${lieu}`, 396, 52, `800 58px ${ITALIQUE}`, BD.nuit, 600); texte(SLOGAN, 394, 128, `italic 900 88px ${ITALIQUE}`, "#c4202a", 604);
    c.fillStyle = "#c4202a"; c.fillRect(394, 174, 604, 8); texte("L'assurance d'un bon diagnostic", 396, 211, `italic 700 42px ${ITALIQUE}`, BD.nuit, 600); return;
  }
  c.fillStyle = "#3a3f47"; c.fillRect(0, 0, 1024, 256); c.fillStyle = "#30353c"; for (let x = 0; x < 1024; x += 32) c.fillRect(x, 0, 5, 256);
  c.fillStyle = "#2b2f36"; c.fillRect(14, 12, 996, 232); c.strokeStyle = "#5b616a"; c.lineWidth = 4; c.strokeRect(14, 12, 996, 232);
  dessinerBadgeBd(c, 38, 26, 268); texte("GARAGE BD", 340, 72, `800 100px ${ITALIQUE}`, "#e6e8ea", 640);
  texte(SLOGAN, 342, 148, `italic 900 62px ${ITALIQUE}`, "#e01b22", 640, "#ffffff"); texte(lieu, 342, 210, `700 40px ${ITALIQUE}`, "#c5cad0", 640);
}
/** Totem de toit, 256 × 256. */
export function dessinerTotemBd(c: CanvasRenderingContext2D, ancien: boolean) {
  c.fillStyle = ancien ? "#f4efe2" : "#eef0f2"; c.fillRect(0, 0, 256, 256);
  if (!ancien) { dessinerBadgeBd(c, 34, 12, 188); dessinerBandeauBd(c, 6, 156, 244, 90); return; }
  dessinerBadgeBd(c, 20, 14, 216, true); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#c4202a"; c.font = `italic 900 40px ${ITALIQUE}`; c.fillText(SLOGAN, 128, 186, 236); c.fillRect(12, 210, 232, 6); c.fillStyle = BD.nuit; c.fillRect(0, 236, 256, 20);
}
