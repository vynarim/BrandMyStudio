# Plan de tests fonctionnels

Version couverte : **0.2.0**. Chaque test porte un identifiant : en cas d'échec, citer `T-xx`.

> **Version cochable** : [recette.html](recette.html) — mêmes tests, avec cases à cocher,
> avancement conservé dans le navigateur et filtre sur le socle. En ligne :
> https://vynarim.github.io/BrandMyStudio/recette.html
>
> Les deux fichiers portent le même contenu et doivent être modifiés **ensemble**.

**Préparation.** Fermer VS Code, puis :

```powershell
npm run package
code --install-extension .\brand-my-studio-0.2.0.vsix --force
```

Certains tests réinitialisent l'état mémorisé. Pour repartir de zéro :
`Developer: Reload Window` ne suffit pas — il faut désinstaller/réinstaller, ou vider les clés
`globalState` via la palette (`Developer: Open Extension Logs`… n'expose pas le state ; le plus
simple reste la désinstallation).

## Le socle — 26 tests sur 111

Les tests marqués **★** forment le socle. Critère retenu : *si celui-ci échoue, soit la promesse
centrale de l'extension tombe, soit un principe du projet est violé, soit l'éditeur lui-même est
dégradé.* Tout le reste est du confort, mesurable plus tard.

Peu de temps ? Ne jouer que les ★. S'ils passent, l'extension est saine.

```
★ T-01 T-06 T-09 T-11 T-12 T-14 T-18 T-26 T-28 T-30 T-32 T-43 T-45
  T-51 T-52 T-61 T-64 T-71 T-73 T-76 T-91 T-93 T-98 T-100 T-105 T-110
```

Quatre familles de raisons :

- **La promesse tient ou non** — T-01 la page s'ouvre seule, T-11 elle survit au redémarrage (sans
  quoi ce n'est pas une page d'accueil), T-09 la commande reste un point d'entrée fiable, T-30
  ouvrir un projet, qui est l'usage principal.
- **Un principe du projet est en jeu** — T-51 « Non disponible » plutôt qu'un chiffre inventé, T-71
  hors ligne la page s'affiche quand même, T-26 les chemins expansés (la configuration est portable
  ou elle ne l'est pas), T-28 un chemin mort grisé et non une erreur.
- **Ça a déjà cassé** — T-12 le bandeau, disparu une fois derrière le voile ; T-32 les icônes,
  cassées deux fois. Un test qui a déjà attrapé un bug en attrapera d'autres.
- **Ça peut dégrader l'éditeur** — T-93 la coloration syntaxique intacte sous notre thème, T-06 pas
  d'onglet qui s'invite dans chaque fenêtre, T-105 zéro violation CSP.

**T-76 est le seul point jamais vérifié** : le rendu du preset `neon` après la refonte des presets.

---

## A — Activation et cycle de vie

Dans toute cette section, « relancer VS Code » veut dire **fermer toutes les fenêtres** puis
rouvrir l'application. Un `Developer: Reload Window` ne rejoue pas l'activation de la même façon.

| # | Action | Attendu |
|---|---|---|
| ★ T-01 | Lancer VS Code **sans dossier ouvert** | L'onglet « Accueil » s'ouvre seul |
| T-02 | Observer au tout premier lancement | Une notification propose de neutraliser la page d'accueil native |

### T-03 · T-04 · T-05 — trois branches exclusives

La notification n'est montrée **qu'une fois**. Le drapeau est posé quelle que soit la réponse, y
compris si vous la fermez par la croix sans répondre. **Jouer une branche consomme les deux
autres** : elles ne pourront plus être observées sans réinitialiser l'état.

| # | Action | Attendu |
|---|---|---|
| T-03 | *Branche A* — répondre « Garder », relancer | La notification ne réapparaît pas |
| T-04 | *Branche B* — fermer par la croix sans répondre, relancer | Elle ne réapparaît pas non plus |
| T-05 | *Branche C* — répondre « Neutraliser » | `workbench.startupEditor` passe à `none` dans les settings utilisateur |

