// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Partie cycle et mécanique des motos : roues, fourche, bras oscillant, moteur par architecture, échappement et cadre. */
import * as THREE from "three";
import { Bouche } from "./flammes.ts";
import { ACIER, ALU, CARBONE, CHROME, DISQUE, FONTE, Forge, GOMME, NOIRBRILLANT, NOIRMAT, OR, PLASTIQUE, MIROIR, anodise, lisser, matiere, place, type Matiere, type P3 } from "./motoFormes.ts";
import type { Gabarit } from "./motoGabarit.ts";
import { COURBE, TE_BAS } from "./motoPli.ts";
import { silencieuxLigne } from "./motoSilencieux.ts";
import { ficheTableau, vitres } from "./motoTableau.ts";

const TAU = Math.PI * 2;
type P2 = [number, number];
const miroir = (d: P2[]): P2[] => [...d, ...d.slice(0, -1).reverse().map(([x, y]) => [-x, y] as P2)];
const pol = (x: number, r: number, a: number): P3 => [x, Math.cos(a) * r, Math.sin(a) * r];
/** Demi-largeur du moyeu arrière : plan du disque à droite, de la couronne à gauche. */
export const xMoyeu = (G: Gabarit) => Math.max(G.lAr / 2 + 0.012, 0.088);
const classique = (G: Gabarit) => G.genre === "retro" || G.genre === "custom" || G.genre === "scrambler";

export function roue(G: Gabarit, avant: boolean) {
  const F = new Forge(), r = avant ? G.rAv : G.rAr, l = avant ? G.lAv : G.lAr, H = 0.045 + 0.32 * l, rj = r - H, rin = rj - 0.03, C = !avant && G.janteAr ? { ...G.C, jante: G.janteAr } : G.C;
  // Pneu à profil rond, flancs galbés.
  F.de(GOMME).tour(lisser(miroir([[-0.34 * l, rj - 0.004], [-0.46 * l, rj + 0.12 * H], [-0.5 * l, rj + 0.36 * H], [-0.47 * l, rj + 0.6 * H], [-0.36 * l, rj + 0.81 * H], [-0.19 * l, rj + 0.95 * H], [0, rj + H]]), 2), { seg: 36 });
  if (G.crampons) for (let i = 0; i < 26; i++) for (const s of [-1, 0, 1]) {
    const a = ((i + (s ? 0.5 : 0)) / 26) * TAU, R = r - (s ? 0.11 * H : 0) + 0.003;
    F.boite([l * 0.24, 0.016, 0.03], pol(s * 0.3 * l, R, a), [a, 0, 0]);
  }
  // Jante : creux, rebords, liseré.
  F.de(C.jante).tour(miroir([[-0.4 * l, rj + 0.012], [-0.385 * l, rj - 0.003], [-0.3 * l, rj - 0.013], [-0.14 * l, rj - 0.027], [0, rin]]), { seg: 36 });
  if (G.teintes?.lisere) F.de(G.teintes.lisere).sym(() => { F.tour([[0.4 * l, rj + 0.013], [0.415 * l, rj + 0.004], [0.395 * l, rj - 0.006], [0.34 * l, rj - 0.011]], { seg: 36 }); });
  const wh = avant ? l + 0.024 : 2 * xMoyeu(G) - 0.012, rm = G.rayons ? 0.04 : 0.036;
  F.de(G.rayons ? (classique(G) ? CHROME : ALU) : C.jante).tour([[-wh / 2, 0.016], [-wh / 2, rm * 0.8], [-wh * 0.36, rm], [wh * 0.36, rm], [wh / 2, rm * 0.8], [wh / 2, 0.016]], { seg: 16, vif: true });
  if (G.rayons) {
    F.de(CHROME);
    for (let i = 0; i < 36; i++) {
      const s = i % 2 ? 1 : -1, a = (i / 36) * TAU, d = i % 4 < 2 ? 0.5 : -0.5;
      F.barre(pol(s * wh * 0.36, rm * 0.95, a + d), pol(s * 0.012, rin + 0.003, a), 0.0026, 0.0026, 4);
    }
  } else if (G.dessinJante) {
    // Bâtons moulés : section plate, plus large au moyeu ; en Y, la branche se dédouble à mi-hauteur.
    const { n, forme, l: lb, y = 0.5 } = G.dessinJante, bat = (x: number, r0: number, a0: number, r1: number, a1: number, e0: number, e1: number) => F.tube([pol(x, r0, a0), pol(x, (r0 + r1) / 2, (a0 + a1) / 2), pol(x, r1, a1)], [e0, (e0 + e1) / 2, e1], { n: 8, sub: 2, ex: 1.5, bouts: false });
    F.de(C.jante);
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.25) / n) * TAU, e = (Math.PI / n) * 0.55, rm2 = rin * y, bout = rin + 0.006;
      if (forme === "droite") bat(0, rm * 0.7, a, bout, a, lb, lb * 0.75);
      else if (forme === "double") for (const s of [-1, 1]) bat(0, rm * 0.7, a + s * e * 0.5, bout, a + s * e * 0.62, lb * 0.75, lb * 0.6);
      else { bat(0, rm * 0.7, a, rm2, a, lb * 1.1, lb * 0.95); for (const s of [-1, 1]) bat(0, rm2 * 0.94, a + s * 0.02, bout, a + s * e, lb * 0.72, lb * 0.6); }
    }
  } else {
    const nb = G.branches, d = G.paires ? (Math.PI / nb) * 0.52 : 0;
    F.de(C.jante);
    for (let i = 0; i < nb; i++) for (const s of G.paires ? [-1, 1] : [0]) {
      const a = (i / nb) * TAU;
      F.tube([pol(0, rm * 0.7, a + s * d * 0.45), pol(0, rin * 0.55, a + s * d * 0.8 + (G.paires ? 0 : 0.07)), pol(0, rin + 0.006, a + s * d)], [0.012, 0.008, 0.0085], { n: 6, sub: 3, ex: 2.3, bouts: false });
    }
  }
  const frette = G.teintes?.frette ?? (G.genre === "sport" || G.variante === "italien" ? OR : classique(G) ? ALU : NOIRMAT), onde = G.genre === "sport" || G.genre === "sm" || G.f.visuel.style === "mt" || G.f.visuel.style === "triple";
  const disque = (x: number, rd: number) => {
    const ri = rd * 0.7, t = 0.0028;
    F.de(DISQUE).tour([[x - t, ri], [x - t, rd], [x + t, rd], [x + t, ri], [x - t, ri]], { seg: 40, vif: true, onde: onde ? (a, rr) => rr * (1 + (rr > ri + 1e-6 ? 0.016 : -0.02) * Math.cos(a * 10)) : undefined });
    F.de(frette);
    if (avant && G.fretteAjouree) {
      F.tour([[x - 0.0035, 0.03], [x - 0.0035, ri + 0.004], [x + 0.0035, ri + 0.004], [x + 0.0035, 0.03]], { seg: 30, vif: true }).de(NOIRMAT);
      for (let i = 0; i < 10; i++) { const p = pol(0, (ri + 0.04) / 2 + 0.008, (i / 10) * TAU); F.barre([x - 0.0042, p[1], p[2]], [x + 0.0042, p[1], p[2]], 0.0125, 0.0125, 8); }
    } else for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; F.barre(pol(x, 0.03, a + 0.25), pol(x, ri + 0.004, a), 0.0075, 0.006, 4); }
    F.tour([[x - 0.004, 0.024], [x - 0.004, 0.04], [x + 0.004, 0.04], [x + 0.004, 0.024]], { seg: 14, vif: true });
  };
  if (avant && G.parallelogramme) {
    // Tambour : flasque d'aluminium à droite, fond noir à gauche.
    const d = l / 2 + 0.01, r0 = 0.092;
    F.de(NOIRMAT).tour([[-d, 0.02], [-d, r0 * 0.8], [-d + 0.012, r0], [0, r0]], { seg: 22, vif: true }).de(ALU).tour([[0, r0], [0.012, r0], [0.014, r0 + 0.006], [0.024, r0 + 0.006], [d - 0.006, r0 * 0.93], [d, r0 * 0.6], [d + 0.004, 0.034], [d + 0.004, 0.014]], { seg: 22, vif: true });
  } else if (avant) for (const s of G.disques === 2 ? [-1, 1] : [G.coteDisque ?? -1]) disque(s * (l / 2 + 0.016), Math.min(G.rDisque, rin - 0.012));
  else {
    const xh = xMoyeu(G);
    if (G.genre === "retro" && !G.disqueAr) F.de(ALU).tour([[xh - 0.07, 0.05], [xh - 0.065, 0.088], [xh - 0.02, 0.092], [xh - 0.012, 0.07], [xh - 0.008, 0.03]], { seg: 24, vif: true }); else disque(coteMono(G) < 0 ? 0.022 - xh : xh, G.genre === "custom" ? 0.13 : 0.115);
    // Moteur logé dans le moyeu : grand tambour cerclé, ni couronne ni chaîne.
    if (G.transmission === "moyeu") F.de(NOIRMAT).tour([[-0.075, 0.03], [-0.075, 0.12], [-0.055, 0.14], [0.055, 0.14], [0.075, 0.12], [0.075, 0.03]], { seg: 36, vif: true }).de(ALU).sym(() => F.tour([[0.072, 0.098], [0.08, 0.098], [0.08, 0.112], [0.072, 0.112]], { seg: 36, vif: true }));
    else if (G.transmission !== "cardan") {
      const rc = G.transmission === "courroie" ? 0.135 : 0.1, dents = G.transmission === "chaine";
      F.de(G.teintes?.couronne ?? (G.transmission === "courroie" ? ALU : G.genre === "sport" ? OR : ACIER)).tour([[-xh - 0.003, 0.045], [-xh - 0.003, rc], [-xh + 0.003, rc], [-xh + 0.003, 0.045]], { seg: 60, vif: true, onde: dents ? (a, rr) => rr > 0.06 ? rr + 0.004 * Math.sign(Math.cos(a * 30)) : rr : undefined });
    }
  }
  return F.geometrie();
}

/** Miroir face au pilote : [inclinaison, orientation] en radians, et point décalé de `d` devant la glace. `eps` redresse ce que l'angle de colonne couche. */
export const glace = (eps: number) => {
  const rx = -(eps + 0.07), ry = -0.2;
  return { rot: (rz = 0): P3 => [rx, ry, rz], devant: ([x, y, z]: P3, d: number): P3 => [x + Math.sin(ry) * d, y - Math.sin(rx) * Math.cos(ry) * d, z + Math.cos(rx) * Math.cos(ry) * d] };
};

