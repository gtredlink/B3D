/**
 * Vendeurs d'occasion peu regardants : petits prix, annonces enjolivées, parfois un compteur trafiqué ou un défaut passé sous silence.
 * Des indices honnêtes (prix, mention, essai) et un contrôle payant ; la revente est bornée par `Carnet.plafond` : rien à gagner. Données pures ; le lieu est dans `modeleParc.ts`, le placement dans `carte/implantations.ts`.
 */
import type { Obstacle } from "./chocs.ts";
import { boutDeCourse, courants, graineDe, PARCELLE, tirages, versMonde, type Concession, type Vendeur } from "./concessions.ts";
import type { FicheMoto } from "./motos.ts";
import type { FicheVoiture } from "./voitures.ts";
import { nomElement } from "./devis.ts";
import { elecsDe } from "./pannes.ts";
import { coutElec, coutEntretien, type Elec, LISTE_ORGANES, type Organe } from "./usure.ts";
import type { OccasionOfferte } from "./showroom.ts";

/** Même parcelle et mêmes accès qu'une concession : le parking, la vue d'arrivée et le menu sont ceux qui existent. */
export interface Parc extends Concession { slogan: string }
type Marchand = Vendeur & { slogan: string };
const POLICE = "italic 800 % Georgia, serif";
export const MARCHANDS: readonly Marchand[] = [
  { id: "parc-souci", nom: "Zéro Souci Autos", slogan: "Vendu roulant, ou presque", genre: "voiture", marques: [], couleur: 0xe0a81c, accent: 0x7a1f1a, style: "boite", police: POLICE },
  { id: "parc-dede", nom: "Dédé la Bonne Affaire", slogan: "Motos ayant beaucoup vécu", genre: "moto", marques: [], couleur: 0x2f6f63, accent: 0xffe3a1, style: "boite", police: POLICE },
  { id: "parc-neuf", nom: "Presque Neuf & Fils", slogan: "Le compteur ne ment pas toujours", genre: "voiture", marques: [], couleur: 0x8c3b2a, accent: 0xf6ecd2, style: "boite", police: POLICE },
];

/** Hangar plus petit que la vitrine d'une concession, voitures à vendre de part et d'autre. */
export const HANGAR = 0.55;
/** Mâts des fanions : position en parts de la demi-façade, recul depuis la rive. */
export const MATS = [-0.8, 0.8] as const, RECUL_MATS = 1.9;
/** Places à vendre : [vers le bâtiment, le long de la route]. */
export function placesParc(genre: Concession["genre"]): [number, number][] {
  const B = PARCELLE[genre].bati, x = B.x0 + (genre === "moto" ? 1.6 : 2.8);
  return [[x, B.demi * 0.7], [x, -B.demi * 0.7], [x, B.demi * 0.92]];
}
export function obstaclesParc(p: Parc): Obstacle[] {
  const { bati: B } = PARCELLE[p.genre], moto = p.genre === "moto", c = versMonde(p, (B.x0 + B.x1) / 2, 0);
  return [
    ...MATS.map((e): Obstacle => ({ ...versMonde(p, RECUL_MATS - PARCELLE[p.genre].axe, e * B.demi), r: 0.1, nom: "un mât de fanions" })),
    { forme: "boite", x: c.x, z: c.z, cap: p.cap, dl: (B.x1 - B.x0) / 2, dL: B.demi * HANGAR, nom: "le hangar de la concession" },
    ...placesParc(p.genre).map(([la, lo]): Obstacle => ({ forme: "boite", ...versMonde(p, la, lo), cap: p.cap, dl: moto ? 1.15 : 2.3, dL: moto ? 0.45 : 1, nom: "une occasion à vendre" })),
  ];
}

type Fiche = FicheMoto | FicheVoiture;
export interface Annonce extends Required<Pick<OccasionOfferte, "id" | "prix" | "carnet" | "texte" | "essai" | "controle" | "bosses">> {
  /** Tout ce qui est à refaire, dit ou non par le vendeur ; le diagnostic d'un garage le retrouve. */
  fatigues: (Organe | Elec)[];
}
const INDICES: Partial<Record<Organe | Elec, string>> = {
  revision: "Moteur bien rodé, ne fume presque plus à chaud",
  pneus: "Pneus lisses, donc silencieux",
  freins: "Freins progressifs, il suffit d'anticiper",
  suspension: "Suspension très confortable, façon bateau",
  transmission: "Embrayage à prise haute, on s'y fait vite",
  abs: "Petit voyant ABS allumé, purement décoratif",
  motricite: "Motricité à l'ancienne, rien ne vient vous brider",
  regulateur: "Régulateur présent, il travaille quand il veut",
};
const VOYANT = "Un voyant allumé, sûrement rien", BOSSES = "Carrosserie avec du vécu, aucune bosse ne se ressemble", DEMARRAGE = "Démarre au quart de tour, les bons jours";
export const TRAFIQUE = "Petit kilométrage, certifié par mon beau-frère";
const ACCROCHES = ["Ancien propriétaire soigneux, d'après lui", "Toujours dormi dehors, elle est habituée", "Petit prix pour partir vite, elle aussi", "Première main depuis la quatrième"];
/** Ce que l'on sent en faisant le tour du pâté de maisons ; l'électronique ne se voit qu'à son voyant. */
const ESSAI: Record<Organe, string> = {
  revision: "Au ralenti, le moteur hésite et cale presque",
  pneus: "En virage, ça glisse un peu trop tôt",
  freins: "La pédale descend loin avant de freiner",
  suspension: "Après chaque bosse, ça rebondit trois fois",
  transmission: "Les rapports craquent en montant",
};
const LUSTRE = { voiture: "Volant lustré et siège creusé : pour si peu de kilomètres ?", moto: "Poignées lisses et selle creusée : pour si peu de kilomètres ?" };

