// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Vue du conducteur, voiture par voiture : de combien de degrés voit-on sous l'horizon avant de buter sur la planche ou le capot, et au-dessus avant le pavillon ?
 *   node outils/visibilite.ts [id…]
 */
import * as THREE from "three";
import { ModeleVoiture } from "../src/modeleVoiture.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { type FicheVoiture, VOITURES } from "../src/voitures.ts";

export interface Visibilite { bas: number; haut: number; route: number; oeil: number; obstacle: string }
/** Angles (degrés) dégagés droit devant les yeux, et distance (m) du premier morceau de route visible devant l'œil. */
export function visibilite(f: FicheVoiture): Visibilite {
  const v = new Voiture(f); v.y = f.cgHauteur; const m = new ModeleVoiture(v); m.suivre(v, false, true); m.racine.updateMatrixWorld(true);
  let caisse: THREE.Object3D = m.racine; m.racine.traverse((o) => { if (o.userData.oeil) caisse = o; });
  const œ = new THREE.Vector3(...(caisse.userData.oeil as [number, number, number])).applyMatrix4(caisse.matrixWorld), pleins: THREE.Mesh[] = [];
  caisse.traverseVisible((o) => { if (o instanceof THREE.Mesh && !(o.material as THREE.Material).transparent) { (o.material as THREE.Material).side = THREE.DoubleSide; pleins.push(o); } });
  const r = new THREE.Raycaster(); r.near = 0.12; r.far = 6; let obstacle = "";
  const libre = (deg: number) => { const a = (deg * Math.PI) / 180; r.set(œ, new THREE.Vector3(0, Math.sin(a), -Math.cos(a))); const t = r.intersectObjects(pleins, false)[0]; if (t) obstacle = `${t.distance.toFixed(2)} m`; return !t; };
  let haut = 0, bas = 0; while (haut < 30 && libre(haut + 0.5)) haut += 0.5; while (bas < 30 && libre(-bas - 0.5)) bas += 0.5;
  if (!libre(0)) bas = haut = 0;
  return { bas, haut, route: bas ? œ.y / Math.tan((bas * Math.PI) / 180) : Infinity, oeil: œ.y, obstacle };
}
if (process.argv[1]?.endsWith("visibilite.ts")) {
  const ids = process.argv.slice(2);
  for (const f of VOITURES.filter((q) => !ids.length || ids.includes(q.id))) { const q = visibilite(f); console.log(f.id.padEnd(16), `sous l'horizon ${q.bas.toFixed(1).padStart(4)}°  au-dessus ${q.haut.toFixed(1).padStart(4)}°  route dès ${q.route.toFixed(1)} m  œil ${q.oeil.toFixed(2)} m  bute à ${q.obstacle}`); }
}
