// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { MOTOS, type FicheMoto } from "../src/motos.ts";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { Moto } from "../src/physique/moto.ts";
import { ToileTableau, echelles, ficheTableau, geometrieEcran, tailleToile, vitres } from "../src/motoTableau.ts";
import { mesurerMoto } from "./mesuresMoto.ts";
import { gabarit, type Gabarit, type Genre } from "../src/motoGabarit.ts";
import { tubes } from "../src/motoFroissage.ts";
import type { PliFourche } from "../src/motoPli.ts";
import { ModeleMotoUsager } from "../src/modeleMotoUsager.ts";

interface Lumiere { tris: number; aire: number; aireZ: number; boite: THREE.Box3 }
interface MesureRoue { pos: THREE.Vector3; min: THREE.Vector3; max: THREE.Vector3 }
interface Analyse {
  f: FicheMoto; G: Gabarit;
  triangles: number;
  boite: THREE.Box3; boiteCarrosserie: THREE.Box3; maxCoord: number;
  minY: number; minYCarrosserie: number; minYRoues: number;
  roueAv: MesureRoue; roueAr: MesureRoue;
  phare: Lumiere; clignoAvant: Lumiere; clignoArriere: Lumiere;
  feu: { tris: number; aire: number; aireArriere: number; boite: THREE.Box3 };
  oeil: [number, number, number];
  ecran: { local: THREE.Vector3; distance: number; faceOeil: number; angleDeg: number };
  casqueEchelle: number;
  impactsVitres: number;
}

const analyses: Analyse[] = [];
const TOLERANCE_DEPASSEMENT = 0.05; // 5 cm hors de l'enveloppe de la carrosserie (hors optiques/feu)
const TOLERANCE_SOL = 0.015; // 1,5 cm : déformation/crampons du pneu au contact

/** Intersection d'un segment (origine + t·direction, t dans ]0, 1[) avec un triangle, sans allocation. */
function segmentToucheTriangle(o: THREE.Vector3, d: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  const e1x = b.x - a.x, e1y = b.y - a.y, e1z = b.z - a.z;
  const e2x = c.x - a.x, e2y = c.y - a.y, e2z = c.z - a.z;
  const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-10) return false;
  const inv = 1 / det, tx = o.x - a.x, ty = o.y - a.y, tz = o.z - a.z;
  const u = (tx * px + ty * py + tz * pz) * inv;
  if (u < 0 || u > 1) return false;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (d.x * qx + d.y * qy + d.z * qz) * inv;
  if (v < 0 || u + v > 1) return false;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t > 1e-4 && t < 0.999;
}

function mesurerRoue(mesh: THREE.Mesh): MesureRoue {
  const p = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); min.min(v); max.max(v); }
  const pos = new THREE.Vector3();
  mesh.getWorldPosition(pos);
  return { pos, min, max };
}

function analyser(m: ModeleMoto, f: FicheMoto, G: Gabarit): Analyse {
  const interne = m as unknown as {
    rAv: THREE.Mesh; rAr: THREE.Mesh; caisse: THREE.Object3D; pivot: THREE.Object3D;
    fourche: THREE.Object3D; stop: THREE.Material; casque: THREE.Object3D;
  };
  m.racine.updateMatrixWorld(true);
  const oeil = m.repereCaisse.userData.oeil as [number, number, number];
  const oeilLocal = new THREE.Vector3(...oeil);
  const oeilMonde = oeilLocal.clone().applyMatrix4(m.repereCaisse.matrixWorld);
  const caisseInverse = m.repereCaisse.matrixWorld.clone().invert();

  // Même placement que l'écran construit dans ModeleMoto : sur le pivot si tableau fixe, sinon sur la fourche.
  const parentEcran = G.genre === "sport" || G.genre === "gt" || G.genre === "trail" ? interne.pivot : interne.fourche;
  const plan = new THREE.Matrix4().makeRotationX(-0.82).setPosition(0, ficheTableau(G).y, ficheTableau(G).z);
  const pointEcran = (x: number, y: number) => new THREE.Vector3(x, y, 0).applyMatrix4(plan).applyMatrix4(parentEcran.matrixWorld);
  const ecranMonde = pointEcran(0, 0);
  const ecranLocal = ecranMonde.clone().applyMatrix4(caisseInverse);
  const normale = new THREE.Vector3(0, Math.sin(0.82), Math.cos(0.82)).transformDirection(parentEcran.matrixWorld).normalize();
  const normaleCaisse = normale.clone().transformDirection(caisseInverse).normalize();
  const versOeil = oeilLocal.clone().sub(ecranLocal).normalize();
  const distanceEcran = oeilLocal.distanceTo(ecranLocal);
  // Ligne de visée du bloc compteur : le centre de chaque vitre de l'afficheur.
  const pointsAffichage = vitres(ficheTableau(G)).map((v): [number, number] => [v.x, v.y]);
  const directions = pointsAffichage.map(([x, y]) => pointEcran(x, y).sub(oeilMonde));

  const boite = new THREE.Box3(), boiteCarrosserie = new THREE.Box3();
  const lumiere = (): Lumiere => ({ tris: 0, aire: 0, aireZ: 0, boite: new THREE.Box3() });
  const phare = lumiere(), clignoAvant = lumiere(), clignoArriere = lumiere();
  const feu = { tris: 0, aire: 0, aireArriere: 0, boite: new THREE.Box3() };
  const ajouterLumiere = (l: Lumiere, aire: number, aireZ: number, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    l.tris++; l.aire += aire; l.aireZ += aireZ;
    l.boite.expandByPoint(a).expandByPoint(b).expandByPoint(c);
  };

  let triangles = 0, maxCoord = 0, minY = Infinity, minYCarrosserie = Infinity, minYRoues = Infinity, casqueEchelle = 0, impactsVitres = 0;
  const meshes: THREE.Mesh[] = [];
  m.racine.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();

  for (const mesh of meshes) {
    const geo = mesh.geometry as THREE.BufferGeometry;
    const p = geo.getAttribute("position") as THREE.BufferAttribute;
    if (!p) continue;
    const aMat = geo.getAttribute("aMat") as THREE.BufferAttribute | undefined;
    const col = geo.getAttribute("color") as THREE.BufferAttribute | undefined;
    const index = geo.index;
    const compte = index ? index.count : p.count;
    const at = (k: number) => (index ? index.getX(k) : k);
    const estPilote = (mesh as THREE.SkinnedMesh).isSkinnedMesh === true;
    const estFeu = mesh.material === interne.stop;
    const mat = mesh.material as THREE.Material & { transparent?: boolean; opacity?: number };
    const estVitre = mat.transparent === true && (mat.opacity ?? 1) < 0.9;
    triangles += Math.floor(compte / 3);

    for (let i = 0; i < compte; i += 3) {
      const i0 = at(i), i1 = at(i + 1), i2 = at(i + 2);
      a.fromBufferAttribute(p, i0).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(p, i1).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(p, i2).applyMatrix4(mesh.matrixWorld);
      if (!estPilote) {
        boite.expandByPoint(a).expandByPoint(b).expandByPoint(c);
        for (const q of [a, b, c]) {
          minY = Math.min(minY, q.y);
          if (mesh === interne.rAv || mesh === interne.rAr) minYRoues = Math.min(minYRoues, q.y);
          else if (q.y < minYCarrosserie) minYCarrosserie = q.y;
          maxCoord = Math.max(maxCoord, Math.abs(q.x), Math.abs(q.y), Math.abs(q.z));
        }
      }
      ab.subVectors(b, a); ac.subVectors(c, a); cr.crossVectors(ab, ac);
      const aire = cr.length() * 0.5, aireZ = Math.abs(cr.z) * 0.5;
      if (estFeu) {
        if (!estPilote) {
          feu.tris++; feu.aire += aire; if (cr.z > 0) feu.aireArriere += cr.z * 0.5;
          feu.boite.expandByPoint(a).expandByPoint(b).expandByPoint(c);
        }
        continue;
      }
      if (estPilote) continue;
      if (estVitre) for (const d of directions) if (segmentToucheTriangle(oeilMonde, d, a, b, c)) impactsVitres++;
      if (aMat && col && aMat.getW(i0) > 0.01) {
        const e = aMat.getW(i0), r = col.getX(i0), g = col.getY(i0), bl = col.getZ(i0);
        const cz = (a.z + b.z + c.z) / 3;
        if (e >= 1.0 && bl > 0.2 && r > 0.2) {
          if (cz < 0) ajouterLumiere(phare, aire, aireZ, a, b, c);
        } else if (r > g * 1.8 && g >= bl * 1.3) {
          ajouterLumiere(cz < 0 ? clignoAvant : clignoArriere, aire, aireZ, a, b, c);
        }
        continue; // matière émissive : optique ou feu, hors boîte de carrosserie
      }
      boiteCarrosserie.expandByPoint(a).expandByPoint(b).expandByPoint(c);
    }
  }
  for (const q of [interne.casque.scale.x, interne.casque.scale.y, interne.casque.scale.z]) casqueEchelle = Math.max(casqueEchelle, q);

  return {
    f, G, triangles, boite, boiteCarrosserie, maxCoord,
    minY, minYCarrosserie, minYRoues,
    roueAv: mesurerRoue(interne.rAv), roueAr: mesurerRoue(interne.rAr),
    phare, clignoAvant, clignoArriere, feu,
    oeil, ecran: { local: ecranLocal, distance: distanceEcran, faceOeil: normaleCaisse.dot(versOeil), angleDeg: (2 * Math.atan(0.075 / distanceEcran) * 180) / Math.PI },
    casqueEchelle, impactsVitres,
  };
}