export const ANNONCES_PAR_PARC = 3;
/** Annonces du moment : des occasions en bout de course, et ce que le vendeur en dit. */
export function annoncesDe(p: Pick<Vendeur, "id" | "genre">, fiches: readonly Fiche[], prix: (f: Fiche) => number, t: number): Annonce[] {
  const h = tirages(graineDe(p.id, t)), reste = courants(fiches, prix);
  return Array.from({ length: Math.min(ANNONCES_PAR_PARC, reste.length) }, () => {
    const f = reste.splice(Math.floor(h() * reste.length), 1)[0], o = boutDeCourse(f, p.genre, (h() * 2 ** 32) >>> 0, prix), c = o.carnet, neuf = prix(f), elecs = elecsDe(p.genre, f.id);
    // Un à trois organes et une panne d'électronique au plus : de quoi s'occuper sans que tout soit à refaire.
    const ordre = LISTE_ORGANES.map((k) => ({ k, n: c.use[k] + 0.4 * h() })).sort((x, y) => y.n - x.n).map((x) => x.k), aFaire = 1 + Math.floor(h() * 3);
    ordre.forEach((k, i) => { c.use[k] = i < aFaire ? Math.max(1.15, c.use[k]) : Math.min(0.75, c.use[k]); });
    elecs.filter((k) => c.elec[k].mal > 0).slice(1).forEach((k) => { c.elec[k].mal = 0; });
    const uses = LISTE_ORGANES.filter((k) => c.use[k] > 1), pannes = elecs.filter((k) => c.elec[k].mal > 0), fatigues: (Organe | Elec)[] = [...uses, ...pannes];
    // Une fois sur deux, un défaut est passé sous silence ; une fois sur trois, le compteur a été rajeuni.
    const tu = fatigues.length > 1 && h() < 0.5 ? fatigues[Math.floor(h() * fatigues.length)] : null;
    if (h() < 0.35) { const vrai = c.km; c.km = Math.round((vrai * (0.4 + 0.2 * h())) / 100) * 100; c.trafique = vrai - c.km; }
    // Révision oubliée : le moteur finira parfois par refuser de repartir, bien après le premier garage.
    if (uses.includes("revision") && h() < 0.5) c.sursis = 12 + 18 * h();
    const bosses = h() < 0.6 ? 0.08 + h() * 0.1 : 0;
    const texte = [ACCROCHES[Math.floor(h() * ACCROCHES.length)], ...(c.trafique ? [TRAFIQUE] : []), ...fatigues.filter((k) => k !== tu).map((k) => INDICES[k] ?? VOYANT), ...(c.sursis ? [DEMARRAGE] : []), ...(bosses ? [BOSSES] : [])];
    const essai = [...uses.map((k) => ESSAI[k]), ...(pannes.length ? ["Un voyant reste allumé au tableau de bord"] : []), ...(c.trafique ? [LUSTRE[p.genre]] : [])];
    const e = Boolean(f.electrique), noms = fatigues.map((k) => nomElement(k, e, false).toLowerCase()).join(", ").replace("abs", "ABS");
    const travaux = uses.reduce((s, k) => s + coutEntretien(k, neuf), 0) + pannes.reduce((s, k) => { const x = coutElec(k, neuf); return s + x.piece + x.main; }, 0);
    const constat = [
      c.trafique ? `Compteur trafiqué : environ ${(c.km + c.trafique).toLocaleString("fr-FR")} km réels` : "Compteur sincère",
      `À prévoir : ${noms}`, `Remise en état : environ ${travaux.toLocaleString("fr-FR")} €`,
      ...(c.sursis ? ["Sans révision, ce moteur finira par caler"] : []),
    ];
    return { id: f.id, prix: o.prix, carnet: c, fatigues, bosses, texte, essai, controle: { prix: Math.max(40, Math.round((neuf * 0.004) / 10) * 10), constat } };
  });
}
