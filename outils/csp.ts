/** Politique de contenu du jeu publié : ajoutée à la page par le build seulement (vite.config.ts), le serveur de développement en a besoin de plus. */

import { RELAIS } from "../src/multi/liaison.ts";

/** Services que la page appelle. Une nouvelle adresse (« wss: » comprise) s'ajoute ici : tests/csp.test.ts refuse celles que le code appellerait sans figurer. */
export const APPELS = [
  "https://data.geopf.fr",
  "https://overpass-api.de",
  "https://nominatim.openstreetmap.org",
  "https://s3.amazonaws.com",
  // Rencontre des joueurs (`src/multi/liaison.ts`).
  ...RELAIS,
];
/** Services qui fournissent aussi des images affichées telles quelles. */
export const IMAGES = ["https://data.geopf.fr"];

export const politique = () => Object.entries({
  "default-src": ["'self'"],
  // blob: pour le module sonore (AudioWorklet), fabriqué par la page.
  "script-src": ["'self'", "blob:"],
  "worker-src": ["'self'", "blob:"],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "blob:", ...IMAGES],
  "media-src": ["'self'", "blob:", "data:"],
  "connect-src": ["'self'", ...APPELS],
  "object-src": ["'none'"],
  "base-uri": ["'none'"],
  "form-action": ["'none'"],
}).map(([k, v]) => `${k} ${v.join(" ")}`).join("; ");

/** Juste après l'encodage, donc avant tout ce que la page charge. */
export function poserPolitique(html: string): string {
  const repere = /<meta charset="[^"]*"\s*\/?>/i;
  if (!repere.test(html)) throw new Error("index.html sans <meta charset> : politique de contenu non posée");
  return html.replace(repere, (m) => `${m}\n    <meta http-equiv="Content-Security-Policy" content="${politique()}" />`);
}
