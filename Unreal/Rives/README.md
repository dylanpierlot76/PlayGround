# Rives — base Unreal Engine 5

Ce dossier est le début réel du portage natif UE5. Il contient un module C++ compilable à ouvrir dans Unreal Engine **5.4** (association déclarée dans `Rives.uproject`). Il ne s'agit pas d'une ville réaliste terminée : aucun niveau artistique, personnage 3D, interface UMG, véhicule ou comportement PNJ n'est livré à cette étape.

## Architecture en place

```text
Rives/
├── Config/
│   ├── DefaultEngine.ini       # GameMode et configuration du projet
│   └── DefaultInput.ini        # clavier, souris et axes de jeu
├── Content/                    # futurs niveaux, Data Assets et Blueprints
├── Source/Rives/
│   ├── Public/
│   │   ├── RivesDataTypes.h                 # identité, besoins, transactions
│   │   ├── RivesSaveGame.h                  # version du format de sauvegarde
│   │   ├── RivesGameInstanceSubsystem.h     # API Blueprint des systèmes persistants
│   │   ├── RivesCharacter.h                # déplacement et caméras
│   │   ├── RivesGameMode.h
│   │   └── RivesJobDefinition.h             # modèle de Data Asset de métier
│   └── Private/                            # implémentations C++
└── Rives.uproject
```

Les systèmes persistants passent par `URivesGameInstanceSubsystem`, et non par les widgets. Les montants sont des **centimes entiers** pour éviter les erreurs d'arrondi. Les sauvegardes locales utilisent trois emplacements (`RivesSlot1` à `RivesSlot3`), une sauvegarde automatique toutes les deux minutes si l'état a changé, et une sauvegarde à la fermeture du GameInstance.

## Prototype de fondation implémenté

- Personnage : prénom, nom, âge adulte, sexe déclaré, identifiant fictif unique.
- Économie locale : espèces, compte bancaire fictif, dépôts, retraits, salaire, historique plafonné à 50 opérations.
- Besoins persistants : faim, soif, énergie, hygiène et santé, valeurs bornées de 0 à 100.
- Sauvegarde versionnée : personnage, besoins, soldes, compte, transactions et données de carrière réservées.
- Déplacement de base `ACharacter` : WASD, souris, saut, manette et bascule troisième/première personne avec `V`.
- `URivesJobDefinition`, première structure de Data Asset pour décrire les métiers, grades et missions.

Le numéro de compte `RIVES-…` et le numéro d'identité `RIV-…` sont des identifiants de jeu fictifs, pas des identifiants administratifs ou bancaires réels.

## Ouvrir et compiler

1. Installer Unreal Engine 5.4 et Visual Studio 2022 avec la charge de travail **Développement de jeux avec C++**.
2. Ouvrir `Rives.uproject` avec l'éditeur. Accepter la génération des fichiers de projet si elle est proposée.
3. Compiler la cible `RivesEditor` en configuration **Development Editor** depuis Visual Studio, ou lancer la compilation depuis l'éditeur.
4. Créer un niveau dans `Content/Maps`, y placer un sol, une lumière, un `PlayerStart`, puis le définir comme niveau d'ouverture dans **Project Settings → Maps & Modes**. Le niveau Engine par défaut configuré ici sert seulement de repli et n'est pas un quartier de jeu.
5. Lancer **Play in Editor**. Les entrées clavier sont définies dans `Config/DefaultInput.ini`.

Pour appeler les systèmes dans un Blueprint : `Get Game Instance Subsystem` → `RivesGameInstanceSubsystem`. La création de personnage, les besoins, l'économie, les événements et les fonctions de sauvegarde sont exposés en Blueprint. Utiliser `OnStateChanged` pour rafraîchir une future interface UMG; éviter de maintenir une deuxième copie des soldes dans les widgets.

## Vérifications à effectuer dans UE 5.4

L'environnement de génération utilisé pour cette première livraison ne contient pas Unreal Engine ni UnrealBuildTool. **La compilation et l'exécution du nouveau module ne peuvent donc pas être déclarées validées ici.** Après ouverture dans l'éditeur, vérifier dans cet ordre :

1. Compilation de `RivesEditor` sans erreur UHT/C++.
2. Démarrage d'un niveau avec `RivesGameMode`; déplacement, saut et bascule caméra.
3. Dans un Blueprint de test, création d'un personnage avec paramètres valides, puis refus de l'âge 17 ou d'un nom vide.
4. Dépôt/retrait : le total espèces + banque reste identique; les montants nuls, négatifs et supérieurs au solde sont refusés.
5. Besoins : `SetNeed` borne les valeurs à [0,100] et refuse NaN/Inf.
6. Sauvegarder l'emplacement 1, changer besoins/solde, recharger l'emplacement 1 et comparer les valeurs. Refaire avec les emplacements 2 et 3.
7. Laisser l'état modifié plus de deux minutes et confirmer le log de sauvegarde automatique; fermer normalement le jeu et vérifier la sauvegarde de fermeture.
8. Essayer un emplacement hors de [1,3] et un fichier de sauvegarde avec version inconnue : l'appel doit échouer sans charger de données invalides.

## Prochain incrément recommandé

1. Ajouter tests d'automatisation UE pour les règles d'économie, validation d'identité et migration de sauvegarde.
2. Créer le niveau vertical slice « Les Halles » (sols, rues, quelques bâtiments accessibles) et une interaction contextuelle Blueprint.
3. Ajouter UMG français : création de personnage, HUD des besoins, téléphone et banque.
4. Brancher des Data Assets de métiers sur offres, grades et paie; implémenter une journée de travail jouable.
5. Construire ensuite les PNJ à horaires simples (AI Controller + Behavior Tree), puis véhicules et sauvegarde des entités du monde.

Le jeu navigateur à la racine du dépôt est conservé comme prototype existant; cette base UE est un portage distinct et ne remplace pas ce prototype pour l'instant.
