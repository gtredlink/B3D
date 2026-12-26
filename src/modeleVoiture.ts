/** Carrosseries paramétrées pour toutes les voitures du catalogue et le trafic (même architecture auto*). */
import * as THREE from "three";
import { assembler, geometries, type Geometries } from "./autoCaisse.ts";
import { M, Soupe } from "./autoCoque.ts";
import { Froisseur, profondeurChoc, profondeurExtreme, type Genre } from "./autoFroissage.ts";
import { centres, CLIGNO_ALLUME, CLIGNO_ETEINT, eclairerTout, ENVERS, FEU, geoHalos, HALO, OPAQUE, PHARE, STOP, VERRE } from "./autoMatieres.ts";
import { geoRoue } from "./autoRoues.ts";
import { creerOmbreUsager } from "./ombres.ts";
import { TYPES } from "./trafic.ts";

export { ModeleVoiture, type NomPiece, type PieceDetachable } from "./autoJoueur.ts";

/** Réglage d'éclairage de nuit partagé par toutes les voitures. */
export function allumerFeux(nuit: number) {
  eclairerTout(nuit);
}

/** Douze teintes réalistes de parc automobile européen (cohérent avec NB_TEINTES = 12 dans trafic.ts). */
const TEINTES = [
  0xe8eaed, // blanc nacré
  0xb9bfc7, // gris argent
  0x5e6570, // gris anthracite
  0x20242c, // noir profond
  0x2f5f9a, // bleu roi
  0x4b779b, // bleu glacier
  0x9c2832, // rouge grenat
  0xc8372d, // rouge vif
  0x3d6b52, // vert anglais
  0x8e7d63, // sable / champagne
  0x5d4a40, // brun taupe
  0xd69b27, // ocre moutarde
];

const NOIR = 0x0b0c0e, BRUT = 0x1d1e21, VITRE = 0x10181c, ROUGE = 0xc4161c, BLANC = 0xf4f6f8, CHROME = 0xdfe3e8;
const TAXI_SIGNE = new THREE.MeshBasicMaterial({ color: 0xf4c430, toneMapped: false });
const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1),
);

interface ModeleBase {
  geo: Geometries;
  halo: THREE.BufferGeometry;
  av: number; ar: number; rayon: number; voie: number; pneu: number;
  jante: "cinq" | "cinqDouble" | "multi" | "tole" | "six";
  couleurJante: number;
  taxi?: boolean;
  yTaxi?: number;
}

const bases = new Map<string, ModeleBase>();
const TMP1 = new THREE.Vector3(), TMP2 = new THREE.Vector3();

