// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Range à l'avance, pour les îles fournies, les sites de recharge (src/carte/bornesPosees.ts), les plages de glissières (src/carte/railsPoses.ts), la place
 * des décors d'arrêts de taxi (src/carte/fondsPoses.ts), puis le tracé
 * des chemins de terre et les champs (src/carte/cheminsPoses.ts, champsPoses.ts), dans un second processus qui relit les premiers.
 * Chemins, champs et essais de la campagne se tirent sur l'île sans les départementales ajoutées (`plaisir: false`) : rien d'ancien ne change de place.
 * À relancer dès que la génération d'une île change (tests/lieux.test.ts le signale) : node outils/poserFonds.ts
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { chercherFonds, resumer } from "../src/fondLieux.ts";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { CHAMPS_POSES } from "../src/carte/champsPoses.ts";
import { CHEMINS_POSES } from "../src/carte/cheminsPoses.ts";
import { RAILS_POSES } from "../src/carte/railsPoses.ts";
import { VERDICTS_POSES } from "../src/carte/verdictsPoses.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";

if (process.argv[2] === "chemins") {
  const lignes: string[] = [], champs: string[] = [], essais: string[] = [];
  for (const m of MONDES_PRETS) {
    delete CHEMINS_POSES[m.id]; delete CHAMPS_POSES[m.id]; delete VERDICTS_POSES[m.id]; const d = genererMonde(m.graine, m.id, m.nom, { plaisir: false }), C = campagneDe(avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d))!;
    lignes.push(`  ${m.id}: [\n${C.habitations.reseau.trouves.map((p) => `    ${JSON.stringify(p)},`).join("\n")}\n  ],`);
    const V = C.verdicts.poses; essais.push(`  ${m.id}: { empreinte: "${V.empreinte}", nombre: ${V.nombre}, suite: "${V.suite}", ordre: ${JSON.stringify(V.ordre)} },`);
    const { empreinte, semis } = C.champs.poses; champs.push(`  ${m.id}: { empreinte: "${empreinte}", semis: [\n${semis.map((p) => `    ${JSON.stringify(p.map((v) => Math.round(v * 1e4) / 1e4))},`).join("\n")}\n  ] },`);
  }
  writeFileSync(new URL("../src/carte/verdictsPoses.ts", import.meta.url), `/** Écrit par outils/poserFonds.ts, ne pas modifier à la main : essais de la campagne acceptés ou refusés, pour les îles fournies. */
import type { VerdictsPoses } from "../verdicts.ts";

export const VERDICTS_POSES: Record<string, VerdictsPoses> = {
${essais.join("\n")}
};
`);
  writeFileSync(new URL("../src/carte/champsPoses.ts", import.meta.url), `/** Écrit par outils/poserFonds.ts, ne pas modifier à la main : parcelles cultivées des îles fournies. */
import type { ChampsPoses } from "../champs.ts";

export const CHAMPS_POSES: Record<string, ChampsPoses> = {
${champs.join("\n")}
};
`);
  writeFileSync(new URL("../src/carte/cheminsPoses.ts", import.meta.url), `/** Écrit par outils/poserFonds.ts, ne pas modifier à la main : tracé des chemins de terre des îles fournies. */
import type { Trouve } from "../chemins.ts";

export const CHEMINS_POSES: Record<string, readonly (Trouve | null)[]> = {
${lignes.join("\n")}
};
`);
  process.exit(0);
}

// Sites de recharge : la campagne est d'abord tirée sans eux, puis ils se posent à l'écart de tout ce qu'elle contient.
import type { PoseBorne } from "../src/carte/bornes.ts";
import { BORNES_POSEES } from "../src/carte/bornesPosees.ts";
const sites: string[] = [];
for (const m of MONDES_PRETS) {
  const chemins = CHEMINS_POSES[m.id], champs = CHAMPS_POSES[m.id], essais = VERDICTS_POSES[m.id]; delete VERDICTS_POSES[m.id]; delete CHEMINS_POSES[m.id]; delete CHAMPS_POSES[m.id];
  const nu = genererMonde(m.graine, m.id, m.nom, { bornes: false, plaisir: false }), C = campagneDe(avecCampagne(avecFonds(avecFourgons(construireCarteMonde(nu), nu), nu), nu))!, poses: PoseBorne[] = [];
  const eviter = [...C.habitations.maisons, ...C.fermes, ...C.enclos].map((q) => ({ x: q.x, z: q.z, r: q.r + 14 }));
  genererMonde(m.graine, m.id, m.nom, { bornes: { eviter, poses }, plaisir: false }); BORNES_POSEES[m.id] = poses; CHEMINS_POSES[m.id] = chemins; CHAMPS_POSES[m.id] = champs; VERDICTS_POSES[m.id] = essais;
  sites.push(`  ${m.id}: [\n${poses.map((p) => `    ${JSON.stringify(p)},`).join("\n")}\n  ],`);
}
writeFileSync(new URL("../src/carte/bornesPosees.ts", import.meta.url), `/** Écrit par outils/poserFonds.ts, ne pas modifier à la main : sites de recharge des îles fournies. */
import type { PoseBorne } from "./bornes.ts";

export const BORNES_POSEES: Record<string, readonly PoseBorne[]> = {
${sites.join("\n")}
};
`);
const lignes: string[] = [], rails: string[] = [];
for (const m of MONDES_PRETS) {
  delete RAILS_POSES[m.id]; const d = genererMonde(m.graine, m.id, m.nom), carte = construireCarteMonde(d), poses = resumer(chercherFonds(carte, d), d), R = carte.decor!.railsPoses!;
  rails.push(`  ${m.id}: { empreinte: "${R.empreinte}", plages: {\n${Object.entries(R.plages).map(([id, p]) => `    ${JSON.stringify(id)}: ${JSON.stringify(p)},`).join("\n")}\n  } },`);
  lignes.push(`  ${m.id}: [\n${poses.map((p) => `    ${JSON.stringify(p)},`).join("\n")}\n  ],`);
}
writeFileSync(new URL("../src/carte/railsPoses.ts", import.meta.url), `/** Écrit par outils/poserFonds.ts, ne pas modifier à la main : plages de glissières des îles fournies. */
import type { RailsPoses } from "./mondeProcedural.ts";

export const RAILS_POSES: Record<string, RailsPoses> = {
${rails.join("\n")}
};
`);
writeFileSync(new URL("../src/carte/fondsPoses.ts", import.meta.url), `/** Écrit par outils/poserFonds.ts, ne pas modifier à la main : place des décors d'arrêts de taxi des îles fournies. */
import type { Pose } from "../fondLieux.ts";

export const FONDS_POSES: Record<string, readonly Pose[]> = {
${lignes.join("\n")}
};
`);

const suite = spawnSync(process.execPath, [new URL(import.meta.url).pathname, "chemins"], { stdio: "inherit" }).status ?? 1;
// Fichiers réécrits : la mention de licence revient en tête.
if (!suite) spawnSync(process.execPath, [new URL("./entetes.ts", import.meta.url).pathname, "--ecrire"], { stdio: "inherit" });
process.exit(suite);
