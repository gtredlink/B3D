// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * « Explorer un lieu réel (bêta) » : recherche, carte, cache, chargement et attente. Ce module et ceux qu'il importe ne sont lus
 * qu'à l'ouverture du bloc au bac à sable : le démarrage du jeu n'y touche pas. Aucun HTML n'est bâti avec du texte reçu.
 */
import type { Carte } from "../types.ts";
import { CacheTuiles, magasinNavigateur, tailleConseillee } from "./cacheTuiles.ts";
import { origineDe, type Origine } from "./carteGlissante.ts";
import { carteSimple } from "./carteSimple.ts";
import { versDegres, versLambert } from "./projection.ts";
import { lireLieu, mondeLieu } from "../../multi/partie.ts";
import { ID_REGION } from "../region/types.ts";
import { CLE_REGISTRE, RegistreLieux, type PlaceRegion } from "./registreLieux.ts";
import { admis, chercherLieu, lecteur } from "./sourcesReelles.ts";
import { ZoneGlissante } from "./zoneGlissante.ts";

export const MENTION = "© contributeurs OpenStreetMap (ODbL) · IGN";
export const MENTION_RELIEF = "Relief approximatif : Terrain Tiles (Mapzen) · SRTM et 3DEP (U.S. Geological Survey) · données Copernicus financées par l'Union européenne (EU-DEM) · ETOPO1 (NOAA)";
export interface Vehicule { x: number; y: number; z: number; cap: number; vitesse: number; vx: number; vz: number; id: string }
export interface Hote {
  dire(texte: string, duree?: number): void;
  mouille(): boolean; bac(): boolean; vehicule(): Vehicule; carte(): Carte;
  /** Enregistre la position courante et rend caduc tout autre chargement. */
  /** `monde`, `nom` : où l'on va. Rend vrai quand l'hôte y emmène une partie : tous doivent alors partir du même repère. */
  preparer(sauver: boolean, monde: string, nom: string): boolean;
  installer(zone: ZoneGlissante, x: number, z: number, cap: number | null, nom: string): void;
  demiTour(): void;
  /** Chargement annulé ou impossible. */
  abandon?(): void;
}
export type Exploration = ReturnType<typeof creerExploration>;

const el = <K extends keyof HTMLElementTagNameMap>(nom: K, classe = "", texte = "") => { const e = document.createElement(nom); if (classe) e.className = classe; if (texte) e.textContent = texte; return e; };
const bouton = (t: string, agir: () => void) => { const b = el("button", "", t); b.type = "button"; b.onclick = agir; return b; };
const Mo = (o: number) => `${Math.round(o / 1e6)} Mo`;

