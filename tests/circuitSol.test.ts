// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Les trois circuits mesurés tout autour du tour : sol dessiné contre sol roulant, damiers, et pilotes qui restent sur la piste. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { mesurerCircuit, ouvrirCircuit, solCircuit } from "../outils/bancCircuit.ts";
import { pageFictive } from "../outils/solVisible.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficCircuit } from "../src/traficCircuit.ts";
import { voitureParId } from "../src/voitures.ts";

/** Défauts tolérés, à 4 m de pas (8 m dans l'Eifel) : restent des bouts de vibreur et une bande d'herbe peinte le long d'un parking. */
const SEUILS = { "reel-eifel": { pas: 8, enfonce: 8, flotte: 10, matiere: 80 }, "reel-vermandois": { pas: 4, enfonce: 5, flotte: 4, matiere: 25 }, "reel-tardenois": { pas: 4, enfonce: 3, flotte: 3, matiere: 30 }, "reel-vesle": { pas: 8, enfonce: 5, flotte: 5, matiere: 30 }, "reel-rouvraie": { pas: 8, enfonce: 5, flotte: 5, matiere: 30 }, "reel-genevriers": { pas: 4, enfonce: 5, flotte: 5, matiere: 30 } } as const;

for (const [id, s] of Object.entries(SEUILS)) {
  const { donnees, carte } = await ouvrirCircuit(id), c = donnees.reel!.circuit;
  test(`${id} : le sol dessiné est celui sous les roues, sans trou, glissière ni arbre sur la piste`, async () => {
    const def = await mesurerCircuit(donnees, carte, s.pas), n = (t: string) => def.filter((d) => d.type === t).length;
    assert.equal(n("trou") + n("rail") + n("arbre"), 0, JSON.stringify(def.filter((d) => d.type === "trou" || d.type === "rail" || d.type === "arbre").slice(0, 5)));
    for (const t of ["enfonce", "flotte", "matiere"] as const) assert.ok(n(t) <= s[t], `${t} : ${n(t)} mesures`);
    assert.equal(def.filter((d) => d.info === "roule dur, dessiné gravier").length, 0, "du gravier dessiné sur l'enrobé");
  });
  test(`${id} : damier au sol visible sur la pente, damier du portique d'aplomb`, async () => {
    const sol = await solCircuit(donnees, carte), i = donnees.reel!.trace.ligne, p = c.points[i], w = c.demi[i];
    for (const a of [0.3, 0.9]) for (let d = -w + 0.3; d < w; d += 0.7) { const x = p.x + p.tx * a - p.tz * d, z = p.z + p.tz * a + p.tx * d, h = carte.hauteurSol!(x, z), vu = sol(x, z, h + 0.6); assert.ok(vu && vu.y - h > 0.03, `damier enterré à ${d.toFixed(1)} m de l'axe (${(vu ? vu.y - h : -1).toFixed(3)} m)`); }
    if (donnees.reel!.trace.abords) return; // petits circuits : la ligne est peinte au sol, sans portique
    pageFictive(); const { DecorCircuit } = await import("../src/carte/renduCircuit.ts"), decor = new DecorCircuit(donnees, carte), hauts: number[] = []; decor.groupe.updateMatrixWorld(true);
    decor.groupe.traverse((o) => { const g = (o as THREE.Mesh).geometry, pos = g?.getAttribute("position"), col = g?.getAttribute("color"); if (!pos || !col) return; for (let k = 0; k < pos.count; k++) { const v = new THREE.Vector3().fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld), l = col.getX(k) + col.getY(k) + col.getZ(k); if (Math.hypot(v.x - p.x, v.z - p.z) < w + 1.5 && v.y > p.y + 5 && v.y < p.y + 8 && (l < 0.04 || l > 2.4)) hauts.push(v.y - p.y); } });
    assert.ok(hauts.length >= 16, "damier du portique absent"); assert.ok(Math.max(...hauts) - Math.min(...hauts) < 0.51, `damier penché : de ${Math.min(...hauts).toFixed(2)} à ${Math.max(...hauts).toFixed(2)} m`);
  });
  for (const erreurs of [0, 1]) test(`${id} : les pilotes restent sur la piste (conduite ${erreurs})`, () => {
    const q = carte.circuit!.points, t = new TraficCircuit({ points: q, mouille: () => false }), j = new Voiture(voitureParId("gti")), m = q.points[q.points.length >> 1]; t.erreurs = erreurs;
    j.x = m.x - m.tz * 60; j.z = m.z + m.tx * 60; t.regler(16, j.x, j.z);
    for (let k = 0; k < 15000; k++) {
      const a = q.points[t.etats[0].i]; j.x = a.x - a.tz * 40; j.z = a.z + a.tx * 40; t.pas(0.02, j);
      t.usagers.forEach((o, n) => { const e = t.etats[n]; if (!o.libre && !e.emporte && !e.hors && !e.dehors && // parti à la faute, puis en train de revenir
        e.faute !== "arret") assert.ok(Math.abs(o.d) - q.demi[e.i] < 2, `sorti de ${(Math.abs(o.d) - q.demi[e.i]).toFixed(1)} m à ${o.s.toFixed(0)} m`); });
    }
  });
}
