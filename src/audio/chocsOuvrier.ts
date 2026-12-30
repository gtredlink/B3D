/** Second fil des bruits de choc (`reserveChocs.ts`). */
import { fabriquerBruit } from "./reserveChocs.ts";

const ici = self as unknown as { onmessage: (e: MessageEvent<{ sr: number; cle: string }>) => void; postMessage: (m: unknown, t: Transferable[]) => void };
ici.onmessage = (e) => { const { sr, cle } = e.data, paires = fabriquerBruit(sr, cle); ici.postMessage({ cle, paires }, paires.flat().map((x) => x.buffer)); };