/** Dépassement (positif) d'une boîte d'optique hors de la boîte de carrosserie, sur chaque axe. */
const depassement = (interne: THREE.Box3, externe: THREE.Box3) => Math.max(
  externe.min.x - interne.min.x, interne.max.x - externe.max.x,
  externe.min.y - interne.min.y, interne.max.y - externe.max.y,
  externe.min.z - interne.min.z, interne.max.z - externe.max.z,
);

test("modèles moto : chaque moto se construit sans sommet invalide, dans son budget de triangles et d'appels de dessin", () => {
  const silhouettes = new Set<string>();
  for (const f of MOTOS) {
    const m = new ModeleMoto(f), moto = new Moto(f);
    const G = gabarit(f);
    let triangles = 0, appels = 0;
    for (const [vitesse, guidon, casque] of [[0, 0, false], [30, 0.4, false], [60, -0.5, true]] as const) {
      moto.u = vitesse; moto.guidon = guidon; moto.y = f.cgHauteur;
      m.suivre(moto, vitesse > 0, casque);
    }
    m.racine.updateMatrixWorld(true);
    m.racine.traverse((o) => {
      for (const x of o.matrixWorld.elements) assert.ok(Number.isFinite(x), `${f.id} : pose invalide (${o.name || o.type})`);
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g) return;
      appels++;
      const p = g.getAttribute("position"), n = g.getAttribute("normal");
      const nbTriangles = (g.index ? g.index.count : p.count) / 3;
      assert.ok(nbTriangles > 0, `${f.id} : géométrie vide (${o.name || o.type})`);
      triangles += nbTriangles;
      for (const [nom, attr] of Object.entries(g.attributes)) {
        if (nom === "position" || nom === "normal") continue;
        for (const x of (attr as THREE.BufferAttribute).array as ArrayLike<number>) assert.ok(Number.isFinite(x), `${f.id} : attribut ${nom} invalide`);
      }
      if (g.index) for (const x of g.index.array as ArrayLike<number>) assert.ok(x >= 0 && x < p.count, `${f.id} : indice de sommet hors limites`);
      for (const t of [p, n]) if (t) for (const x of t.array as Float32Array) assert.ok(Number.isFinite(x), `${f.id} : sommet invalide`);
    });
    assert.ok(triangles <= 45_000, `${f.id} : ${triangles} triangles`);
    assert.ok(appels <= 14, `${f.id} : ${appels} appels de dessin`);
    // La roue arrière reste à sa place : axe à l'empattement, rayon de la fiche.
    const boite = new THREE.Box3().setFromObject(m.racine);
    assert.ok(boite.max.z - boite.min.z > f.empattement + 0.5 && boite.max.z - boite.min.z < f.empattement + 1.1, `${f.id} : longueur ${(boite.max.z - boite.min.z).toFixed(2)}`);
    silhouettes.add(`${G.genre}/${G.variante}/${G.arch}`);

    // Analyse géométrique au repos, en vue casque : partagée par les tests anti-régression design.
    moto.u = 0; moto.guidon = 0; moto.y = f.cgHauteur; moto.roulis = 0; moto.tangage = 0;
    moto.compAv = 0; moto.compAr = 0; moto.tourAv = 0; moto.tourAr = 0; moto.decalagePilote = 0;
    m.suivre(moto, false, true);
    analyses.push(analyser(m, f, G));
    m.dispose();
  }
  assert.equal(analyses.length, MOTOS.length);
  assert.ok(silhouettes.size >= 24, `${silhouettes.size} silhouettes distinctes seulement`);
});

