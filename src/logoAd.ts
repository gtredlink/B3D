/** Sigle AD tracé à la main : triangle rouge à bord chromé pointe en bas, lettres italiques claires cernées de noir. Largeur `w`, hauteur ≈ 0,52 w. */
export const RAPPORT_LOGO = 0.52;
type P = [number, number];
/** Points d'une courbe de Bézier cubique, sans son départ. */
const courbe = (a: P, b: P, c: P, d: P, n = 7): P[] => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t, k = (j: 0 | 1) => u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t * t * t * d[j]; return [k(0), k(1)]; });
/** Lettres A et D : contour et trou, dans un cadre de 454 de large. Servent à l'enseigne peinte comme au logo en volume des fourgons. */
export const LETTRES_AD: readonly { contour: readonly P[]; trou: readonly P[] }[] = [
  { contour: [[178, 52], [216, 52], [250, 184], [214, 184], [208, 161], [166, 161], [157, 184], [119, 184]], trou: [[193, 93], [176, 134], [203, 134]] },
  { contour: [[270, 52], [318, 52], ...courbe([318, 52], [352, 52], [374, 76], [374, 110]), ...courbe([374, 110], [374, 154], [346, 184], [304, 184]), [258, 184]],
    trou: [[300, 82], [294, 153], [303, 153], ...courbe([303, 153], [326, 153], [339, 138], [339, 113]), ...courbe([339, 113], [339, 94], [329, 82], [311, 82])] },
];
/** Triangle pointe en bas aux coins arrondis : mêmes sommets que `triangle`. */
export function contourTriangle(x0: number, x1: number, y0: number, bas: number, r: number, n = 3): P[] {
  const m = (x0 + x1) / 2, S: P[] = [[x0, y0], [x1, y0], [m, bas]], out: P[] = [];
  S.forEach((s, i) => {
    const vers = (q: P): P => { const l = Math.hypot(q[0] - s[0], q[1] - s[1]); return [(q[0] - s[0]) / l, (q[1] - s[1]) / l]; }, a = vers(S[(i + 2) % 3]), b = vers(S[(i + 1) % 3]), demi = Math.acos(a[0] * b[0] + a[1] * b[1]) / 2, t = r / Math.tan(demi), A: P = [s[0] + a[0] * t, s[1] + a[1] * t], B: P = [s[0] + b[0] * t, s[1] + b[1] * t];
    out.push(A, ...courbe(A, [A[0] - a[0] * t * 0.55, A[1] - a[1] * t * 0.55], [B[0] - b[0] * t * 0.55, B[1] - b[1] * t * 0.55], B, n));
  });
  return out;
}
function triangle(c: CanvasRenderingContext2D, x0: number, x1: number, y0: number, bas: number, r: number) {
  const m = (x0 + x1) / 2; c.beginPath(); c.moveTo(m, y0); c.arcTo(x1, y0, m, bas, r); c.arcTo(m, bas, x0, y0, r * 1.25); c.arcTo(x0, y0, m, y0, r); c.closePath();
}
const trace = (c: CanvasRenderingContext2D, p: readonly P[]) => { p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
function lettres(c: CanvasRenderingContext2D) { c.beginPath(); for (const { contour, trou } of LETTRES_AD) { trace(c, contour); trace(c, trou); } }
export function dessinerLogoAd(c: CanvasRenderingContext2D, x: number, y: number, w: number) {
  c.save(); c.translate(x, y); c.scale(w / 454, w / 454); c.translate(-20, -20);
  const degrade = (a: number, b: number, l: [number, string][]) => { const g = c.createLinearGradient(0, a, 0, b); for (const [t, k] of l) g.addColorStop(t, k); return g; };
  c.fillStyle = "#161615"; triangle(c, -8, 501, 22, 268, 20); c.fill();
  c.fillStyle = degrade(20, 250, [[0, "#c2c2c2"], [0.12, "#ededed"], [0.4, "#ffffff"], [0.62, "#c4c4c4"], [0.85, "#6d6d6d"], [1, "#2e2e2d"]]); triangle(c, -4, 497, 21, 262, 18); c.fill();
  c.fillStyle = "#ffffff"; triangle(c, 46, 447, 37, 231, 9); c.fill();
  c.fillStyle = degrade(40, 222, [[0, "#d9000d"], [0.5, "#d9000d"], [1, "#8f0008"]]); triangle(c, 52, 441, 40, 227, 8); c.fill();
  c.lineJoin = "round";
  c.save(); c.translate(-4, 4); c.fillStyle = c.strokeStyle = "#161615"; c.lineWidth = 12; lettres(c); c.stroke(); c.fill("evenodd"); c.restore();
  c.fillStyle = degrade(52, 184, [[0, "#c8c8c8"], [0.22, "#f1f1f1"], [0.5, "#ffffff"], [1, "#ffffff"]]); lettres(c); c.fill("evenodd");
  c.restore();
}

/** Couleurs de l'ancienne enseigne : les deux tons connus du réseau (Pantone 1795 C et 280 C). */
export const ANCIEN_AD = { rouge: "#d22630", bleu: "#012169" } as const;
/**
 * Enseigne d'avant 2013, VERSION PLAUSIBLE : aucune image fiable n'a été retrouvée. Faits établis : triangle rouge sans chrome (« opération Triangle Rouge », 1992)
 * et mot « autodistribution » manuscrit, « auto » en rouge et « distribution » en bleu. Le reste (filet, lettres à plat, disposition) est reconstitué :
 * si une photo d'époque apparaît, il n'y a que cette fonction et `COUCHES_ANCIEN` (`portraits/decalques.ts`) à corriger.
 * Largeur `w`, hauteur ≈ 0,52 w, mot compris.
 */
export function dessinerAncienLogoAd(c: CanvasRenderingContext2D, x: number, y: number, w: number) {
  c.save(); c.translate(x, y); c.scale(w / 454, w / 454);
  c.save(); c.translate(70, 0); c.scale(0.69, 0.69); c.translate(-20, -30);
  c.fillStyle = "#ffffff"; triangle(c, 0, 494, 26, 262, 14); c.fill(); c.fillStyle = ANCIEN_AD.rouge; triangle(c, 20, 474, 36, 250, 10); c.fill();
  c.fillStyle = "#ffffff"; lettres(c); c.fill("evenodd"); c.restore();
  c.fillStyle = "#ffffff"; c.beginPath(); c.roundRect(4, 166, 446, 66, 10); c.fill();
  c.font = "italic 700 58px 'Brush Script MT', 'Segoe Script', 'Comic Sans MS', cursive"; c.textBaseline = "middle"; c.textAlign = "left";
  const a = c.measureText("auto").width, d = c.measureText("distribution").width, k = Math.min(1, 424 / (a + d)); c.translate(227 - ((a + d) * k) / 2, 199); c.scale(k, 1);
  c.fillStyle = ANCIEN_AD.rouge; c.fillText("auto", 0, 0); c.fillStyle = ANCIEN_AD.bleu; c.fillText("distribution", a, 0);
  c.restore();
}
