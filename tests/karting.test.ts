// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { avecFonds, fondsDe, KARTING, localDe, PLANS, tracerKarting } from "../src/fondLieux.ts";
import { DecorFonds, Karts } from "../src/modeleFonds.ts";
import { Gares } from "../src/modeleGares.ts";

const p = MONDES_PRETS[0], d = genererMonde(p.graine, p.id, p.nom), carte = avecFonds(construireCarteMonde(d), d), f = fondsDe(carte).find((q) => q.l.genre === "stade")!, plan = PLANS.stade!;
const { pts, tour } = tracerKarting(1), dedans = (u: number, w: number, m = 0) => u > 22.9 + m && u < 44.1 - m && w > -20.2 + m && w < 20.2 - m;

test("tribune de l'autodrome : entre la route et le karting, gradins tournés vers la piste", () => {
  assert.ok(f?.plan, "le terrain n'a plus sa place"); const t = plan.boites.find(([, n]) => n === "la tribune")![0];
  assert.ok(pts.every((q) => q.u > t[1] + 2), "la piste passe derrière les gradins");
  // Les gradins montent vers la route : la première face rencontrée en regardant depuis la piste est la plus basse
  const D = new DecorFonds(carte, new Gares(carte)); D.suivre(f.cx, f.cz, 0); D.groupe.updateMatrixWorld(true);
  const haut = (u: number) => { const q = { x: 0, z: 0 }; { const s = Math.sin(f.l.cap), c = Math.cos(f.l.cap), x = f.x0 + u, z = f.z0 + f.m * -9; for (const [sx, sz] of [[c, s]]) { q.x = f.l.x + x * sx - z * sz; q.z = f.l.z + x * sz + z * sx; } } const l = localDe(f.l, q.x, q.z); assert.ok(Math.hypot(l.x - f.x0 - u, l.z - f.z0 - f.m * -9) < 1e-6);
    // Rayon tiré de sous le toit
    const y = carte.hauteurSol(q.x, q.z), r = new THREE.Raycaster(new THREE.Vector3(q.x, y + 8.2, q.z), new THREE.Vector3(0, -1, 0)); return r.intersectObject(D.groupe, true)[0].point.y - y; };
  const H = [20, 18.8, 17.7, 16.5].map(haut); for (let i = 1; i < H.length; i++) assert.ok(H[i] > H[i - 1] + 0.3, `gradins : ${H.map((h) => h.toFixed(2))}`);
});

test("karting : circuit fermé, sans croisement ni virage trop serré, tout entier dans une enceinte solide", () => {
  const n = pts.length; assert.ok(n > 100 && tour > 12 && tour < 40);
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % n]; assert.ok(Math.hypot(b.u - a.u, b.w - a.w) < 1.1 && b.du * a.du + b.dw * a.dw > 0.8, `cassure en ${i}`); assert.ok(Math.abs(a.k) < 1 / (KARTING.largeur / 2), `corde repliée, virage trop serré en ${i}`); assert.ok(dedans(a.u, a.w, KARTING.largeur / 2 + 0.3), `piste dans les boudins en ${i}`);
    for (let j = i + 10; j < n; j++) if (n - j + i >= 10) assert.ok(Math.hypot(a.u - pts[j].u, a.w - pts[j].w) > KARTING.largeur + 0.6, `${i} et ${j} se touchent`);
  });
  // Tout le tour de l'enceinte arrête un véhicule
  const murs = plan.boites.filter(([, nom]) => nom === "la barrière du karting").map(([r]) => r); assert.equal(murs.length, 4);
  for (let a = 0; a < 720; a++) { const c = Math.cos((a * Math.PI) / 360), s = Math.sin((a * Math.PI) / 360); let bute = false; for (let r = 0; r < 34; r += 0.2) { const u = 33.5 + r * c, w = r * s; bute ||= murs.some((m) => u >= m[0] && u <= m[1] && w >= m[2] && w <= m[3]); } assert.ok(bute, `trou dans l'enceinte à ${a / 2} degrés`); }
});

test("karts : toujours sur la piste, posés au sol, tournés vers leur route, sans se toucher, à l'arrêt quand on est loin", () => {
  const k = new Karts(f, carte), M = new THREE.Matrix4(), avant: THREE.Vector3[] = [];
  for (let t = 0; t < tour * 2; t += 0.1) {
    k.suivre(f.cx, f.cz, t); const ici: THREE.Vector3[] = [];
    for (let i = 0; i < Karts.NB; i++) {
      k.maille.getMatrixAt(i, M); const q = new THREE.Vector3().setFromMatrixPosition(M), l = localDe(f.l, q.x, q.z), u = l.x - f.x0, w = f.m * (l.z - f.z0), e = Math.min(...pts.map((a) => Math.hypot(a.u - u, a.w - w)));
      assert.ok(e < KARTING.largeur / 2 - 0.6, `kart ${i} hors piste à ${t.toFixed(1)} s (${e.toFixed(2)} m)`); assert.ok(Math.abs(q.y - carte.hauteurSol(q.x, q.z)) < 0.15);
      if (avant[i]) { const v = q.clone().sub(avant[i]), nez = new THREE.Vector3(0, 0, -1).transformDirection(M); assert.ok(v.length() > 0.15 && v.length() < 1.7, `kart ${i} : ${(v.length() * 10).toFixed(1)} m/s`); assert.ok(v.normalize().dot(nez) > 0.8, `kart ${i} de travers à ${t.toFixed(1)} s : ${v.dot(nez).toFixed(2)} ${v.toArray().map((x) => x.toFixed(2))} ${nez.toArray().map((x) => x.toFixed(2))}`); }
      ici.push(q); avant[i] = q;
    }
    for (let i = 0; i < ici.length; i++) for (let j = 0; j < i; j++) assert.ok(ici[i].distanceTo(ici[j]) > 2.1, `karts ${i} et ${j} l'un dans l'autre à ${t.toFixed(1)} s`);
  }
  const v = k.maille.instanceMatrix.version; k.suivre(f.cx + 400, f.cz, 3); assert.equal(k.groupe.visible, false); assert.equal(k.maille.instanceMatrix.version, v);
  assert.ok(k.maille.geometry.getAttribute("position").count / 3 < 450);
});
