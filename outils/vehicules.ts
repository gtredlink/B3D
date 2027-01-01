// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Contrôle rapide des véhicules, en texte : `npm run vehicule -- criquet mx` ou `npm run vehicule` pour tout le parc (seules les anomalies sont écrites).
 * Marche à suivre complète : README, « Dessiner ou modifier un véhicule ».
 */
import { controler, typeDe } from "../src/autoGabarits.ts";
import { coter, tracer } from "../src/autoStyles.ts";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { ModeleVoiture } from "../src/modeleVoiture.ts";
import { MOTOS } from "../src/motos.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES } from "../src/voitures.ts";
import { anomaliesBanquette } from "./banquettes.ts";
import { flottants } from "./coherence.ts";
import { anomaliesFiche } from "./fiches.ts";
import type * as THREE from "three";

const ids = process.argv.slice(2), tout = !ids.length;
const triangles = (r: THREE.Object3D) => { let n = 0; r.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) n += (g.index ? g.index.count : g.getAttribute("position").count) / 3; }); return Math.round(n); };
const cm = (x: number) => Math.round(x * 100);
let fautes = 0, vus = 0;
const rendre = (id: string, nom: string, resume: string, anomalies: string[]) => {
  vus++; if (anomalies.length) fautes++;
  if (!tout || anomalies.length) console.log(`${anomalies.length ? "✖" : "✔"} ${id} — ${nom} · ${resume}${anomalies.map((a) => `\n    ${a}`).join("")}`);
};
const isoles = (r: THREE.Object3D) => flottants(r).map((f) => `pièce isolée de ${cm(f.taille)} cm en x ${cm(f.x)}, hauteur ${cm(f.y)}, z ${cm(f.z)} cm`);
for (const f of VOITURES) {
  if (!tout && !ids.includes(f.id)) continue;
  const m = { id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique };
  const t = tracer(m), c = coter(m, t), v = new Voiture(f); v.y = f.cgHauteur;
  const mo = new ModeleVoiture(v); mo.suivre(v, false, false);
  rendre(f.id, f.nom, `${typeDe(m)} ${m.L}×${m.l}×${m.h} emp ${m.emp} · porte-à-faux ${(c.zEssAv - c.zAv).toFixed(2)}/${(c.zAr - c.zEssAr).toFixed(2)} · essieu-baie ${(c.zBaie - c.zEssAv).toFixed(2)} · ${triangles(mo.racine)} tri`, [...anomaliesFiche(f), ...controler(m, t, c, (f.passagers ?? 3) + 1), ...anomaliesBanquette(f), ...isoles(mo.racine)]);
}
for (const f of MOTOS) {
  if (!tout && !ids.includes(f.id)) continue;
  const mo = new ModeleMoto(f);
  rendre(f.id, f.nom, `${f.visuel.style} emp ${f.empattement} · ${triangles(mo.racine)} tri`, [...anomaliesFiche(f), ...isoles(mo.racine)]);
}
console.log(`${vus} véhicule(s), ${fautes} à reprendre`);
process.exitCode = fautes ? 1 : 0;
