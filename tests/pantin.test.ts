// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Obstacle } from "../src/chocs.ts";
import { Pantin, POINTS, type Boite, type Depart } from "../src/physique/pantin.ts";

const DEPART: Depart = { x: 0, y: 0, z: 0, cap: 0, roulis: 0, tangage: 0, vx: 0, vy: 0, vz: -20, choc: 18 };
const milieu = (obstacles: Obstacle[] = [], boites: Boite[] = []) => ({ sol: () => 0, autour: () => obstacles, boites });
const longueur = (p: Pantin, a: string, b: string) => {
  const i = POINTS.indexOf(a as never) * 3, j = POINTS.indexOf(b as never) * 3;
  return Math.hypot(p.pos[i] - p.pos[j], p.pos[i + 1] - p.pos[j + 1], p.pos[i + 2] - p.pos[j + 2]);
};
function rouler(p: Pantin, m: ReturnType<typeof milieu>, duree: number, voir?: () => void) {
  for (let t = 0; t < duree; t += 1 / 60) { p.avancer(1 / 60, m); voir?.(); }
}

test("motard éjecté : il poursuit sa trajectoire, retombe, glisse et s'arrête à une distance plausible", () => {
  const p = new Pantin();
  let haut = 0;
  p.lancer(DEPART);
  rouler(p, milieu(), 8, () => { haut = Math.max(haut, p.centre().y); for (const x of p.pos) assert.ok(Number.isFinite(x)); });
  const c = p.centre();
  // Vol puis glissade à 72 km/h : v²/(2·0,6·g) donne 34 m, plus quelques mètres de vol.
  assert.ok(-c.z > 18 && -c.z < 55, `distance ${(-c.z).toFixed(1)} m`);
  assert.ok(Math.abs(c.x) < 4, `écart latéral ${c.x.toFixed(1)} m`);
  assert.ok(haut > 1.2 && haut < 3.2, `hauteur ${haut.toFixed(2)} m`);
  assert.ok(p.repos, `encore à ${p.vitesse().toFixed(2)} m/s`);
  assert.ok(c.y < 0.45, `corps au sol : ${c.y.toFixed(2)} m`);
});

test("motard éjecté : plus vite, il va plus loin ; les membres gardent leur longueur", () => {
  const loin = [8, 16, 30].map((v) => {
    const p = new Pantin();
    p.lancer({ ...DEPART, vz: -v, choc: v });
    const cuisse = longueur(p, "hancheG", "genouG"), buste = longueur(p, "epauleG", "hancheG");
    rouler(p, milieu(), 10, () => {
      assert.ok(Math.abs(longueur(p, "hancheG", "genouG") / cuisse - 1) < 0.3, "cuisse étirée");
      assert.ok(Math.abs(longueur(p, "epauleG", "hancheG") / buste - 1) < 0.3, "buste étiré");
    });
    return -p.centre().z;
  });
  assert.ok(loin[0] < loin[1] && loin[1] < loin[2], loin.map((x) => x.toFixed(1)).join(" < "));
});

test("motard éjecté : un mur l'arrête, une voiture basse se survole ou s'encaisse sans traversée", () => {
  const p = new Pantin();
  p.lancer({ ...DEPART, vz: -25 });
  rouler(p, milieu([{ forme: "boite", x: 0, z: -12, cap: 0, dl: 10, dL: 1, nom: "un bâtiment" }]), 6);
  assert.ok(p.centre().z > -11.2, `mur traversé : ${p.centre().z.toFixed(1)}`);

  p.lancer({ ...DEPART, vz: -15 });
  rouler(p, milieu([], [{ x: 0, z: -3.4, cap: 0, dl: 0.9, dL: 2.3, h: 1.4, vx: 0, vz: 0 }]), 6, () => {
    const c = p.centre();
    assert.ok(!(Math.abs(c.x) < 0.7 && Math.abs(c.z + 3.4) < 2.1 && c.y < 1.1), "corps dans la voiture");
  });
});

test("motard éjecté : résultat proche à 30 et 144 images par seconde", () => {
  const [a, b] = [30, 144].map((ips) => {
    const p = new Pantin(); p.lancer(DEPART);
    for (let t = 0; t < 8; t += 1 / ips) p.avancer(1 / ips, milieu());
    return -p.centre().z;
  });
  assert.ok(Math.abs(a - b) < 3, `${a.toFixed(1)} m contre ${b.toFixed(1)} m`);
});
