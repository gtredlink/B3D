/**
 * Marques et modèles affichés : noms inventés, proches de l'oreille mais jamais ceux d'un vrai constructeur.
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

/** Marque → pays et enseigne qui la vend. Une marque de motos et de voitures a deux entrées (`Hondo`, `BMV`, `Suzuka`). */
const VOITURES_DE: Record<Exclude<Enseigne, "motosJapon" | "motosEurope">, Record<string, string>> = {
  francaises: { Pigeot: "France", Renaut: "France", Alpyne: "France" },
  allemandes: { Volkstadt: "Allemagne", Audax: "Allemagne", BMV: "Allemagne", Merkedes: "Allemagne", Porscha: "Allemagne", Zinger: "États-Unis" },
  italiennes: { Ferrano: "Italie", Lamborgino: "Italie", "Alva Romeo": "Italie", Abarto: "Italie", Bugassi: "France", Rimek: "Croatie" },
  japonaises: { Toyama: "Japon", Hondo: "Japon", Mazuta: "Japon", Nissar: "Japon", Dattsun: "Japon", Subara: "Japon", Suzuka: "Japon" },
  americaines: { Fordham: "États-Unis", Chevrolay: "États-Unis", Dodger: "États-Unis", Jipp: "États-Unis", Telsa: "États-Unis" },
  britanniques: { "Asten Marvin": "Royaume-Uni", Minny: "Royaume-Uni", Caterhan: "Royaume-Uni", Volvar: "Suède" },
};
const MOTOS_DE: Record<"motosJapon" | "motosEurope", Record<string, string>> = {
  motosJapon: { Yamada: "Japon", Hondo: "Japon", Kawazaki: "Japon", Suzuka: "Japon" },
  motosEurope: { Ducatti: "Italie", Triomph: "Royaume-Uni", BMV: "Allemagne", KTN: "Autriche", Huskvarna: "Suède", Aprilla: "Italie", Cagliva: "Italie", "Royal Anfield": "Inde", "Harvey-Davison": "États-Unis", Zeno: "États-Unis", Enerjica: "Italie", Voltige: "France" },
};
const table = (d: Record<string, Record<string, string>>) => Object.entries(d).flatMap(([enseigne, l]) => Object.entries(l).map(([nom, pays]): Marque => ({ nom, pays, enseigne: enseigne as Enseigne })));
export const MARQUES: Record<"voiture" | "moto", readonly Marque[]> = { voiture: table(VOITURES_DE), moto: table(MOTOS_DE) };

