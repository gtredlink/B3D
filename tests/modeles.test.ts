// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { articulations, Conducteur } from "../src/autoConducteur.ts";
import { anomaliesBanquette, mesurerBanquette, placesDe } from "../outils/banquettes.ts";
import { borner, controler, typeDe } from "../src/autoGabarits.ts";
import { coter, tracer } from "../src/autoStyles.ts";
import { ModeleVoiture } from "../src/modeleVoiture.ts";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { MOTOS } from "../src/motos.ts";
import { flottants } from "../outils/coherence.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { cleFamille } from "../src/familles.ts";
import { VOITURES } from "../src/voitures.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TYPES } from "../src/trafic.ts";
import { assembler, geometries } from "../src/autoCaisse.ts";
import { habitacle } from "../src/autoHabitacle.ts";
import { posteSecours } from "../src/modeleSecours.ts";
import { interieurDe } from "../src/interieurs.ts";
import { sansLunette } from "../src/portraits/arvenne.ts";

type Boite = { min: [number, number, number]; max: [number, number, number] };

/** Boîte englobante d'une géométrie dans ses coordonnées locales. */
function boiteGeometrie(geo: THREE.BufferGeometry | null): Boite | null {
  if (!geo) return null;
  const p = geo.getAttribute("position");
  if (!p || !p.count) return null;
  const b: Boite = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (x < b.min[0]) b.min[0] = x; if (x > b.max[0]) b.max[0] = x;
    if (y < b.min[1]) b.min[1] = y; if (y > b.max[1]) b.max[1] = y;
    if (z < b.min[2]) b.min[2] = z; if (z > b.max[2]) b.max[2] = z;
  }
  return b;
}

/** Boîte englobante monde d'un objet (sommets de la boîte locale transformés par sa matrice monde). */
function boiteMonde(racine: THREE.Object3D, o: THREE.Object3D): Boite {
  racine.updateMatrixWorld(true);
  o.updateMatrixWorld(true);
  const b: Boite = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  const v = new THREE.Vector3();
  o.traverse((x) => {
    const g = (x as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!g) return;
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    for (const cx of [bb.min.x, bb.max.x]) for (const cy of [bb.min.y, bb.max.y]) for (const cz of [bb.min.z, bb.max.z]) {
      v.set(cx, cy, cz).applyMatrix4(x.matrixWorld);
      if (v.x < b.min[0]) b.min[0] = v.x; if (v.x > b.max[0]) b.max[0] = v.x;
      if (v.y < b.min[1]) b.min[1] = v.y; if (v.y > b.max[1]) b.max[1] = v.y;
      if (v.z < b.min[2]) b.min[2] = v.z; if (v.z > b.max[2]) b.max[2] = v.z;
    }
  });
  return b;
}

/** Dépassement des sommets d'une géométrie hors d'une boîte (distance maximale et proportion au-delà de `seuil`). */
function horsBoite(geo: THREE.BufferGeometry, bb: Boite, seuil: number) {
  const p = geo.getAttribute("position");
  let maxOut = 0, hors = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ox = Math.max(bb.min[0] - x, x - bb.max[0], 0);
    const oy = Math.max(bb.min[1] - y, y - bb.max[1], 0);
    const oz = Math.max(bb.min[2] - z, z - bb.max[2], 0);
    const d = Math.max(ox, oy, oz);
    if (d > seuil) hors++;
    if (d > maxOut) maxOut = d;
  }
  return { maxOut, fraction: hors / Math.max(1, p.count) };
}

function trianglesDe(geo: THREE.BufferGeometry): Float32Array {
  const p = geo.getAttribute("position");
  const t = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { t[i * 3] = p.getX(i); t[i * 3 + 1] = p.getY(i); t[i * 3 + 2] = p.getZ(i); }
  return t;
}

/** Intersection rayon/triangles (Möller–Trumbore) : première distance positive, ou Infinity. */
function rayonTriangles(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, tris: Float32Array, maxT: number) {
  let best = Infinity;
  for (let i = 0; i < tris.length; i += 9) {
    const ax = tris[i], ay = tris[i + 1], az = tris[i + 2];
    const e1x = tris[i + 3] - ax, e1y = tris[i + 4] - ay, e1z = tris[i + 5] - az;
    const e2x = tris[i + 6] - ax, e2y = tris[i + 7] - ay, e2z = tris[i + 8] - az;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-7) continue;
    const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az;
    const u = (tx * px + ty * py + tz * pz) * inv;
    if (u < -1e-5 || u > 1 + 1e-5) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < -1e-5 || u + v > 1 + 1e-5) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (t > 1e-5 && t < best && t < maxT) best = t;
  }
  return best;
}

/**
 * Optiques à fleur : rayons lancés depuis l'extérieur (5 m devant chaque échantillon) vers le centre des triangles.
 * `depth` = distance de la coque derrière l'optique (>0 encastrée à fleur, <0 coque devant donc masquée).
 */
function rayonsOptique(geo: THREE.BufferGeometry, opaqueTris: Float32Array) {
  const p = geo.getAttribute("position");
  const triangles = Math.floor(p.count / 3), pas = Math.max(1, Math.floor(triangles / 32));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();
  let samples = 0, noHit = 0, blocked = 0, minDepth = Infinity, maxDepth = -Infinity;
  for (let t = 0; t < triangles; t += pas) {
    const i = t * 3;
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    ab.subVectors(b, a); ac.subVectors(c, a); cr.crossVectors(ab, ac);
    const l = cr.length();
    if (l < 1e-10) continue;
    const nx = cr.x / l, ny = cr.y / l, nz = cr.z / l;
    const cx = (a.x + b.x + c.x) / 3, cy = (a.y + b.y + c.y) / 3, cz = (a.z + b.z + c.z) / 3;
    const dist = 5;
    const hit = rayonTriangles(cx + nx * dist, cy + ny * dist, cz + nz * dist, -nx, -ny, -nz, opaqueTris, dist + 0.5);
    samples++;
    if (!Number.isFinite(hit)) { noHit++; continue; }
    const depth = hit - dist;
    if (depth < minDepth) minDepth = depth;
    if (depth > maxDepth) maxDepth = depth;
    if (depth < -0.02) blocked++;
  }
  return { samples, noHit, blocked, minDepth, maxDepth };
}

