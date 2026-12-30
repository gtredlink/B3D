/** Voitures de police : le modèle léger de leur fiche, une livrée générique posée sur la tôle et des feux bleus. Poste de mesure discret de l'autoroute. */
import * as THREE from "three";
import { Gyrophares } from "./gyrophares.ts";
import { ModeleUsager } from "./modeleVoiture.ts";
import type { Poursuivant } from "./poursuivant.ts";
import { RAYON_ROUE } from "./trafic.ts";
import type { FicheVoiture } from "./voitures.ts";

const BLEU = "#1c3f94", ROUGE = "#c8202c", BLANC = "#f7f8fa";
const toile = (l: number, h: number, peindre: (c: CanvasRenderingContext2D) => void) => {
  const e = document.createElement("canvas"); e.width = l; e.height = h; peindre(e.getContext("2d")!); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
};
const mot = (c: CanvasRenderingContext2D, x: number, y: number, taille: number, teinte: string) => { c.fillStyle = teinte; c.font = `800 ${taille}px system-ui, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("POLICE", x, y); };
let livrees: { flanc: THREE.Material; capot: THREE.Material; arriere: THREE.Material } | null = null;
const matieres = () => (livrees ??= {
  flanc: toile(1024, 160, (c) => { c.fillStyle = BLEU; c.beginPath(); c.moveTo(0, 60); c.lineTo(1024, 26); c.lineTo(1024, 118); c.lineTo(0, 118); c.fill(); c.fillStyle = ROUGE; c.fillRect(0, 128, 1024, 16); mot(c, 512, 81, 68, BLANC); }),
  capot: toile(512, 128, (c) => mot(c, 256, 66, 118, BLEU)),
  arriere: toile(512, 96, (c) => { c.fillStyle = BLEU; c.fillRect(0, 0, 512, 96); mot(c, 256, 51, 74, BLANC); }),
});

/** Grille plaquée sur la tôle vue de côté, de dessus ou de derrière : la peau la plus en avant fait foi, quelle que soit la forme. */
interface Pose { axe: "x" | "y" | "z"; signe: 1 | -1; /** Centre et demi-étendue dans le plan : (z, y), (x, z) ou (x, y). */ a: number; b: number; da: number; db: number; na: number; nb: number }
function mouler(tole: THREE.BufferGeometry, p: Pose, sortie: THREE.BufferGeometry) {
  const P = tole.getAttribute("position"), I = tole.index, [ia, ib, ip] = p.axe === "x" ? [2, 1, 0] : p.axe === "y" ? [0, 2, 1] : [0, 1, 2], n = I ? I.count : P.count, H = new Float32Array((p.na + 1) * (p.nb + 1)).fill(-1e9), lire = (i: number, k: number) => (k === 0 ? P.getX(i) : k === 1 ? P.getY(i) : P.getZ(i));
  const pa = (2 * p.da) / p.na, pb = (2 * p.db) / p.nb, a0 = p.a - p.da, b0 = p.b - p.db;
  for (let t = 0; t + 2 < n; t += 3) {
    const i = I ? [I.getX(t), I.getX(t + 1), I.getX(t + 2)] : [t, t + 1, t + 2], A = i.map((k) => (lire(k, ia) - a0) / pa), B = i.map((k) => (lire(k, ib) - b0) / pb), h = i.map((k) => lire(k, ip) * p.signe), det = (A[1] - A[0]) * (B[2] - B[0]) - (A[2] - A[0]) * (B[1] - B[0]); if (Math.abs(det) < 1e-9) continue;
    for (let u = Math.max(0, Math.ceil(Math.min(...A))); u <= Math.min(p.na, Math.max(...A)); u++) for (let w = Math.max(0, Math.ceil(Math.min(...B))); w <= Math.min(p.nb, Math.max(...B)); w++) {
      const l1 = ((u - A[0]) * (B[2] - B[0]) - (A[2] - A[0]) * (w - B[0])) / det, l2 = ((A[1] - A[0]) * (w - B[0]) - (u - A[0]) * (B[1] - B[0])) / det; if (l1 < -1e-4 || l2 < -1e-4 || l1 + l2 > 1.0001) continue;
      const v = h[0] + l1 * (h[1] - h[0]) + l2 * (h[2] - h[0]), k = u * (p.nb + 1) + w; if (v > H[k]) H[k] = v;
    }
  }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], miroir = p.axe === "x" ? p.signe > 0 : p.axe === "z" ? p.signe < 0 : false;
  // Sur le capot, le mot se lit de face.
  for (let u = 0; u <= p.na; u++) for (let w = 0; w <= p.nb; w++) { const v = H[u * (p.nb + 1) + w], q = [0, 0, 0]; q[ia] = a0 + u * pa; q[ib] = b0 + w * pb; q[ip] = (v < -1e8 ? 0 : v + 0.006) * p.signe; pos.push(...q); const fu = u / p.na; uv.push(miroir || p.axe === "y" ? 1 - fu : fu, w / p.nb); }
  for (let u = 0; u < p.na; u++) for (let w = 0; w < p.nb; w++) {
    const k = [u * (p.nb + 1) + w, (u + 1) * (p.nb + 1) + w, (u + 1) * (p.nb + 1) + w + 1, u * (p.nb + 1) + w + 1], h = k.map((q) => H[q]);
    // Une vitre, un passage de roue ou une arête : la bande s'interrompt au lieu de sauter dans le vide.
    if (Math.min(...h) < -1e8 || Math.max(...h) - Math.min(...h) > 0.1) continue; const [A, B, C, D] = k; if (miroir !== (p.axe === "y")) idx.push(A, C, B, A, D, C); else idx.push(A, B, C, A, C, D);
  }
  sortie.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); sortie.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); sortie.setIndex(idx); sortie.computeVertexNormals();
}
/** Hauteur de la tôle au-dessus d'un point du plan. */
function dessus(tole: THREE.BufferGeometry, x: number, z: number): number { const g = new THREE.BufferGeometry(); mouler(tole, { axe: "y", signe: 1, a: x, b: z, da: 0.08, db: 0.08, na: 2, nb: 2 }, g); const p = g.getAttribute("position"); let m = 0; for (let i = 0; i < p.count; i++) m = Math.max(m, p.getY(i)); return m; }

export class ModelePolice {
  readonly racine: THREE.Group; readonly modele: ModeleUsager; private gyro: Gyrophares | null = null; private autocollants: { g: THREE.BufferGeometry; pose: Pose }[] = [];
  readonly dl: number; readonly dL: number; private fiche: FicheVoiture;
  /** `banalisee` : ni livrée ni feux, pour l'équipe qui mesure. */
  constructor(fiche: FicheVoiture, banalisee = false) {
    this.fiche = fiche; const m = (this.modele = new ModeleUsager(0, 0, fiche)), L = fiche.longueur, h = fiche.visuel.hauteur, tole = m.caisse.geometry; this.racine = m.racine; this.dl = fiche.largeur / 2; this.dL = L / 2; m.freiner(false); if (banalisee) return;
    const M = matieres(), entre = (m.av + m.ar) / 2, rayon = fiche.rayonRoue;
    const poser = (pose: Pose, mat: THREE.Material) => { const g = new THREE.BufferGeometry(); mouler(tole, pose, g); const o = new THREE.Mesh(g, mat); o.receiveShadow = true; this.racine.add(o); this.autocollants.push({ g, pose }); };
    const yF = h * 0.42, dF = (m.ar - m.av) / 2 - rayon - 0.1; for (const s of [-1, 1] as const) poser({ axe: "x", signe: s, a: entre, b: yF, da: dF, db: dF * 0.156, na: 36, nb: 10 }, M.flanc);
    poser({ axe: "y", signe: 1, a: 0, b: m.av + 0.02, da: 0.52, db: 0.13, na: 16, nb: 6 }, M.capot); poser({ axe: "z", signe: 1, a: 0, b: h * 0.6, da: 0.27, db: 0.05, na: 14, nb: 4 }, M.arriere);
    // Rampe au plus haut du pavillon.
    let z = 0, y = 0; for (let q = -0.4; q <= 0.9; q += 0.1) { const t = dessus(tole, 0.3, q); if (t > y + 0.004) { y = t; z = q; } }
    this.gyro = new Gyrophares([{ x: -0.3, y: y - 0.01, z, l: 0.5 }, { x: 0.3, y: y - 0.01, z, l: 0.5 }]); this.racine.add(this.gyro.racine);
  }
  /** Choc en (px, pz) : la tôle se froisse et la livrée suit. */
  frapper(x: number, z: number, nx: number, nz: number, force: number) { this.modele.deformer(x, z, nx, nz, force); for (const { g, pose } of this.autocollants) mouler(this.modele.caisse.geometry, pose, g); }
  reparer() { if (!this.modele.endommage) return; this.modele.reparer(); this.modele.freiner(false); for (const { g, pose } of this.autocollants) mouler(this.modele.caisse.geometry, pose, g); }
  /** Posée sur le sol, à l'arrêt : `sol` rend la hauteur sous un point. */
  garer(x: number, z: number, cap: number, sol: (x: number, z: number) => number) {
    const s = Math.sin(cap), c = Math.cos(cap), h = (a: number, l: number) => sol(x + s * a + c * l, z - c * a + s * l), av = h(1.35, 0), ar = h(-1.35, 0);
    this.racine.position.set(x, (av + ar) / 2, z); this.racine.rotation.set(Math.atan2(av - ar, 2.7), -cap, Math.atan2(h(0, this.dl) - h(0, -this.dl), 2 * this.dl)); return (av + ar) / 2;
  }
  /** Suit la vraie voiture : suspension, roulis, braquage. */
  suivre(a: Poursuivant) {
    const v = a.voiture, r = this.racine, H = this.fiche.cgHauteur; r.rotation.set(v.tangage, -v.cap, -v.roulis); r.position.set(0, -H, 0).applyEuler(r.rotation); r.position.x += v.x; r.position.y += v.y; r.position.z += v.z;
    this.modele.freiner(a.freine); this.modele.tourner(a.tour / RAYON_ROUE, v.braquage);
  }
  image(actif: boolean, t: number, nuit: number) { this.gyro?.suivre(actif, t, nuit); }
}
/** Cinémomètre sur trépied, à peine visible dans l'herbe. */
export function creerCinemometre(): THREE.Group {
  const g = new THREE.Group(), gris = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.6, metalness: 0.3 }), noir = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.25 });
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 1.12, 6), gris), a = (i * 2 * Math.PI) / 3; p.position.set(Math.sin(a) * 0.17, 0.53, Math.cos(a) * 0.17); p.rotation.set(-Math.cos(a) * 0.31, 0, Math.sin(a) * 0.31); g.add(p); }
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.26), gris); b.position.y = 1.13; b.castShadow = true; const o = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 14), noir); o.rotation.x = Math.PI / 2; o.position.set(0, 1.14, 0.14); g.add(b, o); return g;
}
