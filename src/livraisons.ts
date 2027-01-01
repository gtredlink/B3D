// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Système de livraisons : prise de colis, livraison, capacité d'emport
 * par véhicule, fragilité aux chocs et calcul des récompenses.
 * Les courses de taxi suivent le même cycle, avec des passagers et leur confort.
 */
import { clientPourMoto, passagersMoto } from "./biplace.ts";
import { MOTOS } from "./motos.ts";
import { VOITURES } from "./voitures.ts";
import { borne } from "./physique/maths.ts";
import { MOTIF_PISTE, MOTIFS, profilDe, PROFILS, type GenreLieu, type LieuTaxi, type MotifTaxi, type ProfilTaxi } from "./lieux.ts";

export type TailleColis = "S" | "M" | "L" | "XL";

export const ORDRE_TAILLE: Record<TailleColis, number> = { S: 0, M: 1, L: 2, XL: 3 };
export const SLOTS_TAILLE: Record<TailleColis, number> = { S: 1, M: 2, L: 4, XL: 6 };
export const TAILLE_PAR_ORDRE: readonly TailleColis[] = ["S", "M", "L", "XL"];

export interface CapaciteEmport {
  tailleMax: TailleColis;
  emplacements: number;
  poidsMaxKg: number;
  /** Places assises en plus du conducteur. */
  passagers: number;
  /** Selle derrière un pilote : certains clients n'y montent pas. */
  moto?: boolean;
}

type EmportBase = Omit<CapaciteEmport, "passagers">;

export interface PointRelais {
  id: string;
  nom: string;
  zone: string;
  x: number;
  z: number;
  cap: number;
  difficulte: number;
}

/** Point de prise ou de dépose : relais pour un colis, lieu (avec son genre) pour un client. */
export type PointCourse = PointRelais & { genre?: GenreLieu; bord?: number };

export const RAYON_RELAIS = 7.5;
export const VITESSE_ARRET_RELAIS = 2.2; // m/s (~8 km/h)

const EMPORT_BASE_MOTO: Record<string, EmportBase> = {
  sportive: { tailleMax: "S", emplacements: 1, poidsMaxKg: 10 },
  supersport600: { tailleMax: "S", emplacements: 1, poidsMaxKg: 10 },
  r1_cp4: { tailleMax: "S", emplacements: 1, poidsMaxKg: 10 },
  panigale_v4: { tailleMax: "S", emplacements: 1, poidsMaxKg: 10 },
  trail: { tailleMax: "M", emplacements: 3, poidsMaxKg: 55 },
  gt: { tailleMax: "M", emplacements: 3, poidsMaxKg: 55 },
};

/** Pour les motos sans règle propre : une sportive n'emporte presque rien, une routière a des valises. */
const EMPORT_STYLE_MOTO: Record<string, EmportBase> = {
  supersport: EMPORT_BASE_MOTO.sportive, sportive: EMPORT_BASE_MOTO.sportive, r1: EMPORT_BASE_MOTO.sportive, v4: EMPORT_BASE_MOTO.sportive,
  trail: EMPORT_BASE_MOTO.trail, gt: EMPORT_BASE_MOTO.gt,
};

const EMPORT_BASE_VOITURE: Record<string, EmportBase> = {
  supercar: { tailleMax: "M", emplacements: 2, poidsMaxKg: 45 },
  gt3rs: { tailleMax: "S", emplacements: 1, poidsMaxKg: 25 },
  berline_l6: { tailleMax: "L", emplacements: 5, poidsMaxKg: 240 },
  muscle_v8: { tailleMax: "L", emplacements: 5, poidsMaxKg: 240 },
  electrique: { tailleMax: "L", emplacements: 5, poidsMaxKg: 240 },
  "4x4": { tailleMax: "XL", emplacements: 8, poidsMaxKg: 480 },
};

