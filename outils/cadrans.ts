// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Postes de conduite, voiture par voiture, mesurés sur les triangles réels vus depuis l'œil du conducteur :
 *  - deux cadrans ronds qui se recouvrent, sauf combiné imbriqué déclaré (`imbrique` dans interieurs.ts), alors franchement étagé ;
 *  - cadran caché par la casquette, la planche ou un écran, ou mangé par la jante du volant ;
 *  - deux faces confondues de teintes différentes, qui scintilleraient ;
 *  - jour entre la planche et le pied du pare-brise (on y verrait la route sous le capot).
 * node outils/cadrans.ts [id,id]
 */
import * as THREE from "three";
import { VOITURES, type FicheVoiture } from "../src/voitures.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { ModeleVoiture } from "../src/modeleVoiture.ts";
import { interieurDe } from "../src/interieurs.ts";
import type { Disque } from "../src/autoHabitacle.ts";

/** Part visible exigée : sans le volant, puis avec (jante et branches en cachent toujours un peu). */
const VU = { principal: 0.95, petit: 0.8, volant: 0.6 };
/** Jeu minimal entre deux cerclages, recul minimal entre deux cadrans imbriqués, écart de deux faces parallèles (m). */
const JEU = 0.0002, ETAGE = 0.004, CONFONDUES = 0.00015;

type Tri = Float64Array;
/** Triangles d'un maillage dans le repère de la caisse (9 nombres), avec leur teinte. */
function triangles(g: THREE.BufferGeometry, m: THREE.Matrix4): { t: Tri; c: number }[] {
  const p = g.getAttribute("position"), k = g.getAttribute("color"), ix = g.index, n = ix ? ix.count : p.count, v = new THREE.Vector3(), out: { t: Tri; c: number }[] = [];
  for (let i = 0; i + 2 < n; i += 3) {
    const t = new Float64Array(9); let c = 0;
    for (let s = 0; s < 3; s++) { const j = ix ? ix.getX(i + s) : i + s; v.fromBufferAttribute(p, j).applyMatrix4(m); t.set([v.x, v.y, v.z], s * 3); if (!s && k) c = (Math.round(k.getX(j) * 255) << 16) | (Math.round(k.getY(j) * 255) << 8) | Math.round(k.getZ(j) * 255); }
    out.push({ t, c });
  }
  return out;
}
/** Première distance (en part de `d`) où le rayon o + s·d rencontre le triangle, sinon Infinity. */
function coupe(t: Tri, o: number[], d: number[]): number {
  const e1x = t[3] - t[0], e1y = t[4] - t[1], e1z = t[5] - t[2], e2x = t[6] - t[0], e2y = t[7] - t[1], e2z = t[8] - t[2];
  const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
  // Seules les faces tournées vers l'œil se dessinent.
  if (det < 1e-14) return Infinity;
  const tx = o[0] - t[0], ty = o[1] - t[1], tz = o[2] - t[2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) return Infinity;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) return Infinity;
  const s = (e2x * qx + e2y * qy + e2z * qz) / det; return s > 0 ? s : Infinity;
}
const premier = (ts: { t: Tri }[], o: number[], v: number[]) => { const d = [v[0] - o[0], v[1] - o[1], v[2] - o[2]]; let s = Infinity; for (const { t } of ts) s = Math.min(s, coupe(t, o, d)); return s; };

/** Aire commune de deux triangles projetés sur le plan le plus proche du leur. */
function aireCommune(a: Tri, b: Tri, u: number, v: number): number {
  let poly = [0, 3, 6].map((k) => [a[k + u], a[k + v]]);
  const q = [0, 3, 6].map((k) => [b[k + u], b[k + v]]), sens = Math.sign((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]));
  for (let i = 0; i < 3 && poly.length; i++) {
    const [p, r] = [q[i], q[(i + 1) % 3]], f = (x: number[]) => sens * ((r[0] - p[0]) * (x[1] - p[1]) - (r[1] - p[1]) * (x[0] - p[0])), s: number[][] = [];
    poly.forEach((x, k) => { const y = poly[(k + 1) % poly.length], fx = f(x), fy = f(y); if (fx >= 0) s.push(x); if (fx * fy < 0) { const w = fx / (fx - fy); s.push([x[0] + (y[0] - x[0]) * w, x[1] + (y[1] - x[1]) * w]); } });
    poly = s;
  }
  return Math.abs(poly.reduce((s, x, k) => { const y = poly[(k + 1) % poly.length]; return s + x[0] * y[1] - x[1] * y[0]; }, 0)) / 2;
}

