// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Lit un relevé de conduite : contexte, événements, et le détail autour de chacun. node outils/telemetrie.ts fichier.json[.gz] [seconde] [± secondes] */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";

export interface Releve { debut: string; appareil: Record<string, unknown>; colonnes: string[]; evenements: { t: number; quoi: string; detail?: unknown }[]; lignes: (number | null)[][] }
export function lireReleve(o: Uint8Array): Releve { const r = JSON.parse((o[0] === 0x1f && o[1] === 0x8b ? gunzipSync(o, { maxOutputLength: 200e6 }) : Buffer.from(o)).toString("utf8")); if (r?.b3d !== "telemetrie" || !Array.isArray(r.lignes)) throw new Error("pas un relevé de conduite"); return r; }
const VUES = ["t", "u", "stick", "volant", "roues", "gaz", "freinAv", "glisseAr", "travers", "accLat", "usageAv", "usageAr", "tempAr", "mu", "tours", "rapport", "abs", "tc", "esp"];
export function autour(r: Releve, t: number, marge = 1.5, pas = 5): string {
  const c = VUES.map((k) => r.colonnes.indexOf(k)), l = r.lignes.filter((x) => Math.abs((x[0] ?? 0) - t) <= marge).filter((_, i) => i % pas === 0);
  return [VUES, ...l.map((x) => c.map((k, i) => (k < 0 || x[k] === null ? "-" : VUES[i] === "u" ? `${(x[k]! * 3.6).toFixed(0)}` : x[k]!.toFixed(Math.abs(x[k]!) >= 20 ? 0 : 2))))].map((x) => x.map((y) => String(y).padStart(8)).join("")).join("\n");
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const r = lireReleve(readFileSync(process.argv[2])), t = process.argv[3];
  console.log(`${r.debut} ${JSON.stringify(r.appareil)} ${r.lignes.length} lignes, ${((r.lignes.at(-1)?.[0] ?? 0) / 60).toFixed(1)} min`);
  if (t) console.log(autour(r, Number(t), Number(process.argv[4] ?? 1.5), 2));
  else for (const e of r.evenements) { console.log(`\n${e.t.toFixed(1)} s  ${e.quoi} ${e.detail === undefined ? "" : JSON.stringify(e.detail)}`); if (["glisse", "marque", "tête-à-queue", "chute"].includes(e.quoi)) console.log(autour(r, e.t)); }
}
