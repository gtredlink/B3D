/** Accès au second fil de la tôle : un choc ne fige plus l'image pendant que la carrosserie se calcule. */
import type { DemandeTole, ReponseTole } from "./toleOuvrier.ts";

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
  fil.postMessage(d);
}
