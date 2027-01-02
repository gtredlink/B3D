# Installer B3D sur Steam Deck

Comptez une seule installation ; ensuite, le jeu se lance depuis le mode Jeu et marche hors ligne. Gratuit, sans compte, sans mot de passe administrateur.

**Pour essayer tout de suite sans rien installer** : <https://gtredlink.github.io/b3d/> dans un navigateur (téléphone, ordinateur ou Deck en mode Bureau).

## Installation automatique (conseillée)

1. Bouton **Steam** → **Alimentation** → **Passer au Bureau**.
2. Ouvrez <https://gtredlink.github.io/b3d/deck/> dans un navigateur et téléchargez l'installeur.
3. Dans **Téléchargements**, double-cliquez sur **Installer-B3D**, acceptez de l'exécuter, puis répondez **Oui**. Si son nom finit par `.download`, retirez d'abord ces lettres.

   Autre façon, dans **Konsole** (menu en bas à gauche → Système) :

   ```sh
   curl -fL -o /tmp/B3D-installer.sh https://github.com/gtredlink/B3D/releases/latest/download/B3D-installer.sh && bash /tmp/B3D-installer.sh
   ```

4. Double-cliquez sur **Retour au mode Jeu**. B3D se trouve dans **Bibliothèque** → onglet **Non Steam** (tout à droite), pas avec les jeux Steam. Puis [réglez la manette](#4-régler-la-manette) au premier lancement.

Le script télécharge le jeu, contrôle le fichier, l'ajoute à Steam avec ses images et son icône, puis le met à jour tout seul chaque jour. Steam se ferme quelques secondes pendant l'ajout. Si une fenêtre propose de partager l'écran ou d'autoriser un contrôle à distance au redémarrage de Steam, annulez-la : B3D n'en a pas besoin. Rien ne demande de mot de passe, et vos autres jeux ne sont pas touchés. Il marche aussi sur un PC Linux.

- **Dans le jeu** : à partir de la 0.1.83, l'application reçoit aussi les nouvelles versions pendant que vous jouez, même installée à la main ; elles servent au lancement suivant
- **Depuis le mode Jeu** : un navigateur ne peut pas y installer de programme, il faut passer une fois par le mode Bureau
- **Sans mise à jour automatique** : `bash /tmp/B3D-installer.sh --sans-maj`
- **Mettre à jour tout de suite** : `bash ~/.local/share/B3D/B3D-installer.sh --maj`
- **Désinstaller**, en gardant les sauvegardes : `bash ~/.local/share/B3D/B3D-installer.sh --desinstaller`

Pas de clavier branché ? **Steam + X** affiche celui de l'écran. Pour tout faire à la main, suivez les étapes ci-dessous.

## 1. Télécharger

1. Bouton **Steam** → **Alimentation** → **Passer au Bureau**.
2. Ouvrez un navigateur, puis la page des [versions de B3D](https://github.com/gtredlink/B3D/releases/latest).
3. Téléchargez **`B3D-linux-x64.AppImage`**.
4. Dans le gestionnaire de fichiers (Dolphin), déplacez-le dans un dossier fixe, par exemple `Documents/Jeux`. Steam retient cet emplacement.

## 2. Autoriser le lancement

1. Clic droit sur le fichier (gâchette **L2**) → **Propriétés** → **Permissions**.
2. Cochez **Est exécutable**, validez.
3. Double-cliquez dessus pour vérifier que le jeu s'ouvre. `Ctrl+Q` ou `Alt+F4` pour quitter.

## 3. L'ajouter à Steam

1. Ouvrez **Steam** en mode Bureau.
2. **Jeux** → **Ajouter un jeu non Steam à ma bibliothèque** → **Parcourir**.
3. Affichez **tous les fichiers**, choisissez `B3D-linux-x64.AppImage`, puis **Ajouter les programmes sélectionnés**.
4. Facultatif : clic droit sur le jeu → **Propriétés**, renommez-le « B3D ».

N'activez pas Proton : c'est une application Linux.

## 4. Régler la manette

1. Double-cliquez sur **Retour au mode Jeu**.
2. Bouton **Steam** → **Bibliothèque** → onglet **Non Steam** (tout à droite) → **B3D**.
3. Icône **manette** → choisissez une disposition **Gamepad** (manette avec joystick). Sans elle, SteamOS envoie des touches de clavier et des mouvements de souris.
4. Dans cette disposition, vérifiez que **L2** et **R2** ont le comportement **Gâchette** (analogique) et non **Clic complet** seul : le jeu dose alors gaz et frein selon la course.
5. **Jouer**.

| Commande | Action |
|---|---|
| `R2` / `L2` | Accélérer / freiner |
| Stick gauche | Diriger ; à moto, tiré à fond vers soi avec `R2`, lève la roue avant |
| `A` | Frein arrière |
| `B` | Embrayage |
| `L1` / `R1` | Rapport inférieur / supérieur |
| `X` / `Y` | Repartir / changer de vue |
| `Affichage` / `Menu` | Carte / réglages |
| `Affichage` tenu + `X` ou croix | Régulateur : tenir ou couper ; haut / bas : consigne, gauche : reprendre, droite : distance |
| `Affichage` tenu + `R1` | Pleine puissance pendant 10 s, sur une électrique qui a le bouton OV |
| Croix | Colis, garage, rappel du régulateur, pleins phares ; se déplacer dans les menus |

## Mettre à jour

Après l'installation automatique, il n'y a rien à faire. Sinon, téléchargez la nouvelle version et remplacez l'ancien fichier, avec **le même nom et au même endroit**, puis refaites l'étape 2. Le raccourci Steam et la sauvegarde sont conservés. Depuis Konsole, en adaptant le dossier :

```sh
cd ~/Documents/Jeux
curl -fL -o B3D.nouveau https://github.com/gtredlink/B3D/releases/latest/download/B3D-linux-x64.AppImage \
  && chmod +x B3D.nouveau && mv B3D.nouveau B3D-linux-x64.AppImage
```

## En cas de problème

- **Le jeu ne s'ouvre pas** : revérifiez l'étape 2. Sinon, prenez `B3D-linux-x64.tar.gz`, clic droit → **Extraire**, et ajoutez à Steam le fichier `b3d` du dossier extrait.
- **L'écran reste noir ou le fichier est refusé** : le téléchargement est sans doute incomplet, recommencez-le.
- **La manette ne répond pas** : revoyez la disposition **Gamepad**, puis relancez le jeu.
- **Le stick est trop vif ou trop mou** : menu → **Réglages** → **Commandes** → **Réponse de la manette** : **Sensibilité du stick**, douceur des gaz et du frein, bascule, braquage. Chaque curseur est décrit dans [Réglages, un par un](README.md#réglages-un-par-un).
- **Ça saccade** : menu → **Réglages** → **Image et son** → **Fluide**, et, dans **Carrière** ou **Bac à sable**, **Carte et départ** → **Circulation** → **Normale** ou moins. Dans le menu rapide (`…`) → **Performances**, limiter à 40 images/s donne souvent une conduite plus régulière.
- **Ma partie du site n'apparaît pas** : c'est normal, l'application a sa propre sauvegarde.

Un souci, une remarque ? Ouvrez un [ticket](https://github.com/gtredlink/B3D/issues) avec la version du jeu et ce que vous voyez.
