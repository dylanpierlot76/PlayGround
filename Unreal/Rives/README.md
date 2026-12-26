# Rives — base Unreal Engine 5.4 (PC et Android)

Ce dossier est le début réel du portage natif UE5. Il contient un module C++ à ouvrir dans Unreal Engine **5.4** (association déclarée dans `Rives.uproject`). Il ne s'agit pas d'une ville réaliste terminée : aucun niveau artistique, personnage 3D, interface UMG, véhicule ou comportement PNJ n'est livré à cette étape.

## Architecture en place

```text
Rives/
├── Config/
│   ├── DefaultEngine.ini       # GameMode, rendu mobile et réglages Android
│   └── DefaultInput.ini        # clavier, souris, manette (tactile géré en C++)
├── Content/                    # futurs niveaux, Data Assets et Blueprints
├── Source/Rives/
│   ├── Public/
│   │   ├── RivesDataTypes.h                 # identité, besoins, transactions
│   │   ├── RivesRules.h                     # règles métier pures et testables
│   │   ├── RivesSaveGame.h                  # version du format de sauvegarde
│   │   ├── RivesGameInstanceSubsystem.h     # API Blueprint des systèmes persistants
│   │   ├── RivesCharacter.h                 # déplacement, caméras et tactile
│   │   ├── RivesGameMode.h
│   │   └── RivesJobDefinition.h             # modèle de Data Asset de métier
│   └── Private/
│       ├── Tests/RivesRulesTests.cpp        # tests d'automatisation UE
│       └── ...                              # implémentations C++
└── Rives.uproject
```

Les systèmes persistants passent par `URivesGameInstanceSubsystem`, et non par les widgets. Les montants sont des **centimes entiers** pour éviter les erreurs d'arrondi. Les sauvegardes locales utilisent trois emplacements (`RivesSlot1` à `RivesSlot3`), une sauvegarde automatique toutes les deux minutes si l'état a changé, et une sauvegarde à la fermeture du GameInstance.

## Fonctionnalités implémentées

- Personnage : prénom, nom, âge adulte (18–100), sexe déclaré, identifiant fictif unique.
- Économie locale : espèces, compte bancaire fictif, dépôts, retraits, salaire, historique plafonné à 50 opérations.
- Besoins persistants : faim, soif, énergie, hygiène et santé, valeurs bornées de 0 à 100, NaN/Inf refusés.
- Sauvegarde versionnée : personnage, besoins, soldes, compte, transactions et données de carrière réservées.
- Chargement défensif : une sauvegarde corrompue ou d'une version inconnue est refusée sans écraser le fichier ni laisser un état partiel.
- Déplacement `ACharacter` : WASD, souris, manette, saut, bascule troisième/première personne avec `V` (corps masqué en première personne).
- Contrôles tactiles Android : moitié gauche = joystick virtuel, moitié droite = regard, tap court à droite = saut.
- `URivesJobDefinition`, première structure de Data Asset pour décrire les métiers, grades et missions.
- Tests d'automatisation : `Rives.Rules.Validation`, `Rives.Save.Defaults`, `Rives.Job.Defaults`.

Le numéro de compte `RIVES-…` et le numéro d'identité `RIV-…` sont des identifiants de jeu fictifs, pas des identifiants administratifs ou bancaires réels.

## Ouvrir et compiler sur PC

1. Installer Unreal Engine 5.4 et Visual Studio 2022 avec la charge de travail **Développement de jeux avec C++**.
2. Ouvrir `Rives.uproject` avec l'éditeur. Accepter la génération des fichiers de projet si elle est proposée.
3. Compiler la cible `RivesEditor` en configuration **Development Editor** depuis Visual Studio, ou lancer la compilation depuis l'éditeur.
4. Créer un niveau dans `Content/Maps`, y placer un sol, une lumière, un `PlayerStart`, puis le définir comme niveau d'ouverture dans **Project Settings → Maps & Modes**. Le niveau Engine par défaut configuré ici sert seulement de repli et n'est pas un quartier de jeu.
5. Lancer **Play in Editor**. Les entrées clavier/manette sont définies dans `Config/DefaultInput.ini`.

Pour appeler les systèmes dans un Blueprint : `Get Game Instance Subsystem` → `RivesGameInstanceSubsystem`. La création de personnage, les besoins, l'économie, les événements et les fonctions de sauvegarde sont exposés en Blueprint. Utiliser `OnStateChanged` pour rafraîchir une future interface UMG ; éviter de maintenir une deuxième copie des soldes dans les widgets.

## Cible Android (UE 5.4)

La configuration Android est déjà déclarée dans `Config/DefaultEngine.ini` :

