// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Mention de licence et d'origine dans chaque fichier source, et rappel dans chaque classe : elle suit le code quand on n'en copie qu'un morceau.
 * node outils/entetes.ts : liste ce qui manque ; --ecrire : l'ajoute. À relancer après tout nouveau fichier (`tests/entetes.test.ts`).
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const ORIGINE = "https://github.com/gtredlink/B3D";
const LIGNES = [
  `B3D, a motorcycle and car driving game. Original source: ${ORIGINE}`,
  "SPDX-FileCopyrightText: 2026-2027 gtredlink",
  "SPDX-License-Identifier: GPL-3.0-only",
  "Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.",
];
export const RAPPEL = "// © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D";
/** Mention placée en tête du jeu compilé, où les commentaires des sources disparaissent. */
export const BANNIERE = `/*! @license GPL-3.0-only\n * ${[LIGNES[0], LIGNES[1], LIGNES[3]].join("\n * ")}\n */`;

const diese = new Set(["sh", "py", "yml", "yaml"]), barres = new Set(["ts", "mjs", "cjs"]);
const extension = (f: string) => f.slice(f.lastIndexOf(".") + 1);
export function entete(f: string): string {
  const e = extension(f), suite = (d: string) => LIGNES.map((l) => `${d} ${l}\n`).join("");
  return barres.has(e) ? suite("//") : diese.has(e) ? suite("#") : e === "css" ? `/*\n${LIGNES.map((l) => ` * ${l}\n`).join("")} */\n` : `<!--\n${LIGNES.map((l) => `  ${l}\n`).join("")}-->\n`;
}
/** Le texte avec sa mention ; une première ligne obligée (`#!`, doctype) reste la première. */
export function marquer(f: string, texte: string): string {
  let t = texte; const m = entete(f);
  if (!t.includes(m)) { const l = /^(#!|<!doctype)[^\n]*\n/i.exec(t)?.[0] ?? ""; t = l + m + t.slice(l.length); }
  // Corps de classe ouvert en fin de ligne seulement : jamais au milieu d'une ligne ni dans un texte.
  if (f.startsWith("src/") && extension(f) === "ts") t = t.replace(/^(export (?:abstract )?class [^\n]*\{)\n(?! *\/\/ © gtredlink)/gm, `$1\n  ${RAPPEL}\n`);
  return t;
}
export function fichiers(): string[] {
  const dans = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (["node_modules", "sortie", "dist", "app"].includes(e.name) ? [] : e.isDirectory() ? dans(join(d, e.name)) : [join(d, e.name)]));
  return ["index.html", "vite.config.ts", ...["src", "tests", "outils", "bureau", ".github"].flatMap(dans)].filter((f) => !f.includes(".tmp.") && /\.(ts|mjs|cjs|css|html|sh|py|ya?ml)$/.test(f));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let n = 0;
  for (const f of fichiers()) { const a = readFileSync(f, "utf8"), b = marquer(f, a); if (a === b) continue; n++; if (process.argv.includes("--ecrire")) writeFileSync(f, b); else console.log(f); }
  console.log(`${n} fichier(s) ${process.argv.includes("--ecrire") ? "complété(s)" : "sans mention complète"}`);
}