/** Aire par côté, aire rouge et rouge dominant (canal linéaire) d'une géométrie d'optiques. */
function analyseOptique(geo: THREE.BufferGeometry) {
  const p = geo.getAttribute("position"), col = geo.getAttribute("color");
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();
  let aireG = 0, aireD = 0, rouge = 0, rougeG = 0, rougeD = 0, rougeMax = 0;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2);
    ab.subVectors(b, a); ac.subVectors(d, a); cr.crossVectors(ab, ac);
    const aire = cr.length() * 0.5;
    const cx = (a.x + b.x + d.x) / 3;
    if (cx < 0) aireG += aire; else aireD += aire;
    if (col) {
      const r = col.getX(i), v = col.getY(i), bl = col.getZ(i);
      if (r > rougeMax) rougeMax = r;
      if (r > 0.15 && r > 2 * Math.max(v, bl)) {
        rouge += aire;
        if (cx < 0) rougeG += aire; else rougeD += aire;
      }
    }
  }
  return { aireG, aireD, rouge, rougeG, rougeD, rougeMax };
}

/** Vitrage : aires pare-brise (-Z) / lunette (+Z), et étendue verticale + aire des vitres latérales. */
function analyseVitrage(geo: THREE.BufferGeometry) {
  const p = geo.getAttribute("position"), n = geo.getAttribute("normal");
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), vab = new THREE.Vector3(), vac = new THREE.Vector3(), vcr = new THREE.Vector3();
  let areaZneg = 0, areaZpos = 0, areaX = 0, yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < p.count; i += 3) {
    va.fromBufferAttribute(p, i); vb.fromBufferAttribute(p, i + 1); vc.fromBufferAttribute(p, i + 2);
    vab.subVectors(vb, va); vac.subVectors(vc, va); vcr.crossVectors(vab, vac);
    const l = vcr.length();
    if (l < 1e-12) continue;
    const ar = l * 0.5;
    // Même convention que l'ancien test pour les vitres latérales (normales de sommet).
    if (n && Math.abs(n.getX(i)) > 0.5) {
      areaX += Math.abs(vcr.x) * 0.5;
      yMin = Math.min(yMin, va.y, vb.y, vc.y);
      yMax = Math.max(yMax, va.y, vb.y, vc.y);
    } else if (Math.abs(vcr.x) / l > 0.5) {
      // Triangle latéral dont la normale de sommet n'est pas classée pareil : traité en latéral.
      areaX += Math.abs(vcr.x) * 0.5;
      yMin = Math.min(yMin, va.y, vb.y, vc.y);
      yMax = Math.max(yMax, va.y, vb.y, vc.y);
    } else if (vcr.z < 0) areaZneg += ar;
    else if (vcr.z > 0) areaZpos += ar;
  }
  return { areaZneg, areaZpos, sideH: yMax - yMin, sideArea: areaX * 0.5, sideYMin: yMin, sideYMax: yMax };
}

/** Voitures à coque galbée ; les caisses carrées des véhicules de secours ont leurs contrôles dans secours.test.ts. */
const COQUES = VOITURES.filter((f) => !f.secours && !f.bus);

