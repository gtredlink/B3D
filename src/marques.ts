// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Marques et modèles affichés : noms inventés. La marque garde seulement l'initiale de celle qui l'inspire. On reconnaît l'esprit (pays, caractère, cylindrée), mais aucun nom ni sigle ne doit imiter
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
  japonaises: { nom: "Sakura Motors", slogan: "Asiatiques, de la citadine à la GT", couleur: 0xd7dde3 },
  americaines: { nom: "Liberty Trucks & Muscle", slogan: "V8, pick-up et électriques", couleur: 0x1c3a63 },
  britanniques: { nom: "Crown & Fjord", slogan: "Anglaises et suédoises", couleur: 0x1d4a34 },
  motosJapon: { nom: "Rising Moto", slogan: "Motos japonaises", couleur: 0xc8102e },
  motosEurope: { nom: "Moto Continental", slogan: "Motos européennes, américaines et électriques", couleur: 0xe07b1a },
};

/** Marque → pays et enseigne qui la vend. Une marque de motos et de voitures a deux entrées (`Harukaze`, `Brennwald`, `Shiranami`). */
const VOITURES_DE: Record<Exclude<Enseigne, "motosJapon" | "motosEurope">, Record<string, string>> = {
  francaises: { Pontvallier: "France", Rochevert: "France", Arvenne: "France", Cévenole: "France", Dumbrava: "Roumanie" },
  allemandes: { Varnholt: "Allemagne", Arnfeld: "Allemagne", Brennwald: "Allemagne", Markstein: "Allemagne", Pfalzer: "Allemagne", Solvang: "États-Unis", Sumavia: "Tchéquie", Cierzo: "Espagne" },
  italiennes: { Fioravalle: "Italie", Leonazzi: "Italie", Arconati: "Italie", Aculeo: "Italie", Fornace: "Italie", Montaldi: "Italie", Baronval: "France", Rovinska: "Croatie" },
  japonaises: { Tsukimori: "Japon", Harukaze: "Japon", Momijima: "Japon", Nagihara: "Japon", Shirogane: "Japon", Shiranami: "Japon", Bixiao: "Chine", Muyun: "Chine", Lumikaze: "Japon", Haneul: "Corée du Sud", Karam: "Corée du Sud" },
  americaines: { Fairbrook: "États-Unis", Crestmore: "États-Unis", Dunridge: "États-Unis", Jackridge: "États-Unis", Tamarack: "États-Unis" },
  britanniques: { Ashdown: "Royaume-Uni", Marlowe: "Royaume-Uni", Coldbrook: "Royaume-Uni", Larkmoor: "Royaume-Uni", Jevington: "Royaume-Uni", Vintersund: "Suède" },
};
const MOTOS_DE: Record<"motosJapon" | "motosEurope", Record<string, string>> = {
  motosJapon: { Yukimori: "Japon", Harukaze: "Japon", Kazahiro: "Japon", Shiranami: "Japon" },
  motosEurope: { Domenara: "Italie", Thornbury: "Royaume-Uni", Brennwald: "Allemagne", Karwendel: "Autriche", Högsund: "Suède", Adrasto: "Italie", Castelvero: "Italie", Redditch: "Inde", Hawkridge: "États-Unis", Zélane: "États-Unis", Estravolta: "Italie", Tournemire: "France",
    Rönnby: "Suède", Uttara: "Inde", Shanfeng: "Chine", Veilong: "Chine", Cuiniao: "Chine", Kongque: "Chine", Lodestone: "États-Unis", Castorel: "Canada", Vernhac: "France" },
};
const table = (d: Record<string, Record<string, string>>) => Object.entries(d).flatMap(([enseigne, l]) => Object.entries(l).map(([nom, pays]): Marque => ({ nom, pays, enseigne: enseigne as Enseigne })));
export const MARQUES: Record<"voiture" | "moto", readonly Marque[]> = { voiture: table(VOITURES_DE), moto: table(MOTOS_DE) };

/** Marques sans vendeur : leurs véhicules se prêtent (karts.ts), aucune concession ne les expose. */
export const MARQUES_PRETEES: readonly { nom: string; pays: string }[] = [{ nom: "Rasebitume", pays: "France" }];

