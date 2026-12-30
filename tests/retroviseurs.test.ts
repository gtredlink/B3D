/** Rétroviseurs : chaque glace renvoie l'arrière à l'œil, du bon côté ; tout véhicule qui en porte est reconnu ; rien en Fluide. `PART=i/n` : une part du parc. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { ModeleVoiture } from "../src/modeleVoiture.ts";
import { MOTOS } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { REGLAGE_RETRO, reglerGlace, Retroviseurs } from "../src/retroviseurs.ts";
import { VOITURES } from "../src/voitures.ts";

/** Aucune glace dessinée : camions et ambulance (coquilles seules), motos de tout-terrain. */
const SANS = new Set(["fpt", "ccf", "ambulance", "criquet", "gerboise"]);
const [i0, n0] = (process.env.PART ?? "0/12").split("/").map(Number), part = <T,>(l: readonly T[]) => l.filter((_, k) => k % n0 === i0);
test("rétroviseurs : aucun en Fluide, plus fins et plus lointains avec la qualité", () => {
  const { fluide, moyen, hd, ultra } = REGLAGE_RETRO; assert.equal(fluide, null);
  assert.ok(moyen!.large < hd!.large && hd!.large < ultra!.large && moyen!.portee < hd!.portee && hd!.portee < ultra!.portee && ultra!.cadence <= hd!.cadence);
});
test("glaces : la gauche montre la gauche, le dehors vers l'extérieur, l'image dans le bon sens", () => {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), oeil = V(-0.35, 1.2, 0);
  const g = reglerGlace(oeil, V(-0.95, 1, -0.6)), d = reglerGlace(oeil, V(0.95, 1, -0.6)), m = reglerGlace(oeil, V(0, 1.3, -0.5));
  assert.ok(g(V(-0.95, 1, -0.6))[0] > 0.52 && d(V(0.95, 1, -0.6))[0] < 0.48); assert.ok(Math.abs(m(V(0, 1.3, -0.5))[0] - 0.5) < 0.02);
  for (const [f, c] of [[g, V(-0.95, 1, -0.6)], [d, V(0.95, 1, -0.6)], [m, V(0, 1.3, -0.5)]] as const) { const a = f(c.clone().add(V(-0.05, 0, 0))), b = f(c.clone().add(V(0.05, 0, 0))), h = f(c.clone().add(V(0, 0.02, 0))); assert.ok(a[0] > b[0], "miroir : le bord gauche montre ce qui est à gauche"); assert.ok(h[1] > f(c)[1], "le haut montre le haut"); }
});
test("parc : les glaces des véhicules sont trouvées et montrent l'arrière", () => {
  const sans: string[] = [], hors: string[] = [], voir = (id: string, m: { racine: THREE.Object3D; repereCaisse: THREE.Object3D }) => {
    const r = new Retroviseurs(), o = m.repereCaisse.userData.oeil as number[]; r.poser(m.racine, m.repereCaisse, o); if (!r.glaces) { if (!SANS.has(id)) sans.push(id); return; }
    m.racine.traverse((x) => { if (!x.userData.glace) return; const g = (x as THREE.Mesh).geometry, uv = g.getAttribute("uv"); let n = 0; for (const k of g.index!.array) if (uv.getX(k) < 0 || uv.getX(k) > 1 || uv.getY(k) < 0 || uv.getY(k) > 1) n++; if (n > g.index!.count * 0.15) hors.push(`${id} ${((100 * n) / g.index!.count) | 0} %`); });
  };
  for (const f of part(VOITURES)) voir(f.id, new ModeleVoiture(new Voiture(f)));
  for (const f of part(MOTOS)) { const m = new ModeleMoto(f), v = new Moto(f); m.suivre(v, false, true); voir(f.id, m); }
  assert.deepEqual({ sans, hors }, { sans: [], hors: [] });
});
