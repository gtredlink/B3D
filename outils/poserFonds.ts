/**
 * Range à l'avance, pour les îles fournies, les plages de glissières (src/carte/railsPoses.ts), la place
 * des décors d'arrêts de taxi (src/carte/fondsPoses.ts), puis le tracé
 * des chemins de terre et les champs (src/carte/cheminsPoses.ts, champsPoses.ts), dans un second processus qui relit les premiers.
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
import { avecFonds } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";

if (process.argv[2] === "chemins") {
  const lignes: string[] = [], champs: string[] = [];
  for (const m of MONDES_PRETS) {
    delete CHEMINS_POSES[m.id]; delete CHAMPS_POSES[m.id]; const d = genererMonde(m.graine, m.id, m.nom), C = campagneDe(avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d))!;
    lignes.push(`  ${m.id}: [\n${C.habitations.reseau.trouves.map((p) => `    ${JSON.stringify(p)},`).join("\n")}\n  ],`);
    const { empreinte, semis } = C.champs.poses; champs.push(`  ${m.id}: { empreinte: "${empreinte}", semis: [\n${semis.map((p) => `    ${JSON.stringify(p.map((v) => Math.round(v * 1e4) / 1e4))},`).join("\n")}\n  ] },`);
  }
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

process.exit(spawnSync(process.execPath, [new URL(import.meta.url).pathname, "chemins"], { stdio: "inherit" }).status ?? 1);