/** id → « Marque|Modèle ». */
const NOMS_VOITURES: Record<string, string> = {
  embrun: "Sumavia|Embrun 85", dorade: "Bixiao|Dorade", otarie: "Bixiao|Otarie 82", comete: "Muyun|Comète 64", iris: "Haneul|Iris 84", esker: "Karam|Esker 81",
  citadine: "Varnholt|Piko 1.0", mistral: "Varnholt|Tarn 7 1.5", gti7: "Varnholt|Tarn 7 Sport 220 auto", gti: "Varnholt|Tarn 8 X 320", tarn7_10: "Varnholt|Tarn 7 1.0", tarn7_10a: "Varnholt|Tarn 7 1.0 auto", tarn7_16d: "Varnholt|Tarn 7 1.6 diesel", tarn7_16da: "Varnholt|Tarn 7 1.6 diesel auto", tarn7_20d: "Varnholt|Tarn 7 2.0 diesel", tarn7_20da: "Varnholt|Tarn 7 2.0 diesel auto", gti7_m: "Varnholt|Tarn 7 Sport 220", gti7_230: "Varnholt|Tarn 7 Sport 230 auto", gti7_230m: "Varnholt|Tarn 7 Sport 230", gti7_245: "Varnholt|Tarn 7 Sport 245 auto", gti7_245m: "Varnholt|Tarn 7 Sport 245", tarn7_x: "Varnholt|Tarn 7 X 310", tarn7_xa: "Varnholt|Tarn 7 X 310 auto", tarn7_xsw: "Varnholt|Tarn 7 Break X 310 auto", tarn7_15a: "Varnholt|Tarn 7 1.5 auto", tarn7_15sw: "Varnholt|Tarn 7 Break 1.5 auto", tarn7_20sw: "Varnholt|Tarn 7 Break 2.0 diesel auto", tarn7_gtdm: "Varnholt|Tarn 7 Sport diesel 184", tarn7_gtd: "Varnholt|Tarn 7 Sport diesel 184 auto", gti7_265m: "Varnholt|Tarn 7 Sport 265 Piste", gti7_265: "Varnholt|Tarn 7 Sport 265 Piste auto", gti7_290: "Varnholt|Tarn 7 Sport 290 Coupe auto", tarn7_elec: "Varnholt|Tarn 7 électrique", tribu: "Varnholt|Tribu 7",
  massif: "Varnholt|Bergen 4×4", taxi_elec: "Varnholt|Elek Taxi", altair: "Arnfeld|Kobalt 400", avant_rs: "Arnfeld|Basalt Break 600", groupeb: "Arnfeld|Ur-Kobalt Spéciale",
  luciole: "Pontvallier|Luciole 1.2", estuaire: "Pontvallier|Estuaire 1.6 D", estu2_12: "Pontvallier|Estuaire 1.2 Turbo", estu2_12a: "Pontvallier|Estuaire 1.2 Turbo auto", estu2_15d: "Pontvallier|Estuaire 1.5 D", estu2_sw: "Pontvallier|Estuaire Break 1.5 D", estu2_thp: "Pontvallier|Estuaire GT 205", estu2_gtd: "Pontvallier|Estuaire GT D 180", estu2_s250: "Pontvallier|Estuaire Sport 250", estu2_s270: "Pontvallier|Estuaire Sport 270", estu2_s263: "Pontvallier|Estuaire Sport 263", estu3_12: "Pontvallier|Estuaire III 1.2", estu3_15d: "Pontvallier|Estuaire III 1.5 D", estu3_sw: "Pontvallier|Estuaire III Break 1.2", estu3_hr180: "Pontvallier|Estuaire III Rechargeable 180", estu3_hr225: "Pontvallier|Estuaire III Rechargeable 225", estu3_elec: "Pontvallier|Estuaire III électrique", arceau_200: "Pontvallier|Arceau 200", arceau_r: "Pontvallier|Arceau Sport 270", belvedere: "Pontvallier|Belvédère 1.2", versant: "Pontvallier|Versant 1.5 D", mirabelle: "Rochevert|Mirabelle 0.9", rainette: "Rochevert|Rainette 1.2", pastille: "Cévenole|Pastille 1.2", noisette: "Cévenole|Noisette 1.0", codru: "Dumbrava|Codru 0.9", plai: "Dumbrava|Plai 1.5 D", s16: "Pontvallier|Griffe 16S", facteur: "Rochevert|Facteur 1.5", berlinette: "Arvenne|Berlinette 1600", berlinette250: "Arvenne|Berlinette 250", berl2_252l: "Arvenne|Berlinette Essentielle", berl2_252v: "Arvenne|Berlinette Voyage", berl2_292: "Arvenne|Berlinette Sport 292", berl2_292v: "Arvenne|Berlinette Grand Voyage 292", berl2_300v: "Arvenne|Berlinette Grand Voyage 300", berl2_300: "Arvenne|Berlinette Sport 300", berl2_300a: "Arvenne|Berlinette Sport 300 Aéro", berl2_300s: "Arvenne|Berlinette Sprint 300", berl2_300p: "Arvenne|Berlinette Piste 300", berl2_300c: "Arvenne|Berlinette Piste 300 Corniche", berl2_300e: "Arvenne|Berlinette Piste 300 Nocturne", berl2_345: "Arvenne|Berlinette Apogée 345", berl2_270k: "Arvenne|Berlinette Coupe 270", berl2_350k: "Arvenne|Berlinette Compétition 350", braise: "Arvenne|Braise 220", puce: "Harukaze|Mame 660",
  ambulance: "Rochevert|Vigie Ambulance", fpt: "Rochevert|Bastion 280 Pompe-tonne", ccf: "Rochevert|Garrigue 280 4×4", citybus: "Rochevert|Agora 12", carscolaire: "Rochevert|Liaison 12",
  libellule: "Harukaze|Tonbo électrique", zephyr_r: "Harukaze|Hayate 330", sorano2000: "Harukaze|Sorano 2000", colibri: "Aculeo|Colibri 165", biglia: "Fornace|Biglia 1.2", quadri: "Arconati|Fortuna V6", chamois: "Marlowe|Chamois 1300",
  selkie42: "Jevington|Selkie 4.2", ravenscar: "Jevington|Ravenscar R 510", selkie_r: "Jevington|Selkie R 550", maelstrom: "Jevington|Maelstrom V6",
  criquet: "Coldbrook|Criquet 2.0", fleuret430: "Larkmoor|Fleuret 430", sylphe: "Larkmoor|Sylphe 1.8", alcyon: "Larkmoor|Alcyon V6", sterling: "Ashdown|Sterling V8", bramwell_s: "Ashdown|Bramwell S", belgrave: "Ashdown|Belgrave GT", fjord: "Vintersund|Fjord Break 2.3", abisko: "Vintersund|Abisko Break 2.3 Turbo", solvik: "Vintersund|Solvik Coupé 1.8", nordmark: "Vintersund|Nordmark 2.0", bronco68: "Fairbrook|Palomino 68", muscle_v8: "Fairbrook|Palomino V8",
  baroudeur: "Fairbrook|Mesa Désert", colosse: "Fairbrook|Colosse V8", vipere: "Dunridge|Vandale 717", stingray: "Crestmore|Kestrel V8", "4x4": "Jackridge|Ridge V6",
  emissaire: "Pontvallier|Émissaire 2.0", emissaire_elec: "Pontvallier|Émissaire électrique", musette: "Cévenole|Musette 1.8 D",
  griffe19: "Pontvallier|Griffe 1.9",
  griffe2_11: "Pontvallier|Griffe 1.1", griffe2_14: "Pontvallier|Griffe 1.4", griffe2_14v: "Pontvallier|Griffe 1.4 16S", griffe2_16: "Pontvallier|Griffe 1.6", griffe2_16a: "Pontvallier|Griffe 1.6 auto", griffe2_14d: "Pontvallier|Griffe 1.4 D", griffe2_20d: "Pontvallier|Griffe 2.0 D", griffe2_16d: "Pontvallier|Griffe 1.6 D", griffe2_rc: "Pontvallier|Griffe Piste 180", griffe2_sw14: "Pontvallier|Griffe Break 1.4", griffe2_sw16: "Pontvallier|Griffe Break 1.6", griffe2_sw20d: "Pontvallier|Griffe Break 2.0 D", griffe2_cc16: "Pontvallier|Griffe Découvrable 1.6", griffe2_cc16a: "Pontvallier|Griffe Découvrable 1.6 auto", griffe2_cc20: "Pontvallier|Griffe Découvrable 2.0", griffe2_cc16d: "Pontvallier|Griffe Découvrable 1.6 D", tarn1800: "Varnholt|Tarn 1 1.8", tarn16s: "Varnholt|Tarn 2 16S", tarn28: "Varnholt|Tarn 3 V6", tarn32: "Varnholt|Tarn 4 V6 3.2", grenadine16: "Rochevert|Grenadine 16S", isar23: "Brennwald|Isar 2.3 Homologation", isar321: "Brennwald|Isar Coupé 321", isar343: "Brennwald|Isar Coupé 343", kaminari: "Tsukimori|Kaminari 3.0", godai34: "Nagihara|Godai 34", saetta: "Aculeo|Saetta Integrale", raiden: "Harukaze|Raiden V6",
  farallon: "Cierzo|Farallón 1.5", farallon_a: "Cierzo|Farallón 1.5 auto", farallon_hr: "Cierzo|Farallón Rechargeable 245", farallon_x: "Cierzo|Farallón 310", farallon_c: "Cierzo|Farallón Cinco 390",
  shizuku: "Tsukimori|Shizuku V 2.0", shizuku_r: "Tsukimori|Shizuku V Rechargeable", shizuku2: "Tsukimori|Shizuku II 1.5", shizuku3: "Tsukimori|Shizuku III 1.8", yamaneko: "Tsukimori|Yamaneko 2.0", kotori: "Tsukimori|Kotori 1.5", minato: "Tsukimori|Minato Break 1.8", hayama: "Tsukimori|Hayama 2.5", kazoku: "Tsukimori|Kazoku 7",
  hachi: "Tsukimori|Hachi 1600", coupe: "Tsukimori|Kumo 2.0", onyx: "Tsukimori|Onyx 2.4", mx: "Momijima|Soyo 1.6", brise: "Momijima|Soyo 2.0", brise_rf: "Momijima|Soyo 2.0 Fastback",
  rallye: "Shirogane|Arashi Turbo", kitsune: "Nagihara|Kitsune 400", kitsune_370: "Nagihara|Kitsune 370", kitsune_240: "Nagihara|Kitsune 240", godai: "Nagihara|Godai 570",
  swift: "Shiranami|Tsubame 1.6", mulet: "Shiranami|Mulet 4×4", berline_l6: "Brennwald|Isar L6", m4: "Brennwald|Isar Coupé 510", riviera: "Markstein|Kurfürst V8 Cabriolet",
  taxi_diesel: "Markstein|Kontor Diesel Taxi", ambassade: "Markstein|Kontor 197", atelier: "Markstein|Kasten 2.2", gransport: "Fioravalle|Dodici 800", corsaire: "Fioravalle|Corsaro V8",
  tirreno_s: "Montaldi|Tirreno S 4.7", sirio_v6: "Montaldi|Sirio V6",
  quaranta: "Fioravalle|Quaranta", quaranta_lm: "Fioravalle|Quaranta Corsa", belcanto: "Fioravalle|Belcanto Targa", cantata: "Fioravalle|Cantata 62", supercar: "Leonazzi|Novillo V10", tempete: "Leonazzi|Burrasca V12", urus: "Leonazzi|Bisonte V8",
  absolue: "Baronval|Absolue W16", nevada: "Rovinska|Bura électrique", gt3rs: "Pfalzer|Boxer Piste 4.0", endurance: "Pfalzer|Boxer Biturbo", heritage: "Solvang|Héritage 4.0",
  crotale1: "Dunridge|Crotale Spider 8.0", crotale2: "Dunridge|Crotale II Coupé", crotale3: "Dunridge|Crotale III Spider", crotale4: "Dunridge|Crotale IV Coupé", crotale4_piste: "Dunridge|Crotale IV Piste", crotale5: "Dunridge|Crotale V Coupé", crotale5_piste: "Dunridge|Crotale V Piste Extrême",
  kanade: "Lumikaze|Kanadé V10", kanade_piste: "Lumikaze|Kanadé V10 Circuit",
  boxer1_t: "Pfalzer|Boxer I 2.4", boxer1_s: "Pfalzer|Boxer I 2.4 S", boxer1_rs: "Pfalzer|Boxer I 2.7 Allégée",
  boxer2_30: "Pfalzer|Boxer II 3.0", boxer2_32: "Pfalzer|Boxer II 3.2", boxer2_t: "Pfalzer|Boxer II Turbo",
  boxer3_c: "Pfalzer|Boxer III 3.6", boxer3_rs: "Pfalzer|Boxer III 3.6 Allégée", boxer3_t: "Pfalzer|Boxer III Turbo",
  boxer4_c: "Pfalzer|Boxer IV 3.6", boxer4_rs: "Pfalzer|Boxer IV 3.8 Allégée", boxer4_t: "Pfalzer|Boxer IV Turbo", boxer4_clubt: "Pfalzer|Boxer IV Club Turbo",
  boxer5_c: "Pfalzer|Boxer V 3.4", boxer5_club: "Pfalzer|Boxer V Club 3.6", boxer5_t: "Pfalzer|Boxer V Turbo", boxer5_clubt: "Pfalzer|Boxer V Club Turbo",
  boxer6_c: "Pfalzer|Boxer VI 3.6", boxer6_s: "Pfalzer|Boxer VI 3.8 S", boxer6_sa: "Pfalzer|Boxer VI 3.8 S injection directe", boxer6_club: "Pfalzer|Boxer VI Club 3.6", boxer6_t: "Pfalzer|Boxer VI Turbo",
  boxer7_s: "Pfalzer|Boxer VII 3.8 S", boxer7_sa: "Pfalzer|Boxer VII 3.8 S auto", boxer7_s2: "Pfalzer|Boxer VII 3.0 S biturbo", boxer7_club: "Pfalzer|Boxer VII Club 4.0", boxer7_clubt: "Pfalzer|Boxer VII Club Turbo",
  boxer8_c: "Pfalzer|Boxer VIII 3.0", boxer8_s: "Pfalzer|Boxer VIII 3.0 S", boxer8_gts: "Pfalzer|Boxer VIII 3.0 GT", boxer8_club: "Pfalzer|Boxer VIII Club 4.0", boxer8_ts: "Pfalzer|Boxer VIII Turbo",
  electrique: "Tamarack|Arc Intégrale", eclair_sr: "Tamarack|Arc Propulsion", arc_perf: "Tamarack|Arc Performance", eclair_y: "Tamarack|Arc Cross", plaid: "Tamarack|Foudre Triphase", foudre_x: "Tamarack|Foudre Cross",
  monolithe: "Tamarack|Monolithe", eclair_roadster: "Tamarack|Éclair", eclair_r2: "Tamarack|Éclair II",
  clairiere: "Rochevert|Clairière 220", grelot: "Rochevert|Grelot 80", genette: "Cévenole|Genette 113", lucane: "Pontvallier|Lucane 156", mugur: "Dumbrava|Mugur 100",
  tison: "Rochevert|Tison 150",
};
const NOMS_MOTOS: Record<string, string> = {
  mono125: "Harukaze|Sora 125", mono500: "Harukaze|Alouette 500", alouette350: "Harukaze|Alouette 350", grillon: "Harukaze|Sora 300", pelerin: "Harukaze|Pèlerin 1000",
  cigogne: "Harukaze|Cigogne 1800", triple: "Yukimori|Triade 900", mesange_mt: "Yukimori|Mésange 700 (2021)", mesange_mt14: "Yukimori|Mésange 700 (2014)", mesange_mt25: "Yukimori|Mésange 700 (2025)", mesange_mt25a: "Yukimori|Mésange 700 robotisée (2025)", mesange_mt18: "Yukimori|Mésange 700 (2018)", supersport600: "Yukimori|Hayase 600", r1_cp4: "Yukimori|Hayase 1000",
  gt: "Yukimori|Tabi 1300", gerboise: "Yukimori|Gerboise 250", bouquetin: "Yukimori|Bouquetin 700", martinet125: "Yukimori|Martinet 125", moineau: "Kazahiro|Moineau 250",
  libellule_400: "Kazahiro|Libellule 400", circaete: "Kazahiro|Circaète 1000", ouragan: "Kazahiro|Ouragan Kompressor", crecerelle250: "Shiranami|Crécerelle 250", gypaete: "Shiranami|Gypaète 1000",
  hobereau: "Shiranami|Hobereau 750", busard: "Shiranami|Busard 1340", panigale_v4: "Domenara|Corsa V4", hyper950: "Domenara|Acrobata 950", vagabonde: "Domenara|Vagabonda 800",
  merle: "Domenara|Merlo 1000", autour: "Domenara|Astore 937", roadster: "Domenara|Astore 821", gerfaut: "Domenara|Girifalco V4", trail: "Thornbury|Rambler 900",
  hayase700: "Yukimori|Hayase 700", hayase900: "Yukimori|Hayase 900", goliath: "Yukimori|Goliath 1200", nobushi600: "Shiranami|Nobushi 600", fauvette650: "Shiranami|Fauvette 650", guepier600: "Harukaze|Guêpier 600",
  quatuor750: "Harukaze|Quatuor 750", caravane750: "Harukaze|Caravane 750", goeland900: "Kazahiro|Goéland 900", primadonna: "Domenara|Primadonna 900",
  bonneville: "Thornbury|Saltway 900", fleetway: "Thornbury|Fleetway 1200", brightway: "Thornbury|Brightway 1200", guepard: "Thornbury|Guépard 765", epervier: "Thornbury|Harrier 800", bourdon: "Thornbury|Bourdon 1200", daytona: "Thornbury|Sirocco 675",
  sportive: "Brennwald|Falke 1000", chamois1200: "Brennwald|Gämse 1200", mouflon: "Brennwald|Mufflon 1250", grue: "Brennwald|Kranich 1000", chacal: "Karwendel|Schakal 690",
  cuiniao675r: "Cuiniao|Flèche 675", cuiniao675n: "Cuiniao|Fronde 675", cuiniao450t: "Cuiniao|Sentier 450", kongque450r: "Kongque|Quatre 450", kongque450rl: "Kongque|Rallye 450", kongque800: "Kongque|Steppe 800",
  loup1290: "Karwendel|Wolf 1290", renard390: "Karwendel|Fuchs 390", gipfel990: "Karwendel|Gipfel 990",
  supermotard: "Högsund|Motard 450", aspic: "Adrasto|Aspide 1100", colibri125: "Castelvero|Colibri 125", hirondelle: "Redditch|Hirondelle 350", mainate: "Redditch|Mainate 450", rollier: "Redditch|Rollier 650", custom: "Hawkridge|Prairie 1200",
  coyote: "Hawkridge|Coyote 883", mammouth: "Hawkridge|Mammoth 1900", hibou: "Hawkridge|Owl 1800", electrique: "Zélane|Volute", etincelle: "Zélane|Étincelle 11 kW",
  klassiker: "Rönnby|Klassiker 9", vidyut: "Uttara|Vidyut 30", shanfeng: "Shanfeng|Café 125", costaud: "Veilong|Costaud 125", ovale: "Lodestone|Ovale", castorel: "Castorel|Onde",
  energica: "Estravolta|Eclissi", butor500: "Tournemire|Butor 500",
  burle_rs: "Vernhac|Burle 1000 Nue", burle_cr: "Vernhac|Burle 1000 Café", burle_sc: "Vernhac|Burle 1000 Terre", burle_ss: "Vernhac|Burle 1000 Ville", burle_mn: "Vernhac|Burle 1000 Minuit", burle_gn: "Vernhac|Burle 1000 Gravenoire",
  nagare560: "Yukimori|Nagare 560", milan900: "Kazahiro|Milan 900", courlis500: "Harukaze|Courlis 500", luchs1200: "Brennwald|Luchs 1200",
  sapajou125: "Harukaze|Sapajou 125", lutin125: "Harukaze|Lutin 125", tiercelet650: "Harukaze|Tiercelet 650 (2019)", tiercelet650_24: "Harukaze|Tiercelet 650 (2024)",
  cormoran750: "Shiranami|Cormoran 750", albatros1100: "Shiranami|Albatros 1100", sterne800: "Shiranami|Sterne 800", fulmar800: "Shiranami|Fulmar 800",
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
export const marqueDe = (genre: "voiture" | "moto", nom?: string): { nom: string; pays: string } | undefined => [...MARQUES[genre], ...(genre === "voiture" ? MARQUES_PRETEES : [])].find((m) => m.nom === nom);