/** Construit un camion porteur, un bus ou un camping-car dans la même soupe que les voitures. */
function construireLourd(modele: string, L: number, l: number, h: number, coul: number): ModeleBase {
  const so = new Soupe(), D = L / 2, w = l / 2, emp = L * 0.56, av = -emp * 0.52, ar = emp * 0.48;
  const r = modele === "campingcar" ? 0.36 : 0.48, pneu = modele === "campingcar" ? 0.23 : 0.29;
  const bodyCoul = modele === "campingcar" ? 0xebe9e2 : coul;
  const ch = (sx: number, sy: number, sz: number, x: number, y: number, z: number, m: number, cl: number) =>
    so.geo(new THREE.BoxGeometry(sx, sy, sz), m, cl, place(x, y, z));

  if (modele === "bus") {
    // Bus urbain : grand pavillon plat, baies panoramiques, double porte droite.
    ch(l, h - 0.34, L, 0, 0.34 + (h - 0.34) / 2, 0, M.PEINTURE, coul);
    ch(l + 0.01, 0.38, L + 0.01, 0, 1.0, 0, M.LAQUE, 0xdfe3e8);
    ch(l - 0.06, 0.09, L - 0.4, 0, h + 0.04, 0, M.PLASTIQUE, 0xc8ccd2); // clim de toit
    // Pare-brise panoramique et vitre arrière
    ch(l - 0.2, 1.15, 0.06, 0, 1.98, -D + 0.01, M.VERRE, VITRE);
    ch(l - 0.3, 0.72, 0.05, 0, 2.05, D - 0.01, M.VERRE, VITRE);
    // Bandeau girouette avant
    ch(l * 0.65, 0.22, 0.05, 0, 2.75, -D + 0.01, M.LAQUE, NOIR);
    for (const s of [-1, 1]) {
      ch(0.05, 1.08, L - 0.7, s * (w + 0.004), 2.05, 0, M.VERRE, VITRE);
      // Montants de fenêtres
      for (let z = -D + 1.4; z < D - 0.8; z += 1.65) ch(0.07, 1.1, 0.09, s * (w + 0.006), 2.05, z, M.LAQUE, NOIR);
      // Rétroviseurs avancés
      ch(0.14, 0.36, 0.1, s * (w + 0.12), 2.0, -D + 0.12, M.PLASTIQUE, NOIR);
      // Phares avant, feux arrière et clignotants
      ch(0.32, 0.16, 0.05, s * (w - 0.28), 0.74, -D - 0.01, M.PHARE, BLANC);
      ch(0.14, 0.16, 0.05, s * (w - 0.56), 0.74, -D - 0.01, M.CLIGNO, 0);
      ch(0.18, 0.42, 0.05, s * (w - 0.2), 0.92, D + 0.01, M.FEU, ROUGE);
      ch(0.18, 0.18, 0.05, s * (w - 0.2), 1.24, D + 0.01, M.CLIGNO, 0);
    }
    ch(l * 0.7, 0.2, 0.06, 0, 0.48, -D - 0.01, M.PLASTIQUE, BRUT);
    ch(l - 0.1, 0.2, 0.06, 0, 0.48, D + 0.01, M.PLASTIQUE, BRUT);
  } else if (modele === "campingcar") {
    // Camping-car : cabine avancée + cellule blanche à capucine au-dessus du pare-brise.
    const zCab = -D + 1.75;
    ch(l * 0.9, 1.48, 1.65, 0, 1.12, -D + 0.85, M.PEINTURE, 0xe2e4e8);
    ch(l * 0.82, 0.72, 0.06, 0, 1.68, -D + 0.15, M.VERRE, VITRE);
    ch(l, h - 0.55, L - 1.5, 0, 0.55 + (h - 0.55) / 2, 0.75, M.PEINTURE, bodyCoul);
    // Capucine au-dessus de la cabine
    ch(l, 0.72, 1.4, 0, h - 0.36, -D + 0.95, M.PEINTURE, bodyCoul);
    ch(l + 0.01, 0.16, L - 1.48, 0, 1.28, 0.75, M.LAQUE, 0x3b6cb8);
    ch(l + 0.01, 0.09, L - 1.48, 0, 1.46, 0.75, M.LAQUE, 0xb82e2a);
    ch(l * 0.88, 0.48, 0.05, 0, 2.02, D + 0.01, M.VERRE, VITRE);
    for (const s of [-1, 1]) {
      ch(0.05, 0.55, 0.8, s * (w * 0.9 + 0.005), 1.62, -D + 0.95, M.VERRE, VITRE);
      for (const z of [zCab + 1.2, zCab + 3.0]) ch(0.05, 0.52, 0.88, s * (w + 0.005), 1.85, z, M.VERRE, VITRE);
      ch(0.14, 0.24, 0.09, s * (w * 0.9 + 0.12), 1.55, -D + 0.5, M.PLASTIQUE, NOIR);
      ch(0.28, 0.16, 0.05, s * (w * 0.9 - 0.25), 0.78, -D + 0.01, M.PHARE, BLANC);
      ch(0.12, 0.16, 0.05, s * (w * 0.9 - 0.48), 0.78, -D + 0.01, M.CLIGNO, 0);
      ch(0.16, 0.3, 0.05, s * (w - 0.24), 0.85, D + 0.01, M.FEU, ROUGE);
      ch(0.14, 0.16, 0.05, s * (w - 0.24), 1.1, D + 0.01, M.CLIGNO, 0);
    }
    ch(l * 0.72, 0.24, 0.06, 0, 0.52, -D, M.PLASTIQUE, BRUT);
    ch(l - 0.15, 0.18, 0.08, 0, 0.5, D + 0.02, M.PLASTIQUE, BRUT);
  } else {
    // Camion porteur : cabine avancée colorée + caisse cargo blanche à bande assortie.
    ch(l * 0.95, 2.15, 1.9, 0, 1.52, -D + 0.95, M.PEINTURE, coul);
    ch(l * 0.86, 0.9, 0.06, 0, 1.98, -D + 0.01, M.VERRE, VITRE);
    ch(l, 2.35, L - 2.0, 0, 1.95, 0.98, M.PEINTURE, 0xeaecef);
    ch(l + 0.02, 0.28, L - 1.98, 0, 1.62, 0.98, M.LAQUE, coul);
    ch(0.95, 0.24, L - 0.5, 0, 0.66, 0, M.PLASTIQUE, BRUT);
    for (const s of [-1, 1]) {
      ch(0.05, 0.76, 0.95, s * (w * 0.95 + 0.005), 1.95, -D + 1.0, M.VERRE, VITRE);
      ch(0.16, 0.44, 0.11, s * (w + 0.12), 1.92, -D + 0.26, M.PLASTIQUE, NOIR);
      ch(0.06, 0.36, 2.0, s * (w - 0.08), 0.64, -0.4, M.ALU, CHROME);
      ch(0.32, 0.18, 0.05, s * (w * 0.95 - 0.28), 0.8, -D - 0.01, M.PHARE, BLANC);
      ch(0.14, 0.18, 0.05, s * (w * 0.95 - 0.54), 0.8, -D - 0.01, M.CLIGNO, 0);
      ch(0.24, 0.16, 0.05, s * (w - 0.24), 0.66, D + 0.01, M.FEU, ROUGE);
      ch(0.16, 0.16, 0.05, s * (w - 0.48), 0.66, D + 0.01, M.CLIGNO, 0);
    }
    ch(l * 0.74, 0.38, 0.06, 0, 1.08, -D - 0.01, M.PLASTIQUE, NOIR);
    ch(l * 0.92, 0.14, 0.09, 0, 0.52, D - 0.02, M.LAQUE, 0xd8372f);
  }
  const geo = geometries(so);
  for (const g of [geo.opaque, geo.verre, geo.feu, geo.phare, geo.clignos[0], geo.clignos[1]]) {
    if (g) g.userData.partage = true;
  }
  const halo = geoHalos(centres(geo.phare, -0.04), centres(geo.feu, 0.04), -D);
  halo.userData.partage = true;
  return {
    geo, halo, av, ar, rayon: r, voie: l - pneu * 1.15, pneu,
    jante: modele === "campingcar" ? "cinq" : "tole",
    couleurJante: modele === "campingcar" ? 0xc2c8d2 : 0x7b828e,
  };
}