/** Partie haute de la direction, dans le repère de la fourche (y le long de la colonne). */
export function fourcheHaut(F: Forge, G: Gabarit) {
  const { xT, L, C, genre } = G, chr = classique(G), T = ficheTableau(G), tes = (chr && G.f.id !== "alouette350") || T.te === "alu" ? ALU : NOIRMAT, bouchon = T.bouchons === null ? anodise(0x2a2c33) : anodise(T.bouchons), [gx, gy, gz] = G.poignee;
  const para = G.parallelogramme;
  // Parallélogramme : deux pattes étroites sur la colonne, qui portent les biellettes et le haut du ressort.
  if (para) F.de(NOIRBRILLANT).galet([0.13, 0.03, 0.075], [0, 0.047, 0.004], [0, 0, 0], 0.012).galet([0.13, 0.036, 0.07], [0, -0.165, 0.008], [0, 0, 0], 0.014).galet([0.036, 0.022, 0.075], [0, 0.047, -0.05], [0, 0, 0], 0.008, 2).barre([-0.062, PARA.haut[0], PARA.arriere[0]], [0.062, PARA.haut[0], PARA.arriere[0]], 0.012, 0.012, 10).barre([-0.062, PARA.bas[0], PARA.arriere[1]], [0.062, PARA.bas[0], PARA.arriere[1]], 0.012, 0.012, 10).de(ALU).barre([0, 0.06, 0.035], [0, 0.082, 0.035], 0.032, 0.026, 18);
  else F.de(tes).galet([2 * xT + 0.075, 0.028, 0.09], [0, 0.047, 0.012], [0, 0, 0], 0.012).galet([2 * xT + 0.072, 0.036, 0.085], [0, -0.165, 0.012], [0, 0, 0], 0.014);
  F.de(ACIER).barre([0, -0.18, 0.035], [0, 0.07, 0.035], 0.016).de(chr ? CHROME : ALU).barre([0, 0.06, 0.035], [0, 0.072, 0.035], 0.02, 0.018, 8);
  // Anneaux serrés sous le té : c'est là que la fourche plie dans un choc (voir motoPli.ts).
  const tube = (y0: number, y1: number, r: number, seg: number) => F.tour([y1, TE_BAS - COURBE, TE_BAS - COURBE / 2, TE_BAS, y0].map((y): P2 => [y, r]), { seg, p: [xT, 0, 0], rot: [0, 0, Math.PI / 2] }); // ouvert en haut : le bouchon le couvre
  if (!para) F.sym(() => {
    if (G.inv) {
      F.de(C.fourche); tube(0.068, -L + 0.31, 0.0275, 12); F.de(NOIRMAT).barre([xT, -L + 0.31, 0], [xT, -L + 0.292, 0], 0.029, 0.027, 10);
      F.de(bouchon).barre([xT, 0.068, 0], [xT, 0.08, 0], 0.0288, 0.018, 10);
    } else {
      F.de(CHROME); tube(0.062, -L + 0.2, 0.0205, 12); F.de(ALU).barre([xT, 0.062, 0], [xT, 0.072, 0], 0.022, 0.017, 10);
      if (G.soufflets) {
        // Soufflets de fourche.
        const p: P2[] = []; for (let i = 0; i <= 12; i++) p.push([-0.185 - (i / 12) * (L - 0.5), i % 2 ? 0.031 : 0.024]);
        F.de(GOMME).tour(p, { seg: 10, p: [xT, 0, 0], rot: [0, 0, Math.PI / 2] });
      }
    }
  });

  // Guidon : cintre tubulaire ou bracelets.
  const bracelets = genre === "sport" || G.variante === "cafe" || G.f.id === "mono500", dir = new THREE.Vector3(), g = new THREE.Vector3(gx, gy, gz), noirGuidon = chr ? CHROME : anodise(0x1c1d22);
  let pts: P3[];
  if (bracelets) pts = [[xT, gy + 0.03, 0.0], [gx, gy, gz]];
  else if (genre === "custom") pts = G.f.id === "mammouth"
    ? [[0, 0.075, 0.03], [0.11, 0.075, 0.03], [gx * 0.62, gy - 0.012, gz * 0.35], [gx * 0.9, gy - 0.004, gz * 0.8], [gx, gy, gz]]
    : G.f.id === "coyote"
      ? [[0, 0.078, 0.03], [0.1, 0.086, 0.03], [gx * 0.62, gy - 0.006, gz * 0.35], [gx * 0.92, gy - 0.002, gz * 0.8], [gx, gy, gz]]
      : [[0, 0.085, 0.03], [0.1, 0.1, 0.03], [gx * 0.62, gy + 0.02, gz * 0.35], [gx * 0.92, gy + 0.005, gz * 0.8], [gx, gy, gz]];
  else { const yb = Math.max(0.085, gy - (genre === "sm" || genre === "trail" ? 0.07 : genre === "retro" || genre === "scrambler" ? 0.075 : 0.045)), zb = 0.03; pts = [[0, yb, zb], [0.085, yb, zb], [gx * 0.52, gy - 0.012, gz * 0.42 + zb * 0.5], [gx * 0.8, gy, gz * 0.82], [gx, gy, gz]]; }
  dir.set(...pts[pts.length - 1]).sub(new THREE.Vector3(...pts[pts.length - 2])).normalize();
  const le = (k: number, d: P3 = [0, 0, 0]): P3 => [g.x + dir.x * k + d[0], g.y + dir.y * k + d[1], g.z + dir.z * k + d[2]];
  const levier = () => F.de(chr ? CHROME : anodise(0x26272c)).tube([le(-0.15, [0, 0, -0.018]), le(-0.1, [0, -0.004, -0.05]), le(-0.005, [0, -0.008, -0.047])], [0.007, 0.005, 0.0042], { n: 6, sub: 3 });
  if (G.robotisee) levier(); // frein seul, à droite
  F.sym(() => {
    F.de(noirGuidon).tube(pts, 0.0115, { n: 8, sub: 4, bouts: false });
    if (bracelets) F.de(ALU).barre([xT, gy + 0.045, 0], [xT, gy + 0.015, 0], 0.034, 0.034, 12);
    else F.de(tes).barre([0.05, 0.05, 0.02], [0.05, pts[0][1] + 0.012, pts[0][2]], 0.016, 0.02, 8);
    F.de(GOMME).barre(le(-0.118), le(0.004), 0.0172, 0.0172, 10).de(chr ? CHROME : ALU).barre(le(0.004), le(0.024), 0.016, 0.013, 10);
    // Levier, cocotte, commodo.
    if (!G.robotisee) levier();
    F.de(PLASTIQUE).galet([0.04, 0.032, 0.042], le(-0.145), [0, 0, 0], 0.01, 2);
    if (genre === "trail" || genre === "sm") {
      // Protège-mains.
      const c = genre === "sm" && G.f.id !== "chacal" && G.f.id !== "hyper950" ? C.corps : PLASTIQUE;
      F.de(c).voile([[le(-0.15, [0, 0.035, -0.035]), le(-0.07, [0, 0.04, -0.075]), le(0.02, [0, 0.03, -0.03])], [le(-0.15, [0, -0.005, -0.06]), le(-0.07, [0, -0.005, -0.095]), le(0.03, [0, -0.005, -0.035])], [le(-0.15, [0, -0.045, -0.035]), le(-0.07, [0, -0.05, -0.07]), le(0.02, [0, -0.04, -0.02])]], { sub: 3 });
    }
    if (genre !== "sport" && genre !== "gt" && G.variante !== "enduro" && G.variante !== "cafe" && G.f.id !== "mono500" && G.retros?.h !== 0) {
      // Rétroviseur sur tige.
      const b = le(-0.15, [0, 0.012, -0.012]), h = G.retros ? G.retros.h : chr ? (G.f.id === "coyote" ? 0.075 : 0.115) : G.f.visuel.style === "mt" ? 0.06 : 0.095, t: P3 = [b[0] + 0.05, b[1] + h, b[2] - 0.005];
      const mr = chr ? (G.f.id === "coyote" ? NOIRMAT : CHROME) : NOIRMAT;
      F.de(mr).tube([b, [b[0] + 0.012, b[1] + h * 0.55, b[2] - 0.015], t], 0.0048, { n: 6, sub: 3 });
      const g2 = glace(G.eps), c: P3 = chr ? [t[0] + 0.03, t[1] + 0.02, t[2]] : [t[0] + 0.035, t[1] + 0.012, t[2]];
      if (chr || G.retros?.rond) F.de(mr).bille(0.052, c, [1, 1, 0.32], g2.rot()).de(MIROIR).bille(0.046, g2.devant(c, 0.012), [1, 1, 0.12], g2.rot());
      else F.bille(0.06, c, [1, 0.56, 0.3], g2.rot(0.12)).de(MIROIR).bille(0.053, g2.devant(c, 0.014), [1, 0.52, 0.1], g2.rot(0.12));
    }
    if (G.variante === "cafe" || G.f.id === "mono500") {
      // Rétroviseur embout de guidon, style café racer.
      const mb = le(0.008), mh: P3 = [mb[0] + 0.01, mb[1] + 0.055, mb[2] - 0.012];
      F.de(CHROME).barre(mb, mh, 0.0045, 0.0045, 6).bille(0.032, [mh[0] + 0.022, mh[1] + 0.012, mh[2]], [1, 0.85, 0.22], glace(G.eps).rot(), 10).de(MIROIR).bille(0.026, glace(G.eps).devant([mh[0] + 0.022, mh[1] + 0.012, mh[2]], 0.008), [1, 0.8, 0.1], glace(G.eps).rot(), 8);
    }
  });
  // Coupe-circuit rouge à droite ; grand bloc de menus à gauche sur les machines à écran couleur.
  F.de(matiere(0xc4271b, 0.5)).galet([0.013, 0.008, 0.012], le(-0.145, [0, 0.019, 0.006]), [0, 0, 0], 0.003, 1);
  if (T.type === "arc" || T.type === "barre" || T.type === "epure" || T.type === "mixte") { const b = le(-0.145, [0, 0.018, 0.008]); F.de(matiere(0x565b64, 0.6)).galet([0.018, 0.008, 0.018], [-b[0], b[1], b[2]], [0, 0, 0], 0.003, 1); }
  if (!bracelets) F.de(matiere(0xd9d9cf, 0.45)).barre(le(-0.16, [0, 0.022, -0.022]), le(-0.16, [0, 0.052, -0.022]), 0.017, 0.017, 10);
  if (genre === "sm" || genre === "trail" || genre === "scrambler") F.de(ALU).barre([-gx * 0.5, gy + 0.02, gz * 0.4 + 0.015], [gx * 0.5, gy + 0.02, gz * 0.4 + 0.015], 0.007);
}

/** Bloc compteur : coque découpée comme les vitres de l'écran (posé en (0, T.y, T.z), incliné de 0,82 rad). */
export function tableauDeBord(F: Forge, G: Gabarit) {
  const T = ficheTableau(G), bord = T.cerclage === "chrome" ? CHROME : T.cerclage === "alu" ? ALU : NOIRMAT, V = vitres(T);
  F.dans(place([0, T.y, T.z], [-0.82, 0, 0]), () => {
    // Boîtier commun derrière les cadrans d'un même bloc ; les ronds rétro restent séparés.
    if (T.type === "aiguille" || T.type === "mixte") F.de(PLASTIQUE).galet([T.l - 0.03, T.h * 0.8, 0.028], [0, 0, -0.018], [0, 0, 0], 0.013, 1);
    for (const v of V) {
      if (v.rond) F.de(bord).tour([[-0.045, v.rx * 0.5], [-0.03, v.rx * 1.02], [-0.004, v.rx * 1.12], [0.003, v.rx * 1.12], [0.004, v.rx * 1.01]], { seg: 24, p: [v.x, v.y, 0], rot: [0, -Math.PI / 2, 0] });
      else F.de(PLASTIQUE).galet([2 * v.rx + 0.018, 2 * v.ry + 0.018, 0.026], [v.x, v.y, -0.0135], [0, 0, 0], 0.011, 1);
    }
    if (T.visiere) F.de(PLASTIQUE).voile([[[-T.l / 2 - 0.008, T.h / 2 + 0.006, -0.01], [0, T.h / 2 + 0.012, -0.01], [T.l / 2 + 0.008, T.h / 2 + 0.006, -0.01]], [[-T.l / 2, T.h / 2 + 0.01, 0.026], [0, T.h / 2 + 0.018, 0.03], [T.l / 2, T.h / 2 + 0.01, 0.026]]], { sub: 3 });
  });
  // Platine : un col moulé et deux bras relient toujours le bloc à la moto, au té supérieur ou, compteur fixe, au fond du carénage.
  const c = Math.cos(0.82), s = Math.sin(0.82), dos = (x: number, ly: number, lz: number): P3 => [x, T.y + ly * c + lz * s, T.z - ly * s + lz * c];
  const fixe = G.genre === "sport" || G.genre === "gt" || G.genre === "trail", xb = Math.min(0.05, T.l * 0.32), pied = (x: number): P3 => fixe ? [x * 1.15, T.y - 0.17, T.z - 0.03] : [x * 0.8, 0.05, -0.024];
  const col = (x: number, r: number, ex: number) => { const h = dos(x, T.h * 0.12, -0.03), b = pied(x); F.tube([b, [x, T.y - 0.5 * T.h * c - 0.02, T.z + 0.004], h], [r, r * 0.9, r * 1.1], { n: 10, sub: 3, ex }); };
  F.de(NOIRMAT); col(0, 0.0145, 2.3); F.sym(() => col(xb, 0.0065, 1));
}

