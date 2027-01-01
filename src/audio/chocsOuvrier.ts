// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Second fil des bruits de choc (`reserveChocs.ts`). */
import { fabriquerBruit } from "./reserveChocs.ts";

const ici = self as unknown as { onmessage: (e: MessageEvent<{ sr: number; cle: string }>) => void; postMessage: (m: unknown, t: Transferable[]) => void };
ici.onmessage = (e) => { const { sr, cle } = e.data, paires = fabriquerBruit(sr, cle); ici.postMessage({ cle, paires }, paires.flat().map((x) => x.buffer)); };
