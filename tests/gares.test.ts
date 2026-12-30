import { trouOmbre } from "../src/controleOmbre.ts";
import { TYPES } from "../src/trafic.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VERRE } from "../src/autoMatieres.ts";
import { ModeleUsager } from "../src/modeleVoiture.ts";
import { ModeleVoiture } from "../src/autoJoueur.ts";
import { voitureParId } from "../src/voitures.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { autosFond, avecFonds, capFond, fondsDe, obstaclesFond, placesFond, pointFond } from "../src/fondLieux.ts";
import { ficheGaree, QUALITE, tirerVehicule } from "../src/gares.ts";
import { BORNES_GARES, Gares, silhouetteGaree, vraiModele } from "../src/modeleGares.ts";
import { VOITURES } from "../src/voitures.ts";

const p = MONDES_PRETS[0], d = genererMonde(p.graine, p.id, p.nom), carte = avecFonds(construireCarteMonde(d), d), fonds = fondsDe(carte).filter((f) => f.plan);
const tris = (g: THREE.BufferGeometry) => (g.index?.count ?? g.getAttribute("position").count) / 3;

test("véhicules garés : du catalogue, toujours les mêmes, variés, jamais deux voisins pareils", () => {
  const vus = new Set<string>();
  for (const f of fonds) {
    const a = autosFond(f); assert.deepEqual(a, autosFond(f));
    for (const v of a) { const q = VOITURES.find((x) => x.id === v.fiche); assert.ok(q || v.type >= 0, "véhicule inconnu"); if (q) { vus.add(q.id); assert.deepEqual([v.L, v.l, v.h], [q.longueur, q.largeur, q.visuel.hauteur]); } }
    const rangs = a.slice(0, f.plan!.parcs.reduce((n, r) => n + r.pris.length, 0)); for (let i = 1; i < rangs.length; i++) if (rangs[i].fiche !== "taxi_diesel" && rangs[i].fiche !== "atelier") assert.notEqual(rangs[i].fiche, rangs[i - 1].fiche, `${f.l.nom} : deux fois ${rangs[i].fiche}`);
  }
  assert.ok(vus.size >= 12 && vus.size <= 30, `${vus.size} modèles`);
});

test("obstacles aux cotes du véhicule réel, posés au même endroit que lui", () => {
  for (const f of fonds) {
    const o = obstaclesFond(f).filter((q) => /garée?$/.test(q.nom)), a = autosFond(f); assert.equal(o.length, a.length);
    a.forEach((v, i) => { const q = o[i], m = pointFond(f, v.u, v.w); assert.ok(q.forme === "boite" && Math.abs(q.dl * 2 - v.l) < 1e-9 && Math.abs(q.dL * 2 - v.L) < 1e-9 && Math.hypot(q.x - m.x, q.z - m.z) < 1e-6 && Math.abs(q.cap - capFond(f, v.deg)) < 1e-9); });
  }
});

test("silhouettes : légères et aux cotes de la fiche", () => {
  for (const id of new Set(fonds.flatMap((f) => autosFond(f).map((a) => a.fiche)))) {
    if (!id) continue; const v = ficheGaree(id), g = silhouetteGaree(v), b = new THREE.Box3().setFromBufferAttribute(g.getAttribute("position") as THREE.BufferAttribute), t = b.getSize(new THREE.Vector3());
    assert.ok(tris(g) < 1300, `${id} : ${tris(g)} triangles`); assert.ok(Math.abs(t.z - v.L) < 0.25 && Math.abs(t.x - v.l) < 0.2 && Math.abs(t.y - v.h) < 0.2, `${id} : ${t.toArray().map((n) => n.toFixed(2))} pour ${v.l} ${v.h} ${v.L}`);
  }
});

test("vrai modèle : géométries partagées, sans conducteur, rien d'autre d'enlevé", () => {
  const v = tirerVehicule("auto", "restaurant", 5), a = vraiModele(v), b = vraiModele(v), geos = (r: THREE.Object3D) => { const l: THREE.BufferGeometry[] = []; r.traverse((o) => { if (o instanceof THREE.Mesh) l.push(o.geometry); }); return l; };
  assert.deepEqual(geos(a.racine), geos(b.racine)); assert.ok(geos(a.racine).length <= 9, `${geos(a.racine).length} maillages`);
  // La caisse perd le conducteur seul : son nombre de triangles est celui du modèle d'exposition, bâti sans personne
  for (const id of ["taxi_diesel", "swift", "atelier"]) { const f = ficheGaree(id), seul = vraiModele({ ...f, type: -1 }), route = vraiModele(f), t = (r: THREE.Object3D) => tris(geos(r)[0]); assert.ok(Math.abs(t(seul.racine) - t(route.racine)) <= 1, `${id} : ${t(route.racine)} contre ${t(seul.racine)}`); }
});

