/** Second fil des quartiers (`filQuartiers.ts`) : refait la carte une fois, puis calcule les secteurs demandés. */
import { emballer } from "../usine.ts";
import type { DemandeQuartier, ReponseQuartier } from "./filQuartiers.ts";
import { calculateur } from "./calculQuartiers.ts";

const ici = self as unknown as { onmessage: (e: MessageEvent<DemandeQuartier>) => void; postMessage: (m: ReponseQuartier, t?: Transferable[]) => void };
let calculer: ReturnType<typeof calculateur> | null = null;
ici.onmessage = (e) => {
  if ("monde" in e.data) { calculer = calculateur(e.data.monde); ici.postMessage({ pret: true }); return; }
  let colis: unknown = null; const tampons = new Set<ArrayBuffer>(), { n, x0, z0 } = e.data;
  try { colis = emballer(calculer!(x0, z0), tampons); } catch (err) { console.warn("quartier calculé sur place :", err); tampons.clear(); }
  ici.postMessage({ n, colis }, [...tampons]);
};