/** Partie basse de fourche, suspendue : origine à l'axe de roue, y le long de la colonne. */
/** Arc du garde-boue avant autour de l'axe de roue, en radians : derrière la verticale (négatif), puis devant. Relevé sur photos de profil : le bord avant
 *  s'arrête peu après le sommet du pneu, le reste descend derrière la fourche ; les classiques et customs enveloppent davantage. */
function ARC_GARDE_BOUE(G: Gabarit): [number, number] {
  const { genre, variante: v } = G;
  if (G.f.id === "mono500") return [-0.95, 0.5];
  if (genre === "retro") return [-1.7, 0.72];
  if (genre === "custom") return v === "muscle" ? [-1.0, 0.42] : v === "bobber" ? [-1.15, 0.5] : v === "tourer" ? [-1.45, 0.72] : [-1.35, 0.62];
  if (genre === "scrambler") return [-1.05, 0.7];
  if (genre === "trail") return v === "rallye" ? [-1.0, 0.95] : [-1.2, 0.5];
  if (genre === "gt") return v === "bagger" ? [-1.35, 0.58] : [-1.25, 0.5];
  return genre === "sport" ? [-1.1, 0.42] : [-1.15, 0.48];
}
export function fourcheBas(F: Forge, G: Gabarit, gardeBoue?: () => void) {
  const { xT, L, rAv: r, lAv: l, C, genre } = G, chr = classique(G), st = G.f.visuel.style;
  const fourreau = G.teintes?.fourreau ?? (chr ? (G.variante === "bobber" || G.f.id === "mammouth" || G.f.id === "alouette350" ? NOIRMAT : ALU) : st === "mt" ? matiere(0x26282d, 0.42, 0.6) : matiere(0x3a3d44, 0.4, 0.7));
  if (G.parallelogramme) {
    // Fourche rigide triangulée : tube avant droit jusqu'à la biellette haute, tube arrière jusqu'à la basse, entretoises, le tout monte d'un bloc.
    const h = (y: number) => L + y, [hy, hz] = PARA.haut, [by, bz] = PARA.bas, pont = by - 0.05, zp = (hz * h(pont)) / h(hy);
    F.sym(() => {
      F.de(NOIRBRILLANT).tube([[xT, 0, 0], [xT, h(by), bz], [xT, h(hy) + 0.012, hz - 0.002]], [0.0105, 0.0125, 0.011], { n: 10, sub: 3 }).tube([[xT, 0, 0.008], [xT, h(by) * 0.6, bz * 0.6 + 0.024], [xT, h(by) - 0.03, bz + 0.036], [xT, h(by) - 0.004, bz + 0.006]], 0.0098, { n: 10, sub: 3 });
      F.galet([0.02, 0.062, 0.05], [xT, 0.006, 0.002], [0, 0, 0], 0.008, 2);
      F.de(C.accent).barre([xT + 0.0115, 0.06, (bz * 0.06) / h(by)], [xT + 0.0118, h(by) - 0.02, bz * 0.965], 0.0016, 0.0016, 4);
      F.de(ACIER).barre([xT - 0.012, h(hy), hz], [xT + 0.024, h(hy), hz], 0.0085, 0.0085, 10).barre([xT - 0.012, h(by), bz], [xT + 0.024, h(by), bz], 0.0085, 0.0085, 10);
    });
    F.de(NOIRBRILLANT).barre([-xT, h(hy), hz], [xT, h(hy), hz], 0.0095, 0.0095, 10).barre([-xT, h(pont), zp], [xT, h(pont), zp], 0.011, 0.011, 10).galet([0.05, 0.014, 0.05], [0, h(pont) + 0.012, zp], [0, 0, 0], 0.006, 1);
    // Biellette de came et câble du tambour.
    F.de(ACIER).barre([l / 2 + 0.018, 0.045, 0.045], [l / 2 + 0.02, 0.085, 0.07], 0.006, 0.005, 6).de(NOIRMAT).tube([[l / 2 + 0.02, 0.085, 0.07], [xT + 0.012, 0.22, 0.045], [xT + 0.012, h(by) - 0.02, bz + 0.03]], 0.0032, { n: 5, sub: 3 });
  } else F.sym(() => {
    if (G.inv) F.de(CHROME).barre([xT, 0.05, 0], [xT, L - 0.25, 0], 0.0215, 0.0215, 12).de(fourreau).galet([0.05, 0.1, 0.062], [xT, 0.02, 0], [0, 0, 0], 0.016);
    else F.de(fourreau).barre([xT, -0.012, 0], [xT, 0.31, 0], 0.027, 0.03, 14).galet([0.045, 0.07, 0.06], [xT, 0.0, 0.004], [0, 0, 0], 0.016).de(GOMME).barre([xT, 0.31, 0], [xT, 0.325, 0], 0.031, 0.026, 12);
  });
  F.de(ACIER).barre([-xT - 0.028, 0, 0], [xT + 0.028, 0, 0], 0.011, 0.011, 10);
  // Étriers.
  const rd = Math.min(G.rDisque, r - 0.045 - 0.32 * l - 0.042), R = rd - 0.022, an = 0.42, coul = G.teintes?.etrier ?? (genre === "sport" || G.variante === "italien" ? OR : chr ? ALU : matiere(0x1a1b1f, 0.35, 0.5));
  if (!G.parallelogramme) for (const s of G.disques === 2 ? [-1, 1] : [G.coteDisque ?? -1]) {
    const x = s * (l / 2 + 0.018);
    F.de(coul).galet([0.052, 0.092, 0.05], [x, R * Math.sin(an), R * Math.cos(an)], [-an, 0, 0], 0.014);
    F.de(fourreau).galet([0.02, 0.05, 0.07], [s * (xT - 0.012), R * Math.sin(an) * 0.9, R * Math.cos(an) * 0.55], [-an, 0, 0], 0.008, 2);
  }
  // Enduro : garde-boue haut solidaire de la fourche (voir phareFourche).
  if (gardeBoue) { F.dans(new THREE.Matrix4().makeRotationX(-G.eps), gardeBoue); return; }
  if (genre === "sm") return;
  // Garde-boue ajusté au pneu, dans des axes verticaux ; garde-boue haut déporté au-dessus de la roue pour scrambler/rallye.
  const haut = genre === "scrambler" || (genre === "trail" && G.variante === "rallye");
  const coulGB = G.f.id === "alouette350" ? matiere(0x34353a, 0.55, 0.4) : G.f.id === "mono500" ? NOIRMAT : genre === "custom" ? C.corps : genre === "scrambler" || (genre === "trail" && G.variante === "rallye") ? C.corps : chr ? CHROME : genre === "trail" ? PLASTIQUE : C.corps, w = l / 2 + 0.016;
  const cafe = G.f.id === "mono500", [f0, f1] = G.arcGardeBoue ?? ARC_GARDE_BOUE(G), jupe = genre === "sport" || genre === "gt" || genre === "naked";
  const lignes: P3[][] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, a = f0 + (f1 - f0) * t, fin = chr && !haut ? 1 : haut ? 0.7 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.1)) ** 0.7 : 0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.12)) ** 0.7, wi = w * fin;
    const d = (jupe ? 0.085 * Math.exp(-(((a + G.eps) / 0.3) ** 2)) : 0) + (G.variante === "tourer" ? 0.05 : 0.012), Rt = r + 0.02, Rs = r - 0.012;
    lignes.push([[-wi, Rs - d], [-wi * 0.96, Rs + 0.012], [-wi * 0.6, Rt - 0.004], [0, Rt], [wi * 0.6, Rt - 0.004], [wi * 0.96, Rs + 0.012], [wi, Rs - d]].map(([x, R2]) => [x, Math.cos(a) * R2, -Math.sin(a) * R2] as P3));
  }
  const sh = G.variante === "rallye" ? 0.115 : 0.095;
  const mF = haut ? new THREE.Matrix4().makeTranslation(0, sh, 0).multiply(new THREE.Matrix4().makeRotationX(-G.eps)) : new THREE.Matrix4().makeRotationX(-G.eps);
  F.dans(mF, () => {
    F.de(coulGB).voile(lignes, { sub: 3, subV: 2 });
    if (chr && !haut) F.de(cafe || G.f.id === "alouette350" ? NOIRMAT : CHROME).sym(() => { for (const a of cafe || G.arcGardeBoue ? [-0.2] : [f0 + 0.12, f1 - 0.15]) F.barre([w + 0.006, 0.01, 0], [w + 0.004, Math.cos(a) * (r - 0.02), -Math.sin(a) * (r - 0.02)], 0.004, 0.004, 5); });
  });
  if (haut) {
    const yy = sh + (r + 0.02) * Math.cos(G.eps);
    F.de(ALU).sym(() => {
      F.barre([xT, yy - 0.075, 0.035], [w * 0.92, yy - 0.025, 0.02], 0.006, 0.006, 6);
      F.barre([xT, yy - 0.055, -0.035], [w * 0.9, yy - 0.02, -0.075], 0.006, 0.006, 6);
    });
  }
}

/** Côté du monobras : 0 sans, 1 à droite (flat à cardan), -1 à gauche (sportives et roadsters à chaîne). */
export const coteMono = (G: Gabarit): -1 | 0 | 1 => (G.monobras ?? (G.variante === "gs" || G.f.id === "panigale_v4" || G.f.id === "ouragan")) ? (G.monobrasDroite ?? G.variante === "gs" ? 1 : -1) : 0;