test("chargement : un véhicule à la fois, nombre borné, silhouettes effacées puis rendues", () => {
  const f = fonds.reduce((a, b) => (autosFond(b).length > autosFond(a).length ? b : a)), g = new Gares(carte), places = placesFond(f), lot = g.ajouter(places), ix = (lot.children[0] as THREE.Mesh).geometry.index!.array, avant = Array.from(ix), o = places[0];
  for (const niveau of ["fluide", "hd", "ultra"] as const) {
    QUALITE.niveau = niveau; let n = g.vrais;
    for (let i = 0; i < 520; i++) { g.suivre(o.x, o.z); assert.ok(g.vrais <= n + 1); n = g.vrais; } assert.ok(n > 0 && n <= BORNES_GARES[niveau].n, `${niveau} : ${n}`);
  }
  QUALITE.niveau = "hd"; assert.notDeepEqual(Array.from(ix), avant);
  for (let i = 0; i < 8; i++) g.suivre(o.x + 900, o.z); assert.equal(g.vrais, 0); assert.deepEqual(Array.from(ix), avant);
  lot.visible = false; for (let i = 0; i < 40; i++) g.suivre(o.x, o.z); assert.equal(g.vrais, 0, "lieu caché"); g.retirer(lot); assert.equal(g.groupe.children.length, 0);
});
test("ombres : les vitres portent la leur, l'ombre d'une voiture est pleine (joueur, circulation, garées)", () => {
  const creux = (r: THREE.Object3D) => { let n = 0; r.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material === VERRE && !(m.castShadow && m.customDepthMaterial)) n++; }); return n; };
  assert.equal(creux(vraiModele(ficheGaree("swift")).racine), 0); assert.equal(creux(new ModeleUsager(0, 0).racine), 0);
  for (const id of ["pastille", "gti7", "facteur"]) { const m = new ModeleVoiture(new Voiture(voitureParId(id))); assert.equal(creux(m.racine), 0, id); }
});
test("ombres : soleil haut, l'ombre des camions, bus, fourgons et camping-cars est pleine", () => {
  TYPES.forEach((t, i) => { if (t.fiche || t.deux) return; const a = trouOmbre(new ModeleUsager(i, 0).racine); assert.ok(a < 0.06, `${t.nom} : ${a.toFixed(2)} m² de jour dans l'ombre`); });
  for (const id of ["citybus", "carscolaire", "pastille"]) assert.ok(trouOmbre(new ModeleVoiture(new Voiture(voitureParId(id))).racine) < 0.06, id);
});

test("ombres : le plancher reste plein à l'ombre, même vitres et panneaux perdus", () => {
  const plein = (racine: import("three").Object3D, larg: number, long: number, z0: number, nom: string) => { for (const [e, u] of [[0.05, 0.05], [1.2, 0.3], [-0.9, -0.9]]) { const a = trouOmbre(racine, e, u, 0.06, { larg: larg * 0.8, long: long * 0.875, y: 0.3, z0 }); assert.ok(a < 0.03, `${nom} : ${a.toFixed(2)} m² de jour`); } };
  TYPES.forEach((t, i) => { if (!t.deux && !t.lourd) plein(new ModeleUsager(i, 0).racine, t.l, t.L, 0, t.nom); });
  for (const id of ["gti7", "brise", "gt3rs"]) {
    const v = new Voiture(voitureParId(id)), m = new ModeleVoiture(v); v.y = v.fiche.cgHauteur; m.suivre(v, false, false);
    const sol = m.racine.getObjectByName("plancher d'ombre")!; m.racine.traverse((o) => { if ((o as import("three").Mesh).isMesh && o !== sol) o.visible = false; }); // le pire : plus une tôle
    plein(m.racine, v.gabarit.demiLargeur * 2, v.gabarit.demiLongueur * 2, sol.parent!.position.z, id);
  }
});
