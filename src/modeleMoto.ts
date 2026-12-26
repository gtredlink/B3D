import * as THREE from "three";
import type { FicheMoto, StyleMoto } from "./motos.ts";
import type { Moto } from "./physique/moto.ts";
import { Atelier, tendre, toon, type P3 } from "./formes.ts";

const estSport = (st: StyleMoto) => st === "sportive" || st === "supersport" || st === "r1" || st === "v4";

const NOIR = 0x1d2028, GOMME = 0x26262c, GRIS = 0x5b6270, ALU = 0xaeb6c2, CUIR = 0x33323c, PEAU = 0x15181f, DISQUE = 0x8d949f;

/** Chiffres de 3 × 5 pixels pour l'écran de bord. */
const CHIFFRES: Record<string, number[]> = { "0": [7, 5, 5, 5, 7], "1": [2, 6, 2, 2, 7], "2": [7, 1, 7, 4, 7], "3": [7, 1, 7, 1, 7], "4": [5, 5, 7, 1, 1], "5": [7, 4, 7, 1, 7], "6": [7, 4, 7, 5, 7], "7": [7, 1, 2, 2, 2], "8": [7, 5, 7, 5, 7], "9": [7, 5, 7, 1, 7], N: [5, 7, 7, 7, 5], D: [6, 5, 5, 5, 6], " ": [0, 0, 0, 0, 0] };

const V = (p: P3) => new THREE.Vector3(...p);

function roue(rayon: number, largeur: number, avant: boolean, janteCoul: number) {
  const a = new Atelier(), flanc = largeur * 0.5, jante = rayon - flanc * 1.25;
  a.ajouter(new THREE.TorusGeometry(rayon - flanc, flanc, 10, 36).applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2)), GOMME);
  a.tore(jante, 0.016, [largeur * 0.32, 0, 0], janteCoul); a.tore(jante, 0.016, [-largeur * 0.32, 0, 0], janteCoul);
  a.ajouter(new THREE.CylinderGeometry(jante, jante, largeur * 0.7, 32, 1, true).applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 2)), janteCoul);
  a.rouleau(0.045, largeur * 1.15, [0, 0, 0], GRIS, 14);
  for (let i = 0; i < 5; i++) for (const e of [-0.13, 0.13]) {
    const t = (i / 5) * Math.PI * 2;
    a.tube([0, Math.cos(t) * 0.04, Math.sin(t) * 0.04], [0, Math.cos(t + e) * jante, Math.sin(t + e) * jante], 0.013, janteCoul, 0.01, 6);
  }
  const cotes = avant ? [-1, 1] : [1], rd = avant ? Math.min(0.16, rayon * 0.52) : 0.11;
  for (const c of cotes) {
    const x = c * (largeur * 0.5 + 0.02);
    a.ajouter(new THREE.RingGeometry(rd * 0.62, rd, 28).applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2 * c)).translate(x, 0, 0), DISQUE);
    a.ajouter(new THREE.RingGeometry(rd * 0.62, rd, 28).applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2 * c)).translate(x - 0.005 * c, 0, 0), DISQUE);
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * Math.PI * 2;
      a.tube([x, Math.cos(t) * 0.04, Math.sin(t) * 0.04], [x, Math.cos(t) * rd * 0.68, Math.sin(t) * rd * 0.68], 0.008, NOIR, 0.008, 5);
    }
  }
  if (!avant) { a.rouleau(0.105, 0.01, [-largeur * 0.5 - 0.03, 0, 0], ALU, 30); }
  return a.maillage();
}

const membre = (r1: number, r2: number, couleur: number) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, 1, 10), toon({ color: couleur }));
  m.castShadow = true; return m;
};

/** Coude ou genou : point de pliage entre deux articulations. */
function pli(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, vers: THREE.Vector3) {
  const ab = b.clone().sub(a), d = Math.min(ab.length(), (l1 + l2) * 0.999); ab.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const n = vers.clone().addScaledVector(ab, -vers.dot(ab)).normalize();
  return a.clone().addScaledVector(ab, x).addScaledVector(n, h);
}

export class ModeleMoto {
  racine = new THREE.Group();
  tete = new THREE.Object3D();
  private roulis = new THREE.Group();
  private caisse = new THREE.Group();
  private pivot = new THREE.Group();
  private fourche = new THREE.Group();
  private bas = new THREE.Group();
  private rAv: THREE.Mesh; private rAr: THREE.Mesh;
  private bras = new THREE.Group();
  private pilote = new THREE.Group();
  private buste = new THREE.Group();
  private casque: THREE.Mesh;
  private membres: Record<string, THREE.Mesh> = {};
  private poignees: THREE.Object3D[] = [];
  private epaules: THREE.Object3D[] = [];
  private hanches: THREE.Object3D[] = [];
  private ecran: CanvasRenderingContext2D;
  private image: THREE.CanvasTexture;
  private affiche = "";
  private stop: THREE.MeshBasicMaterial;
  private f: FicheMoto;
  private zAv: number; private zAr: number;
  private hPivot: number; private dPivot: number;
  private angleBras = 0;
  private torsionDegat = 0;