/** Bras oscillant, transmission et lèche-roue : origine au pivot, axe de roue en (0, yA, zA). */
export function brasOscillant(F: Forge, G: Gabarit) {
  const yA = G.rAr - 0.4, zA = G.zAr - 0.17, xh = xMoyeu(G), xa = xh + 0.036, chr = classique(G), sport = G.genre === "sport", st = G.f.visuel.style;
  if (G.rigide) {
    // Pas de bras : l'axe, ses écrous et le pignon de sortie seulement, le triangle arrière appartient au cadre.
    F.de(ACIER).barre([-xa - 0.022, yA, zA], [xa + 0.022, yA, zA], 0.011, 0.011, 10).barre([-xa - 0.018, yA, zA], [-xa - 0.004, yA, zA], 0.017, 0.017, 6).barre([xa + 0.004, yA, zA], [xa + 0.018, yA, zA], 0.017, 0.017, 6);
    F.tour([[-xh - 0.004, 0.012], [-xh - 0.004, 0.03], [-xh + 0.004, 0.03], [-xh + 0.004, 0.012]], { seg: 12, vif: true, p: [0, 0, -0.075] }).barre([-xh - 0.006, 0, -0.075], [-0.06, 0, -0.075], 0.013, 0.013, 10);
    return;
  }
  const coul = G.teintes?.bras ? G.teintes.bras : chr || G.cadre === "berceau" ? NOIRMAT : st === "mt" ? matiere(0x34363c, 0.45, 0.6) : sport || G.genre === "gt" || st === "triple" ? ALU : matiere(0x2c2e34, 0.45, 0.6);
  const cm = coteMono(G), mono = cm !== 0;
  if (mono) {
    // À gauche, le bras passe à l'extérieur de la chaîne et le moyeu est le miroir de celui de droite.
    const dx = cm > 0 ? 0 : 0.026, moyeu: [number, number][] = [[0.07, 0.03], [0.06, 0.085], [0, 0.09], [-0.03, 0.07], [-0.035, 0.03]];
    F.de(G.teintes?.bras ?? ALU).tube([[cm * (xa - 0.03 + dx), 0, -0.02], [cm * (xa - 0.01 + dx), yA * 0.5 + 0.01, zA * 0.5], [cm * (xa - 0.02 + dx), yA, zA - 0.05]], [0.05, 0.046, 0.05], { n: 14, sub: 3 }).tour(cm > 0 ? moyeu : moyeu.map(([u, r]) => [-u, r] as [number, number]).reverse(), { seg: 20, p: [cm * (xh - 0.02 + dx), yA, zA] });
  }
  else F.de(coul).sym(() => {
    if (chr) F.tube([[xa - 0.02, 0, 0], [xa, yA * 0.5, zA * 0.5], [xa, yA, zA + 0.03]], 0.019, { n: 10, sub: 2 });
    else F.coque([[-0.03, -0.04, 0.04, 0.02, 5, 1, 1, 0.5, xa - 0.03], [zA * 0.3, yA * 0.3 - 0.042, yA * 0.3 + (sport ? 0.085 : 0.05), 0.019, 5, 1, sport ? 0.7 : 1, 0.5, xa - 0.008], [zA * 0.72, yA * 0.72 - 0.036, yA * 0.72 + (sport ? 0.06 : 0.04), 0.017, 5, 1, 1, 0.5, xa], [zA + 0.055, yA - 0.03, yA + 0.03, 0.014, 5, 1, 1, 0.5, xa]], { n: 12, sub: 3 });
    F.galet([0.012, 0.045, 0.07], [xa + 0.016, yA, zA + 0.01], [0, 0, 0], 0.005, 2);
  });
  F.galet([2 * xa - 0.04, 0.07, 0.07], [0, yA * 0.2 + 0.004, zA * 0.21], [0, 0, 0], 0.02);
  F.de(ACIER).barre([-xa - 0.03, yA, zA], [xa + 0.03, yA, zA], 0.012, 0.012, 10);
  if (mono || G.transmission === "moyeu") void 0;
  else if (G.transmission === "cardan") {
    F.de(coul).tube([[-xa + 0.01, 0, 0], [-xa, yA, zA - 0.06]], 0.04, { n: 14 }).de(ALU).tour([[-0.06, 0.03], [-0.05, 0.075], [0, 0.08], [0.035, 0.06], [0.04, 0.03]], { seg: 20, p: [-xh + 0.01, yA, zA] });
  } else {
    // Pignon de sortie et carter de chaîne ; la chaîne elle-même est un maillage à part (voir `chaine`).
    const courroie = G.transmission === "courroie", rc = courroie ? 0.137 : 0.103, rp = courroie ? 0.045 : 0.036, zp = -0.075, x = -xh;
    F.de(ACIER).tour([[x - 0.004, 0.012], [x - 0.004, rp - 0.006], [x + 0.004, rp - 0.006], [x + 0.004, 0.012]], { seg: 12, vif: true, p: [0, 0, zp] });
    if (!chr) F.de(PLASTIQUE).voile([[[x - 0.022, 0.05, 0.02], [x - 0.022, yA * 0.5 + 0.105, zA * 0.5], [x - 0.02, yA + rc + 0.03, zA - 0.06]], [[x + 0.018, 0.058, 0.02], [x + 0.018, yA * 0.5 + 0.115, zA * 0.5], [x + 0.016, yA + rc + 0.04, zA - 0.06]]], { sub: 3, subV: 1 });
  }
  // Étrier arrière.
  const rd = G.genre === "custom" ? 0.13 : 0.115;
  if (G.genre !== "retro" || G.disqueAr) F.de(G.teintes?.etrier ?? (sport ? OR : NOIRMAT)).galet([0.045, 0.06, 0.045], [cm < 0 ? 0.022 - xh : xh, yA + (rd - 0.018) * 0.42, zA - (rd - 0.018) * 0.9], [0.43, 0, 0], 0.012, 2);
  // Lèche-roue.
  if (!chr && G.genre !== "sm" && G.variante !== "rallye") {
    const w = G.lAr / 2 + 0.012, R = G.rAr + 0.028, lignes: P3[][] = [];
    for (let i = 0; i <= 5; i++) {
      const a = 1.5 - i * 0.3, k = i === 5 ? 0.7 : 1;
      lignes.push([[-w * k, R - 0.05], [-w * 0.8 * k, R - 0.004], [0, R + 0.004], [w * 0.8 * k, R - 0.004], [w * k, R - 0.05]].map(([xx, rr]) => [xx, yA + Math.cos(a) * rr, zA - Math.sin(a) * rr] as P3));
    }
    F.de(sport && st === "v4" ? matiere(0x202226, 0.35, 0.3, 1) : PLASTIQUE).voile(lignes, { sub: 3, subV: 2 });
  }
}

/** Chaîne ou courroie, dans le repère du bras : ses UV suivent la longueur pour que la texture de maillons défile avec la roue. */
export function chaine(G: Gabarit) {
  if (G.transmission === "cardan" || G.transmission === "moyeu") return null;
  const yA = G.rAr - 0.4, zA = G.zAr - 0.17, x = -xMoyeu(G), courroie = G.transmission === "courroie", rc = courroie ? 0.137 : 0.103, rp = courroie ? 0.045 : 0.036, zp = -0.075, b: [number, number][] = [];
  const al = Math.atan2(yA, zA - zp), be = Math.asin((rc - rp) / Math.hypot(yA, zA - zp));
  for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + al + be - (i / 10) * (Math.PI - 2 * be); b.push([yA + Math.sin(a) * rc, zA + Math.cos(a) * rc]); }
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + al - be - (i / 6) * (Math.PI + 2 * be); b.push([Math.sin(a) * rp, zp + Math.cos(a) * rp]); }
  const hx = courroie ? 0.015 : 0.0085, hh = courroie ? 0.005 : 0.0105, pas = courroie ? 0.028 : 0.032, n = b.length, pos: number[] = [], nor: number[] = [], uv: number[] = [];
  let s = 0;
  const coin = (i: number, cx: number, ch: number): P3 => {
    const a = b[(i + n - 1) % n], c = b[(i + 1) % n], ty = c[0] - a[0], tz = c[1] - a[1], l = Math.hypot(ty, tz) || 1;
    return [x + cx * hx, b[i % n][0] - (tz / l) * ch * hh, b[i % n][1] + (ty / l) * ch * hh];
  };
  for (let i = 0; i < n; i++) {
    const j = i + 1, d = Math.hypot(b[j % n][0] - b[i][0], b[j % n][1] - b[i][1]), u0 = s / pas, u1 = (s + d) / pas; s += d;
    for (const [c0, c1, nx, nh] of [[[1, 1], [-1, 1], 0, 1], [[-1, -1], [1, -1], 0, -1], [[1, -1], [1, 1], 1, 0], [[-1, 1], [-1, -1], -1, 0]] as [[number, number], [number, number], number, number][]) {
      const A = coin(i, c0[0], c0[1]), B = coin(i, c1[0], c1[1]), C = coin(j, c1[0], c1[1]), D = coin(j, c0[0], c0[1]), ty = b[j % n][0] - b[i][0], tz = b[j % n][1] - b[i][1], l = Math.hypot(ty, tz) || 1;
      for (const [P, u, v] of [[A, u0, 0], [B, u0, 1], [C, u1, 1], [A, u0, 0], [C, u1, 1], [D, u1, 0]] as [P3, number, number][]) { pos.push(...P); nor.push(nx, (-tz / l) * nh, (ty / l) * nh); uv.push(u, v); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return { geo: g, rayon: rc, pas, courroie };
}

/** Combiné ressort-amortisseur entre deux points. */
function ressort(F: Forge, coul: Matiere, a: P3, b: P3, r: number, spires: number) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), u = new THREE.Vector3(1, 0, 0), w = new THREE.Vector3().crossVectors(d, u).normalize(), pts: P3[] = [];
  F.de(ACIER).barre(a, b, r * 0.45, r * 0.45, 8).de(NOIRMAT).barre(va.clone().addScaledVector(d, 0.55).toArray() as P3, b, r * 0.7, r * 0.7, 8);
  const n = spires * 8;
  for (let i = 0; i <= n; i++) { const t = i / n, an = t * spires * TAU; pts.push(va.clone().addScaledVector(d, 0.06 + t * 0.8).addScaledVector(u, Math.cos(an) * r).addScaledVector(w, Math.sin(an) * r).toArray() as P3); }
  F.de(coul).tube(pts, r * 0.2, { n: 5, sub: 1 });
}

/** Parallélogramme de la fourche, dans le repère de la colonne : axes avant (y, z) des biellettes haute et basse, abscisses de leurs axes arrière sur la colonne. */
export const PARA = { haut: [0.03, -0.112], bas: [-0.158, -0.082], arriere: [-0.036, -0.006] } as const;
/** Pièces mobiles de la fourche à parallélogramme : les quatre biellettes d'un bloc (cisaillées par `pencherBiellettes`), et le ressort tendu à chaque image. */
export function parallelogramme(G: Gabarit) {
  if (!G.parallelogramme) return null;
  const F = new Forge(), R = new Forge(), x = G.xT - 0.019, zr = -0.075, y0 = PARA.bas[0] - 0.036, y1 = 0.038, l0 = y1 - y0;
  F.sym(() => { for (const [[y, z], za] of [[PARA.haut, PARA.arriere[0]], [PARA.bas, PARA.arriere[1]]] as const) for (const xx of [x, G.xT + 0.018]) F.de(xx > G.xT ? CHROME : NOIRBRILLANT).barre([xx, y, z], [xx, y, za], 0.0075, 0.0075, 6).barre([xx - 0.007, y, z], [xx + 0.007, y, z], 0.013, 0.013, 8).barre([xx - 0.007, y, za], [xx + 0.007, y, za], 0.013, 0.013, 8); F.de(ACIER).barre([0.05, PARA.haut[0], PARA.arriere[0]], [G.xT + 0.024, PARA.haut[0], PARA.arriere[0]], 0.008, 0.008, 8).barre([0.05, PARA.bas[0], PARA.arriere[1]], [G.xT + 0.024, PARA.bas[0], PARA.arriere[1]], 0.008, 0.008, 8); });
  const pts: P3[] = [], spires = 8; for (let i = 0; i <= spires * 7; i++) { const t = i / (spires * 7), a = t * spires * TAU, r = 0.017 + 0.011 * Math.sin(Math.PI * t); pts.push([Math.cos(a) * r, (t - 0.5) * l0, Math.sin(a) * r]); }
  R.de(G.C.ressort).tube(pts, 0.0042, { n: 4, sub: 1 }).de(ACIER).barre([0, -l0 / 2, 0], [0, l0 / 2, 0], 0.006, 0.006, 8);
  return { biellettes: F.geometrie(), ressort: R.geometrie(), bas: [0, y0, zr] as P3, haut: [0, y1, zr] as P3, l0 };
}
/** Biellettes inclinées d'une montée `e` de la roue : un cisaillement qui laisse leurs axes arrière en place. */
export function pencherBiellettes(m: THREE.Object3D, e: number) {
  const { haut: [hy, hz], bas: [by, bz], arriere: [ah, ab] } = PARA, kh = e / (ah - hz), kb = e / (ab - bz), k = (kh + kb) / 2, b = (ah * k - ab * k) / (hy - by), c = ah * k - b * hy;
  m.matrixAutoUpdate = false; m.matrix.set(1, 0, 0, 0, 0, 1 + b, -k, c, 0, 0, 1, 0, 0, 0, 0, 1);
}