/** Construit (et met en cache) une voiture ou un utilitaire du trafic avec la vraie architecture auto*. */
function baseUsager(type: number, teinte: number): ModeleBase {
  const cle = `${type}-${teinte}`, deja = bases.get(cle);
  if (deja) return deja;
  const g = TYPES[type], m = g.modele;
  const coul = m === "taxi" ? 0x1e242c : TEINTES[teinte % TEINTES.length];
  let b: ModeleBase;
  if (m === "porteur" || m === "bus" || m === "campingcar") {
    b = construireLourd(m, g.L, g.l, g.h, coul);
  } else {
    const carr = m === "fourgonnette" ? "fourgon" : m === "taxi" ? "berline" : m;
    const emp = g.L * (m === "fourgon" ? 0.61 : m === "pickup" ? 0.60 : 0.58);
    const r = g.h > 1.7 ? 0.35 : g.L < 4 ? 0.30 : 0.325;
    const ca = assembler(
      { id: `${m}_${teinte}`, carrosserie: carr, L: g.L, l: g.l, h: g.h, emp, r },
      coul, 0.52, { taxi: m === "taxi" },
    );
    const geo = geometries(ca.so);
    for (const gg of [geo.opaque, geo.verre, geo.feu, geo.phare, geo.clignos[0], geo.clignos[1]]) {
      if (gg) gg.userData.partage = true;
    }
    const halo = geoHalos(centres(geo.phare, -0.04), centres(geo.feu, 0.04), ca.c.zAv);
    halo.userData.partage = true;
    const yTaxi = m === "taxi" ? ca.carene.surDessus(ca.c.zSommet, 0, new THREE.Vector3()).y + 0.055 : undefined;
    b = {
      geo, halo, av: ca.c.zEssAv, ar: ca.c.zEssAr, rayon: r,
      voie: Math.max(1.2, g.l - ca.t.pneu - 0.04), pneu: ca.t.pneu,
      jante: ca.t.jante === "trous" || ca.t.jante === "pleine" || ca.t.jante === "turbine" || ca.t.jante === "etoile" ? "cinqDouble" : ca.t.jante,
      couleurJante: ca.t.jante === "tole" ? 0x8a919b : 0xbcc2cc,
      taxi: m === "taxi", yTaxi,
    };
  }
  bases.set(cle, b);
  return b;
}

export class ModeleUsager {
  racine = new THREE.Group();
  readonly av: number; readonly ar: number;
  readonly couleur: number;
  endommage = false;
  private corpsMesh: THREE.Mesh;
  private enversMesh: THREE.Mesh;
  private verreMesh: THREE.Mesh | null = null;
  private feux: THREE.Mesh | null = null;
  private optiques: THREE.Mesh | null = null;
  private clignos: (THREE.Mesh | null)[] = [null, null];
  private essieux: THREE.Group[] = [];
  private tole: Froisseur | null = null;
  private demi: number;