export function fautesPoste(f: FicheVoiture): string[] {
  const m = new ModeleVoiture(new Voiture(f)) as any, fautes: string[] = [];
  let caisse: any = null; m.racine.updateMatrixWorld(true); m.racine.traverse((q: any) => { if (q.userData.oeil) caisse = q; });
  const inv = caisse.matrixWorld.clone().invert(), fixe = m.interieur[0] as THREE.Mesh, versCaisse = inv.clone().multiply(fixe.matrixWorld), oeil = caisse.userData.oeil as number[];
  const disques = (caisse.userData.disques as Disque[]).map((d) => { const p = new THREE.Vector3(d.x, d.y, d.z).applyMatrix4(versCaisse); return { ...d, x: p.x, y: p.y, z: p.z }; });
  const it = f.secours ? null : interieurDe({ id: f.id, carrosserie: f.visuel.carrosserie }, { electrique: Boolean(f.electrique), meplat: false }, f.visuel.couleur);
  const nom = (d: Disque) => `cadran ${d.principal ? "principal" : "secondaire"} à x=${d.x.toFixed(3)}`;

  disques.forEach((a, i) => disques.slice(i + 1).forEach((b) => {
    const jeu = Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
    if (jeu >= JEU || Math.abs(a.z - b.z) > 0.12) return;
    if (!it?.imbrique) fautes.push(`${nom(a)} et ${nom(b)} se recouvrent de ${(-jeu * 1000).toFixed(1)} mm`);
    else if (Math.abs(a.z - b.z) < ETAGE) fautes.push(`${nom(a)} et ${nom(b)} imbriqués dans le même plan`);
  }));

  const tous = triangles(fixe.geometry, versCaisse), avant = tous.filter(({ t }) => Math.min(t[2], t[5], t[8]) < oeil[2] - 0.05 && Math.max(t[1], t[4], t[7]) > oeil[1] - 0.6);
  const vol: { t: Tri }[] = []; m.volant.traverse((q: any) => { if (q.isMesh) vol.push(...triangles(q.geometry, inv.clone().multiply(q.matrixWorld))); });
  for (const d of disques) {
    // Dans un combiné imbriqué, un cadran du second rang passe exprès derrière son voisin : les points recouverts ne comptent pas.
    const devant = it?.imbrique ? disques.filter((e) => e.z > d.z + 0.002) : [];
    const pts: number[][] = [[d.x, d.y, d.z]]; for (const k of [0.45, 0.86]) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; pts.push([d.x + Math.cos(a) * d.r * k, d.y + Math.sin(a) * d.r * k, d.z]); }
    const utiles = pts.filter((p) => !devant.some((e) => Math.hypot(p[0] - e.x, p[1] - e.y) < e.r + 0.006));
    // 12 mm devant le cadran : ses propres graduations et son cerclage ne le cachent pas.
    const libre = (ts: { t: Tri }[]) => utiles.filter((p) => { const l = Math.hypot(p[0] - oeil[0], p[1] - oeil[1], p[2] - oeil[2]); return premier(ts, oeil, p) > 1 - 0.012 / l; }).length / utiles.length;
    const nu = libre(avant), avec = nu < 1 ? 0 : libre(vol);
    if (nu < (d.principal ? VU.principal : VU.petit)) fautes.push(`${nom(d)} caché par la planche (${Math.round(nu * 100)} % visible)`);
    else if (nu === 1 && d.principal && avec < VU.volant) fautes.push(`${nom(d)} mangé par le volant (${Math.round(avec * 100)} % visible)`);
  }

  // Faces confondues de teintes différentes, rangées par plan.
  const plans = new Map<string, { t: Tri; c: number; n: number[]; d: number }[]>();
  let confondues = 0, ou = "";
  for (const { t, c } of avant) {
    const a = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], b = [t[6] - t[0], t[7] - t[1], t[8] - t[2]], n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-6) continue;
    for (let i = 0; i < 3; i++) n[i] /= l; const d = n[0] * t[0] + n[1] * t[1] + n[2] * t[2];
    // De dos par rapport à l'œil : jamais dessinée.
    if (n[0] * oeil[0] + n[1] * oeil[1] + n[2] * oeil[2] < d) continue;
    const base = n.map((v) => Math.round(v * 200)).join(","), rang = Math.round(d / 0.0005), moi = { t, c, n, d };
    for (const k of [rang - 1, rang, rang + 1]) for (const e of plans.get(`${base}:${k}`) ?? []) {
      if (e.c === c || Math.abs(e.d - d) > CONFONDUES) continue;
      const axe = Math.abs(n[2]) > 0.6 ? 2 : Math.abs(n[1]) > 0.6 ? 1 : 0, s = aireCommune(e.t, t, (axe + 1) % 3, (axe + 2) % 3) * 1e6;
      // Cachées par une autre pièce : sans effet.
      if (s > 4) { const g = [0, 1, 2].map((i) => (t[i] + t[i + 3] + t[i + 6]) / 3), v = Math.hypot(g[0] - oeil[0], g[1] - oeil[1], g[2] - oeil[2]); if (premier(avant, oeil, g) > 1 - 0.001 / v) { confondues += s; ou ||= `x=${g[0].toFixed(3)} y=${g[1].toFixed(3)} z=${g[2].toFixed(3)} teintes ${e.c.toString(16)}/${c.toString(16)}`; } }
    }
    const cle = `${base}:${rang}`; (plans.get(cle) ?? plans.set(cle, []).get(cle)!).push(moi);
  }
  if (confondues > 12) fautes.push(`faces confondues sur ${confondues.toFixed(0)} mm² (${ou})`);

  // Jour sous le pare-brise : deux centimètres sous le pied du vitrage, le regard doit buter sur la planche, pas passer sous le capot.
  // Le poste de piste, validé en image, laisse là une bande noire opaque : l'envers du capot, sans jour.
  const pied = it?.poste === "piste" ? undefined : caisse.userData.piedPareBrise as number[][] | undefined, jours = (pied ?? []).filter(([x, y, z]) => premier(avant, oeil, [x, y - 0.02, z]) > 1.02);
  if (jours.length) fautes.push(`jour entre la planche et le pare-brise à x=${jours.map((p) => p[0].toFixed(2)).join(" ")}`);
  return fautes;
}

if (process.argv[1]?.endsWith("cadrans.ts")) {
  const ids = process.argv[2]?.split(","); let n = 0, vues = 0;
  for (const f of VOITURES) { if (ids && !ids.includes(f.id)) continue; vues++; const r = fautesPoste(f); if (r.length) { n++; console.log(`${f.id} : ${r.join(" ; ")}`); } }
  console.log(`${n} voiture(s) fautive(s) sur ${vues}.`);
}