/** Paire d'amortisseurs arrière, modelée le long de y (ancrage haut en -l0/2) pour être tendue à chaque image entre le cadre et le bras. */
export function amortisseurs(G: Gabarit) {
  if (G.amortisseurs !== 2) return null;
  const A = G.amorto ?? { haut: [G.hs - 0.09, 0.4], bas: [G.rAr + 0.045, G.zAr - 0.1] }, haut: P3 = [0, ...A.haut], bas: P3 = [0, A.bas[0] - 0.4, A.bas[1] - 0.17], l0 = Math.hypot(haut[1] - bas[1] - 0.4, haut[2] - bas[2] - 0.17), F = new Forge(), x = xMoyeu(G) + (G.genre === "custom" ? 0.022 : 0.072);
  F.sym(() => ressort(F, G.C.ressort, [x, -l0 / 2, 0], [x, l0 / 2, 0], 0.028, 9));
  return { geo: F.geometrie(), haut, bas, l0 };
}

/** Moteur selon l'architecture ; renvoie les sorties d'échappement. */
export function moteur(F: Forge, G: Gabarit): P3[] {
  const { yC, zC, arch, C } = G, ports: P3[] = [], chr = classique(G);
  if (arch === "elec") {
    // Batterie nervurée, moteur à carter rond, contrôleur.
    const h = 0.3 + G.gros * 0.06, l = 0.4 + G.gros * 0.06, w = 0.25 + G.gros * 0.03, yb = 0.28 + h / 2, zb = zC + 0.0;
    F.de(matiere(0x25272c, 0.5, 0.5)).galet([w, h, l], [0, yb, zb], [0.12, 0, 0], 0.03);
    F.de(ALU).sym(() => { for (let i = 0; i < 7; i++) F.galet([0.014, h * 0.82, 0.022], [w / 2 + 0.003, yb, zb - l * 0.36 + i * l * 0.12], [0.12, 0, 0], 0.005, 1); });
    F.de(C.accent).galet([w + 0.012, 0.028, l * 0.9], [0, yb + h * 0.38, zb - 0.045], [0.12, 0, 0], 0.01, 2);
    F.de(ALU).tour(miroir([[-0.13, 0.05], [-0.12, 0.095], [-0.05, 0.105], [0, 0.105]]), { seg: 24, p: [0, 0.37, 0.115] }).de(C.accent).tour([[0.118, 0.085], [0.135, 0.07], [0.14, 0.03]], { seg: 20, p: [0, 0.37, 0.115] }).tour([[-0.118, 0.085], [-0.135, 0.07], [-0.14, 0.03]], { seg: 20, p: [0, 0.37, 0.115] });
    return ports;
  }
  const larg = { mono: 0.2, twin: 0.27, vtwin: 0.24, ltwin: 0.23, triple: 0.31, quatre: 0.37, v4: 0.3, boxer: 0.2, flat6: 0.24, elec: 0 }[arch] * (0.9 + 0.1 * Math.min(1, G.cyl / 700));
  const lc = arch === "boxer" || arch === "flat6" ? 1.15 : 1, k = 0.86 + 0.16 * Math.min(1.2, G.cyl / 800);
  // Carters : silhouette moulée, couvercles ronds, carter d'huile.
  const sil: P2[] = ([[-0.15, -0.03], [-0.15, 0.07], [-0.06, 0.115], [0.1, 0.125], [0.235, 0.1], [0.27, 0.02], [0.25, -0.075], [0.12, -0.125], [-0.02, -0.14], [-0.12, -0.11]] as P2[]).map(([z, y]) => [zC + z * k * lc, yC + y * k]);
  F.de(C.moteur).plaque(sil, 0, larg, 0.014, true);
  F.galet([larg * 0.72, 0.07, 0.22 * k], [0, yC - 0.15 * k, zC + 0.02], [0, 0, 0], 0.02, 2);
  if (arch !== "boxer" && arch !== "flat6") {
    F.de(C.carter).tour([[0, 0.1 * k], [0.022, 0.097 * k], [0.04, 0.07 * k], [0.046, 0.0]], { seg: 24, p: [larg / 2 - 0.004, yC + 0.005, zC + 0.135 * k] });
    F.tour([[0, 0.082 * k], [-0.025, 0.078 * k], [-0.045, 0.05 * k], [-0.05, 0.0]], { seg: 24, p: [-larg / 2 + 0.004, yC, zC - 0.02] });
    F.de(PLASTIQUE).galet([0.03, 0.1, 0.13], [-larg / 2 - 0.006, yC + 0.01, zC + 0.185 * k], [0.3, 0, 0], 0.014, 2);
    F.de(ACIER).tour([[0, 0.034], [-0.07, 0.034], [-0.078, 0.026]], { seg: 12, p: [larg * 0.2, yC - 0.1 * k, zC - 0.15 * k], rot: [0, Math.PI / 2, 0] });
  }
  /** Un banc de cylindres : pied (y, z), inclinaison vers l'avant, largeur, nombre de sorties. */
  const banc = (y: number, z: number, incl: number, w: number, n: number, sortieAvant: boolean, x0 = 0, ech = 1) => {
    const m = place([x0, y, z], [-incl, 0, 0]), d = 0.15 * k * ech, hb = 0.125 * k * ech, hc = 0.085 * k * ech;
    F.dans(m, () => {
      if (G.air) {
        F.de(C.moteur).galet([w - 0.02, hb + hc, d - 0.03], [0, (hb + hc) / 2, 0], [0, 0, 0], 0.012, 1);
        F.de(chr && G.variante !== "bobber" && G.f.id !== "hibou" ? ALU : C.moteur === ALU ? ALU : FONTE);
        const na = Math.round((hb + hc) / 0.019);
        for (let i = 0; i < na; i++) F.galet([w + 0.028, 0.007, d + (i > na * 0.62 ? 0.035 : 0.02)], [0, 0.012 + (i * (hb + hc - 0.015)) / (na - 1), 0], [0, 0, 0], 0.003, 1);
        F.de(C.carter).galet([w - 0.005, 0.05 * k, d - 0.015], [0, hb + hc + 0.022 * k, 0], [0, 0, 0], 0.02, 2);
      } else {
        F.de(C.moteur).galet([w, hb, d], [0, hb / 2, 0], [0, 0, 0], 0.014, 2).galet([w + 0.012, hc, d + 0.022], [0, hb + hc / 2, 0], [0, 0, 0], 0.016, 2);
        F.de(G.variante === "italien" || G.variante === "hyper" ? matiere(0x2a2b30, 0.4, 0.5) : C.carter).galet([w - 0.02, 0.045 * k, d - 0.03], [0, hb + hc + 0.018 * k, 0], [0, 0, 0], 0.018, 2);
      }
    });
    for (let i = 0; i < n; i++) {
      const x = x0 + (n === 1 ? 0 : (i / (n - 1) - 0.5) * (w - 0.075));
      ports.push(new THREE.Vector3(x, hb + hc * 0.45, (sortieAvant ? -1 : 1) * (d / 2 + 0.008)).applyMatrix4(m).toArray() as P3);
    }
  };
  const yb = yC + 0.085 * k, zb = zC - 0.035 * k;
  if (arch === "mono") banc(yb, zb, G.genre === "retro" ? 0.1 : G.genre === "sm" ? 0.12 : 0.26, 0.125 + 0.03 * Math.min(1, G.cyl / 500), 1, true, 0, 1 + 0.25 * Math.min(1, G.cyl / 600));
  else if (arch === "twin") banc(yb, zb, G.genre === "retro" || G.genre === "scrambler" ? 0.12 : 0.36, larg - 0.03, 2, true);
  else if (arch === "triple") banc(yb, zb, 0.34, larg - 0.02, 3, true);
  // Quatre-cylindres à air des classiques et des roadsters 2000 : bloc haut, presque droit, qui monte jusque sous le réservoir.
  else if (arch === "quatre" && (G.genre === "retro" || G.cadre === "berceau" && G.genre === "naked")) banc(yb, zb - 0.01, G.genre === "retro" ? 0.24 : 0.36, larg - 0.01, 4, true, 0, G.genre === "retro" ? 1.42 : 1.36);
  else if (arch === "quatre") banc(yb, zb - 0.01, 0.52, larg - 0.01, 4, true);
  else if (arch === "vtwin") {
    // V à 45° refroidi par air : tiges de culbuteurs et filtre rond à droite.
    banc(yC + 0.07 * k, zC - 0.03, 0.4, 0.15, 1, true, 0.012, 1.25); banc(yC + 0.07 * k, zC + 0.04, -0.4, 0.15, 1, false, -0.012, 1.25);
    F.de(CHROME).tour([[0, 0.085], [0.03, 0.085], [0.045, 0.06], [0.048, 0]], { seg: 24, p: [larg / 2 + 0.03, yC + 0.2 * k, zC + 0.005] });
    for (const s of [-1, 1]) F.barre([larg / 2 - 0.005, yC + 0.06, zC + 0.005 + s * 0.02], [larg / 2 - 0.03, yC + 0.3 * k, zC + 0.005 - s * 0.085 * k], 0.009, 0.009, 6);
  } else if (arch === "ltwin") {
    banc(yC + 0.05 * k, zC - 0.05 * k, 1.12, 0.14, 1, true, 0.01, 0.98); banc(yC + 0.085 * k, zC - 0.0, -0.2, 0.14, 1, false, -0.01, 1.1);
    F.de(PLASTIQUE).plaque([[zC - 0.27 * k, yC + 0.12 * k], [zC - 0.23 * k, yC + 0.21 * k], [zC - 0.02, yC + 0.1 * k], [zC + 0.09 * k, yC + 0.4 * k], [zC + 0.16 * k, yC + 0.36 * k], [zC + 0.07, yC + 0.02], [zC - 0.05, yC - 0.02]], larg / 2 + 0.012, 0.03, 0.01, true);
  } else if (arch === "v4") { banc(yC + 0.05 * k, zC - 0.07 * k, 0.85, larg - 0.04, 2, true); banc(yC + 0.085 * k, zC + 0.01, -0.35, larg - 0.04, 2, false); }
  else if (arch === "boxer") {
    // Cylindres à plat : ailettes de révolution et cache-culbuteurs en bout.
    const p: P2[] = [[larg / 2 - 0.02, 0.075]]; for (let i = 0; i < 7; i++) p.push([larg / 2 + i * 0.02, 0.092], [larg / 2 + 0.01 + i * 0.02, 0.076]);
    F.sym(() => {
      F.de(ALU).tour(p, { seg: 16, p: [0, yC + 0.045, zC - 0.03] });
      F.de(C.carter).galet([0.06, 0.19, 0.24], [larg / 2 + 0.165, yC + 0.045, zC - 0.03], [0, 0, 0], 0.028);
      F.de(PLASTIQUE).galet([0.07, 0.03, 0.2], [larg / 2 + 0.165, yC - 0.06, zC - 0.03], [0, 0, 0], 0.01, 1);
    });
    ports.push([-larg / 2 - 0.09, yC - 0.04, zC - 0.1], [larg / 2 + 0.09, yC - 0.04, zC - 0.1]);
    F.de(C.moteur).galet([0.2, 0.2, 0.3], [0, yC + 0.2, zC + 0.02], [0, 0, 0], 0.05);
  } else if (arch === "flat6") {
    F.sym(() => {
      F.de(C.moteur).galet([0.17, 0.15, 0.44], [larg / 2 + 0.07, yC + 0.01, zC - 0.03], [0, 0, 0], 0.03, 2);
      F.de(CHROME).galet([0.035, 0.12, 0.41], [larg / 2 + 0.165, yC + 0.01, zC - 0.03], [0, 0, 0], 0.015, 2);
    });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) ports.push([s * (larg / 2 + 0.08), yC - 0.07, zC - 0.17 + i * 0.14]);
  }
  // Radiateur ou refroidisseur d'huile.
  if (!G.air) {
    const wr = Math.min(0.36, larg + 0.07), hr = 0.2 + 0.05 * Math.min(1, G.cyl / 900), zr = Math.max(G.zAv + G.rAv + 0.06, zC - 0.32 * k), yr = yC + 0.26;
    F.de(matiere(0x101114, 0.75, 0.3)).galet([wr, hr, 0.03], [0, yr, zr], [-0.22, 0, 0], 0.008, 1);
    // Boîtes à eau : cachées par le carénage quand il y en a un, noires et discrètes sinon.
    if (G.genre !== "sport" && G.genre !== "gt") F.de(matiere(0x1b1c20, 0.6, 0.3)).sym(() => F.galet([0.022, hr + 0.01, 0.04], [wr / 2 + 0.008, yr, zr], [-0.22, 0, 0], 0.008, 1));
    F.de(GOMME).tube([[wr / 2 - 0.03, yr + hr / 2 - 0.025, zr - 0.012], [wr / 2 - 0.032, yr + hr / 2 - 0.028, zr + 0.045], [wr / 2 - 0.05, yr + 0.06, zr + 0.11], [0.06, yr + 0.01, Math.max(zr + 0.16, zC - 0.1)]], 0.013, { n: 6, sub: 3 });
  }
  return ports;
}