> Si vous avez joué T-03 puis constaté en T-04 que la notification ne revient pas, **cela ne valide
> que T-03** : le drapeau était déjà posé, la branche B n'a pas été exercée. Marquer T-04 et T-05
> comme non joués plutôt que comme réussis.

**Pour jouer une autre branche**, il faut repartir d'un état vierge. Le plus fiable est un hôte de
développement isolé — ajouter dans `.vscode/launch.json` :

```json
"args": [
  "--extensionDevelopmentPath=${workspaceFolder}",
  "--user-data-dir=${workspaceFolder}/.vscode-dev-profile"
]
```

Supprimer ensuite `.vscode-dev-profile/` remet tout à zéro. Sans cette isolation, l'hôte de
développement et votre VS Code partagent le même `globalState`.

### Ouverture au démarrage

**Précondition commune à T-06, T-07 et T-08 : fermer l'onglet Accueil avant de quitter VS Code.**
Le serializer le restaure indépendamment de `openOnStartup` et de `onlyWhenNoFolder` — un onglet
laissé ouvert réapparaîtra et vous croirez à tort à un échec. C'est le comportement voulu, vérifié
par T-11.

| # | Action | Attendu |
|---|---|---|
| ★ T-06 | Onglet Accueil fermé → ouvrir un dossier de projet → quitter VS Code → relancer (il rouvre sur ce dossier) | **Aucun** onglet Accueil |
| T-07 | Même chose, mais `brandMyStudio.onlyWhenNoFolder` → `false` d'abord | L'onglet Accueil s'ouvre. Remettre le réglage à `true` ensuite |
| T-08 | Onglet fermé, `brandMyStudio.openOnStartup` → `false`, quitter, relancer **sans dossier** | Aucun onglet. Remettre à `true` ensuite |

### Commande et restauration

| # | Action | Attendu |
|---|---|---|
| ★ T-09 | Palette de commandes → « BrandMyStudio: Ouvrir la page d'accueil » | L'onglet s'ouvre |
| T-10 | Onglet déjà ouvert, relancer la commande | **Aucun second onglet** : le premier reprend le focus |
| ★ T-11 | Onglet **ouvert** → quitter VS Code → relancer | L'onglet réapparaît **à sa place, avec son contenu** |

> **T-11 est le piège du lot 3.** Les options du webview ne survivent pas à la sérialisation : une
> page blanche signifierait que `enableScripts` est retombé à `false`.

---

## B — Structure de la page

| # | Action | Attendu |
|---|---|---|
| ★ T-12 | Regarder le bandeau haut | Hexagone avec initiales, « BIENVENUE », prénom + 👋, tagline + `</>`, trois badges |
| T-13 | Compter les cartes | Six : Accès rapides, Mes projets, Outils & services, Récents, Statistiques, Note du jour. Météo absente (désactivée par défaut) |
| ★ T-14 | `brandMyStudio.userName` → `"Marie Dupont"` | Prénom mis à jour **sans rouvrir l'onglet**, monogramme → « MD » |
| T-15 | `userName` → `""` | Le nom de session Windows s'affiche |
| T-16 | `brandMyStudio.tagline` → `""` | La ligne disparaît, sans trou dans la mise en page |
| T-17 | `brandMyStudio.badges` → `[]` | La rangée de badges disparaît |

---

## C — Accès rapides

Chaque entrée doit **agir**. Tester une par une.

| # | Entrée | Attendu |
|---|---|---|
| ★ T-18 | Nouveau fichier | Un éditeur sans titre s'ouvre |
| T-19 | Ouvrir un fichier… | Boîte de dialogue de fichier |
| T-20 | Ouvrir un dossier… | Boîte de dialogue de dossier |
| T-21 | Cloner un dépôt Git… | Saisie d'URL de dépôt |
| T-22 | Se connecter à… | Menu des connexions distantes |
| T-23 | Terminal | Un terminal s'ouvre |
| T-24 | Personnaliser les raccourcis | L'éditeur de raccourcis s'ouvre |

> Les badges `Ctrl + N` sont **décoratifs** : aucune API ne donne le raccourci réel. Rebinder une
> commande ne changera pas le badge — ce n'est pas un bug.

