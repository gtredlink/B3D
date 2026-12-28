/** Quelques personnes debout à la terrasse de l'entrée du circuit : elles regardent la piste, discutent, consultent leur téléphone. */
import { TERRASSE, type AireTouriste } from "./carte/touriste.ts";
import { humeur } from "./flanerie.ts";
import { tirerTenue, type Pieton } from "./pietons.ts";

export function spectateursTouriste(a: AireTouriste, nb = 10): Pieton[] {
  let g = 41; const h = () => (g = (g * 16807) % 2147483647) / 2147483647, t = TERRASSE;
  return Array.from({ length: nb }, (_, i): Pieton => {
    // Par deux le long de la jardinière, face à la piste ou l'un vers l'autre.
    const paire = i >> 1, second = i % 2, bavard = paire % 2 === 0, s = t.s0 + 1.1 + (paire % 3) * 2.4 + second * 0.95, d = t.d0 + 1.2 + Math.floor(paire / 3) * 7.6 + h() * 0.4, [x, z] = a.en(s, d), piste = a.cap(s) - Math.PI / 2;
    return { ...humeur(h), actif: true, t: 0, s: i * 1.7, lat: 0, voie: 0, sens: second ? 1 : -1, allure: 0, vit: 0, x, y: a.hauteurEn(s, d) + 0.02, z, cap: bavard ? a.cap(s) + (second ? Math.PI : 0) : piste + (h() - 0.5) * 0.5, phase: 0, pose: bavard ? "discute" : i % 5 === 3 ? "telephone" : "marche", fuite: 0, tenue: tirerTenue(h, { age: "adulte" }), k: i, numero: i, evite: 0, veille: 0, droit: 1 };
  });
}