/** Collecteurs et silencieux. */
export function echappement(F: Forge, G: Gabarit, ports: P3[]) {
  const { yC, zC, C, pot, genre } = G, st = G.f.visuel.style, id = G.f.id;
  if (pot === "aucun" || !ports.length) return;
  const rc = ports.length >= 3 ? 0.0165 : ports.length === 2 ? 0.02 : 0.023, yBas = 0.19;
  const sil = (a: P3, b: P3, r0: number, r1: number, coul: Matiere, o: { ex?: number; bout?: Matiere; n?: number } = {}) => {
    if (G.f.echappement) return silencieuxLigne(F, G.f.echappement, a, b, r0, r1);
    const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), l = d.length(), u = d.clone().normalize(), pt = (t: number): P3 => [a[0] + d.x * t, a[1] + d.y * t, a[2] + d.z * t];
    F.bouches.push(new Bouche(b[0] + u.x * 0.014, b[1] + u.y * 0.014, b[2] + u.z * 0.014, r1 * 0.62, u));
    F.de(coul).tube([pt(0), pt(0.1), pt(0.5), pt(0.93), pt(1)], [r0 * 0.6, r0, (r0 + r1) / 2 * 1.03, r1, r1 * 0.92], { n: o.n ?? 14, sub: 3, ex: o.ex });
    F.de(o.bout ?? NOIRMAT).tube([pt(0.94), pt(1 + 0.012 / l)], [r1 * 1.02, r1 * 0.96], { n: o.n ?? 14, ex: o.ex });
    F.de(matiere(0x050506, 0.9)).tube([[b[0] + u.x * 0.013, b[1] + u.y * 0.013, b[2] + u.z * 0.013], [b[0] + u.x * 0.014, b[1] + u.y * 0.014, b[2] + u.z * 0.014]], r1 * 0.62, { n: 10, ex: o.ex });
  };
  if (genre === "custom") {
    // Deux silencieux décalés à droite (deux de chaque côté sur un V4) : noirs et courts sur le bobber, longs chromés sur le cruiser et le muscle.
    const id = G.f.id, xc = Math.max(0.182, G.lAr / 2 + 0.098);
    const bob = id === "coyote", muscle = id === "mammouth";
    const cans = bob
      ? [{ y: 0.33, z0: zC + 0.10, z1: zC + 0.42, r: 0.032, m: NOIRMAT, s: matiere(0x34363c, 0.35, 0.65) }, { y: 0.245, z0: zC + 0.16, z1: zC + 0.58, r: 0.035, m: NOIRMAT, s: matiere(0x34363c, 0.35, 0.65) }]
      : muscle
        ? [{ y: 0.33, z0: zC + 0.16, z1: G.zAr + 0.12, r: 0.04, m: CHROME, s: CHROME }, { y: 0.245, z0: zC + 0.18, z1: G.zAr + 0.06, r: 0.042, m: CHROME, s: CHROME }]
        : [{ y: 0.325, z0: zC + 0.14, z1: zC + 0.62, r: 0.038, m: CHROME, s: CHROME }, { y: 0.235, z0: zC + 0.18, z1: G.zAr + 0.02, r: 0.04, m: CHROME, s: CHROME }];
    ports.forEach((p, i) => {
      const quatre = ports.length === 4, s = quatre && p[0] < 0 ? -1 : 1, xs = s * xc, c = cans[quatre ? (p[2] > zC ? 0 : 1) : i % 2], h = bob ? matiere(0x202226, 0.45, 0.6) : CHROME;
      // Coude du cylindre vers le côté droit, puis silencieux droit à coupe biseautée.
      F.de(h).tube([p, [p[0] * 0.7 + s * 0.1, p[1] - 0.07, p[2] + ((quatre ? p[2] > zC : i) ? 0.06 : -0.06)], [xs - s * 0.01, c.y + 0.03, zC + 0.04 + (quatre ? (p[2] > zC ? 0.05 : 0) : i * 0.05)], [xs, c.y + 0.002, c.z0]], [0.021, 0.022, 0.024, 0.03], { n: 10, sub: 4, bouts: false });
      F.de(c.m).tube([[xs, c.y + 0.002, c.z0], [xs, c.y, (c.z0 + c.z1) / 2], [xs + s * 0.002, c.y + 0.004, c.z1]], [c.r * 0.72, c.r, c.r * 1.04], { n: 14, sub: 3 });
      if (bob) F.de(c.s).tube([[xs + s * 0.004, c.y + 0.004, (c.z0 + c.z1) / 2 - 0.07], [xs + s * 0.004, c.y + 0.004, (c.z0 + c.z1) / 2 + 0.07]], c.r * 1.06, { n: 12, sub: 1 });
      F.de(matiere(0x050506, 0.9)).tube([[xs + s * 0.003, c.y + 0.005, c.z1 + 0.001], [xs + s * 0.003, c.y + 0.005, c.z1 + 0.002]], c.r * 0.78, { n: 10 });
      F.bouches.push(new Bouche(xs + s * 0.003, c.y + 0.005, c.z1, c.r * 0.78));
    });
    return;
  }
  if (id === "merle") {
    // Café racer italien : deux megaphones chromés superposés à droite.
    ports.forEach((p, i) => {
      const y = 0.235 + i * 0.085, x = 0.175 + i * 0.008;
      F.de(CHROME).tube([p, [0.07, p[1] - 0.05, p[2] - 0.02], [0.16, y + 0.01, zC - 0.06], [x, y, 0.16], [x + 0.012, y + 0.02, 0.24]], 0.022, { n: 10, sub: 4, bouts: false });
      sil([x + 0.012, y + 0.02, 0.24], [x + 0.015, y + (i ? 0.11 : 0.075), G.zAr + (i ? 0.04 : -0.04)], 0.026, 0.05, CHROME, { bout: CHROME });
    });
    return;
  }
  if (id === "autour") {
    // Roadster italien : double silencieux courts superposés côté droit.
    const coul = matiere(0x3a3d44, 0.32, 0.88);
    ports.forEach((p, i) => {
      const y = 0.23 + i * 0.085, x = 0.172 + i * 0.006;
      F.de(coul).tube([p, [0.06, p[1] - 0.05, p[2] - 0.02], [0.15, y + 0.02, zC - 0.04], [x, y, 0.18], [x + 0.01, y + 0.015, 0.25]], 0.024, { n: 10, sub: 4, bouts: false });
      sil([x + 0.01, y + 0.015, 0.25], [x + 0.014, y + (i ? 0.085 : 0.055), G.zAr - (i ? 0.06 : 0.02)], 0.032, 0.046, coul, { bout: ACIER });
    });
    return;
  }
  if (id === "mono500") {
    // Mono quatre soupapes : deux collecteurs chromés jumeaux descendent du même cylindre vers un seul mégaphone à droite.
    const p = ports[0];
    for (const [k, e] of [[-1, 0], [1, 0.05]] as const) F.de(CHROME).tube([[p[0] + k * 0.036, p[1], p[2]], [p[0] + k * 0.05 + 0.01, p[1] - 0.07, p[2] - 0.085], [0.1 + k * 0.035, 0.31, zC - 0.215], [0.165 + k * 0.022, 0.235 + e * 0.3, zC - 0.04], [0.19, 0.238 + e * 0.4, 0.2], [0.197, 0.262, 0.33]], 0.0185, { n: 10, sub: 4, bouts: false });
    sil([0.197, 0.26, 0.31], [0.205, 0.335, G.zAr + 0.05], 0.03, 0.052, NOIRMAT, { bout: ALU });
    return;
  }
  if (G.deuxTemps) {
    // Chambre de détente : gros ventre d'acier brut sous le moteur, puis silencieux mince. Sur le V2, les deux silencieux s'étagent à droite.
    const brut = matiere(0x77706a, 0.36, 0.9), alu = matiere(0xb8bcc2, 0.3, 0.85);
    ports.forEach((p, i) => {
      if (i) F.de(brut).tube([p, [0.05, p[1] - 0.01, p[2] + 0.06], [0.1, 0.46, 0.17], [0.15, 0.4, 0.26], [0.176, 0.4, 0.35]], [0.019, 0.026, 0.044, 0.04, 0.015], { n: 12, sub: 4, bouts: false });
      else F.de(brut).tube([p, [p[0] + 0.02, p[1] - 0.08, p[2] - 0.055], [0.045, 0.29, zC - 0.17], [0.055, 0.195, zC - 0.04], [0.085, 0.185, zC + 0.12], [0.135, 0.205, 0.2], [0.17, 0.26, 0.29], [0.176, 0.285, 0.35]], [0.019, 0.021, 0.032, 0.05, 0.054, 0.046, 0.022, 0.015], { n: 12, sub: 4, bouts: false });
      sil([0.176, i ? 0.398 : 0.282, 0.335], [0.192, i ? 0.5 : ports.length > 1 ? 0.37 : 0.41, G.zAr + (i ? 0.08 : 0.05)], 0.024, 0.031, id === "martinet125" ? NOIRMAT : alu, { bout: ALU });
    });
    return;
  }
  if (id === "alouette350") {
    // Collecteur noir, pare-chaleur chromé le long du tube, gros silencieux sombre qui remonte derrière l'axe.
    const p = ports[0], sombre = matiere(0x2f3035, 0.42, 0.6);
    F.de(NOIRMAT).tube([p, [p[0] + 0.03, p[1] - 0.09, p[2] - 0.07], [0.16, 0.3, zC - 0.19], [0.185, 0.225, zC - 0.03], [0.19, 0.225, 0.16], [0.195, 0.25, 0.3]], 0.021, { n: 10, sub: 4, bouts: false });
    F.de(CHROME).tube([[0.194, 0.228, zC + 0.02], [0.2, 0.231, 0.14], [0.206, 0.262, 0.3], [0.209, 0.29, 0.4]], [0.022, 0.026, 0.034, 0.03], { n: 12, sub: 4 });
    sil([0.197, 0.255, 0.3], [0.208, 0.375, G.zAr + 0.14], 0.032, 0.058, sombre, { bout: matiere(0x17181b, 0.5, 0.5) });
    return;
  }
  if (genre === "retro") {
    ports.forEach((p, i) => {
      // Quatre cylindres, quatre pots : de chaque côté, celui du cylindre extérieur passe sous l'autre.
      const quatre = ports.length === 4, s = ports.length === 1 ? 1 : quatre ? Math.sign(p[0]) : i ? 1 : -1, x = s * 0.19, sur = quatre && ports.some((q) => q[0] * s > p[0] * s) ? 1 : 0;
      if (p[2] > zC) F.de(CHROME).tube([p, [s * 0.09, p[1] + 0.01, p[2] + 0.07], [x * 0.9, yC + 0.1, zC + 0.22], [x, 0.26, 0.3], [s * 0.195, 0.265, 0.36]], 0.021, { n: 10, sub: 4, bouts: false });
      else F.de(CHROME).tube([p, [p[0] + s * 0.03, p[1] - 0.09, p[2] - 0.075], [x * 0.85, 0.3, zC - 0.2], [x, 0.235, zC - 0.02], [x, 0.24, 0.2], [s * 0.195, 0.265, 0.36]], 0.021, { n: 10, sub: 4, bouts: false });
      const noir = id === "fleetway", haut = id === "brightway" ? 0.085 : 0;
      const fin: P3 = noir ? [s * 0.205, 0.335, G.zAr - 0.02] : haut ? [s * 0.21, 0.4, G.zAr + 0.01] : id === "hirondelle" ? [s * 0.205, 0.30, G.zAr + 0.015] : id === "bonneville" ? [s * 0.2, 0.315, G.zAr + 0.02] : [s * 0.2, 0.33, G.zAr - 0.03];
      if (quatre) {
        const h = sur * 0.095; F.de(CHROME).tube([[s * 0.195, 0.262, 0.34], [s * 0.198, 0.24 + h * 0.9, 0.4]], 0.0215, { n: 10, bouts: false });
        sil([s * 0.198, 0.236 + h, 0.37], [s * (0.212 - sur * 0.006), 0.275 + h * 1.1, G.zAr + (sur ? 0.02 : 0.07)], 0.024, 0.041, CHROME, { bout: CHROME }); return;
      }
      sil([s * 0.195, 0.265, 0.35], fin, noir || haut ? 0.034 : 0.028, noir || haut ? 0.052 : id === "bonneville" ? 0.048 : 0.046, noir ? NOIRMAT : haut ? matiere(0xb9bdc3, 0.34, 0.9) : CHROME, { bout: noir ? ALU : haut ? NOIRMAT : CHROME });
    });
    return;
  }
  if (pot === "haut" && (genre === "scrambler" || ports.length <= 2 && genre !== "trail")) {
    // Sorties hautes à droite avec grilles pare-chaleur.
    const deux = genre === "scrambler" && ports.length > 1, hy = genre === "sm" ? G.hs - (G.variante === "enduro" ? 0.12 : 0.22) : 0.6;
    ports.forEach((p, i) => {
      if (!deux && i) return;
      const dy = deux ? i * 0.085 : 0, zf = genre === "sm" ? G.zAr - (G.variante === "enduro" ? 0.0 : 0.07) : G.zAr - 0.02;
      F.de(C.collecteur).tube([p, [p[0] * 0.5 + 0.08, p[1] - 0.02, p[2] - 0.07], [0.17, p[1] + 0.02 + dy * 0.5, zC - 0.1], [0.185, hy + dy - 0.02, zC + 0.16], [0.185, hy + dy, 0.19]], rc + 0.002, { n: 10, sub: 4, bouts: false });
      sil([0.185, hy + dy - 0.003, 0.18], [genre === "sm" ? 0.18 : 0.2, hy + dy + (genre === "sm" ? (G.variante === "enduro" ? 0.10 : 0.08) : 0.045), zf], 0.03, genre === "sm" ? 0.05 : 0.04, genre === "sm" ? matiere(0x9aa0a8, 0.3, 0.9) : C.pot, { bout: genre === "sm" ? NOIRMAT : C.pot });
      if (genre === "scrambler") F.de(NOIRMAT).voile([[[0.208, hy + dy + 0.03, zC + 0.02], [0.222, hy + dy + 0.035, 0.22], [0.226, hy + dy + 0.045, 0.42]], [[0.228, hy + dy - 0.005, zC + 0.02], [0.242, hy + dy, 0.22], [0.246, hy + dy + 0.012, 0.42]], [[0.208, hy + dy - 0.04, zC + 0.02], [0.222, hy + dy - 0.035, 0.22], [0.226, hy + dy - 0.025, 0.42]]], { sub: 2 });
    });
    return;
  }
  // Collecteurs qui plongent devant le moteur et se rejoignent dessous.
  const zCol = zC + 0.06, xCol = pot === "double" ? 0 : 0.03;
  ports.forEach((p) => {
    if (G.arch === "boxer" || G.arch === "flat6") { F.de(C.collecteur).tube([p, [p[0] * 0.95, yBas + 0.05, p[2] + 0.02], [p[0] * 0.6, yBas, zC + 0.12], [Math.sign(p[0]) * 0.09, yBas, zC + 0.22]], rc, { n: 8, sub: 4, bouts: false }); return; }
    const arriere = p[2] > zC;
    if (arriere) F.de(C.collecteur).tube([p, [p[0] + 0.05, p[1] + 0.0, p[2] + 0.08], [0.11, yC + 0.12, zC + 0.2], [0.1, yBas + 0.06, zC + 0.24], [xCol + 0.04, yBas, zCol + 0.1]], rc, { n: 8, sub: 4, bouts: false });
    else F.de(C.collecteur).tube([p, [p[0] * 1.05, p[1] - 0.075, p[2] - 0.085], [p[0] * 1.0, yC + 0.0, zC - 0.235], [p[0] * 0.75 + xCol * 0.3, yBas + 0.015, zC - 0.13], [p[0] * 0.3 + xCol, yBas, zCol]], rc, { n: 8, sub: 4, bouts: false });
  });
  const catal = () => F.de(matiere(0x1b1c20, 0.6, 0.5)).coque([[zCol - 0.04, yBas - 0.045, yBas + 0.04, 0.07, 3.2, 1, 1, 0.5, xCol], [zCol + 0.05, yBas - 0.055, yBas + 0.05, 0.105, 3.6, 1, 1, 0.5, xCol], [zCol + 0.2, yBas - 0.05, yBas + 0.055, 0.105, 3.6, 1, 1, 0.5, xCol], [zCol + 0.27, yBas - 0.03, yBas + 0.05, 0.07, 3, 1, 1, 0.5, xCol]], { n: 14, sub: 2 });
  if (pot === "ventre") {
    // Boîte sous le moteur, sortie courte à droite devant la roue.
    catal();
    if (st === "v4") { F.sym(() => sil([0.1, yBas + 0.0, zCol + 0.24], [0.115, yBas + 0.015, zCol + 0.36], 0.04, 0.036, NOIRMAT, { bout: ACIER })); return; }
    F.de(matiere(0x1b1c20, 0.6, 0.5)).coque([[zCol + 0.2, yBas - 0.03, yBas + 0.06, 0.05, 3, 1, 1, 0.5, 0.12], [zCol + 0.3, yBas + 0.005, yBas + 0.115, 0.052, 3.4, 1, 1, 0.5, 0.155], [zCol + 0.42, yBas + 0.045, yBas + 0.15, 0.046, 3.4, 1, 1, 0.5, 0.17], [zCol + 0.455, yBas + 0.065, yBas + 0.14, 0.03, 3, 1, 1, 0.5, 0.172]], { n: 14, sub: 3 });
    F.bouches.push(new Bouche(0.175, yBas + 0.112, zCol + 0.482, 0.019, new THREE.Vector3(0.003, 0.01, 0.03)));
    F.de(ACIER).tube([[0.172, yBas + 0.102, zCol + 0.45], [0.175, yBas + 0.112, zCol + 0.48]], 0.024, { n: 12 }).de(matiere(0x050506, 0.9)).tube([[0.175, yBas + 0.112, zCol + 0.481], [0.175, yBas + 0.112, zCol + 0.482]], 0.019, { n: 10 });
    F.de(ALU).galet([0.012, 0.05, 0.13], [0.205, yBas + 0.075, zCol + 0.33], [-0.35, 0, 0], 0.005, 1);
    return;
  }
  if (pot === "selle") {
    // Ligne qui remonte sous la coque arrière.
    F.de(C.collecteur).tube([[xCol, yBas, zCol - 0.02], [0.02, yBas + 0.01, zCol + 0.16], [0.03, 0.42, 0.3], [0.0, G.hs - 0.1, 0.5], [0, G.hQ - 0.1, G.zQ - 0.2]], 0.026, { n: 8, sub: 4, bouts: false });
    if (G.variante === "hyper") F.sym(() => sil([0.07, G.hQ - 0.14, G.zQ - 0.3], [0.085, G.hQ - 0.07, G.zQ - 0.02], 0.035, 0.04, C.pot));
    else sil([0, G.hQ - 0.13, G.zQ - 0.26], [0, G.hQ - 0.075, G.zQ + 0.0], 0.04, 0.05, C.pot, { ex: 1.5 });
    return;
  }
  const gros = 0.85 + 0.2 * Math.min(1.2, G.cyl / 900);
  if (genre === "trail") {
    // Silencieux relevé, à gauche sur le flat-twin dont le cardan occupe la droite.
    const s = G.variante === "gs" ? -1 : 1;
    F.de(C.collecteur).tube([[xCol, yBas, zCol - 0.03], [s * 0.06 + xCol, yBas, zCol + 0.12], [s * 0.15, yBas + 0.035, 0.2], [s * 0.175, yBas + 0.09, 0.3]], 0.027, { n: 8, sub: 4, bouts: false });
    sil([s * 0.175, yBas + 0.08, 0.27], [s * 0.208, G.hs - 0.22, G.zAr - 0.01], 0.04, 0.058, C.pot, { ex: 0.85 });
    return;
  }
  const lien = (s: number) => F.de(C.collecteur).tube([[xCol, yBas, zCol - 0.03], [s * 0.06 + xCol, yBas, zCol + 0.12], [s * 0.15, yBas + 0.035, 0.2], [s * 0.175, yBas + 0.09, 0.3]], 0.027, { n: 8, sub: 4, bouts: false });
  if (pot === "double") {
    const long = G.variante === "hyper" ? 0.12 : 0;
    F.sym(() => { lien(1); sil([0.175, yBas + 0.08, 0.27], [0.215, yBas + 0.21 - long * 0.5, G.zAr + 0.08 + long], 0.04, 0.05 * gros, G.variante === "hyper" ? CHROME : C.pot, { ex: 0.85 }); });
    return;
  }
  lien(1);
  if (pot === "court") {
    if (id === "moineau") sil([0.17, 0.25, 0.22], [0.19, 0.37, G.zAr - 0.05], 0.04, 0.055, C.pot, { ex: 0.8, bout: ACIER });
    else if (id === "mono125" || id === "grillon") sil([0.165, 0.25, 0.2], [0.185, 0.35, G.zAr - 0.1], 0.032, 0.046, C.pot, { ex: 0.8, bout: ACIER });
    else if (id === "guepard") sil([0.16, 0.21, 0.26], [0.185, 0.265, 0.47], 0.042, 0.05, C.pot, { ex: 0.85, bout: CARBONE });
    else if (id === "bourdon") sil([0.16, 0.205, 0.26], [0.19, 0.275, 0.52], 0.042, 0.058, C.pot, { ex: 0.85, bout: CARBONE });
    else if (id === "triple") sil([0.165, 0.245, 0.22], [0.185, 0.35, 0.48], 0.036, 0.05, C.pot, { ex: 0.8, bout: ACIER });
    else sil([0.17, yBas + 0.075, 0.26], [0.195, yBas + 0.2, 0.53], 0.045, 0.058 * gros, C.pot, { ex: 0.8, bout: matiere(0x202226, 0.35, 0.3, 1) });
  } else if (G.f.id === "grue") sil([0.172, yBas + 0.075, 0.27], [0.205, 0.42, G.zAr - 0.03], 0.036, 0.052 * gros, C.pot, { ex: 0.88 });
  else sil([0.172, yBas + 0.08, 0.27], [0.205, st === "125" ? 0.42 : 0.5, G.zAr + 0.04], 0.036, 0.05 * gros, C.pot, { ex: 0.88 });
  if (id !== "guepard" && id !== "bourdon" && id !== "triple") F.de(NOIRMAT).galet([0.01, 0.07, 0.03], [0.18, 0.44, 0.38], [-0.5, 0, 0], 0.004, 1);
}