---

## D — Mes projets

Configurer :

```json
"brandMyStudio.projects": [
  { "path": "${userHome}/OneDrive/Informatique/Apps/Azalee" },
  { "name": "Inexistant", "path": "${userHome}/nexiste-pas" },
  { "path": "~/Documents" }
]
```

| # | Action | Attendu |
|---|---|---|
| T-25 | Enregistrer les settings | La carte se met à jour **sans rouvrir l'onglet** |
| ★ T-26 | Lire les chemins affichés | `${userHome}` et `~` sont **résolus**, pas affichés littéralement |
| T-27 | Première entrée | Nom = « Azalee », déduit du dernier segment du chemin |
| ★ T-28 | Deuxième entrée | **Grisée**, non cliquable, infobulle « … — introuvable » |
| T-29 | Survoler une entrée valide | Fond de survol + chevron qui apparaît |
| ★ T-30 | Cliquer une entrée valide | Le dossier s'ouvre dans la fenêtre courante |
| T-31 | Carte vide (`"projects": []`) | « Aucun projet configuré. » |

---

## E — Outils & services

| # | Action | Attendu |
|---|---|---|
| ★ T-32 | Regarder les icônes | Cinq entrées, **toutes** avec une icône visible (engrenage codicon + 4 SVG) |
| T-33 | VS Code Settings | Les settings s'ouvrent |
| T-34 | Git & GitHub | La vue Contrôle de source s'ouvre |
| T-35 | Power Platform | Le **navigateur** s'ouvre sur make.powerapps.com |
| T-36 | Extensions | La vue Extensions s'ouvre |
| T-37 | Ajouter `"extensionId": "n.existe.pas"` à une entrée | Entrée **grisée**, infobulle « Extension requise non installée : … » |
| T-38 | Ajouter `"enabled": false` à une entrée | L'entrée disparaît de la carte |
| T-39 | Mettre `"target": "n importe quoi"` | Notification d'avertissement citant les formes acceptées |
| T-40 | Mettre `"icon": "weather-sun.svg"` | L'icône devient un soleil |
| T-41 | Mettre `"icon": "inexistant.svg"` | Repli sur `fallback.svg`, jamais de case vide |

---

## F — Récents

La liste est **vide à l'installation** : c'est le comportement attendu, pas une panne.

| # | Action | Attendu |
|---|---|---|
| T-42 | Page fraîchement installée | « Vos espaces de travail apparaîtront ici. » |
| ★ T-43 | Ouvrir un dossier, revenir sur la page | Le dossier apparaît, daté « À l'instant » |
| T-44 | Ouvrir un deuxième dossier, revenir | Il passe **en tête**, le premier descend |
| ★ T-45 | Rouvrir le premier dossier | Il remonte en tête, **sans doublon** |
| T-46 | Attendre / rouvrir le lendemain | Libellé français correct : « il y a 2 heures », « hier » |
| T-47 | Renommer un dossier listé, revenir | Entrée **grisée**, toujours présente |
| T-48 | `brandMyStudio.recents.max` → `2` | Deux entrées affichées |
| T-49 | Remettre `recents.max` → `5` | Les entrées masquées **reviennent** (l'historique est conservé au-delà de l'affichage) |
| T-50 | Cliquer « Plus… » | Le sélecteur natif de fichiers récents s'ouvre |

---

## G — Statistiques système

| # | Action | Attendu |
|---|---|---|
| ★ T-51 | Ouvrir la page, regarder immédiatement | RAM et Disque affichent une valeur ; **CPU dit « Non disponible »** |
| ★ T-52 | Attendre 3 à 5 secondes | CPU affiche un pourcentage, Réseau affiche « Connecté » |
| T-53 | Observer 30 secondes | Les valeurs et les barres bougent |
| T-54 | Vérifier la mise en page | Les **quatre** tuiles tiennent sur une seule ligne |
| T-55 | Comparer Disque au gestionnaire de fichiers | Cohérent avec l'espace libre réel de `C:` |
| T-56 | Passer sur un autre onglet 1 min, revenir | Le relevé reprend (le polling s'arrête quand l'onglet est caché) |
| T-57 | Couper le Wi-Fi, attendre ~30 s | Réseau passe à « Hors ligne », le point change de couleur |
| T-58 | `brandMyStudio.stats.enabled` → `false` | La carte **disparaît** entièrement (elle ne reste pas à « Non disponible ») |