/** Places passagers des voitures à deux places ; les autres en ont quatre ; pour les motos, voir `biplace.ts`. */
const PASSAGERS_VOITURE: Record<string, number> = { supercar: 1, gt3rs: 1, groupeb: 1, riviera: 1 };

const MUL_POIDS_EMPORT = [1, 1.35, 1.75, 2.25] as const;

export function emportVehicule(
  genre: "moto" | "voiture",
  id: string,
  niveauEmport = 0,
): CapaciteEmport {
  const niv = Math.max(0, Math.min(3, Math.floor(niveauEmport)));
  const fiche = genre === "voiture" ? VOITURES.find((x) => x.id === id) : undefined;
  const base: EmportBase = genre === "moto"
    ? (EMPORT_BASE_MOTO[id] ?? EMPORT_STYLE_MOTO[MOTOS.find((x) => x.id === id)?.visuel.style ?? ""] ?? { tailleMax: "S", emplacements: 2, poidsMaxKg: 18 })
    : (fiche?.emport ?? EMPORT_BASE_VOITURE[id] ?? { tailleMax: "L", emplacements: 4, poidsMaxKg: 165 });

  let ord = ORDRE_TAILLE[base.tailleMax];
  if (niv >= 2) ord = Math.min(3, ord + 1);
  const bonusSlot = genre === "voiture" && niv === 3 ? 1 : 0;

  return {
    ...(genre === "moto" ? { moto: true } : {}),
    tailleMax: TAILLE_PAR_ORDRE[ord],
    emplacements: base.emplacements + niv + bonusSlot,
    poidsMaxKg: Math.round(base.poidsMaxKg * MUL_POIDS_EMPORT[niv]),
    passagers: genre === "moto" ? passagersMoto(MOTOS.find((x) => x.id === id)) : (fiche?.passagers ?? PASSAGERS_VOITURE[id] ?? 4),
  };
}

export type StatutMission = "disponible" | "a_recuperer" | "en_cours";

export interface MissionLivraison {
  id: string;
  titre: string;
  taille: TailleColis;
  emplacements: number;
  poidsKg: number;
  depart: PointCourse;
  arrivee: PointCourse;
  distanceM: number;
  recompenseBase: number;
  tempsCible: number;
  /** Mission de secours : compte à rebours montré dès le départ, puis part de la rémunération perdue en retard. */ chrono?: { malus: number };
  fragile: boolean;
  statut: StatutMission;
  /** 0..100 : état du colis, ou confort ressenti par les passagers. */
  integrite: number;
  tempsEcoule: number;
  /** Nombre de personnes à bord : 0 pour un colis. */
  passagers: number;
  /** Défi facultatif : arriver sous `cible` L/100 (équivalent essence), posée selon le véhicule et le trajet (`eco.ts`). Raté, il ne coûte rien, et la mission n'est pas chronométrée. */
  eco?: DefiEco;
  /** Taxi : pourquoi le client voyage, et ce qui compte pour lui. */
  raison?: string;
  profil?: ProfilTaxi;
  /** Bandeau à l'écran avant puis après la prise en charge, quand ce n'est ni un colis ni un client (missions de secours). */
  etiquettes?: [string, string];
  /** Balise d'une arrivée d'épreuve : un repère sur la route et les cartes, sans ligne à l'affichage. */
  balise?: boolean;
}
/** `pour` : véhicule pour lequel la cible a été posée à la prise en charge. */
export interface DefiEco { cible: number; litres: number; metres: number; pour?: string }
/** Délai qui donne la prime de rapidité, s : `duree` aux limitations, plus un quart pour les carrefours et la circulation, et de quoi repartir. Sans itinéraire connu, 1,4 fois le vol d'oiseau à 65 km/h. Un gros chargement laisse plus de temps. */
export const delaiRapide = (duree: number | null, distanceM: number, taille: TailleColis) => Math.round(((duree ?? (distanceM * 1.4) / 18) * 1.25 + 25) * (taille === "XL" ? 1.2 : taille === "L" ? 1.1 : 1));
export const BONUS_ECO = 0.35;
/** Consommation moyenne depuis la prise en charge, L/100 ; null tant que le trajet est trop court pour compter. */
export const consoEco = (e: DefiEco) => (e.metres > 150 ? (e.litres / e.metres) * 1e5 : null);

