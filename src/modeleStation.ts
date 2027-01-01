// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Modèle 3D d'une station-service avec auvent, pompes, marquage et totem de prix. */
import * as THREE from "three";
import { type Etapes, finir } from "./cadence.ts";
import { AtelierEtale, enseigne } from "./formes.ts";
import { CARBURANTS, enRupture, jourCourant, prixCarburant, vend } from "./carburants.ts";
import { placeBoutique, placeTotem, type Station } from "./stations.ts";

/** Couleurs des enseignes de carburant : une par station, tirée de son identifiant. */
const CHARTES = [{ fond: 0xd8372f, sombre: 0x8f1f1b }, { fond: 0x1f5fa8, sombre: 0x143c6c }, { fond: 0x1c8a63, sombre: 0x0f543c }] as const;
const charteDe = (s: Station) => { let h = 0; for (const c of s.id) h = (h * 33 + c.charCodeAt(0)) >>> 0; return CHARTES[h % CHARTES.length]; };
type Charte = (typeof CHARTES)[number];
const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
/** Goutte et nom de l'enseigne, centrés en (x, y), `h` : hauteur des lettres. */
function dessinerMarque(x: CanvasRenderingContext2D, cx: number, cy: number, h: number) {
  x.font = `italic 800 ${h}px sans-serif`; x.textAlign = "left"; x.textBaseline = "middle"; const l = x.measureText("RELAIS").width, g = h * 0.42, x0 = cx - (l + g * 2.5) / 2, gx = x0 + g;
  x.fillStyle = "#ffd45a"; x.beginPath(); x.moveTo(gx, cy - h * 0.62); x.bezierCurveTo(gx + g * 1.5, cy + h * 0.1, gx + g, cy + h * 0.55, gx, cy + h * 0.55); x.bezierCurveTo(gx - g, cy + h * 0.55, gx - g * 1.5, cy + h * 0.1, gx, cy - h * 0.62); x.fill();
  x.fillStyle = "#ffffff"; x.fillText("RELAIS", x0 + g * 2.5, cy + h * 0.04); x.textBaseline = "alphabetic";
}
function toile(l: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] { const c = document.createElement("canvas"); c.width = l; c.height = h; return [c, c.getContext("2d")!]; }
/** Texte lu de loin et de biais : niveaux réduits et filtrage oblique, sinon les chiffres papillotent. */
function lisible(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

const HAUT_TOTEM = 4.6, LARGE_TOTEM = 1.5;
function textureTotem(station: Station, stations: readonly Station[], C: Charte): { texture: THREE.CanvasTexture; peindre(): void } {
  const [c, x] = toile(300, 920);
  /** Une ligne par carburant vendu ; un tiret quand il manque ce jour-là. */
  const peindre = () => {
    x.fillStyle = "#eef1f3"; x.fillRect(0, 0, 300, 920); x.fillStyle = css(C.fond); x.fillRect(0, 0, 300, 150); dessinerMarque(x, 150, 78, 54);
    const l = vend(station, stations), h = Math.min(190, 590 / l.length);
    l.forEach((k, i) => {
      const y = 164 + i * h, F = CARBURANTS[k], manque = enRupture(station, k, jourCourant(), stations);
      x.fillStyle = "#10151c"; x.fillRect(12, y, 276, h - 10); x.fillStyle = css(F.couleur); x.fillRect(12, y, 276, 42);
      x.textAlign = "left"; x.fillStyle = "#ffffff"; x.font = "bold 34px sans-serif"; x.fillText(k === "gazole" ? "Gazole" : k.toUpperCase(), 24, y + 33);
      x.textAlign = "center"; x.fillStyle = manque ? "#ff9a4a" : "#ffe9a0"; x.font = `bold ${Math.min(108, h - 72)}px sans-serif`; x.fillText(manque ? "—" : prixCarburant(station, k).toFixed(2).replace(".", ","), 150, y + 42 + (h - 52) / 2 + Math.min(108, h - 72) * 0.36);
    });
    x.fillStyle = css(C.sombre); x.fillRect(0, 768, 300, 152); x.fillStyle = "#ffffff"; x.textAlign = "center"; x.font = "bold 58px sans-serif"; x.fillText("24 h/24", 150, 866);
  };
  peindre(); return { texture: lisible(c), peindre };
}

/** Images communes à toutes les stations d'une même enseigne : bandeau d'auvent et façade de la boutique. */
const communes = new Map<Charte, { bandeau: THREE.Material; facade: THREE.Material; plafond: THREE.Material }>();
function imagesDe(C: Charte) {
  const deja = communes.get(C); if (deja) return deja;
  const [b, x] = toile(1024, 52); x.fillStyle = css(C.fond); x.fillRect(0, 0, 1024, 52); dessinerMarque(x, 512, 27, 40);
  // Façade de 7,6 × 3,1 m, 100 points par mètre : bandeau, vitrines garnies, porte vitrée au milieu
  const [f, y] = toile(760, 310); y.fillStyle = "#e9ecee"; y.fillRect(0, 0, 760, 310); y.fillStyle = css(C.fond); y.fillRect(0, 0, 760, 62); y.fillStyle = "#ffffff"; y.font = "bold 40px sans-serif"; y.textAlign = "center"; y.textBaseline = "middle"; y.fillText("BOUTIQUE", 380, 33);
  const rayons = ["#c8553d", "#e0a93b", "#4f8f6b", "#3f6fa8", "#d9d2c0", "#8a5a9a"];
  for (const [g, l] of [[30, 262], [468, 262]]) {
    y.fillStyle = "#2b3a44"; y.fillRect(g - 5, 85, l + 10, 180); const d = y.createLinearGradient(0, 90, 0, 260); d.addColorStop(0, "#f3ead0"); d.addColorStop(1, "#b9ad90"); y.fillStyle = d; y.fillRect(g, 90, l, 170);
    for (let r = 0; r < 3; r++) { y.fillStyle = "#6c7378"; y.fillRect(g + 8, 145 + r * 48, l - 16, 5); for (let k = 0; k < 15; k++) { const h = 20 + ((k * 7 + r * 5) % 4) * 4; y.fillStyle = rayons[(k * 5 + r * 2 + (k >> 2)) % rayons.length]; y.fillRect(g + 14 + k * 16, 145 + r * 48 - h, 12, h); } }
    y.fillStyle = "#2b3a44"; y.fillRect(g + l / 2 - 3, 90, 6, 170); y.fillStyle = "#ffffff26"; y.beginPath(); y.moveTo(g + 20, 260); y.lineTo(g + 90, 90); y.lineTo(g + 130, 90); y.lineTo(g + 60, 260); y.fill();
  }
  y.fillStyle = "#2b3a44"; y.fillRect(306, 80, 148, 230); y.fillStyle = "#d9d3bd"; y.fillRect(313, 87, 64, 223); y.fillRect(383, 87, 64, 223); y.fillStyle = "#8d8f86"; y.fillRect(313, 240, 134, 70); y.fillStyle = "#c4c9cc"; y.fillRect(368, 180, 5, 60); y.fillRect(387, 180, 5, 60);
  y.fillStyle = "#1c8a4a"; y.fillRect(322, 100, 46, 20); y.fillStyle = "#ffffff"; y.font = "bold 13px sans-serif"; y.fillText("OUVERT", 345, 111);
  // Dessous de l'auvent, éclairé la nuit par ses neuf projecteurs
  const [p, w] = toile(166, 210); w.fillStyle = "#b9bfc2"; w.fillRect(0, 0, 166, 210);
  for (const i of [44, 83, 122]) for (const j of [41, 105, 169]) { const d = w.createRadialGradient(i, j, 4, i, j, 30); d.addColorStop(0, "#fff6d8"); d.addColorStop(1, "#fff6d800"); w.fillStyle = d; w.fillRect(i - 30, j - 30, 60, 60); w.fillStyle = "#fffbea"; w.fillRect(i - 6, j - 6, 12, 12); }
  const r = { bandeau: enseigne(lisible(b)), facade: enseigne(lisible(f)), plafond: enseigne(lisible(p)) }; communes.set(C, r); return r;
}

export const construireStation = (s: Station, hauteurSol: (x: number, z: number) => number, stations: readonly Station[] = [s]): THREE.Group => finir(etapesStation(s, hauteurSol, stations));
export function* etapesStation(s: Station, hauteurSol: (x: number, z: number) => number, stations: readonly Station[] = [s]): Etapes<THREE.Group> {
  const g = new THREE.Group();
  const y = hauteurSol(s.x, s.z);
  g.position.set(s.x, y, s.z);
  // La station est posée sur la bretelle bitumée : elle en épouse la pente longitudinale
  const sin = Math.sin(s.cap), cos = Math.cos(s.cap);
  const pente = Math.atan2(hauteurSol(s.x + sin * 5, s.z - cos * 5) - hauteurSol(s.x - sin * 5, s.z + cos * 5), 10);
  g.rotation.order = "YXZ";
  g.rotation.set(pente, -s.cap, 0);

  const a = new AtelierEtale(), C = charteDe(s);
  // Zone d'arrêt peinte en jaune autour de (0, 0)
  a.boite([3.2, 0.015, 0.14], [0, 0.045, -2.5], 0xf2b53c);
  a.boite([3.2, 0.015, 0.14], [0, 0.045, 2.5], 0xf2b53c);
  a.boite([0.14, 0.015, 5.1], [-1.6, 0.045, 0], 0xf2b53c);
  a.boite([0.14, 0.015, 5.1], [1.6, 0.045, 0], 0xf2b53c);

  // Quatre piliers d'auvent (correspondent à obstaclesStation), habillés de clair, pied protégé
  for (const x of [-3.1, 3.2]) for (const z of [-4.2, 4.2]) {
    a.galet([0.34, 4.1, 0.34], [x, 2.05, z], 0xe9ecef, [0, 0, 0], 0.06);
    a.boite([0.36, 0.5, 0.36], [x, 2.75, z], C.fond);
    a.galet([0.48, 0.42, 0.48], [x, 0.21, z], 0x9aa0a6, [0, 0, 0], 0.05);
  }

  // Auvent : toit clair, bandeau aux couleurs de l'enseigne souligné de blanc, dessous clair avec ses projecteurs encastrés
  a.galet([8.5, 0.3, 10.7], [0.05, 4.78, 0], 0xe4e8ea, [0, 0, 0], 0.08);
  a.boite([8.64, 0.58, 10.84], [0.05, 4.52, 0], C.fond); a.boite([8.68, 0.06, 10.88], [0.05, 4.21, 0], 0xf8f8f4); a.boite([8.68, 0.05, 10.88], [0.05, 4.82, 0], 0xf8f8f4);
  a.boite([8.3, 0.04, 10.5], [0.05, 4.16, 0], 0xdfe4e8);

  // Îlot en béton aux bouts arrondis, bordure claire, arceaux aux deux bouts
  const X = -3.1, vendus = vend(s, stations);
  a.boite([0.86, 0.16, 3.8], [X, 0.08, 0], 0x8d9298); for (const z of [-1.9, 1.9]) a.tube([X, 0, z], [X, 0.16, z], 0.43, 0x8d9298, 0.43, 16);
  a.boite([0.74, 0.02, 3.7], [X, 0.17, 0], 0xb9bdc0);
  for (const z of [-2.12, 2.12]) a.courbe([[X - 0.3, 0.12, z], [X - 0.3, 0.72, z], [X - 0.2, 0.86, z], [X + 0.2, 0.86, z], [X + 0.3, 0.72, z], [X + 0.3, 0.12, z]], 0.04, 0xf2b53c, 18);
  // Deux distributeurs à double face : socle, corps, écran, pistolets rangés avec leur flexible, un par carburant vendu
  for (const z of [-1.05, 1.05]) {
    a.boite([0.46, 0.12, 0.96], [X, 0.23, z], 0x2b3038);
    a.galet([0.44, 1.02, 1.0], [X, 0.8, z], 0xeef0f1, [0, 0, 0], 0.05);
    a.boite([0.462, 0.1, 1.012], [X, 0.42, z], C.fond);
    a.galet([0.3, 0.62, 0.92], [X, 1.6, z], 0x2b3038, [0, 0, 0], 0.05);
    a.galet([0.4, 0.2, 1.04], [X, 1.99, z], C.fond, [0, 0, 0], 0.06);
    a.boite([0.41, 0.03, 0.9], [X, 1.99, z], 0xfdf3e0);
    for (const c of [-1, 1]) {
      const bord = X + c * 0.152;
      // Écran des litres et du prix, lecteur de carte
      a.boite([0.012, 0.36, 0.56], [bord, 1.66, z - 0.12], 0x0d1a22);
      for (const [y, l] of [[1.76, 0.4], [1.66, 0.32], [1.56, 0.22]]) a.boite([0.006, 0.05, l], [bord + c * 0.008, y, z - 0.12], 0x9fe0c0);
      a.boite([0.02, 0.3, 0.2], [bord, 1.66, z + 0.31], 0x59636e); a.boite([0.012, 0.09, 0.14], [bord + c * 0.01, 1.74, z + 0.31], 0xbfe2f5); a.boite([0.012, 0.03, 0.12], [bord + c * 0.01, 1.6, z + 0.31], 0x11161c);
      const pas = 0.86 / Math.max(3, vendus.length);
      vendus.forEach((k, i) => {
        const q = z + (i - (vendus.length - 1) / 2) * pas, teinte = CARBURANTS[k].couleur, f = X + c * 0.22;
        a.boite([0.014, 0.36, pas * 0.82], [f, 1.05, q], 0x39414b); a.boite([0.016, 0.07, pas * 0.82], [f + c * 0.002, 1.22, q], teinte);
        // Pistolet : poignée de la couleur du carburant, bec vers le bas
        a.galet([0.075, 0.2, 0.06], [f + c * 0.05, 1.07, q], teinte, [0, 0, c * 0.22], 0.02);
        a.tube([f + c * 0.06, 0.98, q], [f + c * 0.015, 0.86, q], 0.014, 0xc3c9ce, 0.012, 6);
        // Flexible : part de la tête, pend le long du corps et remonte à la poignée
        a.courbe([[f - c * 0.03, 1.87, q], [f + c * 0.09, 1.7, q], [f + c * 0.13, 1.1, q + 0.02], [f + c * 0.12, 0.6, q + 0.03], [f + c * 0.09, 0.52, q + 0.01], [f + c * 0.08, 0.7, q - 0.01], [f + c * 0.06, 1.16, q]], 0.016, 0x15181d, 14);
      });
    }
  }
  // Entre les deux : seau et raclette, distributeur de papier, poubelle, extincteur
  a.tube([X, 0.17, 0.2], [X, 0.95, 0.2], 0.03, 0x6d757e, 0.03, 6); a.galet([0.22, 0.26, 0.2], [X, 1.05, 0.2], 0x2f6fb5, [0, 0, 0], 0.03);
  a.tube([X, 0.17, -0.22], [X, 0.72, -0.22], 0.15, 0x3c444d, 0.17, 12); a.tube([X, 0.72, -0.22], [X, 0.76, -0.22], 0.18, 0x23282e, 0.18, 12);
  a.tube([X + 0.24, 0.17, 0.12], [X + 0.24, 0.4, 0.12], 0.1, 0x2f6fb5, 0.12, 10); a.tube([X + 0.24, 0.3, 0.12], [X + 0.3, 0.85, 0.16], 0.012, 0xd8dce2, 0.012, 5);
  a.tube([X - 0.24, 0.17, 0.12], [X - 0.24, 0.56, 0.12], 0.07, 0xc9252b, 0.06, 10);

  // Totem des prix : une lame de 4,6 m sur son îlot, hors de l'auvent
  const T = placeTotem(s), tz = -T.lo;
  a.galet([1.9, 0.16, 0.9], [T.la, 0.08, tz], 0xb9bdc0, [0, 0, 0], 0.05); a.galet([LARGE_TOTEM + 0.1, HAUT_TOTEM + 0.1, 0.3], [T.la, 0.2 + HAUT_TOTEM / 2, tz], C.sombre, [0, 0, 0], 0.05);

  // Boutique : murs clairs, toit débordant, vitrine tournée vers les pompes ; gaz, glaçons et poubelle devant
  const B = placeBoutique(s), F = B ? Math.sign(B.la) : 0;
  if (B) {
    const m = B.la + F * 0.3; a.boite([3.3, 3.1, 7.6], [m, 1.55, 0], 0xe9ecee); a.boite([3.32, 0.22, 7.62], [m, 0.11, 0], 0x8d9298);
    a.galet([3.9, 0.22, 8], [m - F * 0.15, 3.2, 0], 0xd3d8db, [0, 0, 0], 0.05); a.boite([3.92, 0.1, 8.02], [m - F * 0.15, 3.18, 0], C.fond); a.boite([1.1, 0.5, 1.5], [m + F * 0.5, 3.55, 1.6], 0xaab1b6);
    const v = m - F * 1.66; a.boite([0.5, 0.05, 7.6], [v - F * 0.22, 0.03, 0], 0xb9bdc0);
    // Casier à bouteilles de gaz
    a.boite([0.44, 1.1, 1.1], [v - F * 0.24, 0.58, 3.05], 0x59636e); for (const z of [2.72, 3.05, 3.38]) for (const y of [0.32, 0.84]) a.tube([v - F * 0.48, y - 0.18, z], [v - F * 0.48, y + 0.16, z], 0.13, z === 3.05 ? 0x2f6fb5 : 0xd9a514, 0.1, 10);
    // Bac à glaçons, plante et poubelle
    a.galet([0.5, 0.95, 1], [v - F * 0.27, 0.52, -3.05], 0xf4f7f9, [0, 0, 0], 0.05); a.boite([0.02, 0.35, 0.8], [v - F * 0.53, 0.62, -3.05], 0x3f8fd0);
    a.tube([v - F * 0.25, 0.05, 1], [v - F * 0.25, 0.75, 1], 0.17, 0x3c444d, 0.19, 12); a.tube([v - F * 0.25, 0.05, -1], [v - F * 0.25, 0.42, -1], 0.17, 0x9a6b4a, 0.22, 10); a.tube([v - F * 0.25, 0.42, -1], [v - F * 0.25, 1.05, -1], 0.24, 0x3f7f42, 0.06, 7);
  }

  const maille = yield* a.monter();
  g.add(maille);

  const { texture: tex, peindre } = textureTotem(s, stations, C); let peint = jourCourant();
  const matTotem = enseigne(tex), relire = () => { if (peint !== jourCourant()) { peint = jourCourant(); peindre(); tex.needsUpdate = true; } };
  const { bandeau, facade, plafond } = imagesDe(C);
  const poser = (l: number, h: number, m: THREE.Material, p: [number, number, number], tour: number) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(l, h), m); q.position.set(...p); q.rotation.y = tour; g.add(q); return q; };
  for (const c of [1, -1]) {
    poser(LARGE_TOTEM, HAUT_TOTEM, matTotem, [T.la, 0.2 + HAUT_TOTEM / 2, tz + c * 0.157], c > 0 ? 0 : Math.PI).onBeforeRender = relire; // au matin, les prix et les ruptures du jour
    const court = poser(8.64, 0.55, bandeau, [0.05, 4.515, c * 5.427], c > 0 ? 0 : Math.PI), uv = court.geometry.getAttribute("uv"); for (let i = 0; i < 4; i++) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * 8.64 / 10.84); // même image, sans l'écraser
    poser(10.84, 0.55, bandeau, [0.05 + c * 4.327, 4.515, 0], c * Math.PI / 2);
  }
  poser(8.3, 10.5, plafond, [0.05, 4.13, 0], 0).rotation.set(Math.PI / 2, 0, 0);
  if (B) poser(7.6, 3.1, facade, [B.la + F * 0.3 - F * 1.66, 1.55, 0], -F * Math.PI / 2);

  return g;
}
