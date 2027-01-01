// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Barème de carrosserie de tout le parc : ce que coûtent un petit choc, un gros choc avant et l'heure d'atelier. node outils/pieces.ts [id,id] */
import { appliquerImpactDegats, creerDegats } from "../src/degats.ts";
import { airbagsPour, declencher } from "../src/airbags.ts";
import { electroniqueDe } from "../src/physique/equipements.ts";
import { MOTOS } from "../src/motos.ts";
import { tauxHoraire } from "../src/pieces.ts";
import { baremePour, factureReparation, prixVehicule } from "../src/valeur.ts";
import { VOITURES } from "../src/voitures.ts";

/** Facture d'un choc avant décalé à `kmh` contre un mur. */
export function factureChoc(f: Parameters<typeof baremePour>[0], kmh: number) {
  const d = creerDegats(); appliquerImpactDegats(d, 0.35, -2, kmh / 3.6, !("carrosserie" in f.visuel));
  if ("carrosserie" in f.visuel) d.airbags = declencher(airbagsPour(f, electroniqueDe("voiture", f.id).annee), 0, kmh / 3.6, 0, 1); return factureReparation(d, baremePour(f));
}
if (import.meta.main) {
  const veut = process.argv[2]?.split(",");
  for (const f of [...VOITURES, ...MOTOS]) if (!veut || veut.includes(f.id)) {
    console.log(f.id.padEnd(18), `neuf ${String(prixVehicule(f)).padStart(7)} €  heure ${Math.round(tauxHoraire(baremePour(f)))} €  ` + [12, 25, 40, 55].map((v) => { const x = factureChoc(f, v); return `${v} km/h ${x.total}${x.epave ? " épave" : ""}`; }).join("  "));
    if (veut) for (const l of factureChoc(f, 40).lignes) console.log("   ", l.nom.padEnd(28), `pièce ${l.piece}  main-d'œuvre ${l.main}`);
  }
}