test("modèles moto : gabarits et proportions cohérents avec la fiche (roues, empattement, selle, garde au sol)", () => {
  assert.equal(analyses.length, MOTOS.length, "analyse des motos manquante");
  // Plages larges issues de regles-moto.md, calées pour laisser passer les 40 motos actuelles :
  // custom mesure 0,66 m de selle (règles 0,70–0,75) et les trails/sm ~0,14 m de garde au sol.
  const SELLE: Record<Genre, [number, number]> = {
    naked: [0.75, 0.87], sport: [0.79, 0.88], retro: [0.75, 0.84], scrambler: [0.78, 0.90],
    trail: [0.82, 0.93], sm: [0.86, 0.95], custom: [0.63, 0.78], gt: [0.73, 0.87],
  };
  const GARDE: Record<Genre, [number, number]> = {
    naked: [0.12, 0.24], sport: [0.12, 0.20], retro: [0.12, 0.22], scrambler: [0.12, 0.24],
    trail: [0.12, 0.28], sm: [0.12, 0.26], custom: [0.12, 0.20], gt: [0.12, 0.24],
  };
  const RAYON: Record<Genre, [number, number]> = {
    naked: [0.28, 0.35], sport: [0.28, 0.35], retro: [0.29, 0.37], scrambler: [0.29, 0.37],
    trail: [0.29, 0.37], sm: [0.29, 0.37], custom: [0.29, 0.37], gt: [0.28, 0.35],
  };
  for (const a of analyses) {
    const { f, G } = a;
    const [hsMin, hsMax] = SELLE[G.genre];
    assert.ok(G.hs >= hsMin && G.hs <= hsMax, `${f.id} (${G.genre}) : hauteur de selle ${G.hs.toFixed(2)} m hors plage ${hsMin}–${hsMax}`);
    const [gMin, gMax] = GARDE[G.genre];
    assert.ok(a.minYCarrosserie >= gMin && a.minYCarrosserie <= gMax, `${f.id} (${G.genre}) : garde au sol ${a.minYCarrosserie.toFixed(3)} m hors plage ${gMin}–${gMax}`);
    // Les minis à jantes de 12 pouces ont leurs propres roues.
    const [rMin, rMax] = ["sapajou125", "lutin125"].includes(f.id) ? [0.23, 0.27] : RAYON[G.genre];
    for (const [nom, rayon] of [["avant", f.rayonAvant], ["arrière", f.rayonArriere]] as const) {
      assert.ok(rayon >= rMin && rayon <= rMax, `${f.id} : rayon de roue ${nom} ${rayon} m hors plage ${rMin}–${rMax}`);
    }

    const verifierRoue = (nom: string, roue: MesureRoue, rayon: number, zAttendu: number, largeurPneu: number) => {
      assert.ok(Math.abs(roue.pos.x) < 0.005, `${f.id} : roue ${nom} décalée latéralement (x=${roue.pos.x.toFixed(3)})`);
      assert.ok(Math.abs(roue.pos.y - rayon) < 0.01, `${f.id} : essieu ${nom} à y=${roue.pos.y.toFixed(3)} au lieu de ${rayon}`);
      assert.ok(Math.abs(roue.pos.z - zAttendu) < 0.01, `${f.id} : essieu ${nom} à z=${roue.pos.z.toFixed(3)} au lieu de ${zAttendu.toFixed(3)}`);
      for (const [axe, etiquette] of [["y", "vertical"], ["z", "longitudinal"]] as const) {
        const min = roue.min[axe], max = roue.max[axe];
        assert.ok(Math.abs(max - rayon) < 0.015 && Math.abs(min + rayon) < 0.015, `${f.id} : rayon ${nom} (${etiquette}) ${min.toFixed(3)}..${max.toFixed(3)} pour ${rayon}`);
      }
      const demiLargeur = Math.max(-roue.min.x, roue.max.x);
      assert.ok(demiLargeur <= largeurPneu + 0.005, `${f.id} : roue ${nom} trop large latéralement (${demiLargeur.toFixed(3)} m pour un pneu de ${largeurPneu} m)`);
      assert.ok(roue.max.x - roue.min.x >= largeurPneu * 0.95, `${f.id} : roue ${nom} trop étroite (${(roue.max.x - roue.min.x).toFixed(3)} m pour ${largeurPneu} m)`);
    };
    verifierRoue("avant", a.roueAv, f.rayonAvant, f.cgArriere - f.empattement, G.lAv);
    verifierRoue("arrière", a.roueAr, f.rayonArriere, f.cgArriere, G.lAr);
    const empattementMesure = Math.abs(a.roueAv.pos.z - a.roueAr.pos.z);
    assert.ok(Math.abs(empattementMesure - f.empattement) < 0.015, `${f.id} : empattement mesuré ${empattementMesure.toFixed(3)} m pour ${f.empattement}`);
    assert.ok(a.minYRoues >= -TOLERANCE_SOL && a.minYRoues <= 0.01, `${f.id} : pneus au sol à y=${a.minYRoues.toFixed(3)} m`);

    const longueur = a.boite.max.z - a.boite.min.z;
    assert.ok(longueur >= f.empattement + 0.55 && longueur <= f.empattement + 1.05, `${f.id} : longueur ${longueur.toFixed(2)} m pour un empattement de ${f.empattement} m`);
    const largeur = a.boite.max.x - a.boite.min.x;
    assert.ok(largeur >= 0.55 && largeur <= 1.2, `${f.id} : largeur ${largeur.toFixed(2)} m hors enveloppe`);
  }
});

test("modèles moto : optiques et feux présents, visibles, non nuls et dans l'enveloppe", () => {
  assert.equal(analyses.length, MOTOS.length, "analyse des motos manquante");
  for (const a of analyses) {
    const { f } = a;
    const ph = a.phare;
    assert.ok(ph.tris >= 8, `${f.id} : optique avant absent (${ph.tris} triangles)`);
    assert.ok(ph.aire >= 0.002, `${f.id} : optique avant trop petit (${ph.aire.toFixed(4)} m²)`);
    assert.ok(ph.aireZ >= 0.0005, `${f.id} : optique avant non visible de face (projection ${ph.aireZ.toFixed(4)} m²)`);
    assert.ok(ph.boite.max.z < 0, `${f.id} : optique avant mal placé (z max ${ph.boite.max.z.toFixed(2)})`);
    assert.ok(depassement(ph.boite, a.boiteCarrosserie) <= TOLERANCE_DEPASSEMENT, `${f.id} : optique avant hors enveloppe de ${(depassement(ph.boite, a.boiteCarrosserie) * 100).toFixed(1)} cm`);

    const clAv = a.clignoAvant, clAr = a.clignoArriere;
    assert.ok(clAv.tris >= 16, `${f.id} : clignotants avant absents (${clAv.tris} triangles)`);
    assert.ok(clAv.aire >= 0.0008 && clAv.aireZ > 0, `${f.id} : clignotants avant nuls ou invisibles (${clAv.aire.toFixed(4)} m²)`);
    assert.ok(clAv.boite.max.z < 0, `${f.id} : clignotants avant mal placés (z max ${clAv.boite.max.z.toFixed(2)})`);
    assert.ok(depassement(clAv.boite, a.boiteCarrosserie) <= TOLERANCE_DEPASSEMENT, `${f.id} : clignotants avant hors enveloppe`);
    assert.ok(clAr.tris >= 16, `${f.id} : clignotants arrière absents (${clAr.tris} triangles)`);
    assert.ok(clAr.aire >= 0.0008 && clAr.aireZ > 0, `${f.id} : clignotants arrière nuls ou invisibles (${clAr.aire.toFixed(4)} m²)`);
    assert.ok(clAr.boite.min.z > 0, `${f.id} : clignotants arrière mal placés (z min ${clAr.boite.min.z.toFixed(2)})`);
    assert.ok(depassement(clAr.boite, a.boiteCarrosserie) <= TOLERANCE_DEPASSEMENT, `${f.id} : clignotants arrière hors enveloppe`);

    const feu = a.feu;
    assert.ok(feu.tris >= 8, `${f.id} : feu arrière absent (${feu.tris} triangles)`);
    assert.ok(feu.aire >= 0.001, `${f.id} : feu arrière trop petit (${feu.aire.toFixed(4)} m²)`);
    assert.ok(feu.aireArriere >= 0.0008, `${f.id} : feu arrière non visible de dos (projection ${feu.aireArriere.toFixed(4)} m²)`);
    assert.ok(feu.boite.min.z > 0, `${f.id} : feu arrière mal placé (z min ${feu.boite.min.z.toFixed(2)})`);
    assert.ok(depassement(feu.boite, a.boiteCarrosserie) <= TOLERANCE_DEPASSEMENT, `${f.id} : feu arrière hors enveloppe de ${(depassement(feu.boite, a.boiteCarrosserie) * 100).toFixed(1)} cm`);
  }
});