test("modèles : chaque voiture a une carrosserie complète, sans sommet invalide et dans son gabarit", async () => {
  const { ModeleVoiture } = await import("../src/modeleVoiture.ts");
  for (const f of VOITURES) {
    const m = new ModeleVoiture(new Voiture(f));
    let triangles = 0;
    m.racine.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g || !o.layers.isEnabled(0)) return; // les volumes d'ombre ne sont jamais à l'image
      const p = g.getAttribute("position"), n = g.getAttribute("normal");
      triangles += p.count / 3;
      for (const t of [p, n]) if (t) for (const x of t.array as Float32Array) assert.ok(Number.isFinite(x), `${f.id} : sommet invalide`);
    });
    // Voiture du joueur, mains gantées comprises (3 000 triangles) : une seule à l'écran.
    assert.ok(triangles <= 69_500, `${f.id} : ${triangles} triangles`);
    const caisse = m.corpsMesh.geometry;
    caisse.computeBoundingBox();
    const t = caisse.boundingBox!.getSize(new THREE.Vector3());
    assert.ok(Math.abs(t.z - f.longueur) < 0.15, `${f.id} : longueur ${t.z.toFixed(2)} pour ${f.longueur}`);
    assert.ok(t.x > f.largeur * 0.98 && t.x < f.largeur + (f.masse > 6000 ? 0.62 : 0.5), `${f.id} : largeur ${t.x.toFixed(2)} pour ${f.largeur}`);

    // Garde-fou design : roues au sol, centrées sur les essieux, dans la largeur et les porte-à-faux de la caisse.
    // (Le modèle est construit au repos, roues avant à braquage 0.)
    const roues = m.pieces().filter((p) => p.nom === "roue");
    assert.equal(roues.length, 4, `${f.id} : ${roues.length} roues`);
    const zAv = -(f.empattement - f.cgArriere), zAr = f.cgArriere;
    const zs = roues.map((p) => p.position.z).sort((a, b) => a - b);
    for (const [i, zAttendu] of [[0, zAv], [1, zAv], [2, zAr], [3, zAr]] as const) {
      assert.ok(Math.abs(zs[i] - zAttendu) <= 0.02, `${f.id} : roue ${i} decalée en z (${zs[i].toFixed(3)} pour ${zAttendu.toFixed(3)})`);
    }
    const xs = roues.map((p) => p.position.x);
    assert.ok(xs.filter((x) => x < -0.1).length === 2 && xs.filter((x) => x > 0.1).length === 2, `${f.id} : roues absentes d'un côté`);
    const bCaisse = boiteMonde(m.racine, m.corpsMesh);
    const outerCaisse = Math.max(Math.abs(bCaisse.min[0]), Math.abs(bCaisse.max[0]));
    let wMinX = Infinity, wMaxX = -Infinity, wMinZ = Infinity, wMaxZ = -Infinity;
    for (const p of roues) {
      assert.ok(Math.abs(p.position.y - f.rayonRoue) <= 0.01, `${f.id} : axe de roue à ${p.position.y.toFixed(3)} au lieu de ${f.rayonRoue}`);
      const b = boiteMonde(m.racine, p.creer());
      assert.ok(Math.abs(b.min[1]) <= 0.012, `${f.id} : roue sous le sol de ${(-b.min[1] * 100).toFixed(1)} cm`);
      assert.ok(Math.abs(b.max[1] - 2 * f.rayonRoue) <= 0.012, `${f.id} : diamètre de roue ${(b.max[1] - b.min[1]).toFixed(3)} pour ${(2 * f.rayonRoue).toFixed(3)}`);
      assert.ok(b.max[1] <= f.visuel.hauteur - 0.05, `${f.id} : roue montée jusqu'à ${b.max[1].toFixed(2)} pour une hauteur ${f.visuel.hauteur}`);
      wMinX = Math.min(wMinX, b.min[0]); wMaxX = Math.max(wMaxX, b.max[0]);
      wMinZ = Math.min(wMinZ, b.min[2]); wMaxZ = Math.max(wMaxZ, b.max[2]);
    }
    const outerRoues = Math.max(Math.abs(wMinX), Math.abs(wMaxX));
    assert.ok(outerRoues <= f.largeur / 2 + 0.035, `${f.id} : roues hors largeur caisse (${outerRoues.toFixed(3)} > ${(f.largeur / 2 + 0.035).toFixed(3)})`);
    assert.ok(outerRoues <= outerCaisse + 0.01, `${f.id} : roues plus larges que la carrosserie (${outerRoues.toFixed(3)} > ${outerCaisse.toFixed(3)})`);
    assert.ok(wMinZ >= bCaisse.min[2] - 0.02 && wMaxZ <= bCaisse.max[2] + 0.02, `${f.id} : roues hors des porte-à-faux de la caisse`);
  }
});

test("trafic : tous les types d'usagers, voitures et motos du catalogue comprises, se construisent proprement avec clignotants et déformation", async () => {
  const { creerUsager } = await import("../src/modeleVoiture.ts");
  TYPES.forEach((g, type) => {
    const u = creerUsager(type, type % 12);
    u.racine.traverse((o) => {
      const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!geo) return;
      for (const attr of [geo.getAttribute("position"), geo.getAttribute("normal")]) {
        if (attr) for (const x of attr.array as Float32Array) assert.ok(Number.isFinite(x), `${g.modele} : sommet invalide`);
      }
    });
    u.clignoter(-1); u.clignoter(1); u.clignoter(2); u.clignoter(0);
    u.freiner(true); u.freiner(false);
    u.deformer(0, -g.L / 2, 0, 1, 1.0);
    u.tourner(1.2);
    u.reparer();
  });
});

test("circulation : dans une découverte, la tête du conducteur dépasse la ceinture, à hauteur du pare-brise", async () => {
  const { creerUsager } = await import("../src/modeleVoiture.ts"); let n = 0;
  TYPES.forEach((g, type) => {
    const f = VOITURES.find((v) => v.id === g.fiche); if (!f || f.visuel.carrosserie !== "cabriolet") return; n++;
    const u = creerUsager(type, 1) as unknown as { occupant: readonly [number, number]; caisse: THREE.Mesh }, P = u.caisse.geometry.getAttribute("position"); let haut = 0;
    for (let k = u.occupant[0] * 3; k < (u.occupant[0] + u.occupant[1]) * 3; k++) haut = Math.max(haut, P.getY(k));
    assert.ok(haut > g.h - 0.16 && haut < g.h + 0.06, `${f.id} : tête à ${haut.toFixed(2)} m pour ${g.h} m de haut`);
  });
  assert.ok(n > 0);
});

test("chocs & pièces : pièces détachables, déformation sans NaN, réparation et taxi", async () => {
  const { ModeleVoiture } = await import("../src/modeleVoiture.ts");
  const gti = VOITURES.find((v) => v.id === "gti7")!;
  const m = new ModeleVoiture(new Voiture(gti));
  const liste = m.pieces();
  assert.ok(liste.length >= 6, `pieces=${liste.length}`);
  assert.ok(liste.some((p) => p.nom === "pareChocsAv"));
  const copie = liste.find((p) => p.nom === "pareChocsAv")!.creer();
  assert.ok(copie.children.length > 0);
  m.retirerPiece("pareChocsAv");
  assert.ok(!m.pieces().some((p) => p.nom === "pareChocsAv"));
  m.deformer(0, -gti.longueur / 2, 0, 1, 1.4);
  m.pulveriser(0.2, -gti.longueur / 2, 0, 1, 38);
  m.racine.traverse((o) => {
    const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!geo) return;
    for (const x of geo.getAttribute("position").array as Float32Array) assert.ok(Number.isFinite(x), "NaN après pulveriser");
  });
  m.reparer();
  assert.ok(m.pieces().some((p) => p.nom === "pareChocsAv"));

  const taxi = VOITURES.find((v) => v.id === "taxi_diesel")!;
  const mt = new ModeleVoiture(new Voiture(taxi));
  mt.taxiOccupe(true);
  mt.taxiOccupe(false);
});

