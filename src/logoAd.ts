/** Sigle AD tracé à la main : triangle rouge à bord chromé pointe en bas, lettres italiques claires cernées de noir. Largeur `w`, hauteur ≈ 0,52 w. */
export const RAPPORT_LOGO = 0.52;
type P = [number, number];
function triangle(c: CanvasRenderingContext2D, x0: number, x1: number, y0: number, bas: number, r: number) {
  const m = (x0 + x1) / 2; c.beginPath(); c.moveTo(m, y0); c.arcTo(x1, y0, m, bas, r); c.arcTo(m, bas, x0, y0, r * 1.25); c.arcTo(x0, y0, m, y0, r); c.closePath();
}
const trace = (c: CanvasRenderingContext2D, p: P[]) => { p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
function lettres(c: CanvasRenderingContext2D) {
  c.beginPath();
  trace(c, [[178, 52], [216, 52], [250, 184], [214, 184], [208, 161], [166, 161], [157, 184], [119, 184]]); trace(c, [[193, 93], [176, 134], [203, 134]]);
  c.moveTo(270, 52); c.lineTo(318, 52); c.bezierCurveTo(352, 52, 374, 76, 374, 110); c.bezierCurveTo(374, 154, 346, 184, 304, 184); c.lineTo(258, 184); c.closePath();
  c.moveTo(300, 82); c.lineTo(294, 153); c.lineTo(303, 153); c.bezierCurveTo(326, 153, 339, 138, 339, 113); c.bezierCurveTo(339, 94, 329, 82, 311, 82); c.closePath();
}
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