  constructor(type: number, teinte: number) {
    const g = TYPES[type];
    this.couleur = g.modele === "taxi" ? 0x1e242c : TEINTES[teinte % TEINTES.length];
    const b = baseUsager(type, teinte);
    this.av = b.av; this.ar = b.ar; this.demi = b.voie / 2;

    const maille = (geo: THREE.BufferGeometry, m: THREE.Material, ombre = true) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = o.receiveShadow = ombre;
      this.racine.add(o);
      return o;
    };
    this.corpsMesh = maille(b.geo.opaque, OPAQUE);
    this.enversMesh = maille(b.geo.opaque, ENVERS, false);
    if (b.geo.verre) { this.verreMesh = maille(b.geo.verre, VERRE, false); this.verreMesh.renderOrder = 2; }
    if (b.geo.feu) this.feux = maille(b.geo.feu, FEU, false);
    if (b.geo.phare) this.optiques = maille(b.geo.phare, PHARE, false);
    this.clignos = b.geo.clignos.map((cg) => (cg ? maille(cg, CLIGNO_ETEINT, false) : null));
    this.racine.add(new THREE.Mesh(b.halo, HALO));

    if (b.taxi && b.yTaxi !== undefined) {
      const signe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.09), TAXI_SIGNE);
      signe.position.set(0, b.yTaxi, 0);
      this.racine.add(signe);
    }

    const rGeo = geoRoue(b.rayon, b.pneu, b.jante, b.couleurJante, 0.5);
    this.essieux = [b.av, b.ar].map((z) => {
      const essieu = new THREE.Group();
      essieu.position.set(0, b.rayon, z);
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(rGeo, OPAQUE);
        w.position.x = s * this.demi;
        w.scale.x = s;
        w.castShadow = w.receiveShadow = true;
        essieu.add(w);
      }
      this.racine.add(essieu);
      return essieu;
    });

    if (typeof document !== "undefined") this.racine.add(creerOmbreUsager(g.l * 1.15, g.L * 1.08));
    this.racine.rotation.order = "YXZ";
  }

  /** Tôle froissable : les géométries partagées ne sont clonées qu'au premier choc. */
  private froisseur() {
    if (!this.tole) {
      const cloner = (m: THREE.Mesh, genre: Genre) => {
        const source = m.geometry;
        m.geometry = source.clone();
        delete m.geometry.userData.partage;
        return { mesh: m, source, genre };
      };
      const liste: { mesh: THREE.Mesh; source: THREE.BufferGeometry; genre: Genre }[] = [cloner(this.corpsMesh, "tole")];
      this.enversMesh.geometry = this.corpsMesh.geometry;
      if (this.verreMesh) liste.push(cloner(this.verreMesh, "verre"));
      for (const m of [this.feux, this.optiques, ...this.clignos]) if (m) liste.push(cloner(m, "feu"));
      this.tole = new Froisseur(liste, {});
    }
    this.endommage = true;
    return this.tole;
  }

  deformer(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, force: number) {
    this.froisseur().frapper(xLocal, zLocal, nxLocal, nzLocal, profondeurChoc(force), Math.min(1.5, 0.55 + force * 0.4));
  }
  pulveriser(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, intensite: number) {
    this.froisseur().frapper(xLocal, zLocal, nxLocal, nzLocal, profondeurExtreme(intensite), 1.6, true);
    if (intensite >= 44) this.essieux[Math.abs(zLocal - this.av) < Math.abs(zLocal - this.ar) ? 0 : 1].visible = false;
  }
  reparer() {
    if (!this.endommage) return;
    this.tole?.reparer();
    this.essieux.forEach((e, i) => { e.visible = true; e.position.set(0, e.position.y, i ? this.ar : this.av); e.rotation.y = 0; });
    this.endommage = false;
  }
  /** -1 gauche, 1 droite, 2 feux de détresse, 0 éteints. */
  clignoter(v: number) {
    if (this.clignos[0]) this.clignos[0].material = v === -1 || v === 2 ? CLIGNO_ALLUME : CLIGNO_ETEINT;
    if (this.clignos[1]) this.clignos[1].material = v === 1 || v === 2 ? CLIGNO_ALLUME : CLIGNO_ETEINT;
  }
  freiner(v: boolean) { if (this.feux) this.feux.material = v ? STOP : FEU; }
  tourner(t: number) {
    for (const e of this.essieux) e.rotation.x = -t;
    if (this.tole) { this.tole.rafraichir(); this.caler(); }
  }
  /** Les essieux reculent et se mettent de travers avec la tôle qui les porte. */
  private caler() {
    const v = this.demi;
    this.essieux.forEach((r, i) => {
      const z = i ? this.ar : this.av, g = this.tole!.deplacement(-v, 0, z, TMP1), d = this.tole!.deplacement(v, 0, z, TMP2);
      r.position.x = (g.x + d.x) * 0.5; r.position.z = z + (g.z + d.z) * 0.5; r.rotation.order = "YXZ"; r.rotation.y = Math.atan2(g.z - d.z, 2 * v + d.x - g.x);
    });
  }
}