test("intérieurs : deux cadrans lisibles depuis le siège et des planches vraiment différentes", () => {
  const vus = new Set<string>();
  for (const f of VOITURES) {
    const m = { id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique };
    const o = { places: (f.passagers ?? 3) + 1, sport: false, ancien: f.visuel.carrosserie === "classique", electrique: Boolean(f.electrique), ecossais: false, meplat: false, fin: 1 };
    const hab = habitacle(assembler(m, f.visuel.couleur, 1), o), [xo, yo, zo] = hab.oeil;
    assert.equal(hab.cadrans.length, 2, `${f.id} : il faut exactement deux cadrans`);
    for (const c of hab.cadrans) {
      const d = zo - c.z, plongee = Math.atan2(yo - c.y, d) * 57.3, cote = Math.atan2(Math.abs(c.x - xo), d) * 57.3;
      assert.ok(d > 0.25 && plongee > 5 && plongee < (f.masse > 6000 ? 46 : f.secours ? 40 : 36) && cote < 45, `${f.id} : cadran hors du regard (${plongee.toFixed(0)}° vers le bas, ${cote.toFixed(0)}° de côté)`);
    }
    assert.ok(hab.cadrans[0].distanceTo(hab.cadrans[1]) > 0.075, `${f.id} : cadrans superposés`);
    vus.add(JSON.stringify(interieurDe(m, o, f.visuel.couleur)));
  }
  const modeles = new Set(VOITURES.map(cleFamille)).size; // les versions d'un modèle partagent leur planche de bord
  assert.ok(vus.size >= modeles * 0.9, `intérieurs trop semblables : ${vus.size} fiches pour ${modeles} modèles`);
});