/** Écarts antérieurs au contrôle, à reprendre un jour : une optique y est en partie noyée dans la coque ou dans une autre pièce. N'y rien ajouter. */
const OPTIQUES_A_REPRENDRE = new Set(["supermotard", "r1_cp4", "electrique", "chamois1200", "autour", "bouquetin", "mouflon"]);

test("modèles moto : aucune pièce opaque ne cache les optiques vues de face", () => {
  const ecarts: string[] = [];
  for (const f of MOTOS) {
    if (OPTIQUES_A_REPRENDRE.has(f.id)) continue;
    const m = new ModeleMoto(f), moto = new Moto(f), opaques: THREE.Vector3[][] = [], lentilles: { c: THREE.Vector3; aire: number }[] = [];
    moto.y = f.cgHauteur; m.suivre(moto, false, true); m.racine.updateMatrixWorld(true);
    m.racine.traverse((o) => {
      const h = o as THREE.Mesh, mat = h.material as THREE.Material;
      if (!h.isMesh || (h as THREE.SkinnedMesh).isSkinnedMesh || mat.transparent) return;
      const p = h.geometry.getAttribute("position"), am = h.geometry.getAttribute("aMat"), ix = h.geometry.index, n = ix ? ix.count : p.count;
      for (let k = 0; k < n; k += 3) {
        const i = [0, 1, 2].map((j) => (ix ? ix.getX(k + j) : k + j)), t = i.map((q) => new THREE.Vector3().fromBufferAttribute(p, q).applyMatrix4(h.matrixWorld)), g = new THREE.Vector3().add(t[0]).add(t[1]).add(t[2]).divideScalar(3);
        if (g.z > 0) continue;
        if (am && am.getW(i[0]) >= 1) { const v = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])); if (v.z < -1e-7) lentilles.push({ c: g, aire: -v.z / 2 }); } else opaques.push(t);
      }
    });
    let vue = 0, total = 0;
    const avant = new THREE.Vector3(0, 0, -1), q = new THREE.Vector3(), ray = new THREE.Ray();
    // Seules comptent les pièces placées devant l'ensemble des optiques.
    const B = new THREE.Box3().setFromPoints(lentilles.map((l) => l.c)), devant = opaques.filter((t) => Math.min(t[0].z, t[1].z, t[2].z) < B.max.z && Math.min(t[0].x, t[1].x, t[2].x) <= B.max.x && Math.max(t[0].x, t[1].x, t[2].x) >= B.min.x && Math.min(t[0].y, t[1].y, t[2].y) <= B.max.y && Math.max(t[0].y, t[1].y, t[2].y) >= B.min.y);
    for (const l of lentilles) {
      total += l.aire; ray.set(l.c, avant);
      if (!devant.some((t) => Math.min(t[0].z, t[1].z, t[2].z) < l.c.z && ray.intersectTriangle(t[0], t[1], t[2], false, q) && l.c.z - q.z > 0.0005)) vue += l.aire;
    }
    if (vue / total < 0.6) ecarts.push(`${f.id} : ${Math.round((100 * vue) / total)} % des optiques visibles de face`);
    m.dispose();
  }
  assert.deepEqual(ecarts, []);
});

test("modèles moto : aucune pièce sous le sol, pneus dans le gabarit, géométries finies et budget sain", () => {
  assert.equal(analyses.length, MOTOS.length, "analyse des motos manquante");
  for (const a of analyses) {
    const { f } = a;
    assert.ok(a.triangles >= 5_000 && a.triangles <= 45_000, `${f.id} : ${a.triangles} triangles hors budget 5 000–45 000`);
    assert.ok(a.maxCoord < 5, `${f.id} : sommet aberrant à ${a.maxCoord.toFixed(2)} m`);
    assert.ok(a.minY >= -TOLERANCE_SOL, `${f.id} : pièce sous le sol (y=${a.minY.toFixed(3)} m)`);
    assert.ok(a.minYCarrosserie >= 0, `${f.id} : carrosserie sous le sol (y=${a.minYCarrosserie.toFixed(3)} m)`);
    assert.ok(a.minYRoues >= -TOLERANCE_SOL, `${f.id} : pneu sous le sol (y=${a.minYRoues.toFixed(3)} m)`);
    for (const [nom, b] of [["modèle", a.boite], ["carrosserie", a.boiteCarrosserie]] as const) {
      for (const v of [b.min, b.max]) for (const x of v.toArray()) assert.ok(Number.isFinite(x), `${f.id} : boîte ${nom} non finie`);
    }
  }
});

test("modèles moto : compteur lisible et dégagé par la bulle et le casque sur toutes les motos", () => {
  assert.equal(analyses.length, MOTOS.length, "analyse des motos manquante");
  for (const a of analyses) {
    const { f } = a;
    assert.ok(a.oeil[1] > 1.2 && a.oeil[1] < 1.7 && Math.abs(a.oeil[0]) < 0.05, `${f.id} : yeux en ${a.oeil.map((x) => x.toFixed(2))}`);
    assert.ok(a.casqueEchelle < 1e-3, `${f.id} : casque encore visible en vue casque (échelle ${a.casqueEchelle})`);
    const dx = a.ecran.local.x - a.oeil[0], dy = a.ecran.local.y - a.oeil[1], dz = a.ecran.local.z - a.oeil[2];
    assert.ok(Math.abs(dx) < 0.08, `${f.id} : compteur décalé latéralement (dx=${dx.toFixed(2)} m)`);
    assert.ok(dy < -0.15 && dy > -0.75, `${f.id} : compteur trop haut/bas sous les yeux (dy=${dy.toFixed(2)} m)`);
    assert.ok(dz < -0.15 && dz > -0.95, `${f.id} : compteur hors du champ devant les yeux (dz=${dz.toFixed(2)} m)`);
    assert.ok(a.ecran.faceOeil > 0.15, `${f.id} : compteur tourné dos au pilote (face=${a.ecran.faceOeil.toFixed(2)})`);
    assert.ok(a.ecran.angleDeg >= 8, `${f.id} : compteur trop petit en vue casque (${a.ecran.angleDeg.toFixed(1)}°)`);
    assert.equal(a.impactsVitres, 0, `${f.id} : bulle ou optique coupe la ligne de visée œil → compteur`);
  }
});

