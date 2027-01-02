// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Onglet Aide : ce qu'on peut faire dans le jeu et comment. Textes courts, traduits comme le reste (`langues/`) ; les commandes viennent des touches du joueur. */
import type { Action } from "./entrees.ts";

export interface Rubrique { titre: string; actions: readonly Action[]; texte: readonly string[] }
/** Nom du bouton affiché à l'écran, sur un appareil tactile. */
export const BOUTON_ECRAN: Partial<Record<Action, string>> = { menu: "Menu", carte: "Mini-carte", livraisons: "Missions", boost: "OV", camera: "Vue", recentrer: "◎", monter: "+", descendre: "−" };
export const AIDE: readonly Rubrique[] = [
  { titre: "Premiers pas", actions: ["menu", "carte"], texte: [
    "Au menu principal : Continuer, Solo, Multijoueur, Réglages. Missions, atelier et véhicules sont sur la page de la partie, celle qui s'ouvre aussi quand vous faites pause.",
    "En mode carrière, l'argent se gagne et se dépense. En bac à sable, tout est offert et rien ne se gagne : idéal pour essayer.",
    "Trop difficile ? Dans les Réglages, l'onglet Conduite règle les aides. La difficulté de la carrière est dans son onglet Partie.",
  ] },
  { titre: "Se repérer dans les menus", actions: ["menu", "garage"], texte: [
    "Carrière et Bac à sable ont trois onglets : Carte et départ, Bilan, Partie. Les Réglages en ont quatre : Conduite, Commandes, Image et son, Aide. Une flèche déplie les réglages fins.",
    "Touchez la fiche d'un véhicule, puis « Prendre le volant » (ou le guidon) : la fenêtre se ferme et vous roulez. À la manette, A valide, B revient, LB et RB changent d'onglet.",
    "En carrière, l'atelier s'ouvre dans un garage, et votre outillage chez vous : garez-vous d'abord devant. Au bac à sable, il s'ouvre partout.",
  ] },
  { titre: "Gagner de l'argent", actions: ["livraisons"], texte: [
    "La liste des missions propose colis, taxi, bus et secours. Rendez-vous au départ indiqué et arrêtez-vous dans la balise.",
    "Vous pouvez prendre plusieurs missions ; le GPS suit celle que vous choisissez. Bouton cerclé de rouge : aucune en cours.",
    "Colis fragiles et passagers n'aiment ni chocs ni freinages brusques. À moto, un client monte derrière vous s'il y a deux places ; malades, familles et bagages prennent une voiture.",
    "Les épreuves, avec les missions, prêtent le véhicule et versent une prime par médaille.",
  ] },
  { titre: "Pompiers et ambulance", actions: ["livraisons", "secours"], texte: [
    "En urgence, roulez deux-tons allumés : ni radars ni police ne vous retiennent, mais la circulation est plus dense.",
    "Un délai s'affiche dès le départ. Chaque demi-minute de retard retire 10 % de la rémunération, 60 % au plus.",
    "Une ambulance sans urgence suit le code de la route : radars, police et points du permis comptent.",
    "Véhicule détruit : la mission est perdue. S'il était prêté, vous retrouvez le vôtre là où vous l'aviez laissé.",
  ] },
  { titre: "Carrière : objectifs, maisons, bonus", actions: ["livraisons", "carte"], texte: [
    "Aucun ordre, aucun délai : missions, épreuves, découverte, tout compte. La liste des objectifs, avec leurs primes, est en haut de la fenêtre des missions.",
    "Complétez des collections de véhicules : par pays, par époque, électriques, motos. Un même véhicule peut compter dans plusieurs.",
    "Vous débutez en location, avec une place de garage : loyer et factures tombent tous les cinq jours. Acheter un logement supprime le loyer et donne des places.",
    "Une route parcourue en entier rapporte une prime, et chaque palier de kilomètres découverts un super bonus. Trente bonus dorés, absents de la carte, attendent au bord des petites routes.",
  ] },
  { titre: "Aller au circuit", actions: ["carte"], texte: [
    "Depuis la carte, cinq circuits s'ouvrent à votre véhicule. L'usure, l'essence et les accidents y comptent comme sur la route.",
    "L'assurance de la route n'y vaut pas : une assurance à la journée se choisit au départ. Sans elle, glissières et véhicules abîmés par votre faute sont à payer.",
    "Au paddock, au parking ou aux stands : plein, recharge, ateliers, pneus de piste, votre outillage, et le retour chez vous.",
    "Accident ou panne : remis sur la piste sans réparation, ou dépanné jusqu'aux stands. Six épreuves de circuit, véhicule prêté, sont dans la fenêtre des missions.",
  ] },
  { titre: "À court d'argent", actions: ["livraisons"], texte: [
    "Compte vide ou dettes échues : à l'arrêt, le jeu propose de vendre un véhicule ou un logement, au prix de reprise. Vous pouvez refuser et continuer.",
    "Votre dernier véhicule ne se vend jamais : avec lui, missions et épreuves suffisent à repartir. Le dernier logement vendu, vous revenez en location.",
    "La partie s'arrête seulement sans argent, sans logement et sans véhicule.",
  ] },
  { titre: "Entretenir chez soi, dormir", actions: [], texte: [
    "Chez vous, achetez des outils pour faire l'entretien vous-même : vous ne payez que les pièces. Une liste dit ce que demande chaque travail.",
    "Un cric suffit pour beaucoup. L'embrayage demande un pont ou une fosse, et le pont fait tout plus vite.",
    "Moteur, carrosserie et haute tension restent l'affaire d'un garage.",
    "Dormir chez soi ou à l'hôtel fait passer la nuit : vous repartez au petit matin.",
  ] },
  { titre: "Police et radars", actions: ["menu"], texte: [
    "En mode carrière, l'onglet Partie active séparément les radars fixes, les voitures-radars et la police, et les coupe quand vous voulez. Tout coupé, il n'y a plus de permis à points.",
    "Un panneau annonce chaque radar fixe ; l'amende arrive par courrier. La marge légale est déduite : 5 km/h, ou 5 % au-delà de 100. Sur autoroute, la gendarmerie peut attendre, même à moto.",
    "Gyrophare bleu derrière vous : rangez-vous et restez à l'arrêt. Fuir coûte six points, une forte amende et le véhicule, sauf si c'est votre dernier.",
    "À 50 km/h de trop : fourrière, ou confiscation en récidive.",
  ] },
  { titre: "Fuir la police", actions: [], texte: [
    "La première voiture vous double et se rabat pour vous arrêter. Entre deux et six minutes plus tard, un barrage ferme la route : les agents ne visent que les pneus.",
    "Tous les dégâts de la fuite sont à votre charge : les vôtres, ceux des autres et ceux de la police. Aucune assurance ne les paie, et la ruine peut finir la partie.",
    "La police vous perd à plus de 5 km et hors de vue, ou si sa voiture ne roule plus. La poursuite s'arrête là, mais votre plaque est relevée : l'amende arrive majorée de moitié.",
  ] },
  { titre: "Voitures-radars", actions: ["menu"], texte: [
    "Une voiture ordinaire, conduite par un civil, mesure en roulant ceux qui la croisent et ceux qui la doublent. Elle roule un peu sous la limite, surtout sur les routes hors des villes.",
    "Deux signes la trahissent : un boîtier noir sur le tableau de bord, un autre sur la plage arrière.",
    "Aucun flash ne se voit : l'avis arrive par courrier. La marge est double de celle d'un radar fixe : 10 km/h, ou 10 % au-delà de 100.",
  ] },
  { titre: "Code de la route et courrier", actions: ["courrier"], texte: [
    "Feu rouge, refus de priorité, ligne continue, contresens ou voiture suivie de trop près : une patrouille qui vous voit vous arrête.",
    "Le réglage Rappels du code signale la faute commise, même sans témoin.",
    "L'enveloppe en haut de l'écran ouvre le courrier. Payée tôt, une amende est réduite ; oubliée, elle est majorée, puis un véhicule est saisi.",
    "Doublez un cycliste à un mètre en ville, un mètre cinquante ailleurs, et attendez si la place manque.",
  ] },
  { titre: "Permis et boîtier d'alerte", actions: ["menu"], texte: [
    "Les points reviennent en roulant sans infraction, ou avec un stage payé dans l'onglet Partie. À zéro, une minute d'auto-école payante, puis un permis à six points.",
    "Le boîtier d'alerte, par abonnement, prévient des zones de danger et des accidents.",
    "Une voiture-radar y apparaît comme une zone orange d'un kilomètre qui se déplace avec elle, sans sa place exacte.",
  ] },
  { titre: "Carte et GPS", actions: ["carte"], texte: [
    "Un appui sur la mini-carte ouvre la grande carte.",
    "Touchez la grande carte pour poser un repère : le GPS trace la route.",
    "Une fois la carte agrandie, glissez-la, tenez les flèches, ou prenez le stick droit ; les gâchettes règlent le zoom.",
    "Les filtres montrent stations, bornes, garages, vendeurs et relais ; la liste les range du plus proche au plus loin.",
  ] },
  { titre: "Acheter et revendre", actions: [], texte: [
    "Un modèle s'achète neuf ou d'occasion. L'occasion coûte moins cher, mais regardez l'année, les kilomètres et ce qui est à prévoir.",
    "Un véhicule neuf perd environ 20 % dès sa sortie du garage. Ensuite, son prix dépend de l'âge, des kilomètres et de l'état.",
    "Pour vendre : liste des véhicules, « Mes véhicules ». La reprise est payée tout de suite ; l'annonce rapporte plus, mais l'offre arrive en roulant.",
    "Garage plein ? Vendez un véhicule, ou échangez celui que vous conduisez : le vendeur le reprend et vous payez la différence.",
  ] },
  { titre: "Entretien, pannes et préparation", actions: ["garage"], texte: [
    "Pneus, freins, vidange s'usent : en retard, le véhicule freine et tient moins bien. Très kilométrés, moteur et électronique lâchent plus souvent, même suivis.",
    "« Cloc » sur les bosses, raclement au freinage, cliquetis du moteur : « Signaler un bruit », au garage, en cherche la cause et propose les réparations.",
    "La clé orange annonce la révision. Pour tout voyant, arrêtez-vous à un garage BD, ou à une concession pour une moto : diagnostic, devis, puis vous choisissez.",
    "Puissance, peinture et livrées se font chez les préparateurs. Essayez vos choix sur le véhicule, puis acceptez le devis : rien n'est facturé avant.",
  ] },
  { titre: "Ménager le moteur et les pneus", actions: [], texte: [
    "Un rupteur tenu longtemps, un moteur poussé à froid ou une vidange oubliée usent le moteur : il cliquette, cogne, puis casse.",
    "Une préparation poussée rapproche les vidanges. Moteur gonflé seul : la boîte d'origine le mène au rupteur ; une transmission, même Sport, adapte les rapports.",
    "Un pneu usé à la corde, un burn sans fin ou un trottoir pris de front à plus de 50 km/h font éclater le pneu. De biais, le trottoir le perce : il se vide lentement.",
    "Arrêtez-vous vite : une crevaison lente se répare pour une trentaine d'euros. En roulant à plat, le pneu, la jante puis l'aile y passent.",
  ] },
  { titre: "Choisir ses pneus", actions: ["garage"], texte: [
    "Tous les garages vendent des pneus de voiture, du 4 saisons au slick, en trois gammes. Le jeu démonté reste au râtelier et se remonte pour le prix du montage.",
    "Un pneu sportif accroche mieux une fois chaud, s'use plus vite et fait consommer un peu plus. L'éco fait l'inverse et freine moins bien sous la pluie.",
    "Le premier prix se défend sur le sec et s'arrête bien plus long sur route mouillée. Des sculptures usées aggravent encore l'écart.",
    "Slicks et pneus de pluie de course sont réservés à la piste : sur route, un contrôle coûte 135 €.",
  ] },
  { titre: "Carburant", actions: [], texte: [
    "Arrêtez-vous à une pompe et choisissez : le carburant conseillé est en premier. Le menu regonfle aussi les pneus, plein ou pas. Chez vous, un gonfleur suffit.",
    "Le mauvais carburant donne des ratés, puis arrête le moteur : dépanneuse, vidange, et injection à changer sur un diesel. Versé en petite quantité, un bon plein le dilue.",
    "Il arrive qu'un carburant manque un jour ou deux dans une station. Le totem et la fiche de la carte le disent, et le GPS mène à une station qui en a.",
    "Rouler calmement économise beaucoup : le compteur affiche la consommation et l'autonomie.",
  ] },
  { titre: "Éthanol E85", actions: [], texte: [
    "Un garage de préparation monte un boîtier éthanol sur les voitures à essence d'après 2000. L'E85, vendu dans une station sur deux, coûte moitié moins ; il en faut un quart de plus.",
    "Avec le boîtier, essence et E85 se mélangent librement. Sans lui, pas plus d'un tiers du réservoir en E85. Ni diesel, ni électrique, ni moto.",
  ] },
  { titre: "Recharge électrique", actions: [], texte: [
    "Les électriques se rechargent aux bornes, en bord de route et sur les parkings. Garez-vous sur une place : la charge part seule. Une place affichée hors service ? Prenez la voisine.",
    "De 7 à 400 kW, le plus faible décide : borne, véhicule ou batterie. Le temps passe en accéléré : 20 s au mieux pour 80 %, deux minutes au pire pour le plein.",
    "Sur Tamarack Rapide et Grand Volt, la place se paie à la minute une fois la charge finie. Tamarack Rapide coûte moins cher la nuit. En carrière, un abonnement baisse le prix du kWh.",
    "Une hybride rechargeable prend l'essence à la pompe et le courant à la borne. Une hybride sans prise ne prend que de l'essence.",
  ] },
  { titre: "Pleine puissance au bouton", actions: ["boost"], texte: [
    "Certaines sportives électriques ont un bouton OV : 100 % de la puissance et du couple pendant 10 s, même sans appuyer à fond. Il faut ensuite attendre 30 s.",
    "Un coup de frein ou un second appui la coupe aussitôt. Sous 10 % de batterie, elle n'est plus disponible.",
  ] },
  { titre: "Départ canon", actions: ["gaz", "frein", "boite"], texte: [
    "Certaines sportives, autos et motos, ont un départ canon. À l'arrêt, boîte en Sport ou première engagée en manuelle, appuyez à fond sur le frein et l'accélérateur ensemble.",
    "Le moteur tient son régime ; au message, lâchez le frein en gardant les gaz à fond. Lever le pied annule. Il faut deux pédales : le curseur unique du téléphone ne le permet pas.",
    "En voiture, antipatinage coupé, il marche dans tous les modes de boîte. À moto, il demande l'antipatinage : coupé, la moto fait un burn.",
  ] },
  { titre: "Burn : brûler la gomme", actions: ["gaz", "frein"], texte: [
    "À l'arrêt, antipatinage coupé ou absent, gaz et frein ensemble : la roue motrice patine sur place, à moto comme en voiture. Les pneus chauffent et s'usent.",
    "Lâchez le frein pour partir. Une voiture à départ canon l'arme à la place du burn.",
    "Antipatinage actif et sans départ canon, le moteur est simplement retenu : rien ne patine.",
  ] },
  { titre: "Accident et dépannage", actions: ["repartir"], texte: [
    "Sur le toit, en panne ou embourbé : appelez la dépanneuse. Un garage indépendant proche coûte moins cher en remorquage, un garage BD annonce ses prix.",
    "L'assurance, dans Partie, paie une part des réparations ; un accident responsable monte le malus. Sans elle, vous payez aussi les dégâts des autres, et 750 € au premier contrôle.",
    "Au devis, vous pouvez payer la réparation sans l'assurance : rien n'est déclaré et le malus ne monte pas. Sous la franchise, c'est automatique.",
    "En carrière, les dégâts restent au véhicule : en changer ne répare rien. Tombé à la mer, son moteur est noyé : dépanneuse, puis garage.",
  ] },
  { titre: "Secours réels", actions: [], texte: [
    "Après un petit accrochage, l'autre conducteur se range puis repart. Sinon il pose un triangle, et une dépanneuse vient chercher l'épave en deux ou trois minutes.",
    "Accident grave : la police arrive d'abord, puis les pompiers ou une ambulance, puis les dépanneuses, et la voirie nettoie. Sur autoroute, le fourgon de patrouille protège et nettoie.",
    "Une sirène derrière vous : serrez à droite. L'accident est marqué d'un triangle sur la carte, et le GPS propose un détour quand il fait gagner du temps.",
  ] },
  { titre: "Secours réels : et vous ?", actions: [], texte: [
    "Blessé en carrière : vous reprenez la route au garage le plus proche. Un encart dit les jours d'hôpital, le prix des soins, le remorquage et la mission perdue.",
    "Votre propre véhicule n'attend personne : vous repartez, ou vous appelez la dépanneuse comme d'habitude.",
    "Sur circuit, la dépanneuse part des stands ou d'un poste proche et nettoie la piste ; une ambulance vient si le choc est très violent. Le tour reste valable, « drapeau jaune ».",
    "L'option est dans l'onglet Partie. Elle est sans effet à plusieurs.",
  ] },
  { titre: "Airbags", actions: [], texte: [
    "Ils partent selon la force et le sens du choc : de face vers 26 km/h contre un mur, le double contre une voiture arrêtée ; de côté ou au tonneau, le long des vitres.",
    "Ils se vident en deux secondes : si la voiture roule encore, vous pouvez repartir.",
    "Un airbag ne part qu'une fois. Le garage le remplace avec les ceintures ; le devis ne le compte que s'il est parti.",
    "Les anciennes, les motos, les karts et les voitures de course n'en ont pas."] },
  { titre: "Boîte de vitesses et aides", actions: ["boite", "monter", "descendre"], texte: [
    "La boîte automatique a trois caractères : Éco, Route et Sport. En manuelle, c'est vous qui passez les rapports.",
    "À l'arrêt, tenez trois secondes le frein à main, ou le frein arrière à moto : il reste serré, au point mort ou en P. Accélérez, ou passez un rapport en manuelle, pour repartir.",
    "ABS, antipatinage, antidérapage et anti-wheeling se coupent en roulant, sous la mini-carte. Sans eux, dosez vos gestes. Quand le vrai modèle les règle, chaque appui descend d'un cran.",
    "À la manette, à moto, le stick gauche avance ou recule le pilote. Tiré à fond avec les gaz, il lève la roue ; le frein arrière la repose vite.",
  ] },
  { titre: "Choisir son niveau d'aide", actions: [], texte: [
    "Onglet Conduite. Arcade : beaucoup d'adhérence, et la voiture se rattrape presque seule. Accessible : aides actives et un peu de marge, bien pour débuter.",
    "Réaliste, au départ : pneus accrocheurs comme en simulation, et seulement les aides du vrai modèle. Simulation pure : aucune aide, vous faites tout, embrayage compris.",
    "Un niveau n'est qu'un point de départ : changez une aide, le réglage devient personnalisé et reste enregistré. Un appui sur un niveau remet ses valeurs.",
  ] },
  { titre: "À quoi servent les aides électroniques", actions: [], texte: [
    "ABS : les roues ne bloquent pas au freinage, vous pouvez freiner fort et encore tourner. Sans lui, relâchez un peu le frein dès que ça crisse.",
    "Antipatinage (TC) : il réduit le moteur quand les roues motrices patinent. Coupez-le pour glisser aux gaz. À moto, le cran le plus bas laisse l'arrière glisser et pardonne plus longtemps.",
    "Antidérapage (ESP, voiture) : il freine une seule roue pour empêcher la voiture de partir en travers. Anti-wheeling (moto) : il garde la roue avant au sol.",
    "Équipement d'origine : une ancienne sans ABS n'en a pas ici non plus, le menu écrit « non équipé ». Décochez la case pour l'avoir quand même.",
  ] },
  { titre: "Régler finement la conduite", actions: [], texte: [
    "Pilotage assisté : à moto, le pilote tient l'équilibre. En voiture, le volant ne braque pas plus que les pneus ne suivent, et il s'aligne presque seul en glisse.",
    "Rattrapage des glissades : ralentit le départ en tête-à-queue et aide la moto à se redresser. Plus il est bas, plus il faut réagir tôt.",
    "Adhérence des pneus : 100 % = pneus réels, 200 % au plus. Vivacité de direction : rapidité du volant ou de la mise sur l'angle. Choc encaissé : vitesse d'un choc sans chute à moto.",
  ] },
  { titre: "Faire glisser une voiture", actions: [], texte: [
    "Coupez antipatinage et antidérapage, puis ouvrez les gaz en virage. Dès que l'arrière part, relâchez le stick : les roues avant s'alignent seules.",
    "Un peu vers l'intérieur donne de l'angle, vers l'extérieur en rend. Insister vers l'intérieur finit en tête-à-queue.",
    "Arcade contrebraque pour vous, Accessible et Réaliste retiennent un peu le tête-à-queue, Simulation pure ne pardonne presque rien.",
    "Stick, gaz et frein trop vifs ou trop mous ? Leur douceur se règle dans l'onglet Commandes, partie Manette.",
  ] },
  { titre: "Régulateur et conduite autonome", actions: ["regul", "autonome"], texte: [
    "Les boutons n'apparaissent que sur les véhicules équipés. Freiner coupe le régulateur ; accélérer le dépasse sans le couper.",
    "Croix gauche de la manette, ou la touche de rappel : un appui reprend la dernière vitesse, ou garde l'allure du moment. Un autre règle sur la limitation de la route. Le frein coupe.",
    "La conduite autonome suit le GPS, mais reste sous votre surveillance : un geste sur la direction quand elle le demande.",
  ] },
  { titre: "À moto", actions: ["freinAr"], texte: [
    "Freinez avant le virage, puis penchez. Le frein arrière seul stabilise à basse vitesse.",
    "L'huile répandue par un accident fait glisser, dix minutes au plus. Un motard à peine effleuré vacille ; au-delà de 13 km/h d'impact, il tombe.",
    "Pour reculer : à l'arrêt, relâchez le frein puis appuyez de nouveau.",
  ] },
  { titre: "Vues, phares et circulation", actions: ["camera", "recentrer", "phares"], texte: [
    "Changez de vue en roulant ; en vue libre, faites glisser pour regarder autour.",
    "Un appel de phares invite celui qui traîne devant à se ranger.",
    "La page Carte et départ règle la circulation, l'heure, la pluie et la carte. En carrière, les circuits s'ouvrent depuis la grande carte.",
    "Image : Fluide, Moyen, HD ou Ultra. Si la cadence baisse, la finesse s'allège toute seule pour viser 60 images par seconde.",
  ] },
  { titre: "Personnaliser l'image", actions: [], texte: [
    "Chaque préréglage place les curseurs de « Personnaliser l'image » ; déplacez-les ensuite. À 100 % de résolution, chaque pixel de l'écran est calculé.",
    "Au-dessus de 100 %, l'image est calculée trop grande puis réduite : bords plus lisses, mais bien plus de travail pour la carte graphique.",
  ] },
  { titre: "Rétroviseurs", actions: [], texte: [
    "Rétroviseurs, dans les Réglages, onglet Image et son : glaces en vue intérieure, et rétroviseur virtuel en haut de toutes les vues. Ils demandent du calcul ; aucun en Fluide.",
    "« Régler les rétroviseurs » : images par seconde, définition, et jusqu'où l'on voit le décor, les véhicules, les arbres et les piétons.",
  ] },
  { titre: "Multijoueur (bêta)", actions: [], texte: [
    "Créez une partie, sur l'île, sur circuit ou dans un lieu réel, puis donnez son code ou le lien. Dix joueurs au plus ; la circulation, commune, est choisie par l'hôte.",
    "Chacun conduit chez soi : si la liaison coupe, vous continuez à rouler et votre place vous attend une minute. Un joueur translucide est en pause ou coupé, on passe au travers.",
    "Sur circuit, le bouton Session ouvre un menu en roulant : véhicule, stands, joueurs (et les rejoindre), noms, temps et code. L'hôte y règle circulation, météo et adhérence commune.",
    "Les joueurs se relient directement : chacun peut voir l'adresse IP des autres. Le même réseau Wi-Fi donne la meilleure précision. L'hôte peut exclure un joueur.",
  ] },
  { titre: "Réponse de la manette", actions: [], texte: [
    "Commandes, « Réponse de la manette ». Sensibilité du stick (50 à 160 %) : à gauche, plus calme au centre ; à droite, plus vif. La butée ne change pas. Au départ : 100 %.",
    "Douceur des gaz et Douceur du frein (0 à 200 %) : à gauche, la dose suit la gâchette ; au milieu, début doux ; à droite, très doux. Gâchette à fond, tout est donné.",
    "La roue patine ou bloque au moindre appui ? Poussez la douceur des gaz ou du frein à droite. Gâchettes trop molles ? Revenez à gauche. Les courbes le montrent.",
    "Réponse conseillée remet les huit curseurs à leur place. Stick, gaz et frein ne concernent que la manette ; bascule, redressement et volant valent aussi ailleurs.",
  ] },
  { titre: "Bascule et redressement à moto", actions: [], texte: [
    "Bascule de la moto : vitesse à laquelle elle penche quand vous tournez. À gauche, de plus en plus doucement ; au milieu, conseillé ; à droite, au plus vite.",
    "Redressement de la moto, direction lâchée : à 0 %, elle garde son angle ; à 100 %, conseillé, elle se relève sans hâte ; à 200 %, d'un coup.",
    "Baissez la bascule si la moto vous surprend. Baissez le redressement pour garder l'angle sans tenir le stick, montez-le pour la relever plus tôt.",
    "Départ progressif du redressement (0 à 1 s) : direction lâchée, elle se relève d'abord lentement, puis accélère. Essayez 0,3 s avec un redressement de 120 % ou plus.",
  ] },
  { titre: "Volant de la voiture", actions: [], texte: [
    "Braquage de la voiture : au milieu (100 %), conseillé. À gauche, le volant tourne plus doucement, surtout vers 0 %. Contre-braquer reste immédiat.",
    "À droite, à la manette, le volant suit le stick plus vite. L'effet se sent à vive allure ; en ville, le volant garde sa propre vitesse (Vivacité de direction).",
    "Retour du volant, direction lâchée : à 0 %, il reste braqué ; à 100 %, il revient en douceur ; à 200 %, d'un coup. En glisse, vos gestes ne sont pas freinés.",
  ] },
  { titre: "Commandes au téléphone", actions: [], texte: [
    "Commandes, Téléphone. Auto penche si un capteur répond, sinon curseur. Accéléromètre : on penche. Curseur : on glisse le doigt. Désactivé : rien à l'écran.",
    "Gaz et frein : un curseur vertical, au départ, qui tient sous un pouce ; ou des pédales, qui permettent d'appuyer sur les deux à la fois.",
    "Orientation : Auto suit le téléphone ; Paysage ou Portrait le bloque, quand le navigateur l'accepte.",
  ] },
  { titre: "Inclinaison du téléphone", actions: [], texte: [
    "« Recalibrer le neutre » prend la tenue du moment comme tout droit. Faites-le si le véhicule tire d'un côté.",
    "Angle max inclinaison (16 à 50°, 30° au départ) : celui qui braque à fond. À gauche, plus vif ; à droite, plus doux. « Inverser l'inclinaison » change le sens.",
    "Horizon : suit l'écran, ou reste de niveau quand vous penchez. Choisissez le niveau si l'image penchée vous gêne.",
  ] },
  { titre: "Touches du clavier", actions: [], texte: [
    "Commandes clavier : touchez la case d'une action, puis la nouvelle touche. « Touches d'origine » les remet toutes.",
  ] },
  { titre: "Boîte, embrayage et voie", actions: [], texte: [
    "Conduite, « Régler chaque aide ». Boîte automatique : les rapports passent seuls. Décochée, vous les passez vous-même.",
    "Embrayage automatique sert en boîte manuelle. Décoché, vous dosez l'embrayage vous-même (Maj gauche, ou B à la manette).",
    "Maintien de voie, coché au départ, n'agit que sur les modèles qui l'ont : il aide à rester entre les lignes, gardez les mains sur le volant.",
    "Une aide à plusieurs crans se règle à côté de sa case : le plus haut intervient le plus, le plus bas laisse plus de liberté.",
  ] },
  { titre: "Curseurs de conduite : où les mettre", actions: [], texte: [
    "Rattrapage (0 à 150 %) : à gauche, aucun ; 40 % en Réaliste, 100 % en Accessible. Au-dessus de 100 %, la voiture se rattrape presque seule, comme en Arcade.",
    "Adhérence (80 à 200 %) : Réaliste est à 120 %, Accessible à 150 %. À gauche pour plus de réalisme, à droite si vous sortez trop souvent de la route.",
    "Vivacité (60 à 160 %, normal à 100 %) : plus lente à gauche, plus rapide à droite. Choc moto (7 à 90 km/h) : à droite, on tombe moins. Réaliste : 16 km/h.",
  ] },
  { titre: "Carburant et usure : les réglages", actions: [], texte: [
    "Conduite, Carburant : Infini, Réaliste (×1), Rapide (×3) ou Intense (×6) fixent la vitesse à laquelle le réservoir se vide. Au départ : Réaliste.",
    "En carrière, Kilométrage, usure et entretien multiplie compteur et usure, d'Aucun à ×500. Une nouvelle carrière part à ×50 ; sur circuit, ×10 au plus.",
  ] },
  { titre: "Réglages du monde", actions: [], texte: [
    "Carte et départ : Circulation, d'Aucune à Ultra dense ; conducteurs, de Prudents à Très imprudents. Moins de monde : jeu plus léger et plus facile.",
    "Heure : fixe, ou cycle jour-nuit de durée choisie. Route : Sèche ou Mouillée ; en carrière, « Temps changeant » laisse venir des averses.",
    "Probabilité de pluie (0 à 100 %, 5 % au départ), avec Temps changeant : à gauche jamais, à droite tout le temps.",
    "Au même endroit se règlent les karts et les pilotes sur circuit : leur nombre, leur allure et leur conduite.",
  ] },
  { titre: "Réglages de la carrière", actions: [], texte: [
    "Partie : Difficulté Facile, Moyen (au départ), Difficile ou Personnalisé. Ce dernier règle gains (50 à 400 %), coût des accidents (0 à 200 %) et perte maximale.",
    "À gauche, gains et coûts plus faibles ; à droite, plus forts. Ses cases activent l'assurance, son refus, la dépanneuse et l'hôpital.",
    "Radars et Contrôles de police : cinq crans, de Rares à Partout, Habituels au départ. Ils apparaissent quand radars ou police sont activés.",
  ] },
  { titre: "Curseurs d'image", actions: [], texte: [
    "Distance d'affichage, Arbres et Véhicules détaillés : à droite, on voit plus loin ; à gauche, l'image est plus légère.",
    "Piétons au plus et Véhicules au plus : à droite, plus de monde et plus de calcul. Ombres sur tout le décor proche coûte plus que près du véhicule.",
    "Résolution du rendu : à gauche, plus floue et plus légère ; à droite, plus nette et plus lourde. Baissez-la en premier si ça saccade.",
    "« Remettre les réglages conseillés » rend les valeurs du préréglage choisi.",
  ] },
  { titre: "Curseurs des rétroviseurs", actions: [], texte: [
    "Images par seconde et Définition : plus fluides et nets à droite, plus légers à gauche.",
    "Décor, Véhicules, Arbres, Piétons jusqu'à : la portée dans les glaces. Tout à gauche, arbres et piétons disparaissent. Ombres et Petit mobilier s'ajoutent.",
  ] },
  { titre: "Son et affichage", actions: [], texte: [
    "Volume sonore (75 % au départ) et Musique du menu (50 %) : plus bas à gauche ; tout à gauche, coupés.",
    "Vue au doigt : libre, ou verrouillée pour ne pas la bouger par mégarde. Vue intérieure et casque : la tête suit le virage, ou reste fixe.",
    "Mini-carte : Nord en haut, ou Sens de la marche, choisi au départ.",
  ] },
  { titre: "Sauvegarde", actions: [], texte: [
    "La partie s'enregistre toute seule sur cet appareil. Pour la reprendre ailleurs, enregistrez-la dans un fichier depuis l'onglet Partie.",
  ] },
];