export const estTaxi = (m: Pick<MissionLivraison, "passagers">) => m.passagers > 0;

export interface ResultatEmbarquement {
  ok: boolean;
  raison?: string;
}

export function peutEmbarquer(
  mission: Pick<MissionLivraison, "taille" | "emplacements" | "poidsKg"> & { passagers?: number; titre?: string; profil?: ProfilTaxi },
  engagees: readonly (Pick<MissionLivraison, "emplacements" | "poidsKg"> & { passagers?: number })[],
  capacite: CapaciteEmport,
): ResultatEmbarquement {
  if (mission.passagers) {
    if (engagees.some((m) => m.passagers)) return { ok: false, raison: "Une course de taxi est déjà en cours" };
    if (!capacite.passagers) return { ok: false, raison: capacite.moto ? "Moto à une seule place" : "Aucune place pour un passager" };
    if (capacite.moto && mission.passagers === 1 && !clientPourMoto(mission.titre ?? "", 1, mission.profil)) return { ok: false, raison: "Ce client a besoin d'une voiture" };
    if (mission.passagers > capacite.passagers) {
      return { ok: false, raison: `${mission.passagers} passagers pour ${capacite.passagers} place${capacite.passagers > 1 ? "s" : ""}` };
    }
    return { ok: true };
  }
  const actives = engagees.filter((m) => !m.passagers);
  if (ORDRE_TAILLE[mission.taille] > ORDRE_TAILLE[capacite.tailleMax]) {
    return { ok: false, raison: `Colis ${mission.taille} trop gros (max ${capacite.tailleMax})` };
  }
  const slotsPris = actives.reduce((s, m) => s + m.emplacements, 0);
  if (slotsPris + mission.emplacements > capacite.emplacements) {
    return { ok: false, raison: `Pas assez de place (${slotsPris + mission.emplacements}/${capacite.emplacements})` };
  }
  const poidsPris = actives.reduce((s, m) => s + m.poidsKg, 0);
  if (poidsPris + mission.poidsKg > capacite.poidsMaxKg) {
    return { ok: false, raison: `Surcharge (${poidsPris + mission.poidsKg}/${capacite.poidsMaxKg} kg)` };
  }
  return { ok: true };
}

export type EvenementLivraison =
  | { type: "prise"; mission: MissionLivraison }
  | { type: "livree"; mission: MissionLivraison; gain: number; bonusRapide: number; bonusIntact: number; bonusEco: number; penaliteCasse: number };

const CATALOGUE_COLIS: Record<TailleColis, { titres: string[]; poids: [number, number]; mult: number }> = {
  S: {
    titres: ["Pli express", "Pièce injection", "Boîtier électronique", "Médicaments frais", "Clés & documents"],
    poids: [2, 8],
    mult: 1.0,
  },
  M: {
    titres: ["Équipement moto", "Caisse outils", "Outillage atelier", "Colis fragile", "Caisse vins"],
    poids: [14, 34],
    mult: 1.45,
  },
  L: {
    titres: ["Jeu de pneus", "Kit échappement", "Pièces carrosserie", "Caisses marché", "Matériel son"],
    poids: [55, 115],
    mult: 2.05,
  },
  XL: {
    titres: ["Palette moteur", "Châssis tubulaire", "Groupe électrogène", "Chargement bois", "Matériel chantier"],
    poids: [180, 320],
    mult: 2.85,
  },
};

const MASSE_PASSAGER = 75;
/** Accélération (m/s²) au-delà de laquelle les passagers se plaignent. */
export const SEUIL_CONFORT = 5.2;