/** id → « Marque|Modèle ». */
const NOMS_VOITURES: Record<string, string> = {
  citadine: "Volkstadt|Hop! 1.0 T", mistral: "Volkstadt|Golfe VII 1.5", gti7: "Volkstadt|Golfe VII GTI", gti: "Volkstadt|Golfe VIII R", tribu: "Volkstadt|Tourane 7", massif: "Volkstadt|Tiguar 4×4", taxi_elec: "Volkstadt|e-Taxi",
  altair: "Audax|SR3 400", avant_rs: "Audax|SR6 Break", groupeb: "Audax|Quattra S1 Groupe B",
  luciole: "Pigeot|2.8 PureTek", s16: "Pigeot|2.6 S16", facteur: "Renaut|Kangou", berlinette: "Alpyne|A 1600 S",
  puce: "Hondo|N-Uno 660", libellule: "Hondo|é", zephyr_r: "Hondo|Civix Type-X",
  colibri: "Abarto|500 S", quadri: "Alva Romeo|Julia Quadrifoglia",
  chamois: "Minny|Couper 1300 S", criquet: "Caterhan|Sept R500", sterling: "Asten Marvin|V8 Vantaja", fjord: "Volvar|240 Break",
  bronco68: "Fordham|Mustango 68 Fastback", muscle_v8: "Fordham|Mustango GT 5.0", baroudeur: "Fordham|Rangers Raptar", colosse: "Fordham|F-155 Raptar R",
  vipere: "Dodger|Challengeur Hellkat", stingray: "Chevrolay|Corvetta Z06", "4x4": "Jipp|Wranglar V6",
  hachi: "Toyama|Truena 86", coupe: "Toyama|GT 86 S", onyx: "Toyama|GR 86 X",
  mx: "Mazuta|MX-V 1.6", brise: "Mazuta|MX-V RS", rallye: "Subara|Imprezza WRX",
  kitsune: "Nissar|Z 400", kitsune_370: "Nissar|370 ZX", kitsune_240: "Dattsun|240 ZS", godai: "Nissar|GT-X R35",
  swift: "Suzuka|Swifty Sport 1.6", mulet: "Suzuka|Jimnik 4×4",
  berline_l6: "BMV|340 iX", m4: "BMV|M4 C",
  riviera: "Merkedes|C 63 Cabriolet", taxi_diesel: "Merkedes|E 200 D Taxi", ambassade: "Merkedes|E 220", atelier: "Merkedes|Sprintor",
  gransport: "Ferrano|812 Superfasta", corsaire: "Ferrano|F8 Tributa", quaranta: "Ferrano|F-40", belcanto: "Ferrano|F-355 GTS",
  supercar: "Lamborgino|Huracano V10", tempete: "Lamborgino|Aventadora SV", urus: "Lamborgino|Urux S",
  absolue: "Bugassi|Chirona W16", nevada: "Rimek|Nevara",
  gt3rs: "Porscha|911 GT3 RS", endurance: "Porscha|911 Turbo S", heritage: "Zinger|911 Héritage 4.0",
  electrique: "Telsa|Modèle 3 AWD", eclair_sr: "Telsa|Modèle 3 Propulsion", eclair_y: "Telsa|Modèle Y", plaid: "Telsa|Modèle S Triphase", foudre_x: "Telsa|Modèle X Triphase", monolithe: "Telsa|Cybertrack", eclair_roadster: "Telsa|Roadstar", eclair_r2: "Telsa|Roadstar II",
};
const NOMS_MOTOS: Record<string, string> = {
  mono125: "Hondo|CB 125 N", mono500: "Hondo|GB 500 TT", alouette350: "Hondo|GB 350 S", grillon: "Hondo|CB 300 N", pelerin: "Hondo|CBX 1000 RR-R", cigogne: "Hondo|Goldwind 1800",
  roadster: "Yamada|MT-08", triple: "Yamada|MT-09 S", mesange_mt: "Yamada|MT-07 N", supersport600: "Yamada|YZF-R6 X", r1_cp4: "Yamada|YZF-R1 X", gt: "Yamada|FJX 1300", gerboise: "Yamada|WR 250 E", bouquetin: "Yamada|Ténérif 700", martinet125: "Yamada|TZX 125",
  moineau: "Kawazaki|Ninjo 250", libellule_400: "Kawazaki|Ninjo ZX-4 RX", circaete: "Kawazaki|Ninjo ZX-10 X", ouragan: "Kawazaki|Ninjo H2 K",
  crecerelle250: "Suzuka|RGX 250 Gamma", gypaete: "Suzuka|GSX-1000 R", hobereau: "Suzuka|GSX-750 R", busard: "Suzuka|Hayabuza 1340",
  panigale_v4: "Ducatti|Panigala V4 S", hyper950: "Ducatti|Hypermotarde 950", vagabonde: "Ducatti|Scrambla 800", merle: "Ducatti|Sport 1000 Café", autour: "Ducatti|Monstra 937", gerfaut: "Ducatti|Multistrata V4",
  trail: "Triomph|Scrambler 900", bonneville: "Triomph|Bonnevilla T100", guepard: "Triomph|Street Tripla 765", epervier: "Triomph|Tigre 800 XC", bourdon: "Triomph|Speed Tripla 1200", daytona: "Triomph|Daytonia 675",
  sportive: "BMV|S 1000 RX", chamois1200: "BMV|R 1200 GX", mouflon: "BMV|R 1250 GX", grue: "BMV|S 1000 XL",
  chacal: "KTN|690 SM-R", supermotard: "Huskvarna|FS 450 S", aspic: "Aprilla|RSV4 1100 X", colibri125: "Cagliva|Mitto 125", hirondelle: "Royal Anfield|Classique 350",
  custom: "Harvey-Davison|Sportstar 1200", coyote: "Harvey-Davison|Irone 883", mammouth: "Harvey-Davison|Breakaut 117", hibou: "Harvey-Davison|Softel Slim S",
  electrique: "Zeno|SR/E", energica: "Enerjica|Égo", etincelle: "Voltige|11 kW",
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
