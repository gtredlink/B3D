// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Dessin de l'entrée des touristes : enrobé, marquages, péage, restaurant, clôtures, drapeaux, panneaux, portique et cônes. Un seul maillage fixe, plus ce qui bouge. */
import * as THREE from "three";
import { Atelier, toon } from "../formes.ts";
import { creerMotoExposition } from "../modeleMotoUsager.ts";
import { MOTOS } from "../motos.ts";
import { Faces } from "./renduCircuit.ts";
import { type AireTouriste, DRAPEAUX, FERMETURES, GLISSIERES, GUICHET, KIOSQUE, type Motif, MURET, pancarte, PANNEAUX, PARASOLS, PAVILLON, PEAGE, PLACES, PONT_CHRONO, PORTAIL, PORTIQUE_CHRONO, RESTAURANT, TERRASSE, TOTEM } from "./touriste.ts";
import type { Carte } from "./types.ts";

type P = [number, number, number];
type Affiche = Motif | "depart" | "arrivee" | "resto" | "billets" | "totem";
const ROUGE = 0xc8352c, BLANC = 0xf4f3ee, ACIER = 0x8f979f, PEINTURE = 0xe9e8e2, PORTEE = 900, PORTEE_MOTOS = 150;
/** Dos des affiches : un point gris de l'atlas. */
const DOS = [980 / 1024, 1 - 60 / 1024] as const;
/** Atlas 1024 × 1024 : ronds de 128 en haut, bandeaux de 512 × 128 dessous. [x, y, l, h]. */
const CASES: Record<Affiche, [number, number, number, number]> = {
  130: [0, 0, 128, 128], 90: [128, 0, 128, 128], 70: [256, 0, 128, 128], 50: [384, 0, 128, 128], 30: [512, 0, 128, 128], fin: [640, 0, 128, 128],
  depart: [0, 128, 512, 128], arrivee: [512, 128, 512, 128], ralentir: [0, 256, 512, 128], sortie: [512, 256, 512, 128], ferme: [0, 384, 512, 128], cartes: [512, 384, 512, 128], resto: [0, 512, 512, 128], billets: [512, 512, 512, 128], totem: [0, 640, 512, 256],
};
function atlas(): THREE.CanvasTexture {
  const t = document.createElement("canvas"); t.width = t.height = 1024; const c = t.getContext("2d")!; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillStyle = "#8d949c"; c.fillRect(900, 0, 124, 124);
  const police = (k: number) => { c.font = `800 ${k}px "Segoe UI", Arial, sans-serif`; };
  for (const k of ["130", "90", "70", "50", "30", "fin"] as const) {
    const [x, y] = CASES[k], cx = x + 64, cy = y + 64, rond = (r: number, f: string) => { c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fillStyle = f; c.fill(); }; c.fillStyle = "#b9bfc6"; c.fillRect(x, y, 128, 128);
    rond(62, k === "fin" ? "#30343a" : "#c9231e"); rond(k === "fin" ? 58 : 47, "#f6f4ee");
    if (k === "fin") { c.save(); c.beginPath(); c.arc(cx, cy, 58, 0, 7); c.clip(); c.strokeStyle = "#30343a"; c.lineWidth = 6; for (const o of [-24, -12, 0, 12, 24]) { c.beginPath(); c.moveTo(cx - 50 + o, cy + 50 + o); c.lineTo(cx + 50 + o, cy - 50 + o); c.stroke(); } c.restore(); }
    else { police(k.length > 2 ? 46 : 58); c.fillStyle = "#17191d"; c.fillText(k, cx, cy + 3); }
  }
  const bandeau = (k: Affiche, fond: string, encre: string, l: string[], damier = false) => {
    const [x, y, w, h] = CASES[k]; c.fillStyle = fond; c.fillRect(x, y, w, h); const m = damier ? 70 : 14;
    if (damier) for (const b of [x, x + w - 64]) for (let i = 0; i < 4; i++) for (let j = 0; j < h / 16; j++) { c.fillStyle = (i + j) % 2 ? "#16181c" : "#f4f3ee"; c.fillRect(b + i * 16, y + j * 16, 16, 16); }
    else { c.strokeStyle = encre; c.lineWidth = 5; c.strokeRect(x + 6, y + 6, w - 12, h - 12); }
    c.fillStyle = encre; l.forEach((q, i) => { police(l.length > 1 ? (h * 0.72) / l.length : 62); c.fillText(q, x + w / 2, y + (h * (i + 0.5 + (l.length > 1 ? 0.12 * (l.length / 2 - i - 0.5) : 0))) / l.length + 3, w - m * 2 - 8); });
  };
  bandeau("depart", "#1f3a68", "#f4f3ee", ["DÉPART CHRONO"], true); bandeau("arrivee", "#1f3a68", "#f4f3ee", ["ARRIVÉE CHRONO"], true); bandeau("ralentir", "#f2c230", "#16181c", ["FIN DE TOUR", "RALENTIR"]); bandeau("sortie", "#1f5fae", "#f4f3ee", ["SORTIE • PARKING  ➜"]); bandeau("ferme", "#c9231e", "#f4f3ee", ["PISTE BARRÉE  ➜"]);
  bandeau("cartes", "#f4f3ee", "#1f3a68", ["PRÉPAREZ", "VOTRE CARTE"]); bandeau("resto", "#7d1f1a", "#f7ecd4", ["LA TABLE DU TOUR"]); bandeau("billets", "#1f3a68", "#f4f3ee", ["BILLETS • ACCUEIL"]); bandeau("totem", "#c8352c", "#f4f3ee", ["BOUCLE", "DE L'EIFEL", "20,8 km"]);
  const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x;
}