/** Forme enregistrée d'une mission : relais et lieux sont repris par identifiant. */
/** Les missions qui ont leur badge (« LIVRER », « CLIENT »…) à l'écran : pas la balise d'une épreuve, dont le bandeau dit déjà tout. */
export const aBadge = (missions: readonly MissionLivraison[] | undefined): readonly MissionLivraison[] => missions?.filter((m) => !m.balise) ?? [];

/** Au-delà, une mission relue a été trafiquée : bien au-dessus de tout ce que le jeu propose, elle est ignorée. */
export const PLAFONDS = { poidsKg: 2000, recompenseBase: 20_000 };
export type MissionSauvee = Omit<MissionLivraison, "depart" | "arrivee"> & { depart: string; arrivee: string; suivie?: boolean };

export class GestionnaireLivraisons {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  offres: MissionLivraison[] = [];
  taxis: MissionLivraison[] = [];
  /** Un vrai taxi facture ses courses plus cher. */
  majorationTaxi = 1;
  actives: MissionLivraison[] = [];
  livrees = 0;
  private choisie = "";
  private ici = { x: 0, z: 0 };
  /** Prochain arrêt d'une mission : la prise, puis la livraison. */
  static etape(m: MissionLivraison): PointCourse { return m.statut === "en_cours" ? m.arrivee : m.depart; }
  /** Mission que le GPS suit : celle du joueur ; une fois finie ou abandonnée, celle dont le prochain arrêt est le plus proche. Elle ne change pas en route. */
  get suivie(): MissionLivraison | undefined {
    const m = this.actives.find((x) => x.id === this.choisie); if (m) return m;
    const loin = (q: MissionLivraison) => { const e = GestionnaireLivraisons.etape(q); return Math.hypot(e.x - this.ici.x, e.z - this.ici.z); };
    const n = this.actives.reduce<MissionLivraison | undefined>((r, q) => (r && loin(r) <= loin(q) ? r : q), undefined);
    this.choisie = n?.id ?? ""; return n;
  }
  suivre(id: string) { if (this.actives.some((m) => m.id === id)) this.choisie = id; }
  private relais: readonly PointRelais[] = [];
  private lieux: readonly LieuTaxi[] = [];
  private seq = 1;
  private graine: number;

  /** Itinéraire entre deux points, avec sa durée aux limitations (s). */
  trajet: ((a: { x: number; z: number }, b: { x: number; z: number }) => { duree?: number } | null) | null = null;

  constructor(graine = 1337) {
    this.graine = Math.max(1, Math.floor(Math.abs(graine)) % 2147483647);
  }

  private alea(): number {
    this.graine = (this.graine * 16807) % 2147483647;
    return this.graine / 2147483647;
  }

  definirRelais(relais: readonly PointRelais[], lieux: readonly LieuTaxi[] = []) {
    this.relais = relais;
    this.lieux = lieux;
    this.actives = [];
    this.rafraichirOffres();
  }

  /** Zone glissante : les points proches changent, les missions en cours restent. Les offres dont un bout a disparu sont remplacées. */
  glisser(relais: readonly PointRelais[]) {
    this.relais = relais; const ici = new Set(relais.map((r) => r.id)), garder = (m: MissionLivraison) => ici.has(m.depart.id) && ici.has(m.arrivee.id);
    this.offres = this.offres.filter(garder); this.taxis = this.taxis.filter(garder); this.completerOffres();
  }

