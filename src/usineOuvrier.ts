/** Second fil de l'usine à carrosseries (`usine.ts`) : reçoit une commande, rend les géométries par transfert. */
import { type Commande, emballer, fabriquer } from "./usine.ts";

const ici = self as unknown as { onmessage: (e: MessageEvent<Commande>) => void; postMessage: (m: unknown, t?: Transferable[]) => void };
ici.onmessage = (e) => {
  let colis: unknown = null; const tampons = new Set<ArrayBuffer>();
  try { colis = emballer(fabriquer(e.data), tampons); } catch { tampons.clear(); }
  ici.postMessage({ colis }, [...tampons]);
};
