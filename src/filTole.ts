// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Accès au second fil de la tôle : un choc ne fige plus l'image pendant que la carrosserie se calcule. */
import type { DemandeTole, ReponseTole } from "./toleOuvrier.ts";
import { type RoueOmbre, tracerVolume, type Volume } from "./volumeOmbre.ts";

/** Sans réponse au bout de ce temps (fil tué par un téléphone à court de mémoire), on calcule sur place, ms. */
const PATIENCE = 2500;
let fil: Worker | null = null, garde: ReturnType<typeof setTimeout> | undefined, suivant = 0;
const attendus = new Map<number, (r: ReponseTole | null) => void>();
/** Ouvre le second fil ; s'il ne démarre pas ou tombe, la tôle se calcule sur place comme avant. */
export function ouvrirFilTole() {
  if (fil || typeof Worker === "undefined") return;
  try {
    fil = new Worker(new URL("./toleOuvrier.ts", import.meta.url), { type: "module" });
    fil.onmessage = (e: MessageEvent<ReponseTole>) => { clearTimeout(garde); const r = attendus.get(e.data.id); attendus.delete(e.data.id); if (attendus.size) garde = setTimeout(fermer, PATIENCE); r?.(e.data); };
    fil.onerror = fil.onmessageerror = fermer;
  } catch { fil = null; }
}
function fermer() { clearTimeout(garde); fil?.terminate(); fil = null; const l = [...attendus.values()]; attendus.clear(); for (const r of l) r(null); }
export const filOuvert = () => fil !== null;
export const nouvelId = () => ++suivant;
export function envoyerTole(d: DemandeTole, repondre?: (r: ReponseTole | null) => void) {
  if (!fil) { repondre?.(null); return; }
  if (repondre) { attendus.set(d.id, repondre); clearTimeout(garde); garde = setTimeout(fermer, PATIENCE); }
  fil.postMessage(d, d.quoi === "volume" ? [d.sommets.buffer as ArrayBuffer] : []);
}
/** Volume d'ombre d'une caisse pliée (`volumeOmbre.ts`) ; `sommets` part dans le second fil. */
export function demanderVolume(sommets: Float32Array, roues: readonly RoueOmbre[] | undefined, rendre: (v: Volume) => void) {
  if (!fil) { rendre(tracerVolume(sommets, roues, true)); return; }
  envoyerTole({ quoi: "volume", id: nouvelId(), sommets, roues }, (r) => rendre(r?.volume ?? { pos: new Float32Array(0), dehors: 0 }));
}