test("habitacle & feux : zéro traversée de coque et optiques visibles sur toutes les voitures", () => {
  const projZ = (geo: THREE.BufferGeometry | null, signZ: number) => {
    if (!geo) return { tris: 0, areaZ: 0 };
    const p = geo.getAttribute("position");
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();
    let areaZ = 0;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      ab.subVectors(b, a); ac.subVectors(c, a); cr.crossVectors(ab, ac);
      areaZ += Math.max(0, cr.z * signZ) * 0.5;
    }
    return { tris: p.count / 3, areaZ };
  };
  for (const f of COQUES) {
    const m = { id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique };
    const ca = assembler(m, f.visuel.couleur, 1, { bandes: f.visuel.bandes, aileron: f.visuel.aileron, taxi: f.visuel.taxi });
    const g = geometries(ca.so);
    const hab = habitacle(ca, {
      places: (f.passagers ?? 3) + 1,
      sport: /sport|gt|super|hyper|rallye|piste|muscle|coupé/i.test(f.categorie) || Boolean(f.visuel.aileron),
      ancien: f.visuel.carrosserie === "classique",
      electrique: Boolean(f.electrique),
      ecossais: f.visuel.signature === "gti7",
      meplat: Boolean(f.visuel.aileron) || f.visuel.signature === "gti7",
      fin: 1,
    });
    const decouvert = ca.t.corps === "cabriolet" || ca.t.corps === "barquette";
    const pos = hab.fixe.getAttribute("position");
    const tmp = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const zc = Math.max(ca.c.zAv + 0.05, Math.min(ca.c.zAr - 0.05, z));
      if (!decouvert || z < ca.c.zHaut || z > ca.c.zFin) {
        const top = ca.carene.surDessus(zc, Math.min(Math.abs(x), ca.carene.demi(zc) - 0.01), tmp).y;
        assert.ok(y <= top + 0.008, `${f.id} : habitacle dépasse le toit/lunette de ${((y - top) * 100).toFixed(1)} cm à z=${z.toFixed(2)}`);
      }
      if (y > ca.t.garde + 0.25) {
        const maxX = ca.carene.vitre(zc, y);
        assert.ok(Math.abs(x) <= maxX + 0.015, `${f.id} : habitacle dépasse le flanc de ${((Math.abs(x) - maxX) * 100).toFixed(1)} cm à z=${z.toFixed(2)}`);
      }
    }
    const ph = projZ(g.phare, -1), fe = projZ(g.feu, 1);
    const minPh = ca.t.optique === "escamotable" && ca.t.corps !== "barquette" ? 0.010 : 0.025;
    assert.ok(ph.areaZ >= minPh, `${f.id} : phares avant trop petits (${ph.areaZ.toFixed(4)} m²)`);
    assert.ok(fe.areaZ >= 0.026, `${f.id} : feux arrière trop petits (${fe.areaZ.toFixed(4)} m²)`); // sans le troisième feu, dessiné à part
    assert.ok(projZ(g.clignos[0], 0).tris > 0 && projZ(g.clignos[1], 0).tris > 0, `${f.id} : clignotant manquant`);

    // Garde-fou design : optiques à fleur (dans la boîte de la carrosserie, collés à la coque),
    // présents des deux côtés, rouge/rouge vif lisible sur les feux arrière, jamais enfouis dans la tôle.
    const bbOpaque = boiteGeometrie(g.opaque)!;
    const trisOpaque = trianglesDe(g.opaque);
    for (const [nom, geo, aireMinCote] of [["phare", g.phare, 0.004], ["feu", g.feu, 0.008]] as const) {
      assert.ok(geo, `${f.id} : géométrie ${nom} absente`);
      const gg = geo!;
      const bb = boiteGeometrie(gg)!;
      const hors = horsBoite(gg, bbOpaque, 0.02);
      assert.ok(hors.maxOut <= 0.04, `${f.id} : ${nom} dépasse la boîte de la carrosserie de ${(hors.maxOut * 100).toFixed(1)} cm`);
      assert.ok(hors.fraction <= 0.02, `${f.id} : ${nom} trop de sommets hors carrosserie (${(hors.fraction * 100).toFixed(1)} %)`);
      const ray = rayonsOptique(gg, trisOpaque);
      assert.ok(ray.samples >= 8, `${f.id} : ${nom} trop peu de triangles échantillonnés (${ray.samples})`);
      assert.ok(ray.noHit / ray.samples <= 0.10, `${f.id} : ${nom} sans coque derrière (${ray.noHit}/${ray.samples} rayons manqués)`);
      assert.ok(ray.blocked / ray.samples <= 0.05, `${f.id} : ${nom} masqué par la coque (${ray.blocked}/${ray.samples} rayons bloqués)`);
      assert.ok(ray.minDepth >= -0.04, `${f.id} : ${nom} enfoncé de ${(-ray.minDepth * 100).toFixed(1)} cm`);
      assert.ok(ray.maxDepth <= 0.06, `${f.id} : ${nom} décollé de la coque de ${(ray.maxDepth * 100).toFixed(1)} cm`);
      const ao = analyseOptique(gg);
      assert.ok(ao.aireG >= aireMinCote && ao.aireD >= aireMinCote, `${f.id} : ${nom} absent d'un côté (G ${ao.aireG.toFixed(4)} / D ${ao.aireD.toFixed(4)} m²)`);
      assert.ok(bb.min[0] < -0.1 && bb.max[0] > 0.1, `${f.id} : ${nom} non réparti sur les deux côtés`);
      if (nom === "feu") {
        assert.ok(ao.rouge >= 0.015, `${f.id} : feu arrière sans rouge lisible (${ao.rouge.toFixed(4)} m²)`);
        assert.ok(ao.rougeG >= 0.005 && ao.rougeD >= 0.005, `${f.id} : rouge arrière absent d'un côté`);
        assert.ok(ao.rougeMax >= 0.4, `${f.id} : feu arrière sans rouge/rouge vif (canal max ${ao.rougeMax.toFixed(2)})`);
      }
    }

    // Garde-fou design : vitrage présent (pare-brise, lunette, latérales) et ceinture cohérente avec la hauteur.
    assert.ok(g.verre, `${f.id} : géométrie de verre absente`);
    const vg = analyseVitrage(g.verre);
    assert.ok(vg.areaZneg >= (decouvert ? 0.08 : 0.20), `${f.id} : pare-brise trop petit ou absent (${vg.areaZneg.toFixed(3)} m²)`);
    // Pick-up : la benne découverte n'a pas de lunette arrière dans le modèle actuel ; on ne l'exige que sur les caisses fermées hors benne.
    if (sansLunette(f.id)) assert.ok(vg.areaZpos < 0.02, `${f.id} : lunette annoncée pleine mais vitrée`);
    else if (!decouvert && ca.t.corps !== "pickup") {
      assert.ok(vg.areaZpos >= 0.07, `${f.id} : lunette arrière trop petite ou absente (${vg.areaZpos.toFixed(3)} m²)`);
    }
    assert.ok(ca.t.ceintAv >= ca.t.garde + 0.35, `${f.id} : ceinture avant trop basse (${(ca.t.ceintAv - ca.t.garde).toFixed(2)} m au-dessus de la garde)`);
    assert.ok(ca.t.ceintAr >= ca.t.ceintAv - 0.02, `${f.id} : ceinture arrière sous la ceinture avant (${ca.t.ceintAv.toFixed(2)} -> ${ca.t.ceintAr.toFixed(2)})`);
    assert.ok(Math.max(ca.t.ceintAv, ca.t.ceintAr) <= f.visuel.hauteur - 0.15, `${f.id} : ceinture trop haute pour la hauteur (${Math.max(ca.t.ceintAv, ca.t.ceintAr).toFixed(2)} / ${f.visuel.hauteur})`);
    if (!decouvert) {
      assert.ok(vg.sideH >= 0.20, `${f.id} : vitre latérale trop basse (${(vg.sideH * 100).toFixed(1)} cm)`);
      assert.ok(vg.sideArea >= 0.14, `${f.id} : vitre latérale trop petite (${vg.sideArea.toFixed(3)} m²)`);
      assert.ok(vg.sideYMin >= Math.min(ca.t.ceintAv, ca.t.ceintAr) - 0.02, `${f.id} : vitre latérale sous la ceinture (${vg.sideYMin.toFixed(2)} < ${Math.min(ca.t.ceintAv, ca.t.ceintAr).toFixed(2)})`);
      assert.ok(vg.sideYMin <= Math.max(ca.t.ceintAv, ca.t.ceintAr) + 0.05, `${f.id} : vitre latérale trop au-dessus de la ceinture (${vg.sideYMin.toFixed(2)} > ${(Math.max(ca.t.ceintAv, ca.t.ceintAr) + 0.05).toFixed(2)})`);
      assert.ok(vg.sideYMax <= f.visuel.hauteur - 0.02, `${f.id} : vitre latérale au-dessus du toit (${vg.sideYMax.toFixed(2)} / ${f.visuel.hauteur})`);
    }
    // Compteurs visibles dans l'ouverture supérieure du volant (pas masqués par la jante ni le moyeu).
    const [ex, ey, ez] = hab.oeil, cad = hab.cadrans[0], vol = hab.posVolant;
    // Yeux du pilote : ni collés au plafond, ni enfoncés sous la planche de bord.
    assert.ok(f.visuel.hauteur - ey >= 0.13 && f.visuel.hauteur - ey <= (f.visuel.hauteur > 2.3 ? 1.1 : 0.8) && ey > cad.y + 0.1, `${f.id} : yeux à ${ey.toFixed(2)} m pour ${f.visuel.hauteur} m de haut`);
    const tVis = (vol.z - ez) / (cad.z - ez);
    const yRayTop = ey + (cad.y + 0.055 - ey) * tVis, yRayBot = ey + (cad.y - 0.055 - ey) * tVis;
    assert.ok(yRayTop <= vol.y + 0.150, `${f.id} : haut des cadrans masqué par le volant (${((yRayTop - vol.y) * 100).toFixed(1)} cm > 15.0)`);
    assert.ok(yRayBot >= vol.y + 0.038, `${f.id} : bas des cadrans masqué par le moyeu (${((yRayBot - vol.y) * 100).toFixed(1)} cm < 3.8)`);
  }
});