> **T-51 est volontaire.** Le CPU se mesure par différence entre deux relevés ; afficher une valeur
> au premier instant reviendrait à inventer une donnée.

---

## H — Note du jour

| # | Action | Attendu |
|---|---|---|
| T-59 | Regarder la citation | Pas de pavé gris derrière le texte |
| T-60 | Cliquer le crayon | Saisie native pré-remplie avec la note courante |
| ★ T-61 | Saisir un texte, valider | La carte se met à jour **immédiatement**, sans reconstruire la page |
| T-62 | Rouvrir le crayon, appuyer sur Échap | **Rien ne change** |
| T-63 | Saisir plus de 280 caractères | Message de validation bloquant |
| ★ T-64 | Redémarrer VS Code | La note est conservée |
| T-65 | Changer `userName` | La signature sous la citation suit les nouvelles initiales |

---

## I — Météo

Activer : `"brandMyStudio.weather.enabled": true`

| # | Action | Attendu |
|---|---|---|
| T-66 | Activer le réglage | La carte apparaît, d'abord « Non disponible », puis se remplit en 1–2 s |
| T-67 | Regarder l'icône | Une **vraie** icône météo (soleil, nuage, pluie…), pas un nuage générique par défaut |
| T-68 | Vérifier le titre | « Météo · Lyon » |
| T-69 | `weather.city` → `"Bordeaux"` | Ville et température changent |
| T-70 | `weather.city` → `"Zzzzz"` | « Non disponible », **aucune notification d'erreur** |
| ★ T-71 | Couper le Wi-Fi, `Ctrl+R` | « Non disponible », et **le reste de la page s'affiche normalement** |
| T-72 | Rouvrir la page dans les 30 min | Réponse immédiate (cache) |

> **T-71 est la règle transverse du plan** : un service secondaire en échec ne doit jamais empêcher
> la page de s'afficher.

---

## J — Presets et personnalisation

| # | Action | Attendu |
|---|---|---|
| ★ T-73 | `brandMyStudio.preset` → `"slate"` | Bascule en bleu ardoise, **sans image de fond**, sans rouvrir l'onglet |
| T-74 | `preset` → `"vscode"` | La page emprunte les couleurs du thème de l'éditeur |
| T-75 | Avec `vscode`, passer VS Code en thème **clair** | La page devient claire et reste lisible |
| ★ T-76 | `preset` → `"neon"` | Retour à l'identité violette avec image |
| T-77 | `preset` → `"nexistepas"` | Repli silencieux sur `neon`, la page s'affiche |
| T-78 | `"brandMyStudio.palette": { "primary": "#00E5A0" }` | Liens, icônes d'outils et contour de focus passent au vert |
| T-79 | `"palette": { "primary": "url(http://x)" }` | Valeur **ignorée**, la couleur du preset est conservée |
| T-80 | `"brandMyStudio.labels": { "cards": { "projects": "Chantiers" } }` | Le titre de carte change, les autres restent |
| T-81 | `"labels": { "welcome": "Bonjour", "nameDecoration": "🚀" }` | Le bandeau suit |
| T-82 | `"brandMyStudio.background.veil": { "top": 0.8 }` | Le haut de l'image s'assombrit nettement |
| T-83 | `"background.enabled": false` | Fond plat issu de la palette, page **toujours lisible** |
| T-84 | `"background.image": "backgrounds/neon.webp"` | Fonctionne (chemin relatif à `media/`) |
| T-85 | `"background.image"` vers une image hors du dépôt, **puis fermer et rouvrir l'onglet** | L'image s'affiche |

