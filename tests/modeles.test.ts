import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { VOITURES } from "../src/voitures.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TYPES } from "../src/trafic.ts";
import { assembler, geometries } from "../src/autoCaisse.ts";
import { habitacle } from "../src/autoHabitacle.ts";

test("modèles : chaque voiture a une carrosserie complète, sans sommet invalide et dans son gabarit", async () => {
  const { ModeleVoiture } = await import("../src/modeleVoiture.ts");
  for (const f of VOITURES) {
    const m = new ModeleVoiture(new Voiture(f));
    let triangles = 0;
    m.racine.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g) return;
      const p = g.getAttribute("position"), n = g.getAttribute("normal");
      triangles += p.count / 3;
      for (const t of [p, n]) if (t) for (const x of t.array as Float32Array) assert.ok(Number.isFinite(x), `${f.id} : sommet invalide`);
    });
    assert.ok(triangles < 60_000, `${f.id} : ${triangles} triangles`);
    const caisse = m.corpsMesh.geometry;
    caisse.computeBoundingBox();
    const t = caisse.boundingBox!.getSize(new THREE.Vector3());
    assert.ok(Math.abs(t.z - f.longueur) < 0.15, `${f.id} : longueur ${t.z.toFixed(2)} pour ${f.longueur}`);
    assert.ok(t.x > f.largeur * 0.98 && t.x < f.largeur + 0.5, `${f.id} : largeur ${t.x.toFixed(2)} pour ${f.largeur}`);
  }
});

test("trafic : les 14 types d'usagers se construisent proprement avec clignotants et déformation", async () => {
  const { ModeleUsager } = await import("../src/modeleVoiture.ts");
  TYPES.forEach((g, type) => {
    const u = new ModeleUsager(type, type % 12);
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

test("habitacle & feux : zéro traversée de coque et optiques visibles sur les 57 voitures", () => {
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
  for (const f of VOITURES) {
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
    assert.ok(fe.areaZ >= 0.032, `${f.id} : feux arrière trop petits (${fe.areaZ.toFixed(4)} m²)`);
    assert.ok(projZ(g.clignos[0], 0).tris > 0 && projZ(g.clignos[1], 0).tris > 0, `${f.id} : clignotant manquant`);
    if (ca.t.corps !== "cabriolet" && ca.t.corps !== "barquette" && g.verre) {
      const vp = g.verre.getAttribute("position"), vn = g.verre.getAttribute("normal");
      const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), vab = new THREE.Vector3(), vac = new THREE.Vector3(), vcr = new THREE.Vector3();
      let yMin = Infinity, yMax = -Infinity, areaX = 0;
      for (let i = 0; i < vp.count; i += 3) {
        if (Math.abs(vn.getX(i)) <= 0.5) continue;
        va.fromBufferAttribute(vp, i); vb.fromBufferAttribute(vp, i + 1); vc.fromBufferAttribute(vp, i + 2);
        vab.subVectors(vb, va); vac.subVectors(vc, va); vcr.crossVectors(vab, vac);
        areaX += Math.abs(vcr.x) * 0.5;
        yMin = Math.min(yMin, va.y, vb.y, vc.y);
        yMax = Math.max(yMax, va.y, vb.y, vc.y);
      }
      const sideH = yMax - yMin, sideArea = areaX * 0.5;
      assert.ok(sideH >= 0.20, `${f.id} : vitre latérale trop basse (${(sideH * 100).toFixed(1)} cm)`);
      assert.ok(sideArea >= 0.14, `${f.id} : vitre latérale trop petite (${sideArea.toFixed(3)} m²)`);
    }
    // Compteurs visibles dans l'ouverture supérieure du volant (pas masqués par la jante ni le moyeu).
    const [ex, ey, ez] = hab.oeil, cad = hab.cadrans[0], vol = hab.posVolant;
    const tVis = (vol.z - ez) / (cad.z - ez);
    const yRayTop = ey + (cad.y + 0.055 - ey) * tVis, yRayBot = ey + (cad.y - 0.055 - ey) * tVis;
    assert.ok(yRayTop <= vol.y + 0.150, `${f.id} : haut des cadrans masqué par le volant (${((yRayTop - vol.y) * 100).toFixed(1)} cm > 15.0)`);
    assert.ok(yRayBot >= vol.y + 0.038, `${f.id} : bas des cadrans masqué par le moyeu (${((yRayBot - vol.y) * 100).toFixed(1)} cm < 3.8)`);
  }
});