test("banquettes : d'une garniture à l'autre, sans traverser la caisse ni les passages de roue, sur tout le parc", () => {
  const defauts: string[] = [], sans: string[] = [];
  for (const f of VOITURES) {
    const m = mesurerBanquette(f);
    if (m) defauts.push(...anomaliesBanquette(f, m).map((a) => `${f.id} : ${a}`)); else if (placesDe(f) > 2) sans.push(f.id);
  }
  assert.deepEqual(defauts, []);
  // Seule la spéciale de rallye roule vidée derrière les sièges.
  assert.deepEqual(sans.filter((id) => !/ambulance|fpt|ccf|citybus|carscolaire/.test(id)), ["groupeb"]);
});

test("gabarits : chaque voiture respecte les proportions, les portes et les places de son type", () => {
  const defauts: string[] = [];
  for (const f of VOITURES) {
    const m = { id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique };
    const t = tracer(m), d = controler(m, t, coter(m, t), (f.passagers ?? 3) + 1);
    if (d.length) defauts.push(`${f.nom} (${f.id}, ${typeDe(m)}) : ${d.join(" ; ")}`);
    // Un taxi transporte des clients : quatre portes et quatre passagers.
    if (f.visuel.taxi) assert.ok(t.portes === 4 && (f.passagers ?? 0) >= 4, `${f.nom} : un taxi a quatre portes et quatre passagers`);
  }
  assert.deepEqual(defauts, [], `hors gabarit :\n${defauts.join("\n")}`);
});

test("gabarits : un modèle mal décrit est ramené à une silhouette plausible, et le contrôle voit les erreurs", () => {
  const m = { id: "essai", carrosserie: "berline", L: 4.9, l: 1.85, h: 1.47, emp: 2.94, r: 0.33 };
  const bon = tracer(m), fou = borner(m, { ...bon, baie: 1.4, elargAr: 0.3, capot: 1.3, nez: 0.2, portes: 2 });
  assert.deepEqual(controler(m, bon, coter(m, bon), 5), []);
  assert.deepEqual(controler(m, fou, coter(m, fou), 5), []);
  assert.ok(controler(m, { ...bon, portes: 2 }, coter(m, bon), 2).length >= 2, "berline à deux portes et deux places acceptée");
});

test("diesels : régime bas, couple en bas, turbo sauf anciens atmosphériques", () => {
  const diesels = VOITURES.filter((f) => /diesel/i.test(f.architecture));
  assert.ok(diesels.length >= 4);
  for (const f of diesels) {
    const pic = f.couple.reduce((a, b) => (b[1] > a[1] ? b : a));
    assert.equal(f.typeSon, "diesel", f.nom);
    assert.ok(f.rupteur <= 5000 && f.ralenti >= (f.masse > 6000 ? 550 : 700), `${f.nom} : rupteur ${f.rupteur}`);
    assert.ok(pic[0] <= 2500, `${f.nom} : couple maximal à ${pic[0]} tr/min`);
    // Seuls ceux dont la fiche annonce « atmosphérique » s'en passent
    assert.equal(Boolean(f.turbo), !/atmosph/i.test(f.architecture), `${f.nom} : turbo`);
  }
});

test("aucune pièce ne flotte dans le vide, sur les voitures comme sur les motos", () => {
  const defauts: string[] = [];
  const voir = (nom: string, r: THREE.Object3D) => { for (const f of flottants(r)) defauts.push(`${nom} : ${(f.taille * 100).toFixed(0)} cm en ${f.x.toFixed(2)}, ${f.y.toFixed(2)}, ${f.z.toFixed(2)}`); };
  for (const f of VOITURES) { const v = new Voiture(f); v.y = f.cgHauteur; const m = new ModeleVoiture(v); m.suivre(v, false, false); voir(f.nom, m.racine); }
  for (const f of MOTOS) voir(f.nom, new ModeleMoto(f).racine);
  assert.deepEqual(defauts, []);
});

test("moteur : chaque voiture en a un, sous la tôle, et il s'arrache comme une pièce", () => {
  for (const f of COQUES) {
    const v = new Voiture(f), m = new ModeleVoiture(v), bloc = m.pieces().find((p) => p.nom === "moteur");
    assert.ok(bloc, `${f.nom} : pas de moteur`);
    const b = new THREE.Box3().setFromObject(bloc.creer());
    assert.ok(b.max.y < f.visuel.hauteur * 0.86 && b.min.y > 0.03, `${f.nom} : moteur de ${b.min.y.toFixed(2)} à ${b.max.y.toFixed(2)} m`);
    assert.ok(b.max.x - b.min.x > 0.2 && Math.max(-b.min.x, b.max.x) < f.largeur / 2 - 0.1, `${f.nom} : moteur trop large ou trop petit`);
  }
});

test("froissement : le capot se plie, le moteur recule, tout revient à la réparation", () => {
  const f = VOITURES.find((v) => v.id === "muscle_v8")!, m = new ModeleVoiture(new Voiture(f)), avant = [...(m.corpsMesh.geometry.getAttribute("position").array as Float32Array)];
  m.deformer(0.2, -f.longueur / 2, 0, 1, 1.1, "poteau");
  const a = m.corpsMesh.geometry.getAttribute("position").array as Float32Array;
  assert.ok(a.some((x, i) => Math.abs(x - avant[i]) > 0.25)); assert.ok(a.every(Number.isFinite));
  m.reparer();
  assert.ok(a.every((x, i) => Math.abs(x - avant[i]) < 1e-5));
});