  constructor(f: FicheMoto) {
    this.f = f;
    const st = f.visuel.style;
    this.zAr = f.cgArriere;
    this.zAv = f.cgArriere - f.empattement;
    this.hPivot = st === "supermotard" || st === "trail" ? 0.94 : estSport(st) ? 0.83 : st === "custom" ? 0.84 : 0.88;
    this.dPivot = (this.hPivot - f.rayonAvant) * Math.tan(f.angleColonne);

    this.racine.rotation.order = "YXZ";
    this.racine.add(this.roulis);
    this.roulis.position.y = f.arrondiPneu; this.roulis.add(this.caisse);

    this.caisse.add(this.construireCaisse());
    this.stop = new THREE.MeshBasicMaterial({ color: 0x7a1512 });
    const feu = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 0.03), this.stop);
    feu.position.set(0, st === "custom" ? 0.62 : st === "supermotard" || st === "trail" ? 0.90 : 0.86, 0.87);
    this.caisse.add(feu);

    // Direction : alignée géométriquement avec l'axe de la roue avant
    const eps = f.angleColonne;
    this.pivot.position.set(0, this.hPivot, this.zAv + this.dPivot);
    this.pivot.rotation.x = eps;
    this.caisse.add(this.pivot); this.pivot.add(this.fourche);
    this.fourche.add(this.construireFourche());

    const phare = new THREE.Mesh(
      estSport(st) ? new THREE.BoxGeometry(0.16, 0.055, 0.03) : new THREE.CircleGeometry(st === "custom" ? 0.088 : st === "mt" ? 0.034 : 0.076, 18),
      new THREE.MeshBasicMaterial({ color: 0xfff6d0 }),
    );
    phare.position.set(0, estSport(st) ? -0.02 : -0.045, estSport(st) ? -0.22 : -0.20);
    phare.rotation.set(-eps, estSport(st) ? 0 : Math.PI, 0);
    this.fourche.add(phare);

    // Écran du tableau de bord : 48 × 27 pixels
    const toile = document.createElement("canvas"); toile.width = 48; toile.height = 27; this.ecran = toile.getContext("2d")!;
    this.image = new THREE.CanvasTexture(toile); this.image.colorSpace = THREE.SRGBColorSpace; this.image.magFilter = this.image.minFilter = THREE.LinearFilter; this.image.generateMipmaps = false;
    const e2 = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.084), new THREE.MeshBasicMaterial({ map: this.image }));
    e2.position.set(0, 0.1225, -0.0795); e2.rotation.x = -0.82; this.fourche.add(e2);

    this.fourche.add(this.bas);
    this.bas.add(this.construireBasFourche());
    const largAv = st === "custom" ? 0.13 : st === "trail" ? 0.095 : st === "retro500" ? 0.105 : 0.12;
    const largAr = st === "custom" ? 0.19 : st === "125" ? 0.13 : st === "retro500" ? 0.14 : st === "supersport" ? 0.19 : estSport(st) ? 0.20 : 0.18;
    this.rAv = roue(f.rayonAvant, largAv, true, f.visuel.jantes); this.bas.add(this.rAv);
    for (const c of [-1, 1]) {
      const p = new THREE.Object3D();
      const yPoig = estSport(st) ? 0.03 : st === "custom" ? 0.22 : 0.115;
      const xPoig = estSport(st) ? 0.28 : st === "supermotard" || st === "trail" ? 0.37 : st === "custom" ? 0.39 : 0.33;
      const zPoig = st === "custom" ? 0.26 : 0.085;
      p.position.set(c * xPoig, yPoig, zPoig);
      this.fourche.add(p); this.poignees.push(p);
    }

    this.bras.position.set(0, 0.40, 0.17); this.caisse.add(this.bras); this.bras.add(this.construireBras());
    this.rAr = roue(f.rayonArriere, largAr, false, f.visuel.jantes); this.bras.add(this.rAr);
    this.rAr.position.set(0, f.rayonArriere - 0.40, this.zAr - 0.17);

    this.casque = this.construirePilote();
    this.caisse.add(this.pilote);
  }

  private construireCaisse() {
    const a = new Atelier();
    const { style: st, couleur, accent } = this.f.visuel;
    const cadreCoul = st === "mt" ? 0x1a1c21 : st === "roadster" ? 0xc23a2c : st === "custom" ? 0x22242c : st === "triple" ? 0x2b2f3a : 0x3b414c;

    // Bloc moteur adapté à l'architecture
    if (st === "electrique") {
      a.boite([0.30, 0.36, 0.46], [0, 0.44, -0.05], 0x2b2f3a);
      for (let i = 0; i < 6; i++) a.boite([0.33, 0.012, 0.38], [0, 0.32 + i * 0.045, -0.05], ALU);
      a.boite([0.315, 0.02, 0.42], [0, 0.50, -0.05], accent);
    } else {
      const largBloc = st === "125" || st === "supermotard" || st === "retro500" ? 0.22 : estSport(st) || st === "gt" ? 0.34 : 0.30;
      a.boite([largBloc, 0.22, 0.40], [0, 0.37, -0.03], GRIS);
      a.boite([largBloc * 0.8, 0.08, 0.34], [0, 0.23, -0.02], NOIR);
      a.rouleau(0.105, largBloc + 0.06, [0, 0.38, -0.12], 0x4a505c, 16);
      a.rouleau(0.085, largBloc + 0.07, [0, 0.38, 0.09], 0x4a505c, 16);
      if (st === "retro500") {
        // Gros monocylindre vertical à ailettes chromées et noires
        for (let i = 0; i < 8; i++) a.boite([0.26, 0.013, 0.22], [0, 0.47 + i * 0.028, -0.09], i % 2 ? NOIR : ALU, [0.08, 0, 0]);
        a.boite([0.25, 0.075, 0.21], [0, 0.70, -0.10], ALU, [0.08, 0, 0]);
      } else {
        for (let i = 0; i < 6; i++) a.boite([largBloc + 0.01, 0.012, st === "custom" ? 0.14 : 0.20], [0, 0.50 + i * 0.026, -0.105 - i * 0.007], i % 2 ? NOIR : GRIS, [0.26, 0, 0]);
        if (st === "custom") {
          // Second cylindre arrière du V-Twin
          for (let i = 0; i < 5; i++) a.boite([0.24, 0.014, 0.14], [0, 0.48 + i * 0.028, 0.06 + i * 0.012], i % 2 ? NOIR : ALU, [-0.36, 0, 0]);
        }
        a.boite([largBloc + 0.01, 0.06, 0.20], [0, 0.665, -0.145], ALU, [0.26, 0, 0]);
      }
    }

    // Cadre treillis ou périmétrique
    for (const c of [-1, 1]) {
      const x = c * 0.135, col: P3 = [c * 0.035, this.hPivot - 0.02, this.zAv + this.dPivot + 0.04];
      const col2: P3 = [c * 0.035, this.hPivot - 0.12, this.zAv + this.dPivot + 0.07];
      const n1: P3 = [x, 0.76, -0.13], n2: P3 = [x, 0.60, -0.24], n3: P3 = [x, 0.70, 0.14], n4: P3 = [c * 0.13, 0.40, 0.17], n5: P3 = [x, 0.54, 0.03];
      for (const [p, q] of [[col, n1], [col2, n2], [n1, n2], [col2, n1], [n1, n3], [n2, n5], [n5, n3], [n3, n4], [n1, n5], [n5, n4]] as [P3, P3][])
        a.tube(p, q, 0.015, cadreCoul);
      a.tube(n3, [c * 0.09, st === "custom" ? 0.64 : 0.83, 0.66], 0.012, NOIR);
      a.tube([c * 0.12, 0.56, 0.16], [c * 0.09, st === "custom" ? 0.62 : 0.80, 0.56], 0.011, NOIR);
      a.boite([0.03, 0.14, 0.10], [c * 0.14, 0.40, 0.18], GRIS);
      a.tube([c * 0.14, st === "custom" ? 0.31 : 0.39, st === "custom" ? -0.32 : 0.24], [c * (st === "custom" ? 0.26 : 0.255), st === "custom" ? 0.31 : 0.39, st === "custom" ? -0.32 : 0.25], st === "custom" ? 0.015 : 0.012, st === "custom" ? ALU : NOIR);
      a.boite([0.05, 0.025, 0.03], [c * 0.12, st === "custom" ? 0.62 : 0.80, 0.86], 0xf08a24);
    }

    // Échappements selon l'architecture moteur
    if (st === "electrique") {
      // Aucun échappement
    } else if (st === "custom") {
      // Double silencieux chromé horizontal bas
      for (const [dy, dz] of [[0, 0], [0.11, -0.04]]) {
        a.courbe([[0.09, 0.56 + dy * 0.4, -0.22 + dz], [0.15, 0.30 + dy, -0.18], [0.19, 0.24 + dy, 0.28]], 0.022, ALU);
        a.tube([0.19, 0.24 + dy, 0.28], [0.20, 0.24 + dy, 0.86], 0.038, 0xd8dce2, 0.036, 12);
      }
    } else if (st === "v4") {
      // V4 Twin-Pulse : double sortie basse sous le sabot, roue arrière dégagée
      for (const c of [-1, 1]) {
        a.courbe([[c * 0.09, 0.56, -0.22], [c * 0.12, 0.36, -0.28], [c * 0.10, 0.21, -0.04], [c * 0.09, 0.21, 0.22]], 0.017, 0xb08d57, 12);
        a.tube([c * 0.09, 0.21, 0.22], [c * 0.10, 0.22, 0.42], 0.034, NOIR, 0.030, 12);
      }
      a.boite([0.24, 0.12, 0.38], [0, 0.23, 0.06], NOIR);
    } else if (st === "r1" || st === "supersport" || st === "sportive") {
      // 4 collecteurs + silencieux court titane
      for (const x of [-0.11, -0.04, 0.04, 0.11]) {
        a.courbe([[x, 0.58, -0.24], [x, 0.42, -0.34], [x * 0.6, 0.20, -0.14], [0.05, 0.18, 0.12]], 0.016, 0xb08d57, 12);
      }
      if (st === "supersport") {
        a.tube([0.15, 0.28, 0.30], [0.18, 0.52, 0.66], 0.040, ALU, 0.038, 12);
        a.tube([0.18, 0.52, 0.66], [0.185, 0.55, 0.72], 0.036, NOIR, 0.026, 10);
      } else {
        a.tube([0.17, 0.30, 0.34], [0.20, 0.46, 0.68], 0.048, ALU, 0.044, 14);
        a.tube([0.20, 0.46, 0.68], [0.205, 0.49, 0.74], 0.044, NOIR, 0.03, 12);
      }
    } else if (st === "triple") {
      for (const x of [-0.09, 0, 0.09]) {
        a.courbe([[x, 0.59, -0.24], [x, 0.45, -0.33], [x * 0.5, 0.21, -0.12], [0.05, 0.19, 0.10]], 0.018, 0xb08d57, 12);
      }
      a.tube([0.16, 0.24, 0.24], [0.18, 0.33, 0.52], 0.046, NOIR, 0.042, 12);
    } else if (st === "mt") {
      // Deux collecteurs, boîte sous le moteur et silencieux court à droite, bien avant la roue
      for (const x of [-0.07, 0.07]) a.courbe([[x, 0.61, -0.23], [x * 1.1, 0.50, -0.34], [x, 0.28, -0.29], [0.03, 0.19, -0.08], [0.06, 0.185, 0.08]], 0.02, 0xa9a29a);
      a.boite([0.20, 0.09, 0.26], [0.03, 0.19, 0.08], NOIR);
      a.carene([[0.16, 0.24, 0.045, 0.05, 3], [0.30, 0.29, 0.05, 0.062, 3], [0.46, 0.34, 0.045, 0.055, 3], [0.50, 0.352, 0.03, 0.035, 3]], NOIR);
      (a as unknown as { parts: THREE.BufferGeometry[] }).parts.at(-1)!.translate(0.165, 0, 0);
      a.tube([0.165, 0.352, 0.49], [0.17, 0.36, 0.52], 0.022, ALU, 0.022, 12);
    } else if (st === "trail") {
      // Double échappement haut droit typé Scrambler 900 avec pare-chaleur sombre
      for (const [dy, dz] of [[0, 0], [0.10, -0.02]]) {
        a.courbe([[0.08, 0.61 + dy * 0.3, -0.22 + dz], [0.17, 0.56 + dy, -0.14], [0.19, 0.58 + dy, 0.24]], 0.022, ALU, 12);
        a.tube([0.19, 0.58 + dy, 0.24], [0.20, 0.61 + dy, 0.78], 0.036, 0xd4d9e0, 0.035, 12);
        a.boite([0.018, 0.045, 0.24], [0.222, 0.59 + dy, 0.18], NOIR);
      }
    } else if (st === "gt") {
      for (const c of [-1, 1]) {
        a.tube([c * 0.19, 0.32, 0.30], [c * 0.21, 0.42, 0.80], 0.048, ALU, 0.044, 12);
      }
    } else if (st === "supermotard") {
      a.courbe([[0.05, 0.60, -0.20], [0.11, 0.64, 0.05], [0.14, 0.76, 0.42]], 0.022, 0xb08d57, 12);
      a.tube([0.14, 0.76, 0.42], [0.15, 0.82, 0.74], 0.044, ALU, 0.04, 12);
    } else if (st === "retro500") {
      // Échappement mégaphone chromé long et droit
      a.courbe([[0.05, 0.62, -0.20], [0.14, 0.40, -0.28], [0.18, 0.26, -0.08], [0.19, 0.27, 0.28]], 0.021, 0xd8dce2, 12);
      a.tube([0.19, 0.27, 0.28], [0.20, 0.29, 0.84], 0.030, 0xd8dce2, 0.050, 14);
    } else if (st === "125") {
      a.courbe([[0.04, 0.58, -0.22], [0.08, 0.24, -0.15], [0.14, 0.22, 0.24]], 0.016, 0x9c7f55, 12);
      a.tube([0.14, 0.22, 0.24], [0.16, 0.34, 0.64], 0.036, NOIR, 0.032, 10);
    } else {
      a.courbe([[-0.07, 0.61, -0.23], [-0.08, 0.52, -0.335], [-0.075, 0.30, -0.30], [-0.03, 0.19, -0.10], [0.05, 0.185, 0.10]], 0.02, 0xb08d57);
      a.courbe([[0.07, 0.61, -0.23], [0.08, 0.52, -0.335], [0.085, 0.30, -0.30], [0.07, 0.19, -0.10], [0.06, 0.185, 0.10]], 0.02, 0xb08d57);
      a.courbe([[0.055, 0.185, 0.08], [0.11, 0.21, 0.22], [0.165, 0.32, 0.36]], 0.026, 0x9c7f55);
      a.tube([0.17, 0.33, 0.37], [0.195, 0.52, 0.76], 0.052, ALU, 0.05, 14);
      a.tube([0.195, 0.52, 0.76], [0.198, 0.54, 0.80], 0.05, NOIR, 0.03, 14);
    }

    // Radiateur discret (sauf électrique et mono 500 refroidi par air)
    if (st !== "electrique" && st !== "retro500") {
      a.boite([0.30, 0.20, 0.035], [0, 0.56, -0.375], NOIR, [-0.2, 0, 0]);
    }

    // Réservoir, selle et carénages spécifiques
    const hRes = st === "custom" ? 0.78 : st === "supermotard" ? 0.94 : st === "trail" ? 0.88 : 0.89;
    const lRes = st === "supermotard" ? 0.12 : st === "gt" ? 0.20 : 0.165;
    a.carene([
      [-0.40, hRes - 0.01, 0.05, 0.03, 2.5],
      [-0.35, hRes, lRes * 0.72, 0.075, 2.6],
      [-0.22, hRes + 0.01, lRes, 0.115, 2.7],
      [-0.06, hRes, lRes, 0.115, 2.7],
      [0.08, hRes - 0.04, lRes * 0.72, 0.085, 2.6],
      [0.18, hRes - 0.075, 0.085, 0.045, 2.6],
    ], couleur);
    a.carene([[-0.30, hRes + 0.095, 0.012, 0.014, 3], [-0.18, hRes + 0.113, 0.035, 0.012, 3], [-0.04, hRes + 0.104, 0.035, 0.012, 3]], accent);
    a.tube([0, hRes + 0.115, -0.17], [0, hRes + 0.13, -0.17], 0.035, ALU, 0.033, 14);

    // Flancs carénage sportive / GT
    if (estSport(st) || st === "gt") {
      for (const c of [-1, 1]) {
        a.boite([0.03, st === "gt" ? 0.56 : 0.48, st === "gt" ? 0.62 : st === "supersport" ? 0.50 : 0.56], [c * (st === "gt" ? 0.23 : 0.19), 0.62, -0.22], couleur, [0.16, 0, 0]);
        a.boite([0.032, 0.08, 0.40], [c * (st === "gt" ? 0.235 : 0.195), 0.66, -0.22], accent, [0.16, 0, 0]);
        if (st === "v4") {
          // Ailerons biplans carbone type MotoGP + ouïes latérales de requin
          a.boite([0.16, 0.016, 0.17], [c * 0.265, 0.80, -0.35], NOIR, [0.20, 0, -c * 0.16]);
          a.boite([0.14, 0.016, 0.15], [c * 0.255, 0.72, -0.31], NOIR, [0.20, 0, -c * 0.14]);
          a.boite([0.014, 0.10, 0.14], [c * 0.34, 0.76, -0.33], NOIR);
          for (let g = 0; g < 2; g++) a.boite([0.036, 0.16, 0.035], [c * 0.196, 0.58, -0.14 + g * 0.08], NOIR, [0.35, 0, 0]);
        } else if (st === "r1" || st === "sportive") {
          a.boite([0.11, 0.018, 0.14], [c * 0.24, 0.78, -0.34], NOIR, [0.22, 0, -c * 0.18]);
        }
      }
      if (st === "gt") {
        // Valises latérales GT couleur caisse
        for (const c of [-1, 1]) {
          a.boite([0.22, 0.34, 0.46], [c * 0.28, 0.68, 0.56], couleur);
          a.boite([0.23, 0.04, 0.44], [c * 0.28, 0.76, 0.56], accent);
        }
      }
    } else if (st === "trail") {
      // Scrambler 900 : sabot moteur alu brossé, zéro valise ni bulle haute
      a.boite([0.27, 0.028, 0.42], [0, 0.22, -0.05], ALU);
      a.boite([0.27, 0.15, 0.028], [0, 0.28, -0.26], ALU, [-0.48, 0, 0]);
    } else if (st === "mt") {
      // Écopes de réservoir en deux pans, prises d'air noires et flancs étroits
      for (const c of [-1, 1]) {
        a.boite([0.035, 0.15, 0.25], [c * 0.175, 0.83, -0.29], couleur, [0.42, c * 0.2, c * 0.12]);
        a.boite([0.028, 0.10, 0.17], [c * 0.182, 0.74, -0.33], NOIR, [0.5, c * 0.22, 0]);
        a.boite([0.012, 0.025, 0.20], [c * 0.199, 0.815, -0.29], accent, [0.42, c * 0.2, c * 0.12]);
        a.boite([0.014, 0.12, 0.20], [c * 0.128, 0.69, 0.17], NOIR, [-0.35, 0, 0]);
      }
    } else if (st !== "custom") {
      for (const c of [-1, 1]) {
        a.boite([0.022, 0.13, 0.24], [c * 0.165, 0.80, -0.27], couleur, [0.35, c * 0.15, 0]);
        a.boite([0.012, 0.13, 0.20], [c * 0.13, 0.68, 0.18], NOIR, [-0.3, 0, 0]);
      }
    }

    const hSelle = st === "custom" ? 0.62 : st === "supermotard" ? 0.88 : 0.80;
    const selleCoul = st === "retro500" ? 0x5c3a24 : st === "trail" ? 0x6b4428 : CUIR;
    a.carene([
      [0.08, hSelle, 0.07, 0.03, 3],
      [0.18, hSelle - 0.005, 0.115, 0.035, 3.5],
      [0.34, hSelle, 0.135, 0.035, 3.5],
      [0.45, st === "supermotard" || st === "retro500" || st === "trail" ? hSelle + 0.005 : hSelle + 0.035, 0.12, 0.04, 3.5],
      [0.62, st === "custom" || st === "retro500" || st === "trail" ? hSelle + 0.01 : hSelle + 0.075, 0.10, 0.03, 3.5],
      [0.70, st === "custom" || st === "retro500" || st === "trail" ? hSelle + 0.01 : hSelle + 0.08, 0.07, 0.02, 3],
    ], selleCoul);
    a.carene([
      [0.20, hSelle - 0.045, 0.08, 0.025, 3],
      [0.42, hSelle - 0.015, 0.115, 0.045, 3],
      [0.66, hSelle + 0.035, 0.095, 0.045, 3],
      [0.86, hSelle + 0.075, 0.06, 0.025, 3],
    ], couleur);

    // Garde-boue arrière et plaque
    a.boite([0.11, 0.012, 0.22], [0, hSelle - 0.02, 0.86], NOIR, [0.75, 0, 0]);
    a.boite([0.17, 0.11, 0.008], [0, hSelle - 0.12, 0.955], accent, [-0.25, 0, 0]);
    // Amortisseur
    a.tube([0, 0.70, 0.20], [0, 0.42, 0.29], 0.018, ALU);
    for (let i = 0; i < 6; i++) a.ajouter(new THREE.TorusGeometry(0.036, 0.008, 6, 12).rotateX(Math.PI / 2 - 0.3).translate(0, 0.66 - i * 0.034, 0.213 + i * 0.011), st === "custom" ? ALU : 0xf0c93a);
    return a.maillage();
  }

  private construireFourche() {
    const a = new Atelier();
    const { style: st, couleur, accent } = this.f.visuel;
    const tubeCoul = st === "mt" ? 0x8b919b : st === "custom" || st === "125" || st === "retro500" ? ALU : 0xd59a35;
    const yPoig = estSport(st) ? 0.03 : st === "custom" ? 0.22 : 0.115;
    const xPoig = estSport(st) ? 0.28 : st === "supermotard" || st === "trail" ? 0.37 : st === "custom" ? 0.39 : 0.33;
    const zPoig = st === "custom" ? 0.26 : 0.095;
    for (const c of [-1, 1]) {
      a.tube([c * 0.105, 0.05, -0.03], [c * 0.105, -0.30, -0.03], 0.027, tubeCoul, 0.027, 10);
      a.tube([c * 0.105, -0.28, -0.03], [c * 0.105, -0.52, -0.03], 0.02, 0xe4e8ee, 0.02, 10);
      a.tube([c * 0.04, 0.10, 0.0], [c * 0.20, yPoig + 0.015, st === "custom" ? 0.08 : 0.03], 0.012, NOIR);
      a.tube([c * 0.20, yPoig + 0.015, st === "custom" ? 0.08 : 0.03], [c * xPoig, yPoig, zPoig], 0.012, NOIR);
      a.tube([c * (xPoig - 0.11), yPoig + 0.008, st === "custom" ? 0.155 : 0.055], [c * (xPoig + 0.005), yPoig - 0.002, zPoig + 0.005], 0.018, CUIR);
      a.tube([c * 0.22, yPoig + 0.025, 0.03], [c * 0.29, yPoig + 0.15, -0.02], 0.006, NOIR);
      a.bille(0.05, [c * 0.305, yPoig + 0.17, -0.025], NOIR, [1, 0.62, 0.3]);
      a.boite([0.06, 0.022, 0.03], [c * 0.16, -0.06, -0.09], 0xf08a24);
    }
    a.boite([0.27, 0.03, 0.09], [0, 0.04, -0.01], NOIR);
    a.boite([0.27, 0.035, 0.09], [0, -0.16, -0.01], NOIR);
    a.tube([0, 0.05, 0], [0, -0.17, 0], 0.028, GRIS);
    a.tube([0, 0.05, 0.0], [0, 0.10, 0.0], 0.03, NOIR);

    if (st === "supermotard") {
      // Protège-mains
      for (const c of [-1, 1]) a.boite([0.13, 0.06, 0.04], [c * (xPoig - 0.04), yPoig + 0.01, 0.035], couleur);
    }
    if (st === "trail") {
      // Barre de renfort de guidon scrambler + soufflets de fourche noirs
      a.tube([-0.22, yPoig + 0.035, 0.035], [0.22, yPoig + 0.035, 0.035], 0.008, ALU);
      for (const c of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          a.ajouter(new THREE.TorusGeometry(0.027, 0.009, 6, 12).rotateX(Math.PI / 2).translate(c * 0.105, -0.31 - i * 0.028, -0.03), NOIR);
        }
      }
    }

    // Tête de fourche et bulle selon le style
    if (estSport(st)) {
      a.boite([st === "supersport" ? 0.30 : 0.34, 0.24, 0.20], [0, 0.02, -0.14], couleur, [-0.35, 0, 0]);
      a.boite([0.24, 0.22, 0.016], [0, 0.20, -0.14], 0x3b4d63, [-0.75, 0, 0]);
      if (st === "r1") {
        // Prise d'air centrale type M1 entre les deux optiques encastrées
        a.boite([0.11, 0.10, 0.06], [0, -0.02, -0.22], NOIR, [-0.2, 0, 0]);
      } else if (st === "v4") {
        // Nez acéré avec double optique fine sombre
        for (const c of [-1, 1]) a.boite([0.09, 0.035, 0.04], [c * 0.10, -0.01, -0.23], NOIR, [-0.2, c * -0.18, 0]);
      }
    } else if (st === "gt") {
      a.boite([0.30, 0.20, 0.16], [0, 0.0, -0.13], couleur, [-0.25, 0, 0]);
      a.boite([0.26, 0.32, 0.016], [0, 0.24, -0.12], 0x7ba4c0, [-0.32, 0, 0]);
    } else if (st === "supermotard") {
      a.boite([0.22, 0.22, 0.06], [0, -0.02, -0.14], couleur, [-0.2, 0, 0]);
      a.boite([0.14, 0.028, 0.34], [0, -0.19, -0.22], couleur, [0.08, 0, 0]); // garde-boue haut
    } else if (st === "mt") {
      // Petit bloc optique anguleux : projecteur central encadré de deux veilleuses obliques, saute-vent court
      const e = -this.f.angleColonne;
      a.boite([0.17, 0.17, 0.09], [0, -0.03, -0.12], NOIR, [e, 0, 0]);
      a.boite([0.19, 0.06, 0.10], [0, 0.065, -0.10], couleur, [e - 0.35, 0, 0]);
      for (const c of [-1, 1]) {
        a.boite([0.03, 0.13, 0.10], [c * 0.095, -0.02, -0.11], couleur, [e, 0, c * 0.22]);
        a.boite([0.014, 0.085, 0.012], [c * 0.062, -0.035, -0.172], 0xf4fbff, [e, 0, c * 0.32]);
      }
    } else {
      a.ajouter(new THREE.SphereGeometry(0.095, 16, 10).scale(1, 1, 0.75).translate(0, -0.045, -0.115), NOIR);
      a.ajouter(new THREE.TorusGeometry(0.078, 0.013, 8, 20).rotateX(-this.f.angleColonne).translate(0, -0.045, -0.188), st === "retro500" || st === "trail" ? ALU : accent);
      if (st === "trail") {
        // Grille de protection du phare rond scrambler
        for (const dy of [-0.032, 0, 0.032]) a.tube([-0.075, -0.045 + dy, -0.196], [0.075, -0.045 + dy, -0.196], 0.004, NOIR);
      }
      if (st === "triple" || st === "roadster") {
        a.boite([0.18, 0.09, 0.012], [0, 0.095, -0.125], couleur, [-0.6, 0, 0]);
      }
    }
    a.boite([0.17, 0.10, 0.02], [0, 0.115, -0.09], NOIR, [-0.75, 0, 0]);
    return a.maillage();
  }

  private construireBasFourche() {
    const a = new Atelier(), r = this.f.rayonAvant;
    const { style: st, couleur } = this.f.visuel;
    for (const c of [-1, 1]) {
      a.tube([c * 0.105, -0.03, 0.0], [c * 0.105, 0.11, 0.0], 0.026, NOIR, 0.026, 10);
      a.boite([0.035, 0.10, 0.055], [c * 0.098, 0.10, 0.075], st === "custom" ? ALU : 0xd59a35, [-0.5, 0, 0]);
      a.boite([0.012, 0.03, 0.16], [c * 0.092, r * 0.62, 0.02], NOIR);
    }
    a.rouleau(0.014, 0.25, [0, 0, 0], ALU, 10);
    if (st !== "supermotard") {
      const g = new THREE.CylinderGeometry(r + 0.022, r + 0.022, 0.13, 20, 1, true, -0.75, 1.75).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2 + 0.12);
      a.ajouter(g, st === "retro500" ? ALU : couleur);
    }
    return a.maillage();
  }

  private construireBras() {
    const a = new Atelier(), z = this.zAr - 0.17, y = this.f.rayonArriere - 0.40;
    for (const c of [-1, 1]) {
      a.carene([[0, 0, 0.02, 0.04, 4], [z * 0.5, y * 0.5 + 0.02, 0.018, 0.045, 4], [z + 0.03, y, 0.016, 0.03, 4]], ALU);
      const dernier = (a as unknown as { parts: THREE.BufferGeometry[] }).parts.at(-1)!; dernier.translate(c * 0.125, 0, 0);
    }
    a.boite([0.24, 0.05, 0.05], [0, 0.0, 0.10], ALU); a.rouleau(0.016, 0.30, [0, y, z], NOIR, 10);
    for (const h of [0.09, -0.06]) a.tube([-0.125, h * 0.55, -0.05], [-0.125, y + h * 1.05, z], 0.009, NOIR, 0.009, 6);
    a.boite([0.03, 0.06, 0.06], [0.115, y + 0.12, z - 0.03], 0xd59a35);
    return a.maillage();
  }

  private construirePilote() {
    const veste = this.f.visuel.piloteCouleur ?? 0x2d4f7f;
    const casqueCoul = 0xe4e8ee;
    const b = new Atelier();
    b.carene([[-0.13, 0, 0.14, 0.09, 2.6], [0.05, 0, 0.17, 0.115, 2.6], [0.28, 0.01, 0.205, 0.12, 2.8], [0.42, 0.0, 0.19, 0.09, 2.6], [0.48, 0, 0.09, 0.06, 2]], veste);
    b.carene([[-0.02, 0.10, 0.08, 0.03, 3], [0.2, 0.13, 0.10, 0.035, 3], [0.4, 0.085, 0.06, 0.03, 3]], casqueCoul);
    b.boite([0.30, 0.02, 0.05], [0, -0.03, 0.42], casqueCoul);
    const buste = b.maillage();
    this.buste.add(buste); this.pilote.add(this.buste);
    for (const c of [-1, 1]) {
      const e = new THREE.Object3D(); e.position.set(c * 0.185, 0.0, 0.38); this.buste.add(e); this.epaules.push(e);
      const h = new THREE.Object3D(); h.position.set(c * 0.10, -0.02, -0.08); this.buste.add(h); this.hanches.push(h);
    }
    const t = new Atelier();
    t.bille(0.142, [0, 0, 0], casqueCoul, [0.92, 1, 1.08]);
    t.bille(0.1, [0, -0.07, -0.075], casqueCoul, [0.92, 0.72, 0.95]);
    t.bille(0.128, [0, 0.012, -0.042], PEAU, [0.94, 0.52, 1]);
    t.ajouter(new THREE.TorusGeometry(0.138, 0.014, 6, 24, Math.PI * 0.95).rotateY(-Math.PI / 2).rotateX(0.35).scale(1, 1, 1.08), this.f.visuel.couleur);
    const casque = t.maillage(); this.pilote.add(casque); casque.add(this.tete);
    for (const c of ["G", "D"]) {
      this.membres["bras" + c] = membre(0.055, 0.045, veste); this.membres["avant" + c] = membre(0.045, 0.034, veste);
      this.membres["cuisse" + c] = membre(0.082, 0.06, 0x3a3f4c); this.membres["tibia" + c] = membre(0.056, 0.05, 0x3a3f4c);
      this.membres["genou" + c] = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), toon({ color: NOIR }));
      this.membres["coude" + c] = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 8), toon({ color: veste }));
      this.membres["main" + c] = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.06, 0.09), toon({ color: NOIR }));
      this.membres["botte" + c] = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.25), toon({ color: NOIR }));
    }
    for (const m of Object.values(this.membres)) { m.castShadow = true; this.pilote.add(m); }
    return casque;
  }

  get repereCaisse() { return this.caisse; }

  /** Cache le motard quand le pantin éjecté le remplace. */
  montrerPilote(v: boolean) { this.pilote.visible = v; }

  appliquerDegats(total: number) {
    this.torsionDegat = Math.min(0.18, total * 0.16);
  }
  reparer() {
    this.torsionDegat = 0;
    this.pivot.rotation.z = 0;
  }

  suivre(m: Moto, freine: boolean, vueCasque: boolean) {
    const f = this.f, ySol = (m.solAv.hauteur * f.cgArriere + m.solAr.hauteur * (f.empattement - f.cgArriere)) / f.empattement;
    this.racine.position.set(m.x, ySol, m.z);
    this.racine.rotation.y = -m.cap;
    this.roulis.rotation.z = -m.roulis;
    const releve = m.chute ? 0.14 : 0;
    this.caisse.position.set(0, m.y - ySol - f.arrondiPneu + releve, 0);
    this.caisse.rotation.x = m.tangage;
    this.caisse.position.y -= f.cgHauteur * Math.cos(m.tangage); this.caisse.position.z -= f.cgHauteur * Math.sin(m.tangage);

    const enf = (c: number) => Math.min(0.10, Math.max(-0.07, c));
    this.fourche.rotation.y = -m.guidon;
    this.pivot.rotation.z = this.torsionDegat;
    const e = f.angleColonne, dy = f.rayonAvant - this.hPivot, dz = -this.dPivot;
    this.bas.position.set(0, dy * Math.cos(e) + dz * Math.sin(e) + enf(m.compAv) / Math.cos(e), -dy * Math.sin(e) + dz * Math.cos(e));
    this.rAv.rotation.x = -m.tourAv; this.rAr.rotation.x = -m.tourAr;
    const lb = f.cgArriere - 0.17;
    this.angleBras = -Math.atan(enf(m.compAr) / lb); this.bras.rotation.x = this.angleBras;
    this.stop.color.set(freine ? 0xff3b2a : 0x8a1a16);
    this.afficher(m);
    this.poser(m, vueCasque);
  }

  private afficher(m: Moto) {
    const v = String(Math.round(m.vitesse * 3.6));
    const r = m.fiche.electrique ? "D" : m.rapport ? String(m.rapport) : "N";
    const t = Math.round(Math.min(1, m.tours / (this.f.rupteur + 500)) * 44), cle = `${v} ${r} ${t}`;
    if (cle === this.affiche) return;
    this.affiche = cle;
    const c = this.ecran; c.fillStyle = "#101a24"; c.fillRect(0, 0, 48, 27);
    for (let i = 0; i < t; i += 2) { c.fillStyle = i > 38 ? "#f0503f" : "#6fd6c9"; c.fillRect(2 + i, 2, 1, 4); }
    const ecrire = (s: string, x: number, coul: string) => { c.fillStyle = coul; [...s].forEach((k, n) => CHIFFRES[k].forEach((l, j) => { for (let i = 0; i < 3; i++) if (l & (4 >> i)) c.fillRect(x + n * 8 + i * 2, 10 + j * 3, 2, 3); })); };
    ecrire(v.padStart(3, " "), 3, "#f4efe2"); ecrire(r, 37, "#f2b53c");
    this.image.needsUpdate = true;
  }

  private poser(m: Moto, vueCasque: boolean) {
    const st = this.f.visuel.style;
    const cote = Math.min(1, Math.max(-1, m.decalagePilote / 0.045)), couche = Math.min(1, m.vitesse / 55);
    const bassin = new THREE.Vector3(
      cote * (st === "custom" ? 0.08 : 0.10),
      st === "custom" ? 0.69 : st === "supermotard" ? 0.99 : 0.93,
      st === "custom" ? 0.34 : 0.33,
    );
    this.buste.position.copy(bassin);
    const baseIncl = estSport(st) ? 0.74 : st === "supermotard" || st === "trail" ? 0.35 : 0.50;
    const L = st === "custom" ? -0.07 + couche * 0.10 : baseIncl + couche * 0.42, sl = Math.sin(L), cl = Math.cos(L);
    this.buste.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V([-1, 0, 0]), V([0, sl, cl]), V([0, cl, -sl])));
    this.buste.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V([0, 0, -1]), cote * 0.12));
    this.racine.updateMatrixWorld(true);
    const inv = this.pilote.matrixWorld.clone().invert();
    const local = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const [e0, e1] = this.epaules.map(local).sort((a, b) => a.x - b.x);
    const [h0, h1] = this.hanches.map(local).sort((a, b) => a.x - b.x);
    const milieu = e0.clone().add(e1).multiplyScalar(0.5);
    this.casque.position.set(milieu.x, milieu.y + 0.20, milieu.z - (st === "custom" ? 0.04 : 0.09));
    this.casque.rotation.set(0.05, -m.guidon * 0.4 - m.roulis * 0.25, m.roulis * 0.5);
    this.casque.visible = !vueCasque; this.buste.visible = !vueCasque;
    this.fourche.updateMatrixWorld(true);
    [["G", -1, e0, h0, this.poignees[0]], ["D", 1, e1, h1, this.poignees[1]]].forEach((t) => {
      const [n, c, ep, ha, po] = t as [string, number, THREE.Vector3, THREE.Vector3, THREE.Object3D];
      const main = local(po), coude = pli(ep, main, 0.30, 0.29, V([c * 0.8, -0.45, 0.2]));
      tendre(this.membres["bras" + n], ep, coude); tendre(this.membres["avant" + n], coude, main);
      this.membres["coude" + n].position.copy(coude); this.membres["main" + n].position.copy(main);
      const pied = st === "custom" ? V([c * 0.23, 0.34, -0.32]) : V([c * 0.215, 0.43, 0.27]);
      if (m.vitesse < 0.8 && c < 0 && !m.chute) pied.set(st === "custom" ? -0.28 : -0.36, 0.09, st === "custom" ? 0.14 : 0.12);
      const cheville = pied.clone().add(V([0, 0.045, 0.05]));
      const genou = pli(
        ha,
        cheville,
        0.44,
        0.43,
        st === "custom"
          ? V([c * (0.45 + (c * cote > 0 ? 0.45 * Math.abs(cote) : 0)), 0.35, -1])
          : V([c * (0.35 + (c * cote > 0 ? 0.55 * Math.abs(cote) : 0)), 0.2, -1]),
      );
      tendre(this.membres["cuisse" + n], ha, genou); tendre(this.membres["tibia" + n], genou, cheville);
      this.membres["genou" + n].position.copy(genou); this.membres["botte" + n].position.copy(pied).add(V([0, 0, -0.04]));
      this.membres["bras" + n].visible = this.membres["coude" + n].visible = !vueCasque;
    });
  }
}
