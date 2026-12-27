# Installer B3D sur Steam Deck

Comptez une seule installation ; ensuite, le jeu se lance depuis le mode Jeu et marche hors ligne.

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
2. **Bibliothèque** → **Hors Steam** → **B3D**.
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
| Croix | Colis, garage, véhicule, pleins phares ; se déplacer dans les menus |

## Mettre à jour

Téléchargez la nouvelle version et remplacez l'ancien fichier, avec **le même nom et au même endroit**, puis refaites l'étape 2. Le raccourci Steam et la sauvegarde sont conservés. Depuis Konsole, en adaptant le dossier :

```sh
cd ~/Documents/Jeux
curl -fL -o B3D.nouveau https://github.com/gtredlink/B3D/releases/latest/download/B3D-linux-x64.AppImage \
  && chmod +x B3D.nouveau && mv B3D.nouveau B3D-linux-x64.AppImage
```

## En cas de problème

- **Le jeu ne s'ouvre pas** : revérifiez l'étape 2. Sinon, prenez `B3D-linux-x64.tar.gz`, clic droit → **Extraire**, et ajoutez à Steam le fichier `b3d` du dossier extrait.
- **La manette ne répond pas** : revoyez la disposition **Gamepad**, puis relancez le jeu.
- **Le stick est trop vif ou trop mou** : menu → **Commandes** → **Sensibilité du stick**.
- **Ça saccade** : menu → **Image** → **Fluide**, et **Circulation** → **Normale** ou moins. Dans le menu rapide (`…`) → **Performances**, limiter à 40 images/s donne souvent une conduite plus régulière.
- **Ma partie du site n'apparaît pas** : c'est normal, l'application a sa propre sauvegarde.

Un souci, une remarque ? Ouvrez un [ticket](https://github.com/gtredlink/B3D/issues) avec la version du jeu et ce que vous voyez.
