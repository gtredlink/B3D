// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Familles de véhicules : un même modèle vendu avec plusieurs moteurs et boîtes. Chaque version reste une fiche complète avec son identifiant
 * (sauvegardes, garage, cote, pannes, son et circulation n'ont rien de particulier à savoir) ; la famille ne sert qu'à les présenter ensemble.
 * Une fiche sans famille se comporte comme une famille d'elle seule. Seules les combinaisons moteur et boîte réellement vendues sont inscrites.
 */
export interface Famille {
  /** Nom commun, sans la marque. */
  nom: string;
  /** Libellé court de la motorisation : deux boîtes d'un même moteur le partagent. */
  version: string;
  /** Ordre de présentation, du plus modeste au plus sportif. */
  rang: number;
  boite?: string;
  /** Forme de caisse quand le modèle en a plusieurs ; absente : « 5 portes ». */
  caisse?: string;
  /** Version sportive d'origine : voix plus présente et bruit grave au passage en double embrayage. */
  sport?: boolean;
  /** Chiffres constructeur affichés au choix : 0 à 100 km/h (s), consommation mixte (L ou kWh aux 100 km). */
  zeroCent?: number;
  conso?: number;
  /** Version présentée d'abord, tant que le joueur n'en conduit pas une autre. */
  vedette?: boolean;
}

type Genre = "voiture" | "moto";
type Fiche = { id: string; famille?: Famille };

export const FAMILLES: Record<Genre, Record<string, Famille>> = {
  voiture: {
    tarn7_10: { nom: "Tarn 7", version: "1.0 essence 110", rang: 1, boite: "Manuelle 6", zeroCent: 9.9, conso: 4.8 },
    tarn7_10a: { nom: "Tarn 7", version: "1.0 essence 110", rang: 1.5, boite: "Double embrayage 7", zeroCent: 9.9, conso: 4.8 },
    mistral: { nom: "Tarn 7", version: "1.5 essence 150", rang: 1.8, boite: "Manuelle 6", zeroCent: 8.3, conso: 5.1 },
    tarn7_15a: { nom: "Tarn 7", version: "1.5 essence 150", rang: 1.85, boite: "Double embrayage 7", zeroCent: 8.3, conso: 5.0 },
    tarn7_15sw: { nom: "Tarn 7", version: "1.5 essence 150", rang: 1.9, boite: "Double embrayage 7", caisse: "Break", zeroCent: 8.7, conso: 5.1 },
    tarn7_16d: { nom: "Tarn 7", version: "1.6 diesel 115", rang: 2, boite: "Manuelle 5", zeroCent: 10.2, conso: 4.1 },
    tarn7_16da: { nom: "Tarn 7", version: "1.6 diesel 115", rang: 2.5, boite: "Double embrayage 7", zeroCent: 10.5, conso: 3.9 },
    tarn7_20d: { nom: "Tarn 7", version: "2.0 diesel 150", rang: 3, boite: "Manuelle 6", zeroCent: 8.6, conso: 4.2 },
    tarn7_20da: { nom: "Tarn 7", version: "2.0 diesel 150", rang: 3.5, boite: "Double embrayage 7", zeroCent: 8.6, conso: 4.5 },
    tarn7_20sw: { nom: "Tarn 7", version: "2.0 diesel 150", rang: 3.6, boite: "Double embrayage 7", caisse: "Break", zeroCent: 8.9, conso: 4.6 },
    tarn7_elec: { nom: "Tarn 7", version: "Électrique 136", rang: 3.7, boite: "Directe", zeroCent: 9.6, conso: 15.3 },
    tarn7_gtdm: { nom: "Tarn 7", version: "Sport diesel 184", rang: 3.8, boite: "Manuelle 6", sport: true, zeroCent: 7.5, conso: 4.2 },
    tarn7_gtd: { nom: "Tarn 7", version: "Sport diesel 184", rang: 3.9, boite: "Double embrayage 6", sport: true, zeroCent: 7.5, conso: 4.5 },
    gti7_m: { nom: "Tarn 7", version: "Sport 220", rang: 4, boite: "Manuelle 6", sport: true, zeroCent: 6.5, conso: 6.0 },
    gti7: { nom: "Tarn 7", version: "Sport 220", rang: 4.5, boite: "Double embrayage 6", sport: true, zeroCent: 6.5, conso: 6.4 },
    gti7_230m: { nom: "Tarn 7", version: "Sport 230", rang: 4.6, boite: "Manuelle 6", sport: true, zeroCent: 6.5, conso: 6.0 },
    gti7_230: { nom: "Tarn 7", version: "Sport 230", rang: 4.7, boite: "Double embrayage 6", sport: true, zeroCent: 6.4, conso: 6.5 },
    gti7_245m: { nom: "Tarn 7", version: "Sport 245", rang: 4.8, boite: "Manuelle 6", sport: true, zeroCent: 6.2, conso: 6.6 },
    gti7_245: { nom: "Tarn 7", version: "Sport 245", rang: 4.9, boite: "Double embrayage 7", sport: true, zeroCent: 6.2, conso: 6.3 },
    gti7_265m: { nom: "Tarn 7", version: "Sport 265 Piste", rang: 4.92, boite: "Manuelle 6", sport: true, zeroCent: 6.3, conso: 6.9 },
    gti7_265: { nom: "Tarn 7", version: "Sport 265 Piste", rang: 4.94, boite: "Double embrayage 6", sport: true, zeroCent: 6.3, conso: 6.9 },
    gti7_290: { nom: "Tarn 7", version: "Sport 290 Coupe", rang: 4.96, boite: "Double embrayage 7", sport: true, zeroCent: 5.6, conso: 6.7 },
    tarn7_x: { nom: "Tarn 7", version: "X 310", rang: 5, boite: "Manuelle 6", sport: true, zeroCent: 5.1, conso: 7.9 },
    tarn7_xa: { nom: "Tarn 7", version: "X 310", rang: 5.5, boite: "Double embrayage 7", sport: true, zeroCent: 4.6, conso: 7.0 },
    tarn7_xsw: { nom: "Tarn 7", version: "X 310", rang: 5.6, boite: "Double embrayage 7", caisse: "Break", sport: true, zeroCent: 4.8, conso: 7.2 },
    griffe2_11: { nom: "Griffe II", version: "1.1 essence 60", rang: 1, boite: "Manuelle 5", caisse: "3 portes", zeroCent: 15.2, conso: 5.8 },
    griffe2_14: { nom: "Griffe II", version: "1.4 essence 75", rang: 2, boite: "Manuelle 5", zeroCent: 13.3, conso: 6.0 },
    griffe2_sw14: { nom: "Griffe II", version: "1.4 essence 75", rang: 2.1, boite: "Manuelle 5", caisse: "Break", zeroCent: 13.9, conso: 6.3 },
    griffe2_14v: { nom: "Griffe II", version: "1.4 essence 88", rang: 3, boite: "Manuelle 5", zeroCent: 11.8, conso: 6.3 },
    griffe2_16: { nom: "Griffe II", version: "1.6 essence 110", rang: 4, boite: "Manuelle 5", zeroCent: 10.2, conso: 6.6 },
    griffe2_16a: { nom: "Griffe II", version: "1.6 essence 110", rang: 4.1, boite: "Automatique 4", zeroCent: 11.8, conso: 7.1 },
    griffe2_sw16: { nom: "Griffe II", version: "1.6 essence 110", rang: 4.2, boite: "Manuelle 5", caisse: "Break", zeroCent: 10.8, conso: 6.7 },
    griffe2_cc16: { nom: "Griffe II", version: "1.6 essence 110", rang: 4.3, boite: "Manuelle 5", caisse: "Coupé-cabriolet", zeroCent: 11.0, conso: 6.8 },
    griffe2_cc16a: { nom: "Griffe II", version: "1.6 essence 110", rang: 4.4, boite: "Automatique 4", caisse: "Coupé-cabriolet", zeroCent: 12.8, conso: 7.3 },
    griffe2_14d: { nom: "Griffe II", version: "1.4 diesel 70", rang: 5, boite: "Manuelle 5", zeroCent: 13.5, conso: 4.3 },
    griffe2_20d: { nom: "Griffe II", version: "2.0 diesel 90", rang: 6, boite: "Manuelle 5", zeroCent: 12.2, conso: 4.9 },
    griffe2_sw20d: { nom: "Griffe II", version: "2.0 diesel 90", rang: 6.1, boite: "Manuelle 5", caisse: "Break", zeroCent: 12.8, conso: 5.1 },
    griffe2_16d: { nom: "Griffe II", version: "1.6 diesel 110", rang: 7, boite: "Manuelle 5", zeroCent: 10.0, conso: 4.8 },
    griffe2_cc16d: { nom: "Griffe II", version: "1.6 diesel 110", rang: 7.1, boite: "Manuelle 5", caisse: "Coupé-cabriolet", zeroCent: 11.1, conso: 4.9 },
    s16: { nom: "Griffe II", version: "Sport 137", rang: 8, boite: "Manuelle 5", caisse: "3 portes", sport: true, zeroCent: 8.2, conso: 8.0 },
    griffe2_cc20: { nom: "Griffe II", version: "Sport 137", rang: 8.1, boite: "Manuelle 5", caisse: "Coupé-cabriolet", sport: true, zeroCent: 9.3, conso: 8.2 },
    griffe2_rc: { nom: "Griffe II", version: "Sport 177", rang: 9, boite: "Manuelle 5", caisse: "3 portes", sport: true, zeroCent: 7.4, conso: 8.4 },
    farallon: { nom: "Farallón", version: "1.5 essence 150", rang: 1, boite: "Manuelle 6", zeroCent: 8.9, conso: 6.4 },
    farallon_a: { nom: "Farallón", version: "1.5 essence 150", rang: 1.5, boite: "Double embrayage 7", zeroCent: 8.9, conso: 6.8 },
    farallon_hr: { nom: "Farallón", version: "Rechargeable 245", rang: 2, boite: "Automatique 6", sport: true, zeroCent: 7.0, conso: 1.5 },
    farallon_x: { nom: "Farallón", version: "2.0 intégrale 310", rang: 3, boite: "Double embrayage 7", sport: true, zeroCent: 4.9, conso: 8.5 },
    farallon_c: { nom: "Farallón", version: "Cinq cylindres 390", rang: 4, boite: "Double embrayage 7", sport: true, zeroCent: 4.2, conso: 10.2 },
    berl2_252l: { nom: "Berlinette II", version: "252 Essentielle", rang: 1, boite: "Double embrayage 7", caisse: "Coupé", zeroCent: 4.5, conso: 6.7 },
    berlinette250: { nom: "Berlinette II", version: "252 Première", rang: 2, boite: "Double embrayage 7", caisse: "Coupé", zeroCent: 4.5, conso: 6.7 },
    berl2_252v: { nom: "Berlinette II", version: "252 Voyage", rang: 3, boite: "Double embrayage 7", caisse: "Coupé", zeroCent: 4.5, conso: 6.8 },
    berl2_292: { nom: "Berlinette II", version: "292 Sport", rang: 4, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 4.4 },
    berl2_292v: { nom: "Berlinette II", version: "292 Grand Voyage", rang: 5, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 4.4 },
    berl2_300v: { nom: "Berlinette II", version: "300 Grand Voyage", rang: 6, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 4.2, conso: 6.8 },
    berl2_300: { nom: "Berlinette II", version: "300 Sport", rang: 7, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 4.2, conso: 6.8 },
    berl2_300a: { nom: "Berlinette II", version: "300 Sport Aéro", rang: 8, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 4.2, conso: 6.8 },
    berl2_300s: { nom: "Berlinette II", version: "300 Sprint", rang: 9, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 4.2, conso: 6.9 },
    berl2_300p: { nom: "Berlinette II", version: "300 Piste", rang: 10, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 3.9 },
    berl2_300c: { nom: "Berlinette II", version: "300 Piste Corniche", rang: 11, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 3.9 },
    berl2_300e: { nom: "Berlinette II", version: "300 Piste Nocturne", rang: 12, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 3.9 },
    berl2_345: { nom: "Berlinette II", version: "345 Apogée", rang: 13, boite: "Double embrayage 6", caisse: "Coupé", sport: true, zeroCent: 3.8 },
    berl2_270k: { nom: "Berlinette II", version: "270 Coupe", rang: 14, boite: "Séquentielle 6", caisse: "Coupé", sport: true },
    berl2_350k: { nom: "Berlinette II", version: "350 Compétition", rang: 15, boite: "Séquentielle 6", caisse: "Coupé", sport: true },
    eclair_sr: { nom: "Arc", version: "Propulsion", rang: 1, boite: "Directe", zeroCent: 6.1, conso: 13.2 },
    electrique: { nom: "Arc", version: "Intégrale", rang: 2, boite: "Directe", zeroCent: 4.4, conso: 14.0 },
    arc_perf: { nom: "Arc", version: "Performance", rang: 3, boite: "Directe", sport: true, zeroCent: 3.1, conso: 16.5 },
    boxer1_t: { nom: "Boxer I", version: "2.4 à air 130", rang: 1, boite: "Manuelle 5", caisse: "Coupé", sport: true, zeroCent: 9.5, conso: 12 },
    boxer1_s: { nom: "Boxer I", version: "2.4 à air 190", rang: 2, boite: "Manuelle 5", caisse: "Coupé", sport: true, zeroCent: 7.2, conso: 14 },
    boxer1_rs: { nom: "Boxer I", version: "2.7 Allégée 210", rang: 3, boite: "Manuelle 5", caisse: "Coupé", sport: true, zeroCent: 5.9, conso: 14 },
    boxer2_30: { nom: "Boxer II", version: "3.0 à air 204", rang: 1, boite: "Manuelle 5", caisse: "Coupé", sport: true, zeroCent: 6.7, conso: 11.5 },
    boxer2_32: { nom: "Boxer II", version: "3.2 à air 231", rang: 2, boite: "Manuelle 5", caisse: "Coupé", sport: true, zeroCent: 6.1, conso: 11 },
    boxer2_t: { nom: "Boxer II", version: "3.3 Turbo à air 300", rang: 3, boite: "Manuelle 4", caisse: "Coupé", sport: true, zeroCent: 5.3, conso: 14.5 },
    boxer3_c: { nom: "Boxer III", version: "3.6 à air 250", rang: 1, boite: "Manuelle 5", caisse: "Coupé", sport: true, zeroCent: 5.7, conso: 11.5 },
    boxer3_rs: { nom: "Boxer III", version: "3.6 Allégée 260", rang: 2, boite: "Manuelle 5", caisse: "Coupé", sport: true, zeroCent: 5.3, conso: 11.5 },
    boxer3_t: { nom: "Boxer III", version: "3.6 Turbo à air 360", rang: 3, boite: "Manuelle 5", caisse: "Coupé", sport: true, zeroCent: 4.8, conso: 14.5 },
    boxer4_c: { nom: "Boxer IV", version: "3.6 à air 285", rang: 1, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 5.4, conso: 11.4 },
    boxer4_rs: { nom: "Boxer IV", version: "3.8 Allégée 300", rang: 2, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 5.0, conso: 11.8 },
    boxer4_t: { nom: "Boxer IV", version: "3.6 biturbo à air 408", rang: 3, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 4.5, conso: 15.7 },
    boxer4_clubt: { nom: "Boxer IV", version: "Club Turbo 430", rang: 4, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 4.4, conso: 15.8 },
    boxer5_c: { nom: "Boxer V", version: "3.4 300", rang: 1, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 5.2, conso: 11.8 },
    boxer5_club: { nom: "Boxer V", version: "Club 381", rang: 2, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 4.5, conso: 12.9 },
    boxer5_t: { nom: "Boxer V", version: "Turbo 420", rang: 3, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 4.2, conso: 12.9 },
    boxer5_clubt: { nom: "Boxer V", version: "Club Turbo 462", rang: 4, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 4.1, conso: 12.9 },
    boxer6_c: { nom: "Boxer VI", version: "3.6 325", rang: 1, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 5.0, conso: 11.0 },
    boxer6_s: { nom: "Boxer VI", version: "3.8 355", rang: 2, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 4.8, conso: 11.5 },
    boxer6_sa: { nom: "Boxer VI", version: "3.8 injection directe 385", rang: 3, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 4.5, conso: 10.2 },
    boxer6_club: { nom: "Boxer VI", version: "Club 415", rang: 4, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 4.3, conso: 12.8 },
    boxer6_t: { nom: "Boxer VI", version: "Turbo 480", rang: 5, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 3.9, conso: 12.8 },
    crotale4: { nom: "Crotale IV", version: "8.4 600", rang: 1, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 3.9, conso: 16.5 },
    crotale4_piste: { nom: "Crotale IV", version: "Piste 8.4 600", rang: 2, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 3.6, conso: 17.5 },
    crotale5: { nom: "Crotale V", version: "8.4 640", rang: 1, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 3.5, conso: 15.7 },
    crotale5_piste: { nom: "Crotale V", version: "Piste Extrême 645", rang: 2, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 3.4, conso: 18.0 },
    kanade: { nom: "Kanadé", version: "V10 560", rang: 1, boite: "Automatique 6", caisse: "Coupé", sport: true, zeroCent: 3.7, conso: 16.3 },
    kanade_piste: { nom: "Kanadé", version: "Circuit 570", rang: 2, boite: "Automatique 6", caisse: "Coupé", sport: true, zeroCent: 3.6, conso: 16.8 },
    quaranta: { nom: "Quaranta", version: "V8 478", rang: 1, boite: "Manuelle 5", caisse: "Coupé" },
    quaranta_lm: { nom: "Quaranta", version: "Corsa 720", rang: 2, boite: "Manuelle 5", caisse: "Coupé", sport: true },
    boxer7_s: { nom: "Boxer VII", version: "3.8 400", rang: 1, boite: "Manuelle 7", caisse: "Coupé", sport: true, zeroCent: 4.5, conso: 9.5 },
    boxer7_sa: { nom: "Boxer VII", version: "3.8 400", rang: 1.5, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 4.3, conso: 8.7 },
    boxer7_s2: { nom: "Boxer VII", version: "3.0 biturbo 420", rang: 2, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 4.1, conso: 8.7 },
    boxer7_club: { nom: "Boxer VII", version: "Club 500", rang: 3, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 3.4, conso: 12.7 },
    boxer7_clubt: { nom: "Boxer VII", version: "Club Turbo 700", rang: 4, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 2.8, conso: 11.8 },
    boxer8_c: { nom: "Boxer VIII", version: "3.0 biturbo 385", rang: 1, boite: "Double embrayage 8", caisse: "Coupé", sport: true, zeroCent: 4.2, conso: 9.9 },
    boxer8_s: { nom: "Boxer VIII", version: "3.0 biturbo 450", rang: 2, boite: "Double embrayage 8", caisse: "Coupé", sport: true, zeroCent: 3.7, conso: 9.9 },
    boxer8_gts: { nom: "Boxer VIII", version: "3.0 biturbo 480", rang: 3, boite: "Double embrayage 8", caisse: "Coupé", sport: true, zeroCent: 3.4, conso: 10.7 },
    boxer8_club: { nom: "Boxer VIII", version: "Club 510", rang: 4, boite: "Double embrayage 7", caisse: "Coupé", sport: true, zeroCent: 3.4, conso: 13.0 },
    boxer8_ts: { nom: "Boxer VIII", version: "Turbo 650", rang: 5, boite: "Double embrayage 8", caisse: "Coupé", sport: true, zeroCent: 2.7, conso: 11.1 },
    estu2_12: { nom: "Estuaire II", version: "1.2 essence 130", rang: 1, boite: "Manuelle 6", zeroCent: 9.6, conso: 4.8 },
    estu2_12a: { nom: "Estuaire II", version: "1.2 essence 130", rang: 1.5, boite: "Automatique 8", zeroCent: 9.6, conso: 5.2 },
    estuaire: { nom: "Estuaire II", version: "1.6 diesel 120", rang: 2, boite: "Manuelle 6", zeroCent: 9.7, conso: 3.6 },
    estu2_15d: { nom: "Estuaire II", version: "1.5 diesel 130", rang: 2.5, boite: "Automatique 8", zeroCent: 9.4, conso: 3.8 },
    estu2_sw: { nom: "Estuaire II", version: "1.5 diesel 130", rang: 2.6, boite: "Automatique 8", caisse: "Break", zeroCent: 9.8, conso: 3.9 },
    estu2_thp: { nom: "Estuaire II", version: "GT essence 205", rang: 3, boite: "Manuelle 6", sport: true, zeroCent: 7.5, conso: 5.6 },
    estu2_gtd: { nom: "Estuaire II", version: "GT diesel 180", rang: 3.5, boite: "Automatique 6", sport: true, zeroCent: 8.4, conso: 4.1 },
    estu2_s250: { nom: "Estuaire II", version: "Sport 250", rang: 4, boite: "Manuelle 6", sport: true, zeroCent: 6.2, conso: 6.0 },
    estu2_s270: { nom: "Estuaire II", version: "Sport 270", rang: 5, boite: "Manuelle 6", sport: true, zeroCent: 6.0, conso: 6.0 },
    estu2_s263: { nom: "Estuaire II", version: "Sport 263, restylée", rang: 6, boite: "Manuelle 6", sport: true, zeroCent: 6.0, conso: 6.5 },
    estu3_12: { nom: "Estuaire III", version: "1.2 essence 130", rang: 1, boite: "Automatique 8", zeroCent: 9.7, conso: 5.8 },
    estu3_sw: { nom: "Estuaire III", version: "1.2 essence 130", rang: 1.5, boite: "Automatique 8", caisse: "Break", zeroCent: 10.0, conso: 5.9 },
    estu3_15d: { nom: "Estuaire III", version: "1.5 diesel 130", rang: 2, boite: "Automatique 8", zeroCent: 10.6, conso: 4.5 },
    estu3_hr180: { nom: "Estuaire III", version: "Rechargeable 180", rang: 3, boite: "Automatique 8", zeroCent: 7.6, conso: 1.1 },
    estu3_hr225: { nom: "Estuaire III", version: "Rechargeable 225", rang: 4, boite: "Automatique 8", sport: true, zeroCent: 7.5, conso: 1.2 },
    estu3_elec: { nom: "Estuaire III", version: "Électrique 156", rang: 5, boite: "Directe", zeroCent: 9.8, conso: 14.5 },
    arceau_200: { nom: "Arceau", version: "1.6 essence 200", rang: 1, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 7.5, conso: 6.7 },
    arceau_r: { nom: "Arceau", version: "Sport 270", rang: 2, boite: "Manuelle 6", caisse: "Coupé", sport: true, zeroCent: 5.9, conso: 6.3 },
    // Identifiants d'origine conservés ; boîte non nommée pour garder leur réglage de boîte actuel.
    gt3rs: { nom: "Boxer VIII", version: "Piste 4.0", rang: 4.5, vedette: true, caisse: "Coupé", sport: true, zeroCent: 3.2, conso: 13.4 },
    endurance: { nom: "Boxer VIII", version: "Biturbo hybride 711", rang: 6, caisse: "Coupé", sport: true, zeroCent: 2.5, conso: 11.7 },
  },
  moto: {
    mesange_mt14: { nom: "Mésange 700", version: "2014 à 2017, 75 ch", rang: 1, boite: "Manuelle 6", zeroCent: 3.8, conso: 4.3 },
    mesange_mt18: { nom: "Mésange 700", version: "2018 à 2020, 75 ch", rang: 2, boite: "Manuelle 6", zeroCent: 3.8, conso: 4.3 },
    mesange_mt: { nom: "Mésange 700", version: "2021 à 2024, 73 ch", rang: 3, boite: "Manuelle 6", zeroCent: 3.8, conso: 4.2 },
    mesange_mt25: { nom: "Mésange 700", version: "Depuis 2025, 73 ch", rang: 4, boite: "Manuelle 6", zeroCent: 3.8, conso: 4.2 },
    mesange_mt25a: { nom: "Mésange 700", version: "Depuis 2025, 73 ch", rang: 4, boite: "Robotisée 6", zeroCent: 3.8, conso: 4.2 },
    tiercelet650: { nom: "Tiercelet 650", version: "2019 à 2023, 95 ch", rang: 1, boite: "Manuelle 6", zeroCent: 3.8, conso: 4.9 },
    tiercelet650_24: { nom: "Tiercelet 650", version: "Depuis 2024, 95 ch", rang: 2, boite: "Embrayage piloté 6", zeroCent: 3.8, conso: 4.9 },
    burle_rs: { nom: "Burle 1000", version: "Nue", rang: 1, boite: "Manuelle 6", zeroCent: 3.3, conso: 6.5, vedette: true },
    burle_cr: { nom: "Burle 1000", version: "Café", rang: 2, boite: "Manuelle 6", zeroCent: 3.4, conso: 6.5 },
    burle_sc: { nom: "Burle 1000", version: "Terre", rang: 3, boite: "Manuelle 6", zeroCent: 3.7, conso: 5.4 },
    burle_ss: { nom: "Burle 1000", version: "Ville", rang: 4, boite: "Manuelle 6", conso: 7 },
    burle_mn: { nom: "Burle 1000", version: "Minuit", rang: 5, boite: "Manuelle 6", zeroCent: 3.8, conso: 6.9 },
    burle_gn: { nom: "Burle 1000", version: "Gravenoire", rang: 6, boite: "Manuelle 6", sport: true },
  },
};

/** Pose `famille` sur les fiches inscrites. */
export function apparenter(genre: Genre, fiches: readonly Fiche[]) {
  for (const f of fiches) { const x = FAMILLES[genre][f.id]; if (x) f.famille = x; }
}

export const cleFamille = (f: Fiche) => f.famille?.nom ?? f.id;

/** Un groupe par famille, versions dans l'ordre du rang ; les groupes gardent l'ordre de leur première fiche. */
export function regrouper<T extends Fiche>(fiches: readonly T[]): T[][] {
  const g = new Map<string, T[]>();
  for (const f of fiches) { const k = cleFamille(f), l = g.get(k); if (l) l.push(f); else g.set(k, [f]); }
  return [...g.values()].map((l) => l.sort((a, b) => (a.famille?.rang ?? 0) - (b.famille?.rang ?? 0)));
}

/** Motorisations d'un groupe, sans doublon. */
export const motorisations = (g: readonly Fiche[]) => [...new Set(g.map((f) => f.famille?.version ?? f.id))];
/** Versions d'une motorisation : une par boîte proposée. */
export const boitesDe = <T extends Fiche>(g: readonly T[], version: string) => g.filter((f) => (f.famille?.version ?? f.id) === version);
/** Générations d'un modèle au moteur inchangé : le choix se fait sur l'année, pas sur la motorisation. */
export const parGeneration = (g: readonly (Fiche & { architecture: string })[]) => motorisations(g).length > 1 && new Set(g.map((f) => f.architecture)).size === 1 && g.every((f) => /\b(19|20)\d\d\b/.test(f.famille?.version ?? ""));
export const CAISSE = "5 portes";
export const caisseDe = (f: Fiche) => f.famille?.caisse ?? CAISSE;
/** La version demandée, avec la même caisse puis la même boîte si elles existent pour ce moteur. */
export function versionDe<T extends Fiche>(g: readonly T[], version: string, boite?: string, caisse = CAISSE): T {
  const l = boitesDe(g, version), note = (f: T) => (caisseDe(f) === caisse ? 2 : 0) + (f.famille?.boite === boite ? 1 : 0);
  return [...l].sort((a, b) => note(b) - note(a))[0] ?? g[0];
}