  private creerOffre(tailleForcee?: TailleColis): MissionLivraison | null {
    if (this.relais.length < 2) return null;
    const iDep = Math.floor(this.alea() * this.relais.length);
    let iArr = Math.floor(this.alea() * (this.relais.length - 1));
    if (iArr >= iDep) iArr++;
    const depart = this.relais[iDep];
    // Monde étendu : au-delà de 9 km à vol d'oiseau, la course tire en longueur ; on retire une autre arrivée
    for (let k = 0; k < 5 && Math.hypot(this.relais[iArr].x - depart.x, this.relais[iArr].z - depart.z) > 9000; k++) {
      iArr = Math.floor(this.alea() * (this.relais.length - 1));
      if (iArr >= iDep) iArr++;
    }
    const arrivee = this.relais[iArr];
    const distanceM = Math.max(220, Math.hypot(arrivee.x - depart.x, arrivee.z - depart.z));

    const r = this.alea();
    const taille: TailleColis = tailleForcee ?? (r < 0.34 ? "S" : r < 0.64 ? "M" : r < 0.86 ? "L" : "XL");
    const cat = CATALOGUE_COLIS[taille];
    const titre = cat.titres[Math.floor(this.alea() * cat.titres.length)];
    const poidsKg = Math.round(cat.poids[0] + this.alea() * (cat.poids[1] - cat.poids[0]));
    const fragile = this.alea() < 0.35;
    const diff = (depart.difficulte + arrivee.difficulte) * 0.5;
    const base = (120 + distanceM * 0.14) * cat.mult * diff * (fragile ? 1.25 : 1.0);
    const recompenseBase = Math.round(borne(base, 250, 4500) / 10) * 10;
    const tempsCible = delaiRapide(null, distanceM, taille);

    return {
      id: `colis-${this.seq++}`,
      titre,
      taille,
      emplacements: SLOTS_TAILLE[taille],
      poidsKg,
      depart,
      arrivee,
      distanceM: Math.round(distanceM),
      recompenseBase,
      tempsCible,
      fragile,
      statut: "disponible",
      integrite: 100,
      tempsEcoule: 0,
      passagers: 0,
      eco: this.alea() < 0.5 ? { cible: 7, litres: 0, metres: 0 } : undefined,
    };
  }

  /** Motif, départ et arrivée qui vont ensemble ; à défaut de lieux, une visite d'un relais à l'autre. */
  private tirerTrajet(passagers: number, moto = false): { motif: MotifTaxi; depart: PointCourse; arrivee: PointCourse } | null {
    const de = <T,>(l: readonly T[]) => l[Math.floor(this.alea() * l.length)];
    const motifs = MOTIFS.filter((m) => m.clients.some((c) => c[1] === passagers && (!moto || clientPourMoto(c[0], passagers, m.profil))) && this.lieux.some((l) => m.vers.includes(l.genre)) && this.lieux.some((l) => m.de.includes(l.genre)));
    let secours: { motif: MotifTaxi; depart: PointCourse; arrivee: PointCourse } | null = null;
    for (let k = 0; k < 24 && motifs.length; k++) {
      const motif = de(motifs), depart = de(this.lieux.filter((l) => motif.de.includes(l.genre))), arrivees = this.lieux.filter((l) => l !== depart && motif.vers.includes(l.genre));
      if (!arrivees.length) continue;
      const arrivee = de(arrivees), d = Math.hypot(arrivee.x - depart.x, arrivee.z - depart.z);
      secours ??= { motif, depart, arrivee };
      // Ni saut de puce, ni traversée interminable, ni deux fois la même histoire à l'affiche
      if (d >= 700 && d <= 9000 && !this.taxis.some((t) => t.raison === motif.raison)) return { motif, depart, arrivee };
    }
    if (secours) return secours;
    if (this.relais.length < 2) return null;
    const depart = de(this.relais);
    return { motif: MOTIF_PISTE, depart, arrivee: de(this.relais.filter((r) => r !== depart)) };
  }