/** Cadre, boucle arrière, platines, béquille et amortisseurs. */
export function cadre(F: Forge, G: Gabarit, propre?: { principal?: () => void; boucle: boolean }) {
  const { hPiv, zPiv, eps, hs, C, genre, zC, yC } = G, st = G.f.visuel.style, ax = (t: number, b = 0.035): P3 => [0, hPiv + t * Math.cos(eps) - b * Math.sin(eps), zPiv + t * Math.sin(eps) + b * Math.cos(eps)];
  const chr = classique(G), hautCol = ax(0.02), basCol = ax(-0.132), P: P3 = [0.135, 0.4, 0.17];
  // Colonne serrée entre les deux tés, une cuvette de roulement à chaque bout.
  F.de(C.cadre).barre(ax(-0.147), ax(0.033), 0.0265, 0.0265, 16).de(ACIER).barre(ax(-0.149), ax(-0.136), 0.0315, 0.0315, 16).barre(ax(0.021), ax(0.034), 0.0315, 0.0315, 16).de(C.cadre);
  const vers = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], zy = (p: P3): P2 => [p[2], p[1]];
  /** Gousset plein soudé derrière la colonne, qui emplit l'angle avec les tubes. */
  const gousset = (pts: P3[], ep: number) => F.plaque([zy(ax(0.016, 0.045)), ...pts.map(zy), zy(ax(-0.132, 0.045))], 0, ep, 0.006);
  const lier = (a: P3, b: P3, r = 0.0145) => F.barre(a, b, r, r, 8);
  const cote = (p: P3, x: number): P3 => [x, p[1], p[2]];
  if (propre?.principal) propre.principal();
  else if (G.cadre === "treillis") {
    const mt = G.f.visuel.style === "mt";
    F.sym(() => {
      const u1: P3 = [0.14, hs - 0.02, zPiv + 0.26], u2: P3 = [0.15, hs - 0.1, 0.02], l1: P3 = [0.13, hs - 0.2, zPiv + 0.2], l2: P3 = [0.145, hs - 0.27, -0.02], a1 = cote(hautCol, 0.03), a2 = cote(basCol, 0.03);
      const paires: [P3, P3][] = mt ? [[a1, u1], [u1, u2], [u2, P], [a2, l1], [l1, u2], [a2, u1], [l1, l2], [l2, P]] : [[a1, u1], [u1, u2], [u2, P], [a2, l1], [l1, l2], [l2, P], [a2, u1], [u1, l1], [l1, u2], [u2, l2]];
      for (const [a, b] of paires) lier(a, b, mt ? 0.017 : 0.0145);
      F.plaque([[0.1, 0.52], [0.2, 0.5], [0.225, 0.4], [0.205, 0.3], [0.13, 0.31], [0.11, 0.4]], 0.14, 0.022, 0.006, true);
    });
    const u: P3 = [0, hs - 0.02, zPiv + 0.26], l: P3 = [0, hs - 0.2, zPiv + 0.2];
    gousset([vers(hautCol, u, 0.42), vers(basCol, u, 0.4), vers(basCol, l, 0.34)], 0.05);
  } else if (G.cadre === "perimetrique") {
    // Deux poutres de la colonne au pivot ; plus fines sur les roadsters 3 cylindres.
    const fin = st === "triple" ? 0.72 : 1, exF = st === "triple" ? 0.5 : 0.42;
    F.sym(() => {
      F.tube([cote(ax(-0.05, 0.05), 0.045), [0.15, hs - 0.07, zPiv + 0.24], [0.175, hs - 0.17, -0.02], [0.155, 0.5, 0.13], [0.14, 0.36, 0.175]], [0.045 * fin, 0.05 * fin, 0.05 * fin, 0.05 * fin, 0.04 * fin], { n: 12, sub: 4, ex: exF });
      F.plaque([[0.11, 0.54], [0.21, 0.5], [0.225, 0.4], [0.2, 0.29], [0.13, 0.3]], 0.142, 0.024, 0.007, true);
    });
    gousset([[0, hs + 0.02, zPiv + 0.17], [0, hs - 0.09, zPiv + 0.15]], 0.09);
  } else {
    // Berceau : poutre sous le réservoir, tubes devant et sous le moteur.
    const xb = 0.1;
    const epine: P3 = [0, Math.min(hs + 0.055, hPiv - 0.02), zPiv + 0.22], cc: P3 = [xb, yC - 0.07, zC - 0.2], dep = cote(basCol, 0.022);
    F.tube([ax(-0.03, 0.045), epine, [0, hs + 0.025, (epine[2] + 0.1) / 2], [0, hs - 0.05, 0.1]], 0.021, { n: 8, sub: 3 });
    gousset([vers(hautCol, epine, 0.62), vers(basCol, epine, 0.42), [0, vers(dep, cc, 0.24)[1], vers(dep, cc, 0.24)[2]]], 0.034);
    // Le tube avant descend tout droit ; il ne s'arque que là où la roue, fourche enfoncée, viendrait le toucher.
    const degage = (p: P3): P3 => { const y = G.rAv + 0.07 * Math.cos(eps), z = G.zAv + 0.07 * Math.sin(eps), d = Math.hypot(p[1] - y, p[2] - z), R = G.rAv + 0.055; return d >= R ? p : [p[0], y + ((p[1] - y) * R) / d, z + ((p[2] - z) * R) / d]; };
    F.sym(() => {
      F.tube([dep, degage(vers(dep, cc, 0.3)), degage(vers(dep, cc, 0.55)), degage(vers(dep, cc, 0.8)), degage(cc), [xb + 0.014, yC - 0.155, zC - 0.155], [xb + 0.022, yC - 0.19, zC - 0.06], [xb + 0.03, yC - 0.19, zC + 0.16], [0.13, 0.3, 0.2], [0.135, 0.42, 0.2], [0.13, hs - 0.09, 0.14]], 0.016, { n: 8, sub: 3 });
      F.plaque([[0.14, 0.5], [0.21, 0.47], [0.215, 0.36], [0.19, 0.29], [0.14, 0.3]], 0.14, 0.014, 0.004, true);
    });
  }
  // Boucle arrière et supports.
  const zF = G.zQ - (genre === "sport" ? 0.2 : 0.12), yF = G.hQ - (genre === "sport" ? 0.1 : 0.08);
  if (!propre || propre.boucle) F.de(G.cadre === "treillis" ? C.cadre : NOIRMAT).sym(() => {
    lier([0.125, hs - 0.085, 0.06], [0.1, hs - 0.07, 0.36], 0.013); lier([0.1, hs - 0.07, 0.36], [0.075, yF, zF], 0.013);
    lier([0.135, 0.47, 0.19], [0.095, hs - 0.085, 0.42], 0.012);
    if (genre !== "sport") lier([0.095, hs - 0.085, 0.42], [0.075, yF, zF], 0.011);
  });
  // Platines et repose-pieds, sélecteur et pédale de frein.
  const [px, py, pz] = G.pied, dz = G.platine ?? 0, platine = G.teintes?.platine ?? (chr ? CHROME : genre === "sport" ? ALU : matiere(0x2a2c31, 0.4, 0.6));
  const pedale = () => F.de(platine).tube([[px - 0.05, py - 0.005, pz - 0.01], [px - 0.045, py - 0.03, pz - 0.14], [px - 0.01, py - 0.03, pz - 0.15]], 0.006, { n: 6, sub: 2 });
  if (G.robotisee) pedale(); // frein seul, à droite
  if (!G.scooter) F.sym(() => {
    if (G.rigide) void 0; // repose-pied tubulaire dessiné avec le cadre
    else if (genre === "custom") F.de(CHROME).barre([0.12, py + 0.01, pz + 0.02], [px + 0.06, py, pz], 0.012, 0.012, 8);
    else F.de(platine).plaque([[pz - 0.06, py + 0.07], [pz + 0.02, py + 0.09], [pz + 0.05, py + 0.0], [pz + 0.0, py - 0.03], [0.2 + dz, 0.4], [0.15 + dz, 0.44]], 0.15, 0.012, 0.004);
    F.de(chr ? GOMME : ALU).barre([px - 0.055, py, pz], [px + 0.045, py, pz], 0.012, 0.012, 8);
    if (!G.robotisee) pedale();
    if (!propre && genre !== "custom" && genre !== "sm" && G.variante !== "bobber") {
      // Repose-pieds passager.
      const zp = pz + 0.27, yp = py + 0.07;
      F.de(platine).tube([[0.1, G.hs - 0.08, zp - 0.07], [0.15, yp + 0.03, zp - 0.02], [0.17, yp, zp]], 0.009, { n: 6, sub: 2 }).de(ALU).barre([0.14, yp, zp], [0.215, yp, zp], 0.01, 0.01, 8);
    }
  });
  F.de(NOIRMAT).tube([[-0.14, 0.3, 0.04], [-0.165, 0.24, 0.2], [-0.175, 0.2, 0.4]], 0.0095, { n: 6, sub: 2 });
  // Amortisseurs.
  if (G.amortisseurs === 1) ressort(F, C.ressort, [0.0, hs - 0.11, 0.17], [0.0, 0.4, 0.3], 0.034, 6);
}