export class DecorTouriste {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group(); private proche = new THREE.Group(); private bras: THREE.Group[] = []; private drapeaux: THREE.Mesh[] = []; private cones: THREE.InstancedMesh; private panneauxTour = new THREE.Group();
  private a: AireTouriste; private motos: { racine: THREE.Group; liberer: () => void }[] = []; private motosPrevues = 0; private attente = 0; private centre: P; private pose = new THREE.Object3D();

  constructor(a: AireTouriste, carte: Carte, poser?: (x: number, z: number, y: number) => number) {
    this.a = a; const [cx, cz] = a.en(19310, 40); this.centre = [cx, a.hauteurEn(19310, 40), cz];
    const mat = toon({ vertexColors: true, roughness: 0.8, metalness: 0.03, side: THREE.DoubleSide }), matSol = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), matTrait = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), image = new THREE.MeshStandardMaterial({ map: atlas(), roughness: 0.6 });
    const at = new Atelier(), sol = new Faces(), trait = new Faces(), f = new Faces(), tex = { pos: [] as number[], uv: [] as number[] }, texTour = { pos: [] as number[], uv: [] as number[] };
    const en = (s: number, d: number, dy = 0): P => { const [x, z] = a.en(s, d); return [x, a.hauteurEn(s, d) + dy, z]; }, natif = (s: number, d: number, dy = 0): P => { const [x, z] = a.en(s, d); return [x, carte.hauteurSol(x, z) + dy, z]; }, herbe = (s: number, d: number, dy: number): P => { const q = natif(s, d, dy); if (poser) q[1] = poser(q[0], q[2], q[1]); return q; };
    /** Matrice d'un objet posé en (s, d) : x vers la droite de la piste, z vers l'arrière. */
    const ici = (s: number, d: number, dy = 0, tourne = 0, y0 = a.hauteurEn(s, d)) => { const [x, z] = a.en(s, d); return new THREE.Matrix4().makeRotationY(-a.cap(s) - tourne).setPosition(x, y0 + dy, z); };
    const bloc = (s: number, d: number, larg: number, haut: number, long: number, y: number, coul: number, tourne = 0, o = at) => o.ajouter(new THREE.BoxGeometry(larg, haut, long), coul, ici(s, d, y + haut / 2, tourne));
    const tige = (s: number, d: number, r: number, haut: number, coul: number, y0?: number) => at.ajouter(new THREE.CylinderGeometry(r, r, haut, 7), coul, ici(s, d, haut / 2, 0, y0));
    /** Affiche lue de l'avant (tourne = 0 : par qui suit le sens de la piste). */
    const affiche = (k: Affiche, s: number, d: number, y: number, l: number, h: number, tourne = 0, t = tex, y0?: number, avance = 0) => {
      const m = ici(s, d, 0, tourne, y0), [x, q, w, e] = CASES[k], u0 = (x + 1) / 1024, u1 = (x + w - 1) / 1024, v0 = 1 - (q + e - 1) / 1024, v1 = 1 - (q + 1) / 1024;
      const S = [[-l / 2, y, u0, v0], [l / 2, y, u1, v0], [l / 2, y + h, u1, v1], [-l / 2, y + h, u0, v1]].map(([X, Y, U, V]) => ({ p: new THREE.Vector3(X, Y, avance).applyMatrix4(m), u: [U, V] })); for (const i of [0, 1, 2, 0, 2, 3]) { t.pos.push(...S[i].p.toArray()); t.uv.push(...S[i].u); } for (const i of [0, 2, 1, 0, 3, 2]) { t.pos.push(...S[i].p.toArray()); t.uv.push(...DOS); }
    };

    // ----- Enrobé, par bandes de 3 m, puis bas-côtés qui rejoignent le terrain -----
    const coupes = new Set<number>(), bord = a.contour(); for (const [s] of bord) coupes.add(s); for (let s = 19170; s < 19446; s += 3) coupes.add(s); const S = [...coupes].sort((p, q) => p - q);
    for (let i = 0; i + 1 < S.length; i++) {
      const [s0, s1] = [S[i], S[i + 1]], e = 1e-4, b0 = Math.max(5.98, a.bordEn(s0 + e)), b1 = Math.max(5.98, a.bordEn(s1 - e)), nb = Math.max(1, Math.ceil(Math.max(b0, b1) / 6)), u = (b: number, k: number) => 5.98 + ((b - 5.98) * k) / nb;
      for (let k = 0; k < nb; k++) { const v = ((i * 31 + k * 17) % 11) * 0.0006, c = [0.083 + v, 0.09 + v, 0.103 + v]; sol.quad(en(s0, u(b0, k), 0.018), en(s0, u(b0, k + 1), 0.018), en(s1, u(b1, k), 0.018), en(s1, u(b1, k + 1), 0.018), c); }
    }
    for (let i = 1; i < bord.length; i++) {
      const [p, q] = [bord[i - 1], bord[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ns = -(q[1] - p[1]) / L, nd = (q[0] - p[0]) / L, n = Math.max(1, Math.ceil(L / 4)), pas = [0, 1.4, 3.2, 5.4, 8, 11.5];
      for (let k = 0; k < n; k++) for (let w = 1; w < pas.length; w++) {
        const m = (t: number, o: number) => [p[0] + (q[0] - p[0]) * t + ns * o, p[1] + (q[1] - p[1]) * t + nd * o] as const, [A, B, C, D] = [m(k / n, pas[w - 1]), m(k / n, pas[w]), m((k + 1) / n, pas[w - 1]), m((k + 1) / n, pas[w])]; if (a.dist(...B) < pas[w] - 0.5 && a.dist(...D) < pas[w] - 0.5) break; if (B[1] < 6 || D[1] < 6) break;
        const bas = w === pas.length - 1 ? -0.7 : 0, v = (((k * 7919 + w * 104729 + i * 31) % 97) / 97 - 0.5) * 0.03; f.quad(herbe(...C, -0.008), herbe(...D, bas), herbe(...A, -0.008), herbe(...B, bas), [0.19 + v, 0.34 + v, 0.09 + v]);
      }
    }
    // Bande d'herbe entre la piste et le muret
    for (let s = 19222; s < 19390; s += 4) trait.quad(en(s, 6.15, 0.024), en(s, 7.2, 0.024), en(s + 4, 6.15, 0.024), en(s + 4, 7.2, 0.024), [0.17, 0.3, 0.08]);
    // ----- Marquages : rives de la voie d'accès, couloirs, places, axe de la descente, flèches -----
    const ligne = (s0: number, d0: number, s1: number, d1: number, l = 0.12, c = PEINTURE) => { const L = Math.hypot(s1 - s0, d1 - d0), n = Math.ceil(L / 4), a0 = (-(d1 - d0) / L) * l * 0.5, a1 = ((s1 - s0) / L) * l * 0.5; for (let k = 0; k < n; k++) { const m = (t: number, o: number) => en(s0 + (s1 - s0) * t + a0 * o, d0 + (d1 - d0) * t + a1 * o, 0.026); trait.quad(m(k / n, -1), m(k / n, 1), m((k + 1) / n, -1), m((k + 1) / n, 1), c); } };
    ligne(19222, 9.1, 19350, 9.1); ligne(19222, 13.6, 19297, 13.6); for (const d of [13.15, 16.85]) ligne(19322, d, 19350, d); ligne(19362, 9.1, 19392, 9.1); for (let d = 64; d > 24; d -= 6) ligne(19313, d, 19313, d - 3); for (const d of PEAGE.couloirs) ligne(PEAGE.s - 1.1, d - 1.4, PEAGE.s - 1.1, d + 1.4, 0.4);
    const fleche = (s: number, d: number, ds: number, dd: number) => { ligne(s, d, s + ds * 1.8, d + dd * 1.8, 0.16); const m = (x: number, y: number) => en(s + ds * x - dd * y, d + dd * x + ds * y, 0.026); trait.quad(m(1.8, -0.4), m(1.8, 0.4), m(2.9, -0.01), m(2.9, 0.01), PEINTURE); };
    for (const s of [19250, 19285]) fleche(s, 11.4, 1, 0); for (const d of PEAGE.couloirs) fleche(19338, d, 1, 0); for (const d of [58, 40]) fleche(19316, d, 0, -1); fleche(19376, 13.5, 1, -0.12);
    for (const p of PLACES) for (const o of [-1.4, 1.4]) if (p.travers) ligne(p.s + o, p.d - 2.4, p.s + o, p.d + 2.4, 0.09); else ligne(p.s - 2.4, p.d + o, p.s + 2.4, p.d + o, 0.09);

    // ----- Muret, glissières, clôtures -----
    { const m = MURET[0][1], fin = MURET[1][0], n = 26, k = (fin - MURET[0][0]) / n, C: [number, number, number, number, number][] = [[m - 0.3, -0.1, m - 0.12, 0.8, 0xa9a79f], [m - 0.12, 0.8, m + 0.12, 0.8, 0xc9c7be], [m + 0.12, 0.8, m + 0.3, -0.1, 0xa9a79f]]; for (let i = 0; i < n; i++) { const s = MURET[0][0] + i * k; for (const [d0, y0, d1, y1, c] of C) f.quad(en(s, d0, y0), en(s, d1, y1), en(s + k, d0, y0), en(s + k, d1, y1), c); } bloc(fin, m, 0.4, 0.88, 0.2, -0.1, 0xc9c7be); } for (let k = 0; k < 4; k++) bloc(MURET[0][0] - 0.5 - k * 0.12, MURET[0][1], 0.6, 0.24, 0.5, k * 0.24, k % 2 ? 0xf2c230 : 0x16181c);
    const parcourir = (l: readonly (readonly [number, number])[], pas: number, faire: (a: readonly [number, number], b: readonly [number, number]) => void) => { for (let i = 1; i < l.length; i++) { const [p, q] = [l[i - 1], l[i]], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / pas)); for (let k = 0; k < n; k++) faire([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n], [p[0] + ((q[0] - p[0]) * (k + 1)) / n, p[1] + ((q[1] - p[1]) * (k + 1)) / n]); } };
    for (const l of GLISSIERES) parcourir(l, 4, (p, q) => { tige(p[0], p[1] + 0.12, 0.05, 0.9, 0x7b838d, natif(...p)[1]); for (const [y0, y1, k] of [[0.28, 0.42, 0x9ba2a9], [0.42, 0.56, 0xc4cad0], [0.62, 0.76, 0x9ba2a9], [0.76, 0.9, 0xc4cad0]]) f.quad(natif(...p, y0), natif(...p, y1), natif(...q, y0), natif(...q, y1), k); });
    const grillage = new THREE.MeshStandardMaterial({ color: 0x6f7a80, transparent: true, opacity: 0.32, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false }), voile: number[] = [];
    for (const l of a.clotures) parcourir(l, 3, (p, q) => { tige(p[0], p[1], 0.035, 1.9, 0x46604f, natif(...p)[1]); const [A, B, C, D] = [natif(...p, 0.1), natif(...q, 0.1), natif(...p, 1.8), natif(...q, 1.8)]; voile.push(...A, ...B, ...C, ...B, ...D, ...C); for (const y of [0.1, 1.8]) f.quad(natif(...p, y - 0.03), natif(...p, y + 0.03), natif(...q, y - 0.03), natif(...q, y + 0.03), 0x46604f); });
    if (!a.ouvert) { const { s0, s1, d } = PORTAIL; for (let k = 0; k < 4; k++) bloc((s0 + s1) / 2, d - 0.2, 0.07, 0.09, s1 - s0, 0.3 + k * 0.4, k % 2 ? BLANC : ROUGE); }

    // ----- Péage : îlots, lecteurs de carte, auvent -----
    PEAGE.ilots.forEach((d, i) => {
      const s = PEAGE.s - PEAGE.long / 2 + 0.6; bloc(s, d, PEAGE.demiIlot * 2, 0.2, PEAGE.long, -0.02, 0xc9c6bc); for (const o of [0, 1, 2]) bloc(s - PEAGE.long / 2 + 0.12 + o * 0.24, d, PEAGE.demiIlot * 2 + 0.02, 0.2, 0.12, -0.01, o % 2 ? BLANC : ROUGE);
      if (i > 2) return; bloc(PEAGE.s + 0.1, d, 0.34, 1.05, 0.34, 0.18, 0xe8e6df); bloc(PEAGE.s + 0.1, d, 0.36, 0.1, 0.36, 1.2, ROUGE); // tête de barrière
      bloc(PEAGE.s - 3.2, d + 0.1, 0.26, 1.15, 0.34, 0.18, 0x2c3a52); bloc(PEAGE.s - 3.26, d + 0.13, 0.24, 0.3, 0.3, 0.98, 0x37c0d8); // lecteur
      const g = new THREE.Group(), b = new Atelier(), L = 3.05; for (let k = 0; k < 6; k++) b.boite([L / 6, 0.12, 0.07], [0.2 + (L * (k + 0.5)) / 6, 0, 0], k % 2 ? BLANC : ROUGE); b.boite([0.3, 0.2, 0.24], [-0.12, 0, 0], 0x5c636b) /* l'axe dépasse de la borne de 5 cm : à fleur, les deux faces scintillaient */; const o = new THREE.Mesh(b.geometrie(), mat); o.castShadow = true; g.add(o);
      const [x, z] = a.en(PEAGE.s, d); g.position.set(x, a.hauteurEn(PEAGE.s, d) + 1.0, z); g.rotation.set(0, -a.cap(PEAGE.s), 0); this.bras.push(g); this.proche.add(g);
    });
    // ----- Restaurant rouge à toit clair, pavillon, terrasse, guichet, kiosque -----
    { const R = RESTAURANT, y0 = -0.9; bloc(R.s, R.d, R.larg, R.haut - y0, R.long, y0, 0xb02c24); bloc(R.s, R.d, R.larg + 0.7, 0.22, R.long + 0.7, R.haut, 0xdfe1e2); bloc(R.s, R.d, R.larg * 0.7, 0.22, R.long + 0.4, R.haut + 0.22, 0xe8eaea); bloc(R.s, R.d, R.larg + 0.06, 0.5, R.long + 0.06, R.haut - 0.55, BLANC);
      for (let k = -2; k <= 2; k++) { for (const c of [-1, 1]) bloc(R.s + (R.long / 2) * c, R.d + k * 3.1, 2.3, 1.9, 0.08, 1.1, 0x2b3f4e); bloc(R.s + k * 2.8, R.d - R.larg / 2, 0.08, 1.9, 2.1, 0.7, 0x2b3f4e); } bloc(R.s + R.long / 2 + 0.03, R.d + 6.6, 1.3, 2.3, 0.1, 0.1, 0x5a1713);
      affiche("resto", R.s, R.d - R.larg / 2 - 0.12, 3.2, 7.4, 1.5, -Math.PI / 2 + Math.PI); affiche("resto", R.s + R.long / 2 + 0.12, R.d, 3.2, 7.4, 1.5, Math.PI);
      const V = PAVILLON; at.ajouter(new THREE.CylinderGeometry(V.r, V.r, 3.4, 8), 0xa52b24, ici(V.s, V.d, 1.3)); at.ajouter(new THREE.CylinderGeometry(V.r + 0.02, V.r + 0.02, 1.3, 8), 0x2b3f4e, ici(V.s, V.d, 1.7)); at.ajouter(new THREE.ConeGeometry(V.r + 0.7, 2.2, 8), 0xdfe1e2, ici(V.s, V.d, 4.1));
      const T = TERRASSE; for (const [s, d, l, g] of [[(T.s0 + T.s1) / 2, T.d0, 0.6, T.s1 - T.s0], [T.s0, (T.d0 + T.d1) / 2, T.d1 - T.d0, 0.6]]) { bloc(s, d, l, 0.6, g, 0, 0x7a5a40); bloc(s, d, l - 0.1, 0.35, g - 0.1, 0.6, 0x3f7a35); }
      for (const [s, d] of PARASOLS) { tige(s, d, 0.04, 2.5, ACIER); at.ajouter(new THREE.ConeGeometry(1.7, 0.7, 6), 0xd8452f, ici(s, d, 2.6)); at.ajouter(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 10), BLANC, ici(s, d, 0.8)); }
      const G = GUICHET; bloc(G.s, G.d, G.larg, G.haut + 0.6, G.long, -0.6, 0xeceae3); bloc(G.s, G.d, G.larg + 0.5, 0.18, G.long + 0.5, G.haut, 0xd3d7da); bloc(G.s, G.d, G.larg * 0.6, 0.18, G.long + 0.3, G.haut + 0.18, 0xdfe2e4); for (const o of [-4, 0, 4]) bloc(G.s + o, G.d - G.larg / 2, 0.08, 1.2, 2.2, 1.1, 0x2b3f4e); affiche("billets", G.s, G.d - G.larg / 2 - 0.1, 2.5, 4, 0.9, Math.PI / 2);
      const K = KIOSQUE; bloc(K.s, K.d, K.larg, K.haut + 0.3, K.long, -0.3, 0xf0eee6); bloc(K.s, K.d - 0.3, K.larg + 0.9, 0.12, K.long + 0.3, K.haut, ROUGE); bloc(K.s, K.d - K.larg / 2, 0.06, 1, 2.2, 1, 0x2b3f4e); }
    { const [s, d] = TOTEM; tige(s, d, 0.16, 6.2, ACIER); for (const r of [0, 2.094, -2.094]) affiche("totem", s, d, 6.2, 3.4, 1.7, r, tex, undefined, 0.98); }
    // ----- Drapeaux unis -----
    DRAPEAUX.forEach(([s, d], i) => { tige(s, d, 0.05, 7.5, 0xd8dce2); const g = new THREE.PlaneGeometry(2.2, 1.4, 6, 1).translate(1.1, 0, 0), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: [ROUGE, BLANC, 0x1f5fae, 0xf2c230, 0x2f8a4e][i], roughness: 0.85, side: THREE.DoubleSide })), [x, z] = a.en(s, d); m.position.set(x, a.hauteurEn(s, d) + 6.7, z); m.castShadow = true; this.drapeaux.push(m); this.proche.add(m); });

    // ----- Panneaux au bord de la piste, portique et bandeau du pont : visibles de loin, chacun son petit maillage -----
    const pancartes = new Map<number, { at: Atelier; t: typeof tex; s: number; d: number }>(), pres = (s: number, d: number) => { const k = Math.round(s / 300); let q = pancartes.get(k); if (!q) pancartes.set(k, (q = { at: new Atelier(), t: { pos: [], uv: [] }, s, d })); return q; }, texture = (t: typeof tex) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(t.pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(t.uv, 2)); g.computeVertexNormals(); return new THREE.Mesh(g, image); };
    const atTour = new Atelier();
    for (const p of PANNEAUX) {
      const rond = p.motif in CASES && CASES[p.motif][2] === 128, { l, pieds, bas } = pancarte(p, rond), h = rond ? 0.95 : p.tour ? 0.6 : p.motif === "sortie" ? 0.8 : 1.3, y0 = natif(p.s, p.d)[1], q = p.tour ? { at: atTour, t: texTour } : pres(p.s, p.d);
      for (const d of pieds) q.at.ajouter(new THREE.CylinderGeometry(0.04, 0.04, bas + h + 0.4, 6), ACIER, ici(p.s + 0.06, d, (bas + h) / 2 - 0.2, 0, y0)); affiche(p.motif, p.s, p.d, bas, l, h, 0, q.t, y0);
    }
    // Barrières de chantier rouge et blanc, bout à bout en travers de la piste.
    for (const q of FERMETURES) for (let d = q.d0 + 0.6; d < q.d1; d += 1.24) { const at = atTour, m = (dy: number, o = 0) => ici(q.s, d + o, dy); at.ajouter(new THREE.BoxGeometry(1.2, 0.26, 0.46), 0x8d9096, m(0.13)); for (let k = 0; k < 4; k++) at.ajouter(new THREE.BoxGeometry(0.3, 0.62, 0.3), k % 2 ? BLANC : 0xc9231e, m(0.57, -0.45 + k * 0.3)); at.ajouter(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 8), 0xf2a030, m(0.95)); }
    { const s = PORTIQUE_CHRONO, q = pres(s, 0), y0 = a.hauteurEn(s, 0), poutre = (d0: number, y: number, d1: number, y1: number, ds: number, r: number) => { const [x, z] = a.en(s + ds, d0), [x1, z1] = a.en(s + ds, d1); q.at.tube([x, y0 + y, z], [x1, y0 + y1, z1], r, 0xc2c8ce, r, 6); };
      for (const ds of [-0.45, 0.45]) { for (const y of [5.7, 6.7]) poutre(-9.7, y, 9.7, y, ds, 0.07); for (const d of [-9.7, 9.7]) { const y = natif(s, d)[1] - y0 - 0.5; poutre(d, y, d, 6.7, ds, 0.11); } for (let k = 0; k < 14; k++) { const d = -9.7 + k * 1.386; poutre(d, k % 2 ? 6.7 : 5.7, d + 1.386, k % 2 ? 5.7 : 6.7, ds, 0.035); } }
      affiche("arrivee", s - 0.6, 0, 5.55, 9, 1.35, 0, q.t, y0); }
    { const s = PONT_CHRONO - 1.75; affiche("depart", s, 0, 5.2, 8, 1.2, 0, pres(s, 0).t, a.hauteurEn(s, 0)); }
    for (const q of pancartes.values()) { const g = new THREE.Group(), [x, z] = a.en(q.s, q.d); g.add(texture(q.t)); if (!q.at.vide) { const o = new THREE.Mesh(q.at.geometrie(), mat); o.castShadow = true; g.add(o); } this.loin.push({ x, z, g }); this.groupe.add(g); }

    // ----- Assemblage -----
    const fixe = new THREE.Mesh(at.geometrie(), mat); fixe.castShadow = fixe.receiveShadow = true; const maille = f.maillage(mat)!, v = new THREE.BufferGeometry(); v.setAttribute("position", new THREE.Float32BufferAttribute(voile, 3)); v.computeVertexNormals();
    this.proche.add(fixe, maille, sol.maillage(matSol)!, trait.maillage(matTrait)!, new THREE.Mesh(v, grillage), texture(tex)); this.panneauxTour.add(new THREE.Mesh(atTour.geometrie(), mat), texture(texTour));
    const c = new Atelier(); c.boite([0.42, 0.04, 0.42], [0, 0.02, 0], 0x24262a); for (const [r0, r1, y, h, k] of [[0.16, 0.12, 0.04, 0.2, 0xf0602a], [0.12, 0.085, 0.24, 0.18, BLANC], [0.085, 0.03, 0.42, 0.3, 0xf0602a]]) c.ajouter(new THREE.CylinderGeometry(r1, r0, h, 9), k, new THREE.Matrix4().makeTranslation(0, y + h / 2, 0));
    this.cones = new THREE.InstancedMesh(c.geometrie(), mat, a.cones.length); this.cones.castShadow = true; this.cones.frustumCulled = false; this.proche.add(this.cones, this.panneauxTour); this.groupe.add(this.proche);
  }
  private loin: { x: number; z: number; g: THREE.Group }[] = [];

  suivre(x: number, z: number, temps: number) {
    const a = this.a, d = Math.hypot(x - this.centre[0], z - this.centre[2]); this.proche.visible = d < PORTEE; for (const q of this.loin) q.g.visible = Math.hypot(q.x - x, q.z - z) < 1000;
    if (this.attente > 0) this.attente--; if (d > PORTEE_MOTOS + 110 && this.motos.length) { for (const m of this.motos) { m.racine.removeFromParent(); m.liberer(); } this.motos = []; this.motosPrevues = 0; }
    if (!this.proche.visible) return;
    this.bras.forEach((g, k) => { g.rotation.z = a.bras[k].ouverture * 1.42; }); this.drapeaux.forEach((m, i) => { m.rotation.y = 0.5 + 0.22 * Math.sin(temps * 0.7 + i) + 0.1 * Math.sin(temps * 2.3 + i * 2); m.rotation.x = 0.05 * Math.sin(temps * 3.1 + i); });
    this.cones.visible = this.panneauxTour.visible = a.enPlace;
    if (a.enPlace && a.bouge) { a.bouge = false; a.cones.forEach((k, i) => { const o = this.pose; o.position.set(k.x, k.y + 0.02 + k.h + k.couche * 0.14, k.z); o.rotation.set(k.couche * 1.35, i * 1.3 + k.h * 3, 0, "YXZ"); o.updateMatrix(); this.cones.setMatrixAt(i, o.matrix); }); this.cones.instanceMatrix.needsUpdate = true; }
    // Motos garées : un seul modèle bâti toutes les quelques images, à l'approche.
    if (d < PORTEE_MOTOS && this.motosPrevues < a.motos.length && !this.attente) { const q = a.motos[this.motosPrevues++], m = creerMotoExposition(MOTOS.find((f) => f.id === q.id)!); m.racine.position.set(q.x, a.hauteurEnXZ(q.x, q.z), q.z); m.racine.rotation.set(0, -q.cap, 0.16, "YXZ"); this.motos.push(m); this.proche.add(m.racine); this.attente = 20; }
  }
}
