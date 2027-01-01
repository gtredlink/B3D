// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Range `tests/lots.txt` du plus long au plus court d'après les durées mesurées par la dernière suite verte : node outils/repartirLots.ts [id de la suite]. */
import { readFileSync, writeFileSync } from "node:fs";
const API = "https://api.github.com/repos/gtredlink/B3D", lire = async (u: string) => { const r = await fetch(u.startsWith("http") ? u : API + u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json() as Promise<any>; };
const id = process.argv[2] ?? (await lire("/actions/workflows/suite.yml/runs?status=success&per_page=1")).workflow_runs[0].id, durees = new Map<string, number>();
for (const j of (await lire(`/actions/runs/${id}/jobs?per_page=100`)).jobs) for (const a of await lire(`${j.check_run_url}/annotations?per_page=50`)) if (a.title === "durees") for (const l of String(a.message).split("~")) { const m = /^(\d+) (.+)$/.exec(l); if (m) durees.set(m[2], Number(m[1])); }
if (!durees.size) throw new Error("aucune durée relevée");
// Un lot sans mesure est nouveau : compté comme moyen.
const f = new URL("../tests/lots.txt", import.meta.url), lots = readFileSync(f, "utf8").split("\n").filter(Boolean), moyenne = [...durees.values()].reduce((s, x) => s + x, 0) / durees.size, d = (l: string) => durees.get(l) ?? moyenne;
writeFileSync(f, lots.sort((a, b) => d(b) - d(a)).join("\n") + "\n");
console.log(`${durees.size} durées sur ${lots.length} lots ; ${Math.round([...durees.values()].reduce((s, x) => s + x, 0))} s en tout, le plus long : ${d(lots[0])} s, ${lots[0]}`);
