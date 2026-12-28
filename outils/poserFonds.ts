/**
 * Range à l'avance la place des décors d'arrêts de taxi des îles fournies : src/carte/fondsPoses.ts.
 * À relancer dès que la génération d'une île change (tests/lieux.test.ts le signale) : node outils/poserFonds.ts
 */
import { writeFileSync } from "node:fs";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { chercherFonds, resumer } from "../src/fondLieux.ts";

const lignes: string[] = [];
for (const m of MONDES_PRETS) {
  const d = genererMonde(m.graine, m.id, m.nom), poses = resumer(chercherFonds(construireCarteMonde(d), d), d);
  lignes.push(`  ${m.id}: [\n${poses.map((p) => `    ${JSON.stringify(p)},`).join("\n")}\n  ],`);
}
writeFileSync(new URL("../src/carte/fondsPoses.ts", import.meta.url), `/** Écrit par outils/poserFonds.ts, ne pas modifier à la main : place des décors d'arrêts de taxi des îles fournies. */
import type { Pose } from "../fondLieux.ts";

export const FONDS_POSES: Record<string, readonly Pose[]> = {
${lignes.join("\n")}
};
`);