export function creerExploration(hote: Hote) {
  const registre = new RegistreLieux(localStorage, `${CLE_REGISTRE}.bac`);
  let zone: ZoneGlissante | null = null, attendue: { z: ZoneGlissante; x: number; y: number; cap: number | null; nom: string; debut: number } | null = null, attente = 0, visite = "";
  let tailleMax = 100e6;
  const cache = typeof indexedDB === "undefined" ? null : new CacheTuiles(magasinNavigateur());
  const estimer = async () => { try { tailleMax = tailleConseillee((await navigator.storage.estimate()).quota, matchMedia("(pointer: coarse)").matches); } catch { /* navigateur ancien */ } };
  void estimer();

  // ----- Panneau de chargement et mention, par-dessus le jeu -----
  const panneau = el("div", "explo-charge"), titre = el("p"), jauge = el("progress"), mention = el("p", "explo-mention");
  jauge.max = 1; panneau.hidden = mention.hidden = true; panneau.setAttribute("role", "status");
  panneau.append(titre, jauge, bouton("Annuler", () => { annuler(); hote.dire("Chargement annulé", 2); hote.abandon?.(); }));
  document.body.append(panneau, mention);

  function annuler() { essai++; if (!attendue) return; attendue.z.arreter(); attendue.z.decor.dispose(); attendue = null; panneau.hidden = true; }
  function quitter() { annuler(); zone?.arreter(); zone = null; attente = 0; mention.hidden = true; }

  async function explorer(lat: number, lon: number, nom: string, cap: number | null = null, sauver = true, origine?: Origine) {
    if (!admis(lat, lon)) { hote.abandon?.(); return hote.dire("Ce lieu est hors de la zone couverte (Europe de l'Ouest)", 3); }
    const monde = mondeLieu(lat, lon); if (hote.preparer(sauver, monde, nom)) { ({ lat, lon } = lireLieu(monde)!); origine = undefined; } annuler();
    await estimer(); void navigator.storage?.persist?.().catch(() => {});
    const [e, n] = versLambert(lon, lat), o = origine ?? origineDe(e, n), z = new ZoneGlissante(nom, o, e - o.e, o.n - n, registre, () => hote.mouille(), undefined, tailleMax); z.bac = hote.bac();
    attendue = { z, x: e - o.e, y: o.n - n, cap, nom, debut: performance.now() }; panneau.hidden = false; titre.textContent = `Lecture de la carte : ${nom}`; jauge.value = 0;
  }

  /** Le circuit de l'Eifel et les routes autour : même zone glissante, tuiles livrées avec le jeu d'abord. */
  let essai = 0;
  /** `place` : où commencer, `null` pour le parking ; absent : là où l'on s'était arrêté. */
  async function explorerRegion(place?: PlaceRegion | null, sauver = true) {
    hote.preparer(sauver, ID_REGION, ""); annuler(); const n = ++essai; await estimer(); hote.dire("Lecture de la région…", 3);
    try {
      const { ouvrirRegion } = await import("../region/decorRegion.ts"), r = await ouvrirRegion("./cartes/eifel-region", "./cartes/eifel", registre, () => hote.mouille(), tailleMax, place); if (n !== essai) { r.zone.arreter(); r.zone.decor.dispose(); return; }
      r.zone.bac = hote.bac(); attendue = { z: r.zone, x: r.x, y: r.z, cap: r.cap, nom: r.zone.carte.nom, debut: performance.now() }; panneau.hidden = false; titre.textContent = r.zone.carte.nom; jauge.value = 0;
    } catch (e) { console.warn("Région indisponible :", e); hote.abandon?.(); hote.dire("Région indisponible : vérifiez la connexion", 4); }
  }
  /** La carte est-elle chargée à cet endroit du repère ? */
  const charge = (x: number, z: number) => zone !== null && !zone.carte.enAttente(x, z);
  /** Ouvre la carte ailleurs dans le même repère : à plusieurs, les coordonnées de tous restent communes, même loin du départ. */
  async function allerEn(x: number, z: number, cap: number, nom: string) { if (!zone) return; if (zone.greffe) return explorerRegion({ x, z, y: 1e4, cap }, false); const o = zone.carte.origine, [lon, lat] = versDegres(o.e + x, o.n - z); await explorer(lat, lon, nom, cap, false, o); }

  /** Durée moyenne d'une image, s : au-dessous de 20 ms l'appareil a de la marge. Un forfait économe ne télécharge rien d'avance. */
  let moyenne = 0.03; const economie = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  /** Une fois par image : avance le chargement. Rend vrai si la suite manque et que la simulation doit attendre. */
  function suivre(dt: number, duree: number): boolean {
    // Sur un appareil lent, une part de l'image plutôt que quelques millisecondes.
    const part = (min: number, f: number) => Math.min(120, Math.max(min, duree * 1000 * f));
    if (attendue) {
      const a = attendue; a.z.travailler(part(14, 0.6));
      if (a.z.prete) { attendue = null; panneau.hidden = true; const ancienne = zone; zone = null; hote.installer(a.z, a.x, a.y, a.cap, a.nom); ancienne?.arreter(); zone = a.z; }
      else if (a.z.panne && performance.now() - a.debut > 20_000 && a.z.avancement === 0) { annuler(); hote.abandon?.(); hote.dire("Lecture impossible : hors ligne ou serveurs occupés. Les lieux déjà vus restent jouables.", 6); }
      else { jauge.value = a.z.avancement; titre.textContent = `${a.nom} : ${a.z.panne ? "en attente du serveur" : a.z.etape || "lecture de la carte"} (${Math.round(a.z.avancement * 100)} %)`; }
    }
    if (!zone) return false;
    const v = hote.vehicule(); moyenne += (Math.min(duree, 0.1) - moyenne) * Math.min(1, dt); if (moyenne < 0.02) zone.calme = !economie; else if (moyenne > 0.026) zone.calme = false;
    zone.econome = economie; zone.suivre(v.x, v.z, v.vx, v.vz); const d = zone.devant(); zone.travailler(d === "bord" ? part(14, 0.6) : d === "annonce" ? part(8, 0.35) : zone.calme ? part(4, 0.2) : part(2, 0.09));
    mention.hidden = false; const livree = zone.greffe?.dedans(v.x, v.z), texte = livree ? zone.carte.mention : zone.approx ? `${MENTION} · relief approximatif (USGS, Copernicus)` : MENTION; if (mention.textContent !== texte) mention.textContent = texte; mention.classList.toggle("longue", livree === true);
    if (d === "ok") { attente = 0; return false; }
    if (d === "annonce") { if (zone.panne) hote.dire("Pas de connexion : la carte s'arrête un peu plus loin", 1); return false; }
    attente += dt; hote.dire(zone.panne ? "Pas de connexion : la suite de la carte manque" : "La suite de la carte arrive…", 1);
    if (zone.panne && attente > 3) { attente = 0; hote.demiTour(); return false; }
    return true;
  }

  const geo = (x: number, z: number) => { const o = zone!.carte.origine; return versDegres(o.e + x, o.n - z); };
  /** Position à reprendre, et visites des lieux de jeu. */
  function noter() {
    if (!zone) return; const v = hote.vehicule(), carte = hote.carte(), [lon, lat] = geo(v.x, v.z);
    if (zone.greffe) registre.noterRegion({ x: v.x, z: v.z, y: v.y, cap: v.cap }); else registre.noterPlace({ lat, lon, cap: v.cap, nom: carte.zoneEn(v.x, v.z).split(" – ")[0], vehicule: v.id });
    if (v.vitesse < 1) for (const l of [...carte.stations, ...carte.garages, ...carte.relais]) if (Math.hypot(l.x - v.x, l.z - v.z) < 9 && visite !== l.id) { visite = l.id; const [lo, la] = geo(l.x, l.z); registre.visiter(lo, la); }
  }

  // ----- Bloc du menu : construit une fois, seules la reprise et la taille du cache changent -----
  let bloc: HTMLElement | null = null; const reprise = el("div", "choix"), tailleCache = el("p", "info-discret");
  async function majCache() { if (cache) { cache.oublier(); tailleCache.textContent = `Cartes en mémoire : ${Mo(await cache.taille())} sur ${Mo(tailleMax)} au plus. Les plus anciennes partent d'abord.`; } }
  function construire() {
    const forme = el("form", "choix explo-forme"), champ = el("input"), lieux = el("div", "choix"), note = (t: string) => lieux.replaceChildren(el("p", "info-discret", t)), env = el("button", "", "Chercher");
    champ.type = "text"; champ.maxLength = 80; champ.autocomplete = "off"; champ.placeholder = "Lieu, ou latitude et longitude"; champ.setAttribute("aria-label", champ.placeholder); champ.enterKeyHint = "search"; env.type = "submit"; forme.append(champ, env); lieux.setAttribute("aria-live", "polite");
    const proposer = (nom: string, contexte: string, lat: number, lon: number) => { const b = bouton(nom, () => void explorer(lat, lon, nom)); if (contexte) b.append(el("small", "", ` ${contexte}`)); return b; };
    // La recherche ne part qu'à la validation : jamais pendant la frappe.
    let occupe = false;
    forme.onsubmit = (e) => { e.preventDefault(); const t = champ.value.trim(); if (occupe) return; if (t.length < 3) return void note("Écrivez un nom de lieu, ou une latitude et une longitude."); occupe = true; note("Recherche…"); chercherLieu(lecteur(2), t).then((r) => { if (!r.length) return note("Aucun lieu trouvé."); lieux.replaceChildren(...r.map((q) => proposer(q.nom, q.contexte, q.lat, q.lon))); }, () => note("Pas de connexion : la recherche demande Internet.")).finally(() => { occupe = false; }); };
    const zoneCarte = el("div"), ouvrir = bouton("Choisir sur la carte", () => { ouvrir.hidden = true; zoneCarte.append(carteSimple((lat, lon) => { if (!admis(lat, lon)) return note("Ce point est hors de la zone couverte."); lieux.replaceChildren(proposer("Partir de ce point", `${lat.toFixed(4)}, ${lon.toFixed(4)}`, lat, lon)); })); });
    const vider = bouton("Vider le cache", () => { void cache?.vider().then(majCache); });
    const sources = el("p", "info-discret", `La carte est lue en ligne au fil de la route. ${MENTION} (BD TOPO, RGE ALTI, Plan IGN, Licence Ouverte 2.0). Hors de France : OpenStreetMap seul. Recherche hors des communes françaises : Nominatim.`);
    const relief = el("p", "info-discret", MENTION_RELIEF), memoire = el("div", "choix"); memoire.append(vider);
    bloc!.replaceChildren(el("h2", "", "Explorer un lieu réel (bêta)"), forme, lieux, ouvrir, zoneCarte, reprise, tailleCache, memoire, sources, relief);
  }
  function menu(dans: HTMLElement) {
    if (bloc !== dans) { bloc = dans; construire(); }
    const p = registre.dernierePlace; reprise.replaceChildren(...(p ? [bouton(zone ? `Vous roulez à ${p.nom}` : `Reprendre à ${p.nom}`, () => { if (!zone) void explorer(p.lat, p.lon, p.nom, p.cap); })] : []));
    void estimer().then(majCache);
  }
  return { explorer, explorerRegion, allerEn, charge, annuler, quitter, suivre, noter, menu, registre, get zone() { return zone; }, get attend() { return Boolean(attendue); } };
}