test("tonneau : le pavillon s'affaisse sans atteindre la tête, et revient à la réparation", () => {
  for (const id of ["s16", "muscle_v8", "4x4"]) {
    const f = VOITURES.find((v) => v.id === id)!, m = new ModeleVoiture(new Voiture(f)), a = m.corpsMesh.geometry.getAttribute("position").array as Float32Array, avant = Float32Array.from(a);
    for (let i = 0; i < 8; i++) m.racler(i % 2 ? 1 : -1, true, 6, f.largeur, i / 8);
    m.suivre(new Voiture(f), false, false);
    let bas = 0; for (let i = 1; i < a.length; i += 3) if (a[i] > -20) bas = Math.max(bas, avant[i] - a[i]); // sous -20 m : pièce arrachée, retirée de la vue
    assert.ok(a.every(Number.isFinite) && bas > 0.12 && bas < 0.45, `${id} : toit enfoncé de ${bas.toFixed(2)} m`);
    m.reparer();
    assert.ok(a.every((x, i) => Math.abs(x - avant[i]) < 1e-5), `${id} : réparation incomplète`);
  }
});

test("moteur : la cuve et le tablier restent sous la carrosserie, vitres comprises", () => {
  for (const f of VOITURES) {
    const v = f.visuel, m = { id: f.id, carrosserie: v.carrosserie, signature: v.signature, L: f.longueur, l: f.largeur, h: v.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique };
    const o = { bandes: v.bandes, aileron: v.aileron, taxi: v.taxi }, nu = assembler(m, v.couleur, 1, o).so.nt, ca = assembler({ ...m, moteur: f.architecture }, v.couleur, 1, o);
    if (ca.t.corps === "barquette" || ca.t.corps === "cabriolet") continue;
    for (let k = nu; k < ca.so.nt; k++) for (let s = 0; s < 3; s++) {
      const i = k * 27 + s * 9, x = Math.abs(ca.so.v[i]), y = ca.so.v[i + 1], z = ca.so.v[i + 2];
      if (y > ca.carene.haut(z)) assert.ok(x <= ca.carene.vitre(z, y) + 0.01, `${f.id} : pièce du moteur ${((x - ca.carene.vitre(z, y)) * 100).toFixed(1)} cm hors des vitres (y ${y.toFixed(2)}, z ${z.toFixed(2)})`);
    }
  }
});

test("conducteur : casque sous le pavillon et dans les vitres, mains au volant, tête masquée en vue intérieure", () => {
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (const f of COQUES) {
    const m = new ModeleVoiture(new Voiture(f)) as any, r = m.conducteur, carene = m.caisse.carene, g = r.tete.geometry.getAttribute("position");
    if (!["cabriolet", "barquette"].includes(m.caisse.t.corps)) for (let i = 0; i < g.count; i += 3) {
      p.fromBufferAttribute(g, i).add(r.tete.position);
      assert.ok(carene.surDessus(p.z, Math.abs(p.x), q).y - p.y > 0.01, `${f.id} : casque dans le pavillon`);
      assert.ok(carene.vitre(p.z, p.y) - Math.abs(p.x) > 0.02, `${f.id} : casque dans la vitre`);
    }
    for (const a of [-1.2, 0, 1.2]) {
      r.tenir(a, false);
      for (const b of r.bras) assert.ok(Math.max(b.haut.scale.z, b.bas.scale.z) < 1.15, `${f.id} : bras étiré`);
    }
    assert.ok(r.cache.visible); r.tenir(0, true);
    assert.ok(!r.cache.visible && r.bras[0].haut.visible, `${f.id} : seuls les bras restent visibles en vue intérieure`);
  }
});

test("conducteur : jambes entières, du siège au plancher, genoux dans l'habitacle", () => {
  for (const f of VOITURES) {
    const ca = assembler({ id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique }, f.visuel.couleur, 1);
    const h = ca.secours ? posteSecours(ca, geometries) : habitacle(ca, { places: 2, sport: false, ancien: false, electrique: Boolean(f.electrique), ecossais: false, meplat: false, fin: 1 });
    const boite = new THREE.Box3().setFromObject(new Conducteur(h).racine), d = boite.getSize(new THREE.Vector3());
    assert.ok(boite.min.y > h.pieds.sol - 0.06 && d.x < 0.75 && d.z < 1.5, `${f.id} : conducteur hors de sa place (${d.toArray().map((v) => v.toFixed(2))}, bas à ${(boite.min.y - h.pieds.sol).toFixed(2)} m du plancher)`);
    for (const c of [-1, 1]) {
      const { H, G, A } = articulations(h, [h.oeil[0] + c * 0.1, h.siege[0] + 0.1, h.siege[1] + 0.02], c), cuisse = H.distanceTo(G), tibia = G.distanceTo(A);
      assert.ok(Math.abs(A.y - h.pieds.sol - 0.095) < 0.01 && A.z < G.z && G.z < H.z, `${f.id} : pied décollé du plancher ou genou à l'envers`);
      assert.ok(cuisse > 0.29 && cuisse < 0.48 && tibia > 0.27 && tibia < 0.46, `${f.id} : jambe de ${cuisse.toFixed(2)} + ${tibia.toFixed(2)} m`);
      if (!ca.secours) assert.ok(Math.abs(G.x) + 0.05 < ca.carene.vitre(G.z, G.y), `${f.id} : genou dans la portière`);
    }
  }
});