  /** `moto` : seulement un client qui peut voyager derrière un pilote. */
  private creerTaxi(passagers: number, moto = false): MissionLivraison | null {
    const t = this.tirerTrajet(passagers, moto);
    if (!t) return null;
    const { motif, depart, arrivee } = t, clients = motif.clients.filter((c) => c[1] === passagers && (!moto || clientPourMoto(c[0], passagers, motif.profil))), p = profilDe(motif.profil);
    const distanceM = Math.round(Math.max(220, Math.hypot(arrivee.x - depart.x, arrivee.z - depart.z))), diff = (depart.difficulte + arrivee.difficulte) * 0.5;
    return {
      id: `taxi-${this.seq++}`,
      titre: clients[Math.floor(this.alea() * clients.length)][0],
      raison: motif.raison, profil: motif.profil,
      taille: "S", emplacements: 0, poidsKg: passagers * MASSE_PASSAGER, depart, arrivee, distanceM,
      recompenseBase: Math.round(borne((120 + distanceM * 0.2) * diff * (1 + 0.18 * (passagers - 1)), 120, 3400) / 10) * 10,
      tempsCible: Math.round(delaiRapide(null, distanceM, "S") * p.temps),
      fragile: false, statut: "disponible", integrite: 100, tempsEcoule: 0, passagers,
      eco: this.alea() < 0.5 ? { cible: 7, litres: 0, metres: 0 } : undefined,
    };
  }

  private completerTaxis() {
    // Toujours au moins un client qui peut monter derrière un pilote : la course reste possible à moto.
    while (this.taxis.length < 3) {
      const seul = !this.taxis.some((m) => clientPourMoto(m.titre, m.passagers, m.profil));
      const m = this.creerTaxi(seul ? 1 : 1 + Math.floor(this.alea() * 4), seul);
      if (!m) break;
      this.taxis.push(m);
    }
  }

  rafraichirOffres() {
    this.offres = [];
    this.taxis = [];
    this.completerTaxis();
    if (this.relais.length < 2) return;
    // Assure un éventail équilibré couvrant S, M, L et XL à chaque tirage
    const tailles: TailleColis[] = ["S", "S", "M", "M", "L", "XL"];
    for (const t of tailles) {
      const m = this.creerOffre(t);
      if (m) this.offres.push(m);
    }
  }

  private completerOffres() {
    this.completerTaxis();
    while (this.offres.length < 6 && this.relais.length >= 2) {
      const m = this.creerOffre();
      if (!m) break;
      this.offres.push(m);
    }
  }

  accepter(id: string, capacite: CapaciteEmport): ResultatEmbarquement {
    const liste = this.taxis.some((m) => m.id === id) ? this.taxis : this.offres;
    const idx = liste.findIndex((m) => m.id === id);
    if (idx < 0) return { ok: false, raison: "Contrat introuvable" };
    const m = liste[idx];
    const check = peutEmbarquer(m, this.actives, capacite);
    if (!check.ok) return check;
    liste.splice(idx, 1);
    m.statut = "a_recuperer";
    // Le vrai trajet et ses limitations, dès qu'on les connaît : le même effort en ville, en montagne et sur autoroute.
    const t = this.trajet?.(m.depart, m.arrivee); if (t?.duree) m.tempsCible = Math.round(delaiRapide(t.duree, m.distanceM, m.taille) * profilDe(m.profil).temps);
    m.integrite = 100;
    m.tempsEcoule = 0;
    this.actives.push(m);
    this.completerOffres();
    return { ok: true };
  }

  abandonner(id: string): boolean {
    const idx = this.actives.findIndex((m) => m.id === id);
    if (idx < 0) return false;
    this.actives.splice(idx, 1);
    this.completerOffres();
    return true;
  }

  /** Retire les missions actives qui dépassent la capacité après un changement de véhicule. */
  verifierCapacite(capacite: CapaciteEmport): MissionLivraison[] {
    const gardees: MissionLivraison[] = [];
    const retirees: MissionLivraison[] = [];
    for (const m of this.actives) {
      if (peutEmbarquer(m, gardees, capacite).ok) gardees.push(m);
      else retirees.push(m);
    }
    this.actives = gardees;
    if (retirees.length > 0) this.completerOffres();
    return retirees;
  }

