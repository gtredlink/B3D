// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Carte simple pour désigner un point : tuiles du Plan IGN (France, et le monde aux petites échelles), à glisser et agrandir. */
const TUILES = "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png";

export function carteSimple(choisir: (lat: number, lon: number) => void): HTMLElement {
  const boite = document.createElement("div"), toile = document.createElement("canvas"), barre = document.createElement("div"); boite.className = "explo-carte"; barre.className = "choix";
  const W = 512, H = 384; toile.width = W; toile.height = H; toile.setAttribute("aria-label", "Carte : touchez le point de départ");
  // Centre en tuiles Web Mercator au niveau `z`.
  let z = 5, cx = (((2.5 + 180) / 360) * 2 ** z), cy = ((1 - Math.asinh(Math.tan((46.6 * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z, marque: [number, number] | null = null;
  const images = new Map<string, HTMLImageElement>(), c = toile.getContext("2d")!;
  const dessiner = () => {
    c.fillStyle = "#2b333e"; c.fillRect(0, 0, W, H); const x0 = cx - W / 512, y0 = cy - H / 512;
    for (let i = Math.floor(x0); i < x0 + W / 256; i++) for (let j = Math.floor(y0); j < y0 + H / 256; j++) {
      if (i < 0 || j < 0 || i >= 2 ** z || j >= 2 ** z) continue; const k = `${z}/${i}/${j}`; let im = images.get(k);
      if (!im) { im = new Image(); im.referrerPolicy = "no-referrer"; im.onload = dessiner; im.src = `${TUILES}&TILEMATRIX=${z}&TILECOL=${i}&TILEROW=${j}`; images.set(k, im); if (images.size > 120) images.delete(images.keys().next().value!); }
      if (im.complete && im.naturalWidth) c.drawImage(im, (i - x0) * 256, (j - y0) * 256);
    }
    if (marque) { const [a, b] = marque; c.beginPath(); c.arc((a * 2 ** z - x0) * 256, (b * 2 ** z - y0) * 256, 9, 0, Math.PI * 2); c.fillStyle = "#e8b23a"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#111"; c.stroke(); }
  };
  const zoomer = (d: number) => { const n = Math.min(17, Math.max(4, z + d)); if (n === z) return; if (marque) { cx = marque[0] * 2 ** z; cy = marque[1] * 2 ** z; } cx *= 2 ** (n - z); cy *= 2 ** (n - z); z = n; dessiner(); };
  let geste: { x: number; y: number; cx: number; cy: number; glisse: boolean } | null = null;
  const local = (e: PointerEvent) => { const r = toile.getBoundingClientRect(); return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height }; };
  toile.onpointerdown = (e) => { const p = local(e); geste = { ...p, cx, cy, glisse: false }; toile.setPointerCapture(e.pointerId); };
  toile.onpointermove = (e) => { if (!geste) return; const p = local(e), dx = p.x - geste.x, dy = p.y - geste.y; if (Math.hypot(dx, dy) > 8) geste.glisse = true; if (geste.glisse) { cx = geste.cx - dx / 256; cy = geste.cy - dy / 256; dessiner(); } };
  toile.onpointerup = (e) => {
    const g = geste; geste = null; if (!g || g.glisse) return; const p = local(e), x = (cx + (p.x - W / 2) / 256) / 2 ** z, y = (cy + (p.y - H / 2) / 256) / 2 ** z;
    marque = [x, y]; dessiner(); choisir((Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI, x * 360 - 180);
  };
  toile.onwheel = (e) => { e.preventDefault(); zoomer(e.deltaY < 0 ? 1 : -1); };
  for (const [t, d, nom] of [["+", 1, "Agrandir"], ["−", -1, "Réduire"]] as const) { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.title = nom; b.onclick = () => zoomer(d); barre.append(b); }
  boite.append(toile, barre); dessiner();
  return boite;
}
