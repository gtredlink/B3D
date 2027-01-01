// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import { cloue, TraficReseau, TYPES } from "../src/trafic.ts";
import type { Vehicule } from "../src/physique/vehicule.ts";

const d = genererMonde(42, "azur", "A"), DT = 1 / 20;
/** Joueur garé tout près, circulation dense : personne ne disparaît hors de sa vue. Rend la plus longue attente en tête de file. */
function attendre(nom: string, T: number) {
  const nd = d.noeuds.find((n) => n.nom === nom)!, t = new TraficReseau(d.routes, d.noeuds) as any, j = { x: nd.x + 40, z: nd.z + 40, y: nd.y, cap: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1, inertie: 2200 }, genre: "voiture" } as unknown as Vehicule;
  t.erreurs = 1; t.regler(60, nd.x, nd.z); let pire = 0, passe = 0; const dedans = new Set<number>();
  for (let k = 0; k < T / DT; k++) {
    t.pas(DT, j, () => 0);
    t.usagers.forEach((o: any, i: number) => { const e = t.etats[i]; if (o.libre || e.sommeil > 0 || Math.hypot(o.x - nd.x, o.z - nd.z) > 70) return; if (e.engage) { if (!dedans.has(i)) { dedans.add(i); passe++; } } else dedans.delete(i); if (!e.rouge && e.attente > pire && !t.chercherDevant(i, o.d, 9, j)) pire = e.attente; });
  }
  return { pire, passe };
}
for (const nom of ["Phare des Salines", "Lac-Bleu", "Les Mulons"]) test(`carrefour chargé : quelqu'un prend les devants, personne n'attend sans fin (${nom})`, () => {
  const r = attendre(nom, 100); assert.ok(r.pire < 60, `${r.pire.toFixed(0)} s en tête de file`); assert.ok(r.passe > 12, `${r.passe} passages`);
});
test("accidenté : il se range s'il roule encore, il reste sur place s'il est trop abîmé", () => {
  assert.ok(cloue(8, -1) && !cloue(8, 1) && !cloue(3, -1) && cloue(14, 1));
  for (const immobile of [undefined, true]) {
    const t = new TraficReseau(d.routes, d.noeuds) as any, nd = [...t.noeuds.values()].find((n: any) => n.giratoire) as any; t.regler?.(20, nd.x, nd.z);
    const j = { x: nd.x + 300, z: nd.z, gabarit: { demiLongueur: 2 } }; const k = t.usagers.findIndex((o: any) => !TYPES[o.type].deux && !TYPES[o.type].velo), a = k ? 0 : 1, o = t.usagers[k], R = (nd.giratoire.rIlot + nd.giratoire.rExt) / 2;
    t.usagers.forEach((q: any, i: number) => { if (i !== k && i !== a) q.x += 5000; });
    Object.assign(o, { x: nd.x + R, z: nd.z, cap: 0, vx: 0, vz: 0, libre: 20, vol: undefined, immobile }); Object.assign(t.usagers[a], { x: nd.x + R, z: nd.z + 18, libre: 0 }); t.etats[a].attente = 10;
    for (let s = 0; s < 40; s += 1 / 30) t.rangerEpave(k, 1 / 30, j);
    const m = Math.hypot(o.x - nd.x - R, o.z - nd.z); assert.ok(immobile ? m === 0 : m > 2, `${immobile} ${m.toFixed(1)} m`);
  }
});