test("sorties d'échappement : nombre cohérent avec le moteur et la fiche", () => {
  const attendu: Record<string, number> = { cantata: 4, selkie42: 2, ravenscar: 4, selkie_r: 4, maelstrom: 2, bramwell_s: 4, belgrave: 2, tirreno_s: 2, sirio_v6: 2, griffe19: 2, tarn1800: 1, tarn16s: 2, tarn28: 2, tarn32: 2, grenadine16: 1, isar23: 2, isar321: 2, kaminari: 1, godai34: 1, saetta: 1, raiden: 2, groupeb: 1, chamois: 1, shizuku: 0, shizuku_r: 0, shizuku2: 0, shizuku3: 0, yamaneko: 0, heritage: 2, sorano2000: 2 };
  for (const [id, n] of Object.entries(attendu)) {
    const f = VOITURES.find((v) => v.id === id)!, ca = assembler({ id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique }, f.visuel.couleur, 1);
    assert.equal(ca.bouches?.length ?? 0, n, `${id} : sorties d'échappement`);
  }
});

test("poste de piste : réservé à sa voiture, compte-tours central jusqu'à 10 000 et aiguilles jaunes", () => {
  const habDe = (id: string) => { const f = VOITURES.find((v) => v.id === id)!; return habitacle(assembler({ id, carrosserie: f.visuel.carrosserie, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: false }, f.visuel.couleur, 1), { places: 2, sport: true, ancien: false, electrique: false, ecossais: false, meplat: true, fin: 1 }); };
  const rs = habDe("gt3rs");
  assert.ok(rs.aiguilleJaune && rs.echelles.tours === 10000);
  assert.ok(rs.cadrans[1].x < rs.cadrans[0].x, "tachymètre virtuel à gauche du compte-tours");
  for (const id of ["endurance", "heritage"]) assert.ok(!habDe(id).aiguilleJaune, `${id} : habitacle changé`);
});

test("intérieurs famille Tarn : distincts par génération, nuit active et budget respecté", () => {
  const ids = ["tarn1800", "tarn16s", "tarn28", "tarn32", "mistral", "gti7", "gti"];
  const sigs = new Set<string>();
  for (const id of ids) {
    const f = VOITURES.find((v) => v.id === id)!;
    const m = new ModeleVoiture(new Voiture(f)) as any;
    let tris = 0;
    m.racine.traverse((o: THREE.Object3D) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (g) tris += (g.index ? g.index.count : g.getAttribute("position").count) / 3;
    });
    assert.ok(tris <= 69_500, `${id} : ${tris} triangles > 69 500`);
    const it = interieurDe({ id, carrosserie: f.visuel.carrosserie }, { electrique: Boolean(f.electrique), meplat: Boolean(f.visuel.meplat) }, f.visuel.couleur);
    const ca = assembler({ id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique }, f.visuel.couleur, 1);
    const h = habitacle(ca, { places: f.visuel.places ?? 4, sport: Boolean(f.visuel.sport), ancien: Boolean(f.visuel.ancien), electrique: Boolean(f.electrique), ecossais: Boolean(f.visuel.ecossais), meplat: Boolean(f.visuel.meplat), fin: 1 });
    assert.ok(h.nuit && h.nuit.getAttribute("position").count > 0, `${id} : géométrie de nuit vide`);
    const sig = `${it.facade}:${it.combine}:${it.pommeau}:${Boolean(it.carreaux)}:${it.liseretVolant ?? "none"}`;
    assert.ok(!sigs.has(sig), `${id} : intérieur identique à une autre génération (${sig})`);
    sigs.add(sig);
  }
});

test("habitacle Sorano 2000 : combiné numérique en arc 9 000 tr/min, façade dédiée et budget respecté", () => {
  const f = VOITURES.find((v) => v.id === "sorano2000")!;
  const m = new ModeleVoiture(new Voiture(f)) as any;
  let tris = 0;
  m.racine.traverse((o: THREE.Object3D) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (g) tris += (g.index ? g.index.count : g.getAttribute("position").count) / 3;
  });
  assert.ok(tris <= 69_500, `sorano2000 : ${tris} triangles > 69 500`);
  const it = interieurDe({ id: f.id, carrosserie: f.visuel.carrosserie }, { electrique: false, meplat: false }, f.visuel.couleur);
  assert.equal(it.combine, "arc");
  assert.equal(it.facade, "sorano");
  const ca = assembler({ id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: false }, f.visuel.couleur, 1);
  const h = habitacle(ca, { places: 2, sport: true, ancien: false, electrique: false, ecossais: false, meplat: false, fin: 1 });
  assert.equal(h.echelles.tours, 9000);
  assert.ok(h.nuit && h.nuit.getAttribute("position").count > 0, "sorano2000 : géométrie de nuit vide");
});

test("feux à trois lames : les trois se voient de derrière, aucune ne se perd sur le flanc", () => {
  for (const [id, y] of [["muscle_v8", 0.82], ["bronco68", 0.76]] as const) {
    const f = VOITURES.find((v) => v.id === id)!, m = new ModeleVoiture(new Voiture(f)); m.racine.updateMatrixWorld(true);
    // À mi-hauteur du feu, de l'axe vers l'aile : on compte les suites de rayons qui touchent un maillage de feu (hors halo) avant la caisse.
    const rayon = new THREE.Raycaster(); let lames = 0, avant = false;
    for (let x = 0.2; x < 0.95; x += 0.006) {
      rayon.set(new THREE.Vector3(x, y, 9), new THREE.Vector3(0, 0, -1));
      const h = rayon.intersectObject(m.racine, true).find((k) => !((k.object as THREE.Mesh).material as THREE.Material).transparent), feu = Boolean(h) && h!.object !== m.corpsMesh && h!.point.z > 1;
      if (feu && !avant) lames++; avant = feu;
    }
    assert.equal(lames, 3, `${id} : ${lames} lames visibles par côté`);
  }
});
