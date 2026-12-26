/**
 * Système de livraisons : prise de colis, livraison, capacité d'emport
 * par véhicule, fragilité aux chocs et calcul des récompenses.
 */
import { borne } from "./physique/maths.ts";

export type TailleColis = "S" | "M" | "L" | "XL";

export const ORDRE_TAILLE: Record<TailleColis, number> = { S: 0, M: 1, L: 2, XL: 3 };
export const SLOTS_TAILLE: Record<TailleColis, number> = { S: 1, M: 2, L: 4, XL: 6 };
export const TAILLE_PAR_ORDRE: readonly TailleColis[] = ["S", "M", "L", "XL"];

export interface CapaciteEmport {
  tailleMax: TailleColis;
  emplacements: number;
  poidsMaxKg: number;
}

export interface PointRelais {
  id: string;
  nom: string;
  zone: string;
  x: number;
  z: number;
  cap: number;
  difficulte: number;
}

export const RAYON_RELAIS = 7.5;
export const VITESSE_ARRET_RELAIS = 2.2; // m/s (~8 km/h)

const EMPORT_BASE_MOTO: Record<string, CapaciteEmport> = {
  sportive: { tailleMax: "S", emplacements: 1, poidsMaxKg: 10 },
  supersport600: { tailleMax: "S", emplacements: 1, poidsMaxKg: 10 },
  r1_cp4: { tailleMax: "S", emplacements: 1, poidsMaxKg: 10 },
  panigale_v4: { tailleMax: "S", emplacements: 1, poidsMaxKg: 10 },
  trail: { tailleMax: "M", emplacements: 3, poidsMaxKg: 55 },
  gt: { tailleMax: "M", emplacements: 3, poidsMaxKg: 55 },
};

const EMPORT_BASE_VOITURE: Record<string, CapaciteEmport> = {
  supercar: { tailleMax: "M", emplacements: 2, poidsMaxKg: 45 },
  gt3rs: { tailleMax: "S", emplacements: 1, poidsMaxKg: 25 },
  berline_l6: { tailleMax: "L", emplacements: 5, poidsMaxKg: 240 },
  muscle_v8: { tailleMax: "L", emplacements: 5, poidsMaxKg: 240 },
  electrique: { tailleMax: "L", emplacements: 5, poidsMaxKg: 240 },
  "4x4": { tailleMax: "XL", emplacements: 8, poidsMaxKg: 480 },
};

const MUL_POIDS_EMPORT = [1, 1.35, 1.75, 2.25] as const;

export function emportVehicule(
  genre: "moto" | "voiture",
  id: string,
  niveauEmport = 0,
): CapaciteEmport {
  const niv = Math.max(0, Math.min(3, Math.floor(niveauEmport)));
  const base: CapaciteEmport = genre === "moto"
    ? (EMPORT_BASE_MOTO[id] ?? { tailleMax: "S", emplacements: 2, poidsMaxKg: 18 })
    : (EMPORT_BASE_VOITURE[id] ?? { tailleMax: "L", emplacements: 4, poidsMaxKg: 165 });

  let ord = ORDRE_TAILLE[base.tailleMax];
  if (niv >= 2) ord = Math.min(3, ord + 1);
  const bonusSlot = genre === "voiture" && niv === 3 ? 1 : 0;

  return {
    tailleMax: TAILLE_PAR_ORDRE[ord],
    emplacements: base.emplacements + niv + bonusSlot,
    poidsMaxKg: Math.round(base.poidsMaxKg * MUL_POIDS_EMPORT[niv]),
  };
}

export type StatutMission = "disponible" | "a_recuperer" | "en_cours";

export interface MissionLivraison {
  id: string;
  titre: string;
  taille: TailleColis;
  emplacements: number;
  poidsKg: number;
  depart: PointRelais;
  arrivee: PointRelais;
  distanceM: number;
  recompenseBase: number;
  tempsCible: number;
  fragile: boolean;
  statut: StatutMission;
  integrite: number; // 0..100
  tempsEcoule: number;
}

export interface ResultatEmbarquement {
  ok: boolean;
  raison?: string;
}