  /** Vrai si un colis ou un passager est à bord. */
  get aBord(): boolean {
    return this.actives.some((m) => m.statut === "en_cours");
  }

  exporter(): MissionSauvee[] {
    return this.actives.map((m) => ({ ...m, depart: m.depart.id, arrivee: m.arrivee.id, suivie: m.id === this.suivie?.id || undefined }));
  }

  /** Reprend les missions enregistrées ; celles qui ne sont plus lisibles sont ignorées. */
  restaurer(sauvees: unknown) {
    if (!Array.isArray(sauvees)) return;
    const nombre = (x: unknown, plafond = Infinity): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= plafond;
    for (const s of sauvees as Partial<MissionSauvee>[]) {
      if (!s || typeof s !== "object") continue;
      // Les courses d'avant les lieux allaient de relais en relais : elles se terminent telles quelles.
      const point = (id?: string): PointCourse | undefined => this.relais.find((r) => r.id === id) ?? this.lieux.find((l) => l.id === id);
      const depart = point(s.depart), arrivee = point(s.arrivee);
      if (!depart || !arrivee || !s.taille || !Object.hasOwn(ORDRE_TAILLE, s.taille) || typeof s.titre !== "string") continue;
      if (s.statut !== "a_recuperer" && s.statut !== "en_cours") continue;
      const { emplacements, poidsKg, distanceM, recompenseBase, tempsCible, integrite, tempsEcoule, passagers } = s;
      if (!nombre(emplacements) || !nombre(poidsKg, PLAFONDS.poidsKg) || !nombre(distanceM) || !nombre(recompenseBase, PLAFONDS.recompenseBase)
        || !nombre(tempsCible) || !nombre(integrite) || !nombre(tempsEcoule) || !nombre(passagers)) continue;
      this.actives.push({
        id: `reprise-${this.seq++}`, titre: s.titre, taille: s.taille, statut: s.statut, fragile: s.fragile === true, depart, arrivee,
        emplacements, poidsKg, distanceM, recompenseBase, tempsCible, integrite: Math.min(100, integrite), tempsEcoule, passagers,
        eco: s.eco && nombre(s.eco.cible) && nombre(s.eco.litres) && nombre(s.eco.metres) ? { cible: s.eco.cible, litres: s.eco.litres, metres: s.eco.metres } : undefined,
        raison: passagers > 0 && typeof s.raison === "string" ? s.raison : undefined,
        profil: s.profil && Object.hasOwn(PROFILS, s.profil) ? s.profil : undefined,
      });
      if (s.suivie === true) this.choisie = this.actives[this.actives.length - 1].id;
    }
  }

  masseTotaleEnCours(): number {
    return this.actives.reduce((s, m) => s + (m.statut === "en_cours" ? m.poidsKg : 0), 0);
  }

  /** Part assise de la cargaison : les clients d'un taxi. */
  masseAssise(): number { return this.actives.reduce((s, m) => s + (m.statut === "en_cours" && estTaxi(m) ? m.poidsKg : 0), 0); }

  emplacementsUtilises(): number {
    return this.actives.reduce((s, m) => s + m.emplacements, 0);
  }

  poidsReserveTotal(): number {
    return this.actives.reduce((s, m) => s + (estTaxi(m) ? 0 : m.poidsKg), 0);
  }

  /** Une conduite brusque (freinage, virage, relance) use le confort des passagers, beaucoup moins tant qu'une prime de rapidité est à gagner : ils veulent arriver vite. */
  ressentir(acceleration: number, dt: number) {
    for (const m of this.actives) {
      if (!estTaxi(m) || m.statut !== "en_cours") continue;
      const p = profilDe(m.profil), hate = !m.eco && m.tempsEcoule <= m.tempsCible ? Math.min(1, p.rapide / 0.2) : 0;
      const exces = Math.min(acceleration, 14) - SEUIL_CONFORT - 2 * hate;
      if (exces > 0) m.integrite = Math.max(0, m.integrite - exces * 1.6 * p.confort * (1 - 0.7 * hate) * dt);
    }
  }