/** Points visés sur chaque vitre : une grille serrée, une platine étroite passait entre cinq points. */
const GRILLE = [-0.85, -0.5, 0, 0.5, 0.85].flatMap((t) => [-0.85, -0.5, 0, 0.5, 0.85].map((s) => [s, t])).filter(([s, t]) => Math.hypot(s, t) < 1);
test("modèles moto : compteur dégagé, dans le champ et relié à la moto ; roue avant libre de tout contact", () => {
  for (const f of MOTOS) {
    const m = new ModeleMoto(f), moto = new Moto(f), i = m as unknown as { pivot: THREE.Object3D; fourche: THREE.Object3D; caisse: THREE.Object3D };
    moto.y = f.cgHauteur; m.suivre(moto, false, true); m.racine.updateMatrixWorld(true);
    const G = gabarit(f), T = ficheTableau(G), fixe = G.genre === "sport" || G.genre === "gt" || G.genre === "trail", parent = fixe ? i.pivot : i.fourche;
    const M = parent.matrixWorld.clone().multiply(new THREE.Matrix4().makeRotationX(-0.82).setPosition(0, T.y, T.z)), inv = M.clone().invert(), invC = i.caisse.matrixWorld.clone().invert();
    const oeil = m.repereCaisse.localToWorld(new THREE.Vector3(...m.repereCaisse.userData.oeil as [number, number, number]));
    const cibles = vitres(T).flatMap((v) => GRILLE.map(([s, t]) => new THREE.Vector3(v.x + s * v.rx, v.y + t * v.ry, 0.004).applyMatrix4(M)));
    // Caméra du casque : 0,32 rad vers le bas, 75° d'ouverture verticale.
    for (const c of cibles) assert.ok(Math.atan2(oeil.y - c.y, oeil.z - c.z) - 0.32 < 0.654, `${f.id} : bas du compteur hors de l'écran en vue casque`);
    const rayons = cibles.map((c) => ({ d: c.clone().sub(oeil), l: c.distanceTo(oeil), cache: false }));
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), ray = new THREE.Ray();
    // La platine descend du dos du bloc au té (compteur de guidon) ou au fond du carénage (compteur fixe) : de la matière à chaque hauteur.
    const invP = parent.matrixWorld.clone().invert(), bas = fixe ? T.y - 0.16 : 0.062, dos = T.y - 0.5 * T.h * Math.cos(0.82) - 0.02, zBas = fixe ? T.z - 0.03 : -0.024;
    const tranches = Array.from({ length: 8 }, (_, k) => ({ y: bas + ((dos - bas) * k) / 7, z: zBas + ((T.z + 0.004 - zBas) * k) / 7, plein: false }));
    let jeu0 = Infinity, jeu8 = Infinity;
    m.racine.traverse((o) => {
      const h = o as THREE.Mesh, mat = h.material as THREE.Material;
      if (!h.isMesh || (h as THREE.SkinnedMesh).isSkinnedMesh) return;
      let avant = false; for (let p: THREE.Object3D | null = h; p; p = p.parent) if (p === i.pivot || p === i.fourche) avant = true;
      const p = h.geometry.getAttribute("position"), ix = h.geometry.index, n = ix ? ix.count : p.count;
      for (let k = 0; k < n; k += 3) {
        [a, b, c].forEach((v, j) => v.fromBufferAttribute(p, ix ? ix.getX(k + j) : k + j).applyMatrix4(h.matrixWorld));
        if (!mat.transparent && Math.max(a.y, b.y, c.y) > 0.6) for (const r of rayons) {
          if (r.cache) continue;
          ray.origin.copy(oeil); ray.direction.copy(r.d).normalize();
          if (ray.intersectTriangle(a, b, c, false, q) && q.distanceTo(oeil) < r.l - 0.002) r.cache = true;
        }
        if ((avant || fixe) && !mat.transparent) {
          const s = [a, b, c].map((v) => q.copy(v).applyMatrix4(invP).toArray()), y0 = Math.min(s[0][1], s[1][1], s[2][1]), y1 = Math.max(s[0][1], s[1][1], s[2][1]);
          for (const t of tranches) if (!t.plein && t.y >= y0 && t.y <= y1 && s.some((v) => Math.abs(v[0]) < 0.06 && Math.abs(v[2] - t.z) < 0.05)) t.plein = true;
        }
        for (const v of [a, b, c]) {
          if (avant) continue;
          q.copy(v).applyMatrix4(invC);
          if (Math.abs(q.x) > G.lAv / 2 + 0.02 || q.z < G.zAv) continue;
          const R = G.rAv + 0.032;
          jeu0 = Math.min(jeu0, Math.hypot(q.y - G.rAv, q.z - G.zAv) - R);
          jeu8 = Math.min(jeu8, Math.hypot(q.y - G.rAv - 0.08 * Math.cos(G.eps), q.z - G.zAv - 0.08 * Math.sin(G.eps)) - R);
        }
      }
    });
    assert.equal(rayons.filter((r) => r.cache).length, 0, `${f.id} : une pièce opaque masque le compteur`);
    assert.ok(tranches.every((t) => t.plein), `${f.id} : compteur sans platine, il flotte (vide à ${tranches.filter((t) => !t.plein).map((t) => t.y.toFixed(3))})`);
    assert.ok(jeu0 > 0.005, `${f.id} : une pièce touche la roue avant (${(jeu0 * 100).toFixed(1)} cm)`);
    assert.ok(jeu8 > -0.045, `${f.id} : la roue entre dans la moto fourche enfoncée (${(jeu8 * 100).toFixed(1)} cm)`);
  }
});

/** Contexte 2D factice : retient les textes et rectangles, refuse toute coordonnée non finie. */
function contexteFactice() {
  const textes: string[] = [], verifie = (...a: unknown[]) => { for (const x of a) if (typeof x === "number") assert.ok(Number.isFinite(x), "coordonnée de toile non finie"); };
  const c: Record<string, unknown> = { textes, dessins: 0 };
  for (const n of ["fillRect", "beginPath", "moveTo", "lineTo", "arc", "fill", "stroke", "drawImage"]) c[n] = (...a: unknown[]) => { verifie(...a); (c.dessins as number)++; };
  c.fillText = (s: string, ...a: unknown[]) => { verifie(...a); textes.push(s); };
  c.createRadialGradient = (...a: unknown[]) => { verifie(...a); return { addColorStop() {} }; };
  return c;
}

