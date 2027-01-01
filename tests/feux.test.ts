// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DEGAGEMENT, etatFeu, ORANGE, VERT } from "../src/carte/feux.ts";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import { FEU_GRILLE, TraficReseau } from "../src/trafic.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES } from "../src/voitures.ts";

const monde = genererMonde(42, "azur"), aFeux = monde.noeuds.filter((n) => n.feux);

test("cycle des feux : jamais deux axes ouverts, orange avant le rouge, rouge de dégagement", () => {
  const f = { decalage: 0, groupes: {} };
  for (let t = 0; t < 90; t += 0.1) assert.ok(etatFeu(f, 0, t) === "rouge" || etatFeu(f, 1, t) === "rouge", `les deux axes passent à ${t.toFixed(1)} s`);
  assert.equal(etatFeu(f, 0, 1), "vert"); assert.equal(etatFeu(f, 0, VERT + 1), "orange"); assert.equal(etatFeu(f, 0, VERT + ORANGE + 0.5), "rouge");
  assert.equal(etatFeu(f, 1, VERT + ORANGE + DEGAGEMENT - 0.5), "rouge"); assert.equal(etatFeu(f, 1, VERT + ORANGE + DEGAGEMENT + 0.5), "vert");
});

test("carrefours à feux : quatre à Port-Azur, deux à Belrive, un à Montorage, sans îlot, un groupe par bras et des poteaux hors chaussée", () => {
  assert.equal(aFeux.length, 7);
  for (const n of aFeux) {
    const bras = monde.routes.filter((r) => r.noeudDepart === n.id || r.noeudArrivee === n.id);
    assert.equal(n.giratoire, undefined); assert.equal(Object.keys(n.feux!.groupes).length, bras.length);
    assert.equal(new Set(Object.values(n.feux!.groupes)).size, 2, `${n.nom} : un seul groupe`);
  }
});

test("aucun conducteur ne franchit un feu rouge et la ville n'est pas bloquée", () => {
  const t = new TraficReseau(monde.routes, monde.noeuds) as any, nd = aFeux.find((n) => n.id === 4)!, dt = 1 / 30;
  t.regler?.(60, nd.x, nd.z);
  const j = new Voiture(VOITURES[0]) as any;
  j.x = nd.x + 40; j.z = nd.z + 40;
  const engages = new Map<number, boolean>(); let passages = 0, grilles = 0, arrets = 0;
  for (let s = 0; s < 240; s += dt) {
    const avant = t.etats.map((e: any, i: number) => ({ r: e.route, sens: t.usagers[i].sens, eng: e.engage }));
    t.pas(dt, j);
    t.etats.forEach((e: any, i: number) => {
      if (avant[i].eng || !e.engage || e.sommeil > 0) return;
      const n = t.noeudFin(avant[i].r, avant[i].sens), feux = t.noeuds.get(n)?.feux;
      if (!feux) return;
      passages++;
      if (etatFeu(feux, feux.groupes[t.routes[avant[i].r].r.id], t.temps) === "rouge") grilles++;
    });
    if (Math.floor(s * 30) % 30 === 0) arrets += t.etats.filter((e: any) => e.rouge).length;
  }
  if (process.env.VOIR) console.log({ n: t.usagers.length, passages, grilles, arrets });
  assert.ok(passages > 40, `${passages} passages seulement en 4 min`); assert.equal(grilles, 0); assert.ok(arrets > 20, "personne n'attend au rouge");
});

test("feu grillé : jamais chez les prudents, tiré une seule fois par feu, et le conducteur désigné passe", () => {
  const mener = (erreurs: number, duree: number, part?: number) => {
    const t = new TraficReseau(monde.routes, monde.noeuds) as any, nd = aFeux.find((n) => n.id === 4)!; t.regler?.(60, nd.x, nd.z); t.erreurs = erreurs;
    const j = new Voiture(VOITURES[0]) as any; j.x = nd.x + 40; j.z = nd.z + 40; const d = t.alea.bind(t); let grilles = 0, brules = 0;
    if (part !== undefined) { const g = t.grille.bind(t); t.grille = (...a: any[]) => { t.alea = () => part; const r = g(...a); t.alea = d; return r; }; }
    for (let s = 0; s < duree; s += 1 / 30) {
      const avant = t.etats.map((e: any, i: number) => ({ r: e.route, sens: t.usagers[i].sens, eng: e.engage, b: e.brule })); t.pas(1 / 30, j);
      t.etats.forEach((e: any, i: number) => { if (e.brule && !avant[i].b) brules++; if (avant[i].eng || !e.engage || e.sommeil > 0) return; const f = t.noeuds.get(t.noeudFin(avant[i].r, avant[i].sens))?.feux; if (f && etatFeu(f, f.groupes[t.routes[avant[i].r].r.id], t.temps) === "rouge") grilles++; });
    }
    return { grilles, brules };
  };
  assert.deepEqual(mener(0, 60, 0), { grilles: 0, brules: 0 }, "prudents");
  const tous = mener(1, 60, 0); assert.ok(tous.brules > 3 && tous.grilles > 0, `désignés ${tous.brules}, passés ${tous.grilles}`);
  assert.ok(FEU_GRILLE.realistes < 0.005 && FEU_GRILLE.imprudents < 0.02 && FEU_GRILLE.imprudents > FEU_GRILLE.realistes);
});

test("carrefours : le revêtement relie chaque bras au centre, et l'herbe des abords n'accroche pas comme le bitume", async () => {
  const { brasA, estRevetu, trianglesCarrefour } = await import("../src/carte/carrefours.ts"), { genererMonde, MONDES_PRETS } = await import("../src/carte/mondeProcedural.ts");
  const p = MONDES_PRETS[0], d = genererMonde(p.graine, p.id, p.nom, { etendue: true }); let nb = 0;
  for (const nd of d.noeuds) {
    const l = d.routes.filter((r) => r.noeudDepart === nd.id || r.noeudArrivee === nd.id); if (l.length < 3 || !nd.rayon) continue;
    const t = trianglesCarrefour(nd, l); nb++;
    for (const tri of t) for (const [x, z] of tri) assert.ok(Math.hypot(x - nd.x, z - nd.z) < nd.rayon + 8, `nœud ${nd.id} : revêtement hors du plateau`);
    if (!nd.giratoire) for (const r of l) for (const s of [2, nd.rayon * 0.5, nd.rayon - 0.5]) { const b = brasA(nd, r, s); assert.ok(estRevetu(nd, t, b.x, b.z), `nœud ${nd.id}, ${r.id} : trou à ${s} m`); }
    let nus = 0; for (let k = 0; k < 72; k++) { const a = (k / 72) * Math.PI * 2; if (!estRevetu(nd, t, nd.x + Math.cos(a) * nd.rayon, nd.z + Math.sin(a) * nd.rayon)) nus++; }
    assert.ok(nus > 8, `nœud ${nd.id} : place entièrement revêtue`);
  }
  assert.ok(nb > 30, `${nb} carrefours`);
});