  subirChocCargaison(intensite: number): string[] {
    if (intensite <= 3.5) return [];
    const msgs: string[] = [];
    for (const m of this.actives) {
      if (m.statut !== "en_cours") continue;
      const mult = estTaxi(m) ? 1.7 * profilDe(m.profil).confort : m.fragile ? 2.2 : 1.0;
      const perte = borne((intensite - 3.0) * 3.8 * mult, 1, 55);
      m.integrite = Math.max(0, Math.round(m.integrite - perte));
      if (estTaxi(m)) msgs.push(`Passagers secoués (confort ${m.integrite} %)`);
      else if (m.fragile && perte >= 8) msgs.push(`Colis fragile abîmé (${m.integrite} %)`);
    }
    return msgs;
  }

  /** Carburant brûlé (équivalent litres d'essence) sur `metres` : compte pour les défis des missions à bord. */
  consommer(litres: number, metres: number) {
    for (const m of this.actives) if (m.eco && m.statut === "en_cours") { m.eco.litres += litres; m.eco.metres += metres; }
  }

  mettreAJour(x: number, z: number, vitesse: number, dt: number): EvenementLivraison[] {
    const evs: EvenementLivraison[] = [];
    const aRetirer: number[] = []; this.ici = { x, z };

    for (let i = 0; i < this.actives.length; i++) {
      const m = this.actives[i];
      if (m.statut === "en_cours") m.tempsEcoule += dt;

      if (m.statut === "a_recuperer") {
        const d = Math.hypot(x - m.depart.x, z - m.depart.z);
        if (d <= RAYON_RELAIS && vitesse < VITESSE_ARRET_RELAIS) {
          m.statut = "en_cours";
          m.tempsEcoule = 0;
          evs.push({ type: "prise", mission: m });
        }
      } else if (m.statut === "en_cours") {
        const d = Math.hypot(x - m.arrivee.x, z - m.arrivee.z);
        if (d <= RAYON_RELAIS && vitesse < VITESSE_ARRET_RELAIS) {
          const factInt = Math.max(0.25, m.integrite / 100);
          const baseAjustee = Math.round(m.recompenseBase * factInt);
          const penaliteCasse = m.recompenseBase - baseAjustee;
          const p = profilDe(m.profil), bonusRapide = !m.eco && m.tempsEcoule <= m.tempsCible ? Math.round(m.recompenseBase * p.rapide) : 0;
          // Colis fragile intact, ou pourboire des passagers bien conduits.
          const bonusIntact = estTaxi(m)
            ? Math.round(m.recompenseBase * p.pourboire * borne((m.integrite - 60) / 40, 0, 1))
            : m.fragile && m.integrite >= 98 ? Math.round(m.recompenseBase * 0.15) : 0;
          const conso = m.eco ? consoEco(m.eco) : null, bonusEco = m.eco && conso !== null && m.eco.metres > m.distanceM * 0.6 && conso <= m.eco.cible ? Math.round(m.recompenseBase * BONUS_ECO) : 0;
          const gain = Math.round(Math.max(50, baseAjustee + bonusRapide + bonusIntact + bonusEco) * (estTaxi(m) ? this.majorationTaxi : 1));
          aRetirer.push(i);
          this.livrees++;
          evs.push({ type: "livree", mission: m, gain, bonusRapide, bonusIntact, bonusEco, penaliteCasse });
        }
      }
    }

    for (let k = aRetirer.length - 1; k >= 0; k--) {
      this.actives.splice(aRetirer[k], 1);
    }
    if (aRetirer.length > 0) this.completerOffres();
    return evs;
  }
}