- identifiant `com.rives.game`, nom affiché `Rives`, version `0.1.0` ;
- SDK minimum 26, SDK cible 34 ;
- ARM64 uniquement (`bBuildForArm64=True`, `bBuildForX8664=False`) ;
- Vulkan et OpenGL ES 3.1 activés ;
- orientation capteur, plein écran, données du jeu dans l'APK ;
- Google Play Services désactivé (jeu hors ligne).

Prérequis sur la machine de build :

1. Dans Unreal Engine 5.4, installer le support Android via **Epic Games Launcher → Options → Android** (SDK/NDK fournis par UE).
2. Installer **Android Studio** avec le SDK Android 34 et **JDK 17** (requis par UE 5.4), puis renseigner les chemins dans **Project Settings → Platforms → Android SDK**.
3. Vérifier que `Rives` apparaît dans **Platforms → Android** et que le niveau de jeu est défini.

Exemple de build en ligne de commande (adapter le chemin d'installation d'UE) :

```bash
# Windows (PowerShell/CMD)
"C:\Program Files\Epic Games\UE_5.4\Engine\Build\BatchFiles\RunUAT.bat" BuildCookRun ^
  -project="C:\chemin\vers\Rives\Rives.uproject" -noP4 -platform=Android ^
  -clientconfig=Development -cook -build -stage -pak -archive ^
  -archivedirectory="C:\chemin\vers\BuildAndroid"

# Linux (si UE 5.4 et le toolchain Android sont installés)
~/UnrealEngine/Engine/Build/BatchFiles/RunUAT.sh BuildCookRun \
  -project="$PWD/Rives.uproject" -noP4 -platform=Android \
  -clientconfig=Development -cook -build -stage -pak -archive \
  -archivedirectory="$PWD/BuildAndroid"
```

Le résultat est un APK de développement dans `BuildAndroid/Android/`. Pour un AAB de publication, passer `bEnableBundle=True` dans `Config/DefaultEngine.ini` et utiliser `-clientconfig=Shipping`. Les sauvegardes sont stockées dans le stockage interne de l'application (`RivesSlot1` à `RivesSlot3`) et restent locales à l'appareil.

## Vérifications à effectuer dans UE 5.4

L'environnement de génération utilisé pour cette livraison ne contient pas Unreal Engine ni UnrealBuildTool. **La compilation et l'exécution du module ne peuvent donc pas être déclarées validées ici.** Après ouverture dans l'éditeur, vérifier dans cet ordre :

1. Compilation de `RivesEditor` sans erreur UHT/C++.
2. Exécution des tests d'automatisation (`Window → Developer Tools → Session Frontend → Automation`, filtre `Rives`).
3. Démarrage d'un niveau avec `RivesGameMode` ; déplacement, saut et bascule caméra ; en première personne le corps ne bloque pas la vue.
4. Dans un Blueprint de test, création d'un personnage avec paramètres valides, puis refus de l'âge 17 ou d'un nom vide.
5. Dépôt/retrait : le total espèces + banque reste identique ; les montants nuls, négatifs et supérieurs au solde sont refusés.
6. Besoins : `SetNeed` borne les valeurs à [0,100] et refuse NaN/Inf.
7. Sauvegarder l'emplacement 1, changer besoins/solde, recharger l'emplacement 1 et comparer les valeurs. Refaire avec les emplacements 2 et 3.
8. Laisser l'état modifié plus de deux minutes et confirmer le log de sauvegarde automatique ; fermer normalement le jeu et vérifier la sauvegarde de fermeture.
9. Essayer un emplacement hors de [1,3] et un fichier de sauvegarde avec version inconnue : l'appel doit échouer sans charger de données invalides et sans écraser le fichier au démarrage.
10. Sur Android (appareil ou émulateur ARM64) : vérifier le joystick gauche, le regard à droite, le tap de saut, la rotation de l'écran et la persistance des sauvegardes après fermeture forcée.

## Prochain incrément recommandé

1. Créer le niveau vertical slice « Les Halles » (sols, rues, quelques bâtiments accessibles) et une interaction contextuelle Blueprint.
2. Ajouter UMG français adapté au tactile : création de personnage, HUD des besoins, téléphone et banque.
3. Brancher des Data Assets de métiers sur offres, grades et paie ; implémenter une journée de travail jouable.
4. Construire ensuite les PNJ à horaires simples (AI Controller + Behavior Tree), puis véhicules et sauvegarde des entités du monde.

Le jeu navigateur à la racine du dépôt est conservé comme prototype existant ; cette base UE est un portage distinct et ne remplace pas ce prototype pour l'instant.