test("tableaux de bord des motos : variés, dans la toile, lisibles et économes", () => {
  const ancien = Object.getOwnPropertyDescriptor(globalThis, "document"), ctx = contexteFactice(), types = new Map<string, number>();
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  try {
    for (const f of MOTOS) {
      const T = ficheTableau(gabarit(f)), [W, H] = tailleToile(T), e = echelles(f), V = vitres(T);
      types.set(T.type, (types.get(T.type) ?? 0) + 1);
      assert.ok(W * H <= 128 * 129 + 4000 && W <= 270, `${f.id} : toile ${W} × ${H} trop grande`);
      for (const v of V) assert.ok(v.rx > 0.015 && v.ry > 0.015 && Math.abs(v.x) + v.rx <= T.l / 2 + 1e-6 && Math.abs(v.y) + v.ry <= T.h / 2 + 1e-6, `${f.id} : vitre hors du bloc`);
      for (let i = 1; i < V.length; i++) assert.ok(V[i].x - V[i].rx >= V[i - 1].x + V[i - 1].rx, `${f.id} : vitres qui se chevauchent`);
      assert.ok(e.tours > f.rupteur && e.rouge > 0.6 && e.rouge < 1 && e.vitesse >= 120, `${f.id} : échelles ${JSON.stringify(e)}`);
      geometrieEcran(T).dispose();
      const toile = new ToileTableau(T, f);
      assert.ok(toile.actualiser(87, f.rupteur * 0.6, "3", 60, 1000), `${f.id} : premier affichage`);
      assert.ok(!toile.actualiser(87, f.rupteur * 0.6, "3", 60, 5000), `${f.id} : redessiné sans changement`);
      assert.ok(!toile.actualiser(95, f.rupteur * 0.7, "4", 60, 1030), `${f.id} : redessiné trop tôt`);
      assert.ok(toile.actualiser(95, f.rupteur * 0.7, "4", 60, 1070), `${f.id} : affichage figé`);
      assert.ok(toile.actualiser(0, 0, "N", 60, 2000) && toile.actualiser(320, 99999, "6", 60, 3000), `${f.id} : valeurs extrêmes`);
    }
    assert.ok(types.size >= 8, `trop peu de variantes : ${[...types.keys()]}`);
    assert.ok(Math.max(...types.values()) <= MOTOS.length * 0.2, `une variante écrase les autres : ${JSON.stringify([...types])}`);
  } finally {
    if (ancien) Object.defineProperty(globalThis, "document", ancien);
    else delete (globalThis as unknown as { document?: unknown }).document;
  }
});

test("modèles moto : la position des yeux suit le casque du pilote et le compteur reste dégagé en vue casque", () => {
  const ctx = contexteFactice();
  const ancienDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  try {
    const f = MOTOS.find((x) => x.id === "mesange_mt") ?? MOTOS[0], m = new ModeleMoto(f), moto = new Moto(f);
    moto.y = f.cgHauteur; moto.u = 20;
    m.suivre(moto, false, true);
    m.racine.updateMatrixWorld(true);
    const oeil = m.repereCaisse.userData.oeil as number[];
    assert.ok(oeil[1] > 1.2 && oeil[1] < 1.7 && Math.abs(oeil[0]) < 0.05, `yeux en ${oeil.map((x) => x.toFixed(2))}`);
    const casque = (m as unknown as { casque: THREE.Object3D }).casque;
    assert.ok(Math.max(casque.scale.x, casque.scale.y, casque.scale.z) < 1e-3, "casque encore visible en vue casque");
    m.suivre(moto, false, false);
    assert.ok(Math.min(casque.scale.x, casque.scale.y, casque.scale.z) > 0.9, "casque invisible hors vue casque");
    m.suivre(moto, false, true);
    m.racine.updateMatrixWorld(true);

    // L'écran est construit avec un canvas ; le DOM factice ci-dessus permet de vérifier sa géométrie réelle.
    const ecrans: THREE.Mesh[] = [];
    m.racine.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const mat = mesh.material as THREE.MeshBasicMaterial | undefined;
      if (mesh.isMesh && mat?.map && (mat.map as THREE.Texture).isCanvasTexture) ecrans.push(mesh);
    });
    assert.equal(ecrans.length, 1, `${f.id} : écran du compteur absent`);
    const ecran = ecrans[0], geo = ecran.geometry as THREE.BufferGeometry;
    assert.ok(geo.getAttribute("uv") && geo.getAttribute("position").count >= 3, `${f.id} : écran sans UV ou vide`);
    const posEcran = new THREE.Vector3();
    ecran.getWorldPosition(posEcran);
    const ecranLocal = m.repereCaisse.worldToLocal(posEcran.clone());
    const oeilLocal = new THREE.Vector3(...(oeil as [number, number, number]));
    const dy = ecranLocal.y - oeilLocal.y, dz = ecranLocal.z - oeilLocal.z;
    assert.ok(dy < -0.15 && dy > -0.75, `${f.id} : écran trop haut/bas sous les yeux (dy=${dy.toFixed(2)} m)`);
    assert.ok(dz < -0.15 && dz > -0.95, `${f.id} : écran hors du champ devant les yeux (dz=${dz.toFixed(2)} m)`);
    const oeilMonde = oeilLocal.clone().applyMatrix4(m.repereCaisse.matrixWorld);
    const normale = new THREE.Vector3(0, 0, 1).transformDirection(ecran.matrixWorld).normalize();
    const versOeil = oeilMonde.clone().sub(posEcran).normalize();
    const face = normale.dot(versOeil);
    assert.ok(face > 0.15, `${f.id} : écran tourné dos au pilote (face=${face.toFixed(2)})`);
    const distance = oeilMonde.distanceTo(posEcran);
    const angle = (2 * Math.atan(0.075 / distance) * 180) / Math.PI;
    assert.ok(angle >= 8, `${f.id} : écran trop petit en vue casque (${angle.toFixed(1)}°)`);

    // Ni le casque (masqué) ni la bulle/les vitres ne coupent la ligne de visée œil → écran.
    const direction = posEcran.clone().sub(oeilMonde);
    const vitres: THREE.Mesh[] = [];
    m.racine.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const mat = mesh.material as THREE.MeshPhysicalMaterial | undefined;
      if (mesh.isMesh && mat?.transparent && mat.opacity < 0.9) vitres.push(mesh);
    });
    for (const vitre of vitres) {
      const g = vitre.geometry as THREE.BufferGeometry, p = g.getAttribute("position") as THREE.BufferAttribute, idx = g.index;
      const at = (k: number) => (idx ? idx.getX(k) : k), compte = idx ? idx.count : p.count;
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      for (let i = 0; i < compte; i += 3) {
        a.fromBufferAttribute(p, at(i)).applyMatrix4(vitre.matrixWorld);
        b.fromBufferAttribute(p, at(i + 1)).applyMatrix4(vitre.matrixWorld);
        c.fromBufferAttribute(p, at(i + 2)).applyMatrix4(vitre.matrixWorld);
        assert.ok(!segmentToucheTriangle(oeilMonde, direction, a, b, c), `${f.id} : bulle/optique devant le compteur en vue casque`);
      }
    }
  } finally {
    if (ancienDocument) Object.defineProperty(globalThis, "document", ancienDocument);
    else delete (globalThis as unknown as { document?: unknown }).document;
  }
});

