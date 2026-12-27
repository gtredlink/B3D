/**
 * Marques et modèles affichés : noms inventés. On reconnaît l'esprit (pays, caractère, cylindrée), mais aucun nom ni sigle ne doit imiter
 * une marque ou un modèle déposé, même déformé (contrôlé par `tests/catalogue.test.ts`).
 * L'identifiant technique (`id`) d'un véhicule ne change jamais : sauvegardes, tests et portraits s'en servent.
 */
export interface Marque { nom: string; pays: string; enseigne: Enseigne }
/** Réseaux de concessionnaires : chacun vend plusieurs marques. */
export type Enseigne = "francaises" | "allemandes" | "italiennes" | "japonaises" | "americaines" | "britanniques" | "motosJapon" | "motosEurope";
export const ENSEIGNES: Record<Enseigne, { nom: string; slogan: string; couleur: number }> = {
  francaises: { nom: "Franco Autos", slogan: "Citadines et utilitaires", couleur: 0x1f4fa3 },
  allemandes: { nom: "Rhein Automobile", slogan: "Berlines et sportives allemandes", couleur: 0x2b2f36 },
  italiennes: { nom: "Scuderia Riviera", slogan: "Sportives italiennes et hypercars", couleur: 0xb3161c },
  japonaises: { nom: "Sakura Motors", slogan: "Japonaises, de la citadine à la GT", couleur: 0xd7dde3 },
  americaines: { nom: "Liberty Trucks & Muscle", slogan: "V8, pick-up et électriques", couleur: 0x1c3a63 },
  britanniques: { nom: "Crown & Fjord", slogan: "Anglaises et suédoises", couleur: 0x1d4a34 },
  motosJapon: { nom: "Rising Moto", slogan: "Motos japonaises", couleur: 0xc8102e },
  motosEurope: { nom: "Moto Continental", slogan: "Motos européennes, américaines et électriques", couleur: 0xe07b1a },
};

/** Marque → pays et enseigne qui la vend. Une marque de motos et de voitures a deux entrées (`Asahina`, `Isarwerk`, `Tsuruga`). */
const VOITURES_DE: Record<Exclude<Enseigne, "motosJapon" | "motosEurope">, Record<string, string>> = {
  francaises: { Lionceau: "France", Valmont: "France", Dieppoise: "France" },
  allemandes: { Wolfen: "Allemagne", Ringwald: "Allemagne", Isarwerk: "Allemagne", Sternau: "Allemagne", Zuffen: "Allemagne", Canto: "États-Unis" },
  italiennes: { Cavallari: "Italie", Toroni: "Italie", Meneghina: "Italie", Scorza: "Italie", Molsac: "France", Jadran: "Croatie" },
  japonaises: { Koromo: "Japon", Asahina: "Japon", Hiroka: "Japon", Kitano: "Japon", Mutsura: "Japon", Tsuruga: "Japon" },
  americaines: { Dearfield: "États-Unis", Bowman: "États-Unis", Hamtram: "États-Unis", Willow: "États-Unis", Faradis: "États-Unis" },
  britanniques: { Ashdown: "Royaume-Uni", Cowley: "Royaume-Uni", Dartley: "Royaume-Uni", Norrvik: "Suède" },
};
const MOTOS_DE: Record<"motosJapon" | "motosEurope", Record<string, string>> = {
  motosJapon: { Kazehama: "Japon", Asahina: "Japon", Akashiro: "Japon", Tsuruga: "Japon" },
  motosEurope: { Felsina: "Italie", Hinksford: "Royaume-Uni", Isarwerk: "Allemagne", Alpkraft: "Autriche", Vättern: "Suède", Noalese: "Italie", Varesina: "Italie", Redditch: "Inde", Milwood: "États-Unis", Voltane: "États-Unis", Motovolta: "Italie" },
};
const table = (d: Record<string, Record<string, string>>) => Object.entries(d).flatMap(([enseigne, l]) => Object.entries(l).map(([nom, pays]): Marque => ({ nom, pays, enseigne: enseigne as Enseigne })));
export const MARQUES: Record<"voiture" | "moto", readonly Marque[]> = { voiture: table(VOITURES_DE), moto: table(MOTOS_DE) };

