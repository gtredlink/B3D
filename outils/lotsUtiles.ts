// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Quels tests relancer pour ce qui a changé depuis la dernière version publiée ? node outils/lotsUtiles.ts commit > lots : les lignes utiles de `tests/lots.txt`.
// Un test est gardé si le fichier changé se trouve parmi tout ce qu'il importe, de proche en proche, ou s'il est cité par le test ou un outil qu'il emploie. Au moindre doute (dépendances, réglages de la compilation, moyens de test, commit inconnu), toute la suite.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, normalize } from "node:path";
import { pathToFileURL } from "node:url";

/** Un changement ici peut tout toucher. */
const PARTOUT = /^(package(-lock)?\.json|tsconfig.*\.json|vite\.config\.ts|\.github\/.*|outils\/lots(Ci\.sh|Utiles\.ts)|outils\/dejaVert\.sh|tests\/graine\.ts|\.npmrc|\.nvmrc)$/;
/** Contrôles de quelques secondes, lancés à chaque fois : mentions légales, README, menus, langues, style, sauvegardes, adresses appelées, licences. */
export const TOUJOURS = ["entetes", "readme", "menu", "langues", "aide", "style", "sauvegardes", "csp", "licences"].map((n) => `tests/${n}.test.ts`);
const lire = (f: string) => (existsSync(f) ? readFileSync(f, "utf8") : "");
const lu = new Map<string, { suite: string[]; cite: Set<string>; dossiers: string[] }>();
/** Ce qu'un fichier importe ; pour un test ou un outil, aussi les noms qu'il cite (lus ou lancés) et les dossiers qu'il parcourt ou dont il fabrique les noms (« ../src/physique/${nom}.ts »). */
function regarder(f: string) {
  let r = lu.get(f); if (r) return r; const t = lire(f), code = !f.startsWith("src/");
  const suite = [...t.matchAll(/(?:from|import|import\(|new URL\()\s*["'](\.[^"'\n]+)["']/g)].map((m) => normalize(join(dirname(f), m[1]))).filter((x) => /\.(ts|cjs|mjs|json)$/.test(x) && existsSync(x));
  r = { suite, cite: new Set(code ? [...t.matchAll(/[\w.-]+/g)].map((m) => m[0]) : []), dossiers: code ? [...t.matchAll(/["'`](?:\.\.?\/)*((?:src|public|tests|outils|bureau|apercu)(?:\/[\w-]+)*)\/?(?:["'`]|\$\{|\/[\w-]*\$\{)/g)].map((m) => m[1] + "/") : [] }; lu.set(f, r); return r;
}
/** Le test `f` voit-il l'un des fichiers changés ? */
export function concerne(f: string, changes: readonly string[]): boolean {
  const vus = new Set<string>(), file = [f], outils = (x: string) => x.startsWith("outils/") || x.startsWith("tests/") || x.startsWith("bureau/");
  while (file.length) {
    const x = file.pop()!; if (vus.has(x)) continue; vus.add(x); if (changes.includes(x)) return true; const r = regarder(x);
    if (changes.some((c) => r.dossiers.some((d) => c.startsWith(d)))) return true;
    // Cité par son nom, ou par celui de son dossier quand le nom est fabriqué (« cartes », « miniatures »).
    for (const c of changes) if (r.cite.has(basename(c)) || (!c.startsWith("src/") && !c.startsWith("tests/") && !c.startsWith("outils/") && dirname(c) !== "." && r.cite.has(basename(dirname(c))))) return true;
    file.push(...r.suite); for (const n of r.cite) for (const d of ["outils/", "tests/", "bureau/"]) if (/\.(ts|cjs|mjs)$/.test(n) && outils(d + n) && existsSync(d + n) && !/\.test\.ts$/.test(n)) file.push(d + n);
  }
  return false;
}
/** Lots à lancer ; `avant` : ancienne liste, une ligne nouvelle tourne toujours. `null` : toute la suite. */
export function lotsUtiles(lots: readonly string[], changes: readonly string[], avant: readonly string[] = lots): string[] | null {
  if (!changes.length || changes.some((c) => PARTOUT.test(c))) return null;
  const memo = new Map<string, boolean>(), vieux = new Set(avant);
  return lots.filter((l) => { const f = l.split("|")[0]; if (!vieux.has(l) || TOUJOURS.includes(f)) return true; if (!memo.has(f)) memo.set(f, concerne(f, changes.filter((c) => c !== "tests/lots.txt"))); return memo.get(f); });
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const lignes = (t: string) => t.split("\n").filter(Boolean), lots = lignes(lire("tests/lots.txt")); let l: string[] | null = null;
  try { const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] }), b = process.argv[2]; l = lotsUtiles(lots, lignes(git("diff", "--name-only", "--no-renames", b, "HEAD")), lignes(git("show", `${b}:tests/lots.txt`))); } catch { /* commit inconnu : toute la suite */ }
  console.error(l ? `${l.length} lots sur ${lots.length}` : `toute la suite : ${lots.length} lots`); console.log((l ?? lots).join("\n"));
}