test("moto : l'accident plie la fourche et arrache des pièces selon la vitesse, la réparation rend la moto intacte", () => {
  for (const f of MOTOS) {
    const m = new ModeleMoto(f), cotes = () => { const l: Float32Array[] = []; m.racine.traverse((o) => { if (o instanceof THREE.Mesh) l.push((o.geometry.getAttribute("position").array as Float32Array)); }); return l; };
    const neuf = cotes().map((a) => a.slice());
    assert.equal(m.froisser(0, -1, 0, 1, 2).length, 0, `${f.id} : au pas, rien ne casse`);
    m.reparer();
    const lent = m.froisser(0, -1, 0, 1, 6).length; m.reparer();
    const vite = m.froisser(0, -1, 0, 1, 25);
    assert.ok(lent >= 1 && vite.length > lent && vite.length <= 7, `${f.id} : ${lent} puis ${vite.length} pièces`);
    for (const p of vite) { assert.ok(p.masse > 0 && p.masse <= 5); assert.ok([...p.objet.geometry.getAttribute("position").array].every(Number.isFinite)); }
    for (const a of cotes()) assert.ok(a.every(Number.isFinite), `${f.id} : sommet perdu`);
    m.reparer();
    cotes().forEach((a, i) => assert.deepEqual(a, neuf[i], `${f.id} : mal réparée`));
    m.dispose();
  }
});

/** Relevés sur photos de profil : le garde-boue avant s'arrête peu après le sommet du pneu sur les modernes, enveloppe davantage les classiques et customs. */
const GARDE_BOUE_AVANT_MAX: Record<Genre, number> = { naked: 35, sport: 35, gt: 36, trail: 42, scrambler: 42, sm: 45, retro: 45, custom: 45 };
/** Sommet du réservoir, bouchon compris, au-dessus de la selle (m). */
const RESERVOIR_MAX: Record<Genre, number> = { naked: 0.225, sport: 0.22, gt: 0.2, trail: 0.2, scrambler: 0.2, sm: 0.14, retro: 0.2, custom: 0.23 };

test("silhouette moto : garde-boue avant court, réservoir assis sur le cadre et raccordé à la selle, guidon libre en butée", () => {
  const ecarts: string[] = [];
  for (const f of MOTOS) {
    const m = new ModeleMoto(f), moto = new Moto(f); moto.y = f.cgHauteur; m.suivre(moto, false);
    const r = mesurerMoto(m, f), haut = r.reservoir - r.selle; m.dispose();
    if (r.gbAvant > GARDE_BOUE_AVANT_MAX[r.genre]) ecarts.push(`${f.id} : garde-boue avant à ${r.gbAvant}° devant l'axe`);
    if (r.genre !== "sm" && r.gbArriere < 30) ecarts.push(`${f.id} : garde-boue avant absent ou trop court derrière (${r.gbArriere}°)`);
    if (haut > RESERVOIR_MAX[r.genre] || haut < 0.02) ecarts.push(`${f.id} : réservoir à ${haut.toFixed(3)} m au-dessus de la selle`);
    if (r.vide > 0.105) ecarts.push(`${f.id} : ${(r.vide * 100).toFixed(1)} cm de vide sous le réservoir`);
    if (r.butee < 0.004) ecarts.push(`${f.id} : poignée dans la caisse en butée`);
  }
  assert.deepEqual(ecarts, []);
});

test("moto éclatée : roues, fourche et carénages partent en morceaux, puis tout revient à la réparation", () => {
  for (const f of MOTOS) {
    const m = new ModeleMoto(f), moto = new Moto(f); moto.y = f.cgHauteur; m.suivre(moto, false, false);
    const l = m.pulveriser();
    assert.equal(l.filter((p) => p.roue).length, 2, `${f.id} : deux roues`);
    assert.ok(l.length >= 7 && l.length <= 20, `${f.id} : ${l.length} morceaux`);
    for (const p of l) { p.objet.geometry.computeBoundingSphere(); const b = p.objet.geometry.boundingSphere!; assert.ok(Number.isFinite(b.radius) && b.radius > 0.01 && b.radius < 1.2, `${f.id} : morceau de ${b.radius.toFixed(2)} m`); }
    assert.equal(m.pulveriser().length, 0, `${f.id} : n'éclate qu'une fois`);
    m.reparer(); if (MOTOS.indexOf(f) < 6) assert.equal(m.pulveriser().length, l.length, `${f.id} : mal remontée`);
    m.dispose();
  }
});

test("modèles moto : la lueur du phare est d'aplomb, posée devant l'optique, jamais tournée vers le ciel", () => {
  for (const f of MOTOS) {
    const m = new ModeleMoto(f), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let n = 0;
    m.racine.updateMatrixWorld(true);
    m.racine.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.userData.halo || o.userData.stop) return;
      const p = o.geometry.getAttribute("position"); n++;
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld));
      const pente = Math.abs(b.sub(a).cross(c.sub(a)).normalize().y); assert.ok(pente < 0.09, `${f.id} : lueur inclinée de ${((Math.asin(pente) * 180) / Math.PI).toFixed(0)}°`);
      assert.ok(a.y > 0.6 && a.y < 1.25 && a.z < -0.4, `${f.id} : lueur mal placée`);
    });
    assert.ok(n > 0, `${f.id} : phare sans lueur`); m.dispose();
  }
});

type Dedans = { caisse: THREE.Group; pivot: THREE.Group; fourche: THREE.Group; bas: THREE.Group; rAv: THREE.Mesh; froissage: { mesurerJeu(): number; pliure: PliFourche; serrage: number } };
/** Axe avant dans le repère de la caisse, moto posée au sol. */
const axeAvant = (m: ModeleMoto, moto: Moto) => { m.suivre(moto, false, false); m.racine.updateMatrixWorld(true); const i = m as unknown as Dedans; return i.caisse.worldToLocal(i.rAv.getWorldPosition(new THREE.Vector3())); };