/** id → « Marque|Modèle ». */
const NOMS_VOITURES: Record<string, string> = {
  citadine: "Wolfen|Piko 1.0", mistral: "Wolfen|Tarn 1.5", gti7: "Wolfen|Tarn Sport 220", gti: "Wolfen|Tarn X 320", tribu: "Wolfen|Tribu 7",
  massif: "Wolfen|Bergen 4×4", taxi_elec: "Wolfen|Elek Taxi", altair: "Ringwald|Kobalt 400", avant_rs: "Ringwald|Basalt Break 600", groupeb: "Ringwald|Ur-Kobalt Spéciale",
  luciole: "Lionceau|Luciole 1.2", s16: "Lionceau|Griffe 16S", facteur: "Valmont|Facteur 1.5", berlinette: "Dieppoise|Berlinette 1600", puce: "Asahina|Mame 660",
  libellule: "Asahina|Tonbo électrique", zephyr_r: "Asahina|Hayate 330", colibri: "Scorza|Colibri 165", quadri: "Meneghina|Fortuna V6", chamois: "Cowley|Chamois 1300",
  criquet: "Dartley|Criquet 2.0", sterling: "Ashdown|Sterling V8", fjord: "Norrvik|Fjord Break 2.3", bronco68: "Dearfield|Palomino 68", muscle_v8: "Dearfield|Palomino V8",
  baroudeur: "Dearfield|Mesa Désert", colosse: "Dearfield|Colosse V8", vipere: "Hamtram|Vandale 717", stingray: "Bowman|Kestrel V8", "4x4": "Willow|Ridge V6",
  griffe19: "Lionceau|Griffe 1.9", tarn1800: "Wolfen|Tarn 1800", grenadine16: "Valmont|Grenadine 16S", isar23: "Isarwerk|Isar 2.3 Homologation", isar343: "Isarwerk|Isar Coupé 343", kaminari: "Koromo|Kaminari 3.0", godai34: "Kitano|Godai 34", saetta: "Scorza|Saetta Integrale", raiden: "Asahina|Raiden V6",
  hachi: "Koromo|Hachi 1600", coupe: "Koromo|Kumo 2.0", onyx: "Koromo|Onyx 2.4", mx: "Hiroka|Soyo 1.6", brise: "Hiroka|Soyo 2.0",
  rallye: "Mutsura|Arashi Turbo", kitsune: "Kitano|Kitsune 400", kitsune_370: "Kitano|Kitsune 370", kitsune_240: "Kitano|Kitsune 240", godai: "Kitano|Godai 570",
  swift: "Tsuruga|Tsubame 1.6", mulet: "Tsuruga|Mulet 4×4", berline_l6: "Isarwerk|Isar L6", m4: "Isarwerk|Isar Coupé 510", riviera: "Sternau|Kurfürst V8 Cabriolet",
  taxi_diesel: "Sternau|Kontor Diesel Taxi", ambassade: "Sternau|Kontor 197", atelier: "Sternau|Kasten 2.2", gransport: "Cavallari|Dodici 800", corsaire: "Cavallari|Corsaro V8",
  quaranta: "Cavallari|Quaranta", belcanto: "Cavallari|Belcanto Targa", supercar: "Toroni|Novillo V10", tempete: "Toroni|Burrasca V12", urus: "Toroni|Bisonte V8",
  absolue: "Molsac|Absolue W16", nevada: "Jadran|Bura électrique", gt3rs: "Zuffen|Boxer Piste 4.0", endurance: "Zuffen|Boxer Biturbo", heritage: "Canto|Héritage 4.0",
  electrique: "Faradis|Arc Intégrale", eclair_sr: "Faradis|Arc Propulsion", eclair_y: "Faradis|Arc Cross", plaid: "Faradis|Foudre Triphase", foudre_x: "Faradis|Foudre Cross",
  monolithe: "Faradis|Monolithe", eclair_roadster: "Faradis|Éclair", eclair_r2: "Faradis|Éclair II",
};
const NOMS_MOTOS: Record<string, string> = {
  mono125: "Asahina|Sora 125", mono500: "Asahina|Alouette 500", alouette350: "Asahina|Alouette 350", grillon: "Asahina|Sora 300", pelerin: "Asahina|Pèlerin 1000",
  cigogne: "Asahina|Cigogne 1800", triple: "Kazehama|Triade 900", mesange_mt: "Kazehama|Mésange 700", supersport600: "Kazehama|Hayase 600", r1_cp4: "Kazehama|Hayase 1000",
  gt: "Kazehama|Tabi 1300", gerboise: "Kazehama|Gerboise 250", bouquetin: "Kazehama|Bouquetin 700", martinet125: "Kazehama|Martinet 125", moineau: "Akashiro|Moineau 250",
  libellule_400: "Akashiro|Libellule 400", circaete: "Akashiro|Circaète 1000", ouragan: "Akashiro|Ouragan Kompressor", crecerelle250: "Tsuruga|Crécerelle 250", gypaete: "Tsuruga|Gypaète 1000",
  hobereau: "Tsuruga|Hobereau 750", busard: "Tsuruga|Busard 1340", panigale_v4: "Felsina|Corsa V4", hyper950: "Felsina|Acrobata 950", vagabonde: "Felsina|Vagabonda 800",
  merle: "Felsina|Merlo 1000", autour: "Felsina|Astore 937", roadster: "Felsina|Astore 821", gerfaut: "Felsina|Girifalco V4", trail: "Hinksford|Rambler 900",
  hayase700: "Kazehama|Hayase 700", hayase900: "Kazehama|Hayase 900", goliath: "Kazehama|Goliath 1200", nobushi600: "Tsuruga|Nobushi 600", fauvette650: "Tsuruga|Fauvette 650", guepier600: "Asahina|Guêpier 600",
  quatuor750: "Asahina|Quatuor 750", caravane750: "Asahina|Caravane 750", goeland900: "Akashiro|Goéland 900", primadonna: "Felsina|Primadonna 900",
  bonneville: "Hinksford|Saltway 900", fleetway: "Hinksford|Fleetway 1200", brightway: "Hinksford|Brightway 1200", guepard: "Hinksford|Guépard 765", epervier: "Hinksford|Harrier 800", bourdon: "Hinksford|Bourdon 1200", daytona: "Hinksford|Sirocco 675",
  sportive: "Isarwerk|Falke 1000", chamois1200: "Isarwerk|Gämse 1200", mouflon: "Isarwerk|Mufflon 1250", grue: "Isarwerk|Kranich 1000", chacal: "Alpkraft|Schakal 690",
  supermotard: "Vättern|Motard 450", aspic: "Noalese|Aspide 1100", colibri125: "Varesina|Colibri 125", hirondelle: "Redditch|Hirondelle 350", custom: "Milwood|Prairie 1200",
  coyote: "Milwood|Coyote 883", mammouth: "Milwood|Mammoth 1900", hibou: "Milwood|Owl 1800", electrique: "Voltane|Volute", etincelle: "Voltane|Étincelle 11 kW",
  energica: "Motovolta|Eclissi",
};

/** Pose `nom` (complet), `marque` et `modele` sur les fiches ; une fiche oubliée garde son nom et se voit au test. */
export function baptiser<T extends { id: string; nom: string; marque?: string; modele?: string }>(genre: "voiture" | "moto", fiches: readonly T[]) {
  const noms = genre === "voiture" ? NOMS_VOITURES : NOMS_MOTOS;
  for (const f of fiches) {
    const n = noms[f.id];
    if (!n) continue;
    [f.marque, f.modele] = n.split("|");
    f.nom = `${f.marque} ${f.modele}`;
  }
}
export const marqueDe = (genre: "voiture" | "moto", nom?: string) => MARQUES[genre].find((m) => m.nom === nom);