> **T-85 : le rafraîchissement ne suffit pas.** L'autorisation d'accès au dossier se pose à la
> création du panneau. Sans réouverture, l'image reste absente — ce n'est pas un bug.

### Créer un preset de bout en bout

| # | Action | Attendu |
|---|---|---|
| T-86 | Copier `presets/slate.json` en `presets/test.json`, changer `"id"` en `"test"` et quelques couleurs | — |
| T-87 | `npm run build:presets` | `themes/brandmystudio-test-color-theme.json` créé, `package.json` mis à jour |
| T-88 | Mettre un `"id"` **différent** du nom de fichier, relancer | Le script **échoue** avec un message explicite |
| T-89 | Réinstaller le `.vsix`, `preset` → `"test"` | La nouvelle identité s'applique |

---

## K — Thème de fenêtre

| # | Action | Attendu |
|---|---|---|
| T-90 | `Ctrl+K Ctrl+T` | « BrandMyStudio Neon » **et** « BrandMyStudio Slate » sont proposés |
| ★ T-91 | Choisir Neon | Barre d'activité, barre de titre et barre d'état teintées violet |
| T-92 | Regarder l'onglet actif | Trait magenta au-dessus |
| ★ T-93 | Ouvrir un fichier de code | Coloration syntaxique **intacte** |
| T-94 | Regarder la jonction onglet/éditeur | Pas de couture horizontale : l'onglet actif se fond dans l'éditeur |
| T-95 | Choisir Slate | Même structure, en bleu |
| T-96 | Revenir à Dark Modern | Aucun résidu ; l'extension n'impose jamais son thème |

---

## L — Accessibilité, adaptatif, robustesse

| # | Action | Attendu |
|---|---|---|
| T-97 | Rétrécir la fenêtre progressivement | 3 colonnes → 2 (~1180 px) → 1 (~820 px) |
| ★ T-98 | À chaque largeur | **Aucune barre de défilement horizontale** |
| T-99 | Fenêtre étroite | Les chemins longs sont tronqués par des points de suspension, jamais débordants |
| ★ T-100 | Parcourir toute la page au `Tab` | Chaque élément cliquable reçoit un contour visible |
| T-101 | Continuer au `Tab` | Les entrées grisées sont **sautées** |
| T-102 | Activer une entrée avec `Entrée` ou `Espace` | Même effet qu'un clic |
| T-103 | Activer « Animations réduites » dans Windows | Les transitions de survol disparaissent |
| T-104 | Ouvrir la page dans un panneau étroit (colonne latérale) | Une colonne, tout reste lisible |

---

## M — Sécurité

| # | Action | Attendu |
|---|---|---|
| ★ T-105 | `Developer: Open Webview Developer Tools`, filtrer sur `csp` | **Zéro** violation |
| T-106 | Onglet Network des DevTools, recharger | Aucune requête sortante depuis le webview (la météo part de l'extension) |
| T-107 | Console, filtrer sur `BrandMyStudio` | Aucune erreur en fonctionnement nominal |

> Deux avertissements de VS Code lui-même subsistent et ne nous concernent pas :
> `Unrecognized feature: 'local-network-access'` et `An iframe which has both allow-scripts and
> allow-same-origin`.

---

## N — Packaging et mise à jour

| # | Action | Attendu |
|---|---|---|
| T-108 | `npm run typecheck` | Aucune erreur |
| T-109 | `npm run package` | `.vsix` produit ; seul l'avertissement `repository` subsiste |
| ★ T-110 | Bumper `version`, repackager, réinstaller avec `--force`, recharger | La nouvelle version est bien servie |
| T-111 | `code --uninstall-extension jeanremy.brand-my-studio` | Désinstallation propre, plus d'onglet Accueil au démarrage |

---

## Hors périmètre de ce plan

Trois éléments existent dans le code mais ne sont **pas** déclenchables depuis la page :

- l'action `refreshDashboard` n'a aucun bouton associé ;
- l'action `openSettings` n'est atteignable qu'en cible d'un outil (`command:…`) ;
- le champ `icon` du manifeste est absent faute de `media/icon.png` : l'extension apparaît sans
  vignette dans la liste des extensions.