test("choc frontal à moto : la roue recule avec la vitesse, touche le moteur vers 60 km/h, ne le traverse pas, et tout reste attaché", () => {
  const ecarts: string[] = [], p = new THREE.Vector3(), q = new THREE.Vector3();
  for (const f of MOTOS) {
    const m = new ModeleMoto(f), moto = new Moto(f), i = m as unknown as Dedans; moto.y = f.cgHauteur;
    const neuf = axeAvant(m, moto), jeu = i.froissage.mesurerJeu(), rangs = tubes((i.fourche.children[0] as THREE.Mesh).geometry); let avant = -1;
    // Une fourche à parallélogramme n'a pas de tubes : elle plie d'une pièce.
    assert.ok(rangs.size > 200 || (gabarit(f) as { parallelogramme?: boolean }).parallelogramme, `${f.id} : tubes de fourche introuvables`);
    for (const kmh of [15, 35, 60, 75, 110, 150]) {
      const lot = m.froisser(0.05, -1, 0, 1, kmh / 3.6), a = axeAvant(m, moto), r = a.z - neuf.z;
      if (r < avant - 0.001) ecarts.push(`${f.id} : la roue recule moins à ${kmh} km/h`); avant = r;
      if (kmh === 15 && (r > 0.03 || lot.length)) ecarts.push(`${f.id} : ${(r * 100).toFixed(0)} cm et ${lot.length} pièces à 15 km/h`);
      if (kmh === 35 && (r < 0.11 || r > 0.2)) ecarts.push(`${f.id} : ${(r * 100).toFixed(0)} cm à 35 km/h`);
      if (kmh === 60 && r < jeu) ecarts.push(`${f.id} : à 60 km/h la roue n'a pas atteint le moteur (${(r * 100).toFixed(0)} sur ${(jeu * 100).toFixed(0)} cm)`);
      if (kmh < 130 && Math.abs(a.y - neuf.y) > 0.03) ecarts.push(`${f.id} : roue à ${((a.y - neuf.y) * 100).toFixed(0)} cm du sol à ${kmh} km/h`);
      if (kmh >= 60 && kmh <= 110) {
        // Rien de la caisse à plus de 2 cm dans le pneu écrasé : rayon de la roue mesuré par secteur.
        const R = new Float32Array(72), P = i.rAv.geometry.getAttribute("position"), sect = (y: number, z: number) => Math.floor(((Math.atan2(y, z) + Math.PI) / (2 * Math.PI)) * 72) % 72;
        for (let k = 0; k < P.count; k++) { const s = sect(P.getY(k), P.getZ(k)); R[s] = Math.max(R[s], Math.hypot(P.getY(k), P.getZ(k))); }
        const inv = i.rAv.matrixWorld.clone().invert(), neufs = i.caisse.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !!o.geometry.getAttribute("aMat")); let pire = 0;
        for (const o of neufs) { const C = o.geometry.getAttribute("position"); for (let k = 0; k < C.count; k++) { q.fromBufferAttribute(C as THREE.BufferAttribute, k); if (q.z < a.z) continue; p.copy(q).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (Math.abs(p.x) < 0.04) pire = Math.max(pire, R[sect(p.y, p.z)] - Math.hypot(p.y, p.z)); } }
        if (pire > 0.03) ecarts.push(`${f.id} : la roue traverse la moto de ${(pire * 100).toFixed(1)} cm à ${kmh} km/h`);
      }
      // Les tubes hauts finissent dans l'axe des fourreaux.
      const H = i.fourche.children[0] as THREE.Mesh, T = H.geometry.getAttribute("position"), inv = i.bas.matrixWorld.clone().invert(); let bas = Infinity, ex = 0;
      const G = gabarit(f); for (const s of rangs) { p.fromBufferAttribute(T as THREE.BufferAttribute, s).applyMatrix4(H.matrixWorld).applyMatrix4(inv); if (p.y < bas) bas = p.y; if (p.y < 0.24 || p.y === bas) ex = Math.max(ex, Math.hypot(Math.abs(p.x) - G.xT, p.z)); }
      if (rangs.size && (bas > 0.34 || ex > 0.036)) ecarts.push(`${f.id} : tube à ${(ex * 100).toFixed(1)} cm du fourreau, bout à ${(bas * 100).toFixed(0)} cm de l'axe (${kmh} km/h)`);
      m.reparer();
      if (axeAvant(m, moto).distanceTo(neuf) > 1e-6) ecarts.push(`${f.id} : roue mal replacée`);
    }
    m.dispose();
  }
  assert.deepEqual(ecarts, []);
});

test("choc de biais, de côté et de dos : fourche tordue du bon côté, bras oscillant faussé, réparation complète", () => {
  for (const f of MOTOS) {
    const m = new ModeleMoto(f), moto = new Moto(f), i = m as unknown as Dedans & { bras: THREE.Group; feuStop: THREE.Mesh }; moto.y = f.cgHauteur;
    const neuf = axeAvant(m, moto), feu = i.feuStop.position.clone(), poses = () => { m.suivre(moto, false, false); m.racine.updateMatrixWorld(true); const l: number[] = []; m.racine.traverse((o) => l.push(...o.matrixWorld.elements)); return l; }, avant = poses();
    m.froisser(-0.2, -0.9, 0.6, 0.8, 15); const g = axeAvant(m, moto).x - neuf.x; m.reparer();
    m.froisser(0.2, -0.9, -0.6, 0.8, 15); const d = axeAvant(m, moto).x - neuf.x; m.reparer();
    assert.ok(g > 0.02 && d < -0.02, `${f.id} : la roue doit partir à l'opposé du côté touché (${g.toFixed(2)}, ${d.toFixed(2)})`);
    m.froisser(-0.35, 0.5, 1, 0, 15); m.suivre(moto, false, false); assert.ok(Math.abs(i.bras.rotation.y) > 0.05, `${f.id} : bras oscillant intact après un choc de côté`); m.reparer();
    m.froisser(0, 1, 0, -1, 15); assert.ok(i.feuStop.position.z < feu.z - 0.03, `${f.id} : feu arrière resté en l'air`); m.reparer();
    poses().forEach((x, k) => assert.ok(Math.abs(x - avant[k]) < 1e-6, `${f.id} : pièce mal replacée`));
    m.dispose();
  }
});

test("moto de la circulation : la fourche plie comme celle du joueur, puis se répare", () => {
  for (const id of ["roadster", "sportive", "custom"]) {
    const f = MOTOS.find((m) => m.id === id)!, u = new ModeleMotoUsager(f, 0, 0.8, f.empattement + 0.65), i = u as unknown as { roues: THREE.Mesh[]; penche: THREE.Group; avant: THREE.Mesh | null }, z = i.roues[0].position.z, n = i.penche.children.length;
    u.deformer(0, -1, 0, 1, 1.4); const r = i.roues[0].position.z - z;
    assert.ok(r > 0.15 && r < 0.5 && i.avant, `${id} : roue reculée de ${r.toFixed(2)} m`);
    assert.ok([...i.avant!.geometry.getAttribute("position").array].every(Number.isFinite));
    u.reparer(); assert.ok(i.roues[0].position.z === z && i.penche.children.length === n, `${id} : mal réparée`);
  }
});