export function peutEmbarquer(
  mission: Pick<MissionLivraison, "taille" | "emplacements" | "poidsKg">,
  actives: readonly Pick<MissionLivraison, "emplacements" | "poidsKg">[],
  capacite: CapaciteEmport,
): ResultatEmbarquement {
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
  | { type: "livree"; mission: MissionLivraison; gain: number; bonusRapide: number; bonusIntact: number; penaliteCasse: number };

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

export class GestionnaireLivraisons {
  offres: MissionLivraison[] = [];
  actives: MissionLivraison[] = [];
  livrees = 0;
  private relais: readonly PointRelais[] = [];
  private seq = 1;
  private graine = 1337;

  private alea(): number {
    this.graine = (this.graine * 16807) % 2147483647;
    return this.graine / 2147483647;
  }

  definirRelais(relais: readonly PointRelais[]) {
    this.relais = relais;
    this.actives = [];
    this.rafraichirOffres();
  }

  private creerOffre(tailleForcee?: TailleColis): MissionLivraison | null {
    if (this.relais.length < 2) return null;
    const iDep = Math.floor(this.alea() * this.relais.length);
    let iArr = Math.floor(this.alea() * (this.relais.length - 1));
    if (iArr >= iDep) iArr++;
    const depart = this.relais[iDep];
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
    const vitesseMoy = taille === "XL" ? 13 : taille === "L" ? 16 : 20;
    const tempsCible = Math.round(distanceM / vitesseMoy + 18);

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
    };
  }

  rafraichirOffres() {
    this.offres = [];
    if (this.relais.length < 2) return;
    // Assure un éventail équilibré couvrant S, M, L et XL à chaque tirage
    const tailles: TailleColis[] = ["S", "S", "M", "M", "L", "XL"];
    for (const t of tailles) {
      const m = this.creerOffre(t);
      if (m) this.offres.push(m);
    }
  }

  private completerOffres() {
    while (this.offres.length < 6 && this.relais.length >= 2) {
      const m = this.creerOffre();
      if (!m) break;
      this.offres.push(m);
    }
  }

  accepter(id: string, capacite: CapaciteEmport): ResultatEmbarquement {
    const idx = this.offres.findIndex((m) => m.id === id);
    if (idx < 0) return { ok: false, raison: "Contrat introuvable" };
    const m = this.offres[idx];
    const check = peutEmbarquer(m, this.actives, capacite);
    if (!check.ok) return check;
    this.offres.splice(idx, 1);
    m.statut = "a_recuperer";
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

  masseTotaleEnCours(): number {
    return this.actives.reduce((s, m) => s + (m.statut === "en_cours" ? m.poidsKg : 0), 0);
  }

  emplacementsUtilises(): number {
    return this.actives.reduce((s, m) => s + m.emplacements, 0);
  }

  poidsReserveTotal(): number {
    return this.actives.reduce((s, m) => s + m.poidsKg, 0);
  }

  subirChocCargaison(intensite: number): string[] {
    if (intensite <= 3.5) return [];
    const msgs: string[] = [];
    for (const m of this.actives) {
      if (m.statut !== "en_cours") continue;
      const mult = m.fragile ? 2.2 : 1.0;
      const perte = borne((intensite - 3.0) * 3.8 * mult, 1, 55);
      m.integrite = Math.max(0, Math.round(m.integrite - perte));
      if (m.fragile && perte >= 8) msgs.push(`Colis fragile abîmé (${m.integrite} %)`);
    }
    return msgs;
  }

  mettreAJour(x: number, z: number, vitesse: number, dt: number): EvenementLivraison[] {
    const evs: EvenementLivraison[] = [];
    const aRetirer: number[] = [];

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
          const bonusRapide = m.tempsEcoule <= m.tempsCible ? Math.round(m.recompenseBase * 0.20) : 0;
          const bonusIntact = m.fragile && m.integrite >= 98 ? Math.round(m.recompenseBase * 0.15) : 0;
          const gain = Math.max(50, baseAjustee + bonusRapide + bonusIntact);
          aRetirer.push(i);
          this.livrees++;
          evs.push({ type: "livree", mission: m, gain, bonusRapide, bonusIntact, penaliteCasse });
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
