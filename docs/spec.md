# Spécification — Extension VS Code « BrandMyStudio »

## 1. Objectif

Créer une extension Visual Studio Code autonome qui remplace la page d'accueil native par une page d'accueil personnalisée, ouverte dans un onglet VS Code, sans modifier les fichiers internes de VS Code.

La page doit reprendre l'esprit du visuel validé : interface sombre, cyberpunk, dominante violet/magenta avec touches bleu électrique, fond de ville futuriste nocturne et panneaux translucides. La mascotte médiévale n'est **pas** retenue dans cette version : le visuel de référence à suivre est la version cyberpunk sans mascotte fournie par l'utilisateur.

L'extension doit être conçue comme une vraie extension VS Code maintenable, et non comme un simple hack CSS/JS du client VS Code.

## 2. Visuel de référence

Le visuel de référence est la capture fournie par l'utilisateur :

- style général : VS Code dark + cyberpunk premium ;
- palette dominante : violet, magenta, bleu électrique, noir bleuté ;
- fond : skyline futuriste nocturne avec néons ;
- panneaux : cartes semi-transparentes avec bordures fines lumineuses ;
- typographie : claire, lisible, proche du langage visuel de VS Code ;
- densité : interface riche mais compacte, sans grands espaces inutiles ;
- largeur : conception responsive adaptée à une vue d'éditeur VS Code, pas à une page web pleine largeur classique ;
- priorité absolue : lisibilité et fonctionnalité, le décor ne doit jamais gêner les informations.

Le rendu doit rester crédible comme une interface intégrée à VS Code, et non comme une landing page marketing.

## 3. Identité de la page

En haut de page :

- petit libellé « BIENVENUE » ;
- titre principal « Jean-Rémy » ;
- sous-titre : « Bon code, beaux projets ! » ;
- logo monogramme « JR » dans un hexagone lumineux violet ;
- petites indications métier :
  - Développeur
  - Power Platform
  - Cloud & DevOps

Le texte doit être configurable via les settings de l'extension.

## 4. Structure de l'interface

### 4.1 Zone supérieure

Composition en deux zones :

À gauche : identité / branding.

À droite : panneau « ACCÈS RAPIDES ».

Le panneau Accès rapides doit proposer au minimum :

- Nouveau fichier
- Ouvrir un fichier
- Ouvrir un dossier
- Cloner un dépôt Git
- Se connecter à…
- Terminal
- Personnaliser les raccourcis

Chaque entrée doit être réellement interactive et déclencher la commande VS Code correspondante lorsque cela est pertinent.

### 4.2 Zone centrale — Mes projets

Carte « MES PROJETS » contenant une liste de projets favoris.

Projet initiaux affichés dans le visuel :

- Azalee
- Nemesis
- BoTSE
- LudEvent

Chaque projet comporte :

- nom ;
- chemin local ;
- icône ;
- action d'ouverture du workspace/dossier ;
- effet hover discret ;
- possibilité de retirer / réordonner les favoris dans une évolution future.

Les chemins ne doivent pas être codés en dur dans le HTML. Ils doivent venir des settings de l'extension.

Exemples de chemins actuellement utilisés dans le visuel :

```text
C:\Users\jgal\OneDrive\Informatique\Apps\Azalee
C:\Users\jgal\OneDrive\Informatique\Apps\Nemesis
C:\Users\jgal\OneDrive\Informatique\Apps\BoTSE
C:\Users\jgal\OneDrive\Informatique\Apps\LudEvent
```

Le système doit fonctionner quel que soit le nom d'utilisateur Windows.

### 4.3 Zone centrale — Outils & Services

Carte « OUTILS & SERVICES ».

Entrées prévues :

- VS Code Settings
- Git & GitHub
- Power Platform
- Azure DevOps
- Claude Code
- Extensions

Chaque entrée doit être configurable, avec :

- icône ;
- titre ;
- description courte ;
- commande VS Code, URI ou URL associée ;
- activation/désactivation via settings.

Important : ne pas supposer qu'une extension tierce est installée. Une entrée liée à une extension externe doit vérifier sa disponibilité avant d'agir et désactiver proprement le bouton si nécessaire.

### 4.4 Zone centrale — Récents

Carte « RÉCENTS ».

Elle doit exploiter les informations disponibles dans VS Code autant que possible plutôt que maintenir une seconde liste de projets.

Afficher les éléments récemment ouverts, avec :

- nom ;
- chemin ;
- date relative ou information équivalente ;
- clic pour ouvrir.

Prévoir une entrée « Plus… » pour accéder à la liste complète lorsque possible.

### 4.5 Zone inférieure — Statistiques système

Carte « STATISTIQUES SYSTÈME ».

Le mockup affiche :

- CPU
- RAM
- Disque (C:)
- Réseau

Cette zone est optionnelle en V1 car la collecte fiable de certaines données depuis l'extension doit être étudiée selon les API VS Code et l'OS.

Implémentation recommandée pour V1 :

- CPU : éventuellement disponible via un module Node uniquement côté extension ;
- RAM : idem ;
- disque : uniquement si robuste et multi-plateforme ;
- réseau : état global ou indicateur de connectivité ;
- afficher « Non disponible » plutôt qu'une fausse valeur.

Les mini-graphiques sont purement décoratifs en V1 et peuvent être supprimés si leur coût technique est disproportionné.

### 4.6 Zone inférieure — Note du jour

Carte « NOTE DU JOUR ».

Contenu personnalisable.

Prévoir une commande permettant de modifier la note directement depuis la page.

Stockage recommandé : `globalState` de l'extension ou setting dédié, selon le besoin de synchronisation.

### 4.7 Zone inférieure — Météo

Carte « MÉTÉO · LYON ».

La météo ne doit pas être codée en dur.

V1 recommandée : fonctionnalité optionnelle désactivable.

Configuration :

- ville configurable ;
- latitude/longitude configurables si nécessaire ;
- fournisseur/API configurable ;
- gestion d'erreur silencieuse ;
- ne jamais bloquer le chargement de la page d'accueil à cause de la météo.

Si aucune API météo n'est configurée ou accessible, afficher un état neutre.

## 5. Technologies

Technologie cible : extension VS Code en TypeScript.

Architecture recommandée :

```text
extension/
├── package.json
├── tsconfig.json
├── esbuild.js
├── src/
│   ├── extension.ts
│   ├── WelcomeView.ts
│   ├── commands.ts
│   ├── config.ts
│   ├── services/
│   │   ├── ProjectsService.ts
│   │   ├── RecentService.ts
│   │   ├── SystemStatsService.ts
│   │   └── WeatherService.ts
│   └── webview/
│       ├── index.ts
│       ├── styles.css
│       └── template.ts
├── media/
│   ├── background.webp
│   ├── logo.png
│   └── icons/
└── README.md
```

Une structure différente est acceptable si elle améliore la maintenabilité, mais les responsabilités doivent rester séparées.

## 6. Intégration VS Code

La page d'accueil doit être implémentée avec une `WebviewView` ou un `WebviewPanel` selon le meilleur compromis pour une vraie page d'accueil éditoriale.

L'objectif est d'avoir un onglet intitulé « Accueil » similaire au visuel de référence.

La page ne doit pas remplacer les mécanismes internes de VS Code via modification de fichiers dans l'installation de VS Code.

Le code doit respecter :

- Content Security Policy stricte ;
- ressources locales via `asWebviewUri` ;
- aucune dépendance web inutile ;
- aucune exécution de HTML arbitraire venant des settings ;
- pas de `eval` ;
- pas de chargement HTTP de scripts ;
- pas d'iframe distante sauf justification explicite.

## 7. Ouverture automatique

L'extension doit proposer un mécanisme pour ouvrir la page d'accueil au démarrage de VS Code.

Prévoir un setting :

```json
"brandMyStudio.openOnStartup": true
```

Le comportement doit rester compatible avec les préférences natives de VS Code. L'extension ne doit pas forcer brutalement l'ouverture de la page si l'utilisateur a explicitement choisi un autre comportement.

Prévoir également la commande :

```text
BrandMyStudio: Ouvrir la page d'accueil
```

## 8. Configuration utilisateur

Prévoir au minimum les settings suivants :

```json
{
  "brandMyStudio.openOnStartup": true,
  "brandMyStudio.userName": "Jean-Rémy",
  "brandMyStudio.tagline": "Bon code, beaux projets !",
  "brandMyStudio.background.enabled": true,
  "brandMyStudio.weather.enabled": false,
  "brandMyStudio.weather.city": "Lyon"
}
```

Pour les projets, utiliser une structure de type :

```json
"brandMyStudio.projects": [
  {
    "name": "Azalee",
    "path": "C:\\Users\\...\\Azalee"
  },
  {
    "name": "Nemesis",
    "path": "C:\\Users\\...\\Nemesis"
  }
]
```

Ne pas imposer de chemin utilisateur spécifique dans le code source.

## 9. Gestion des commandes

Prévoir une API interne centrale pour les actions UI.

Exemples :

```text
openProject
openRecent
openSettings
openTerminal
openFolder
cloneRepository
openGitHub
openAzureDevOps
openPowerPlatform
openClaudeCode
manageExtensions
editDailyNote
refreshDashboard
```

Le frontend webview ne doit pas exécuter directement de logique système. Il doit envoyer des messages au code d'extension via `postMessage`.

## 10. Design system

Palette indicative à utiliser comme point de départ :

```text
Background principal : #070711
Background secondaire : #0D0B1C
Violet principal      : #9B4DFF
Magenta accent        : #FF2BD6
Bleu accent           : #268CFF
Texte principal       : #F2F0FF
Texte secondaire      : #AFA9C7
Bordure               : rgba(160, 80, 255, 0.35)
Carte                 : rgba(8, 7, 25, 0.72)
```

Ne pas utiliser une saturation excessive sur tout l'écran. Les accents lumineux doivent servir à hiérarchiser l'information.

Les cartes doivent présenter :

- radius modéré ;
- border subtil ;
- glow léger ;
- contraste suffisant ;
- hover avec mouvement minimal.

## 11. Background

Le background doit être une image locale optimisée.

Format recommandé : WebP.

Prévoir plusieurs tailles si utile, mais éviter de charger inutilement une image 4K lorsque la Webview est affichée dans une fenêtre plus petite.

Le background doit rester suffisamment sombre pour garantir la lisibilité des cartes.

Prévoir un overlay CSS sombre semi-transparent au-dessus de l'image.

## 12. Responsive layout

La page doit fonctionner pour :

- fenêtre VS Code large ;
- écran 16:9 ;
- écran 1440p ;
- fenêtre VS Code réduite ;
- panneau suffisamment étroit pour ne pas provoquer de débordement horizontal.

Le layout doit utiliser CSS Grid/Flexbox.

La priorité est :

1. conserver les cartes principales ;
2. réduire la densité des informations ;
3. masquer les éléments secondaires si nécessaire ;
4. ne jamais produire de scroll horizontal.

Un scroll vertical léger est acceptable pour les fenêtres très petites.

## 13. Accessibilité

Respecter au minimum :

- navigation clavier ;
- focus visible ;
- labels accessibles ;
- contraste suffisant ;
- boutons avec intitulé textuel ou `aria-label` ;
- respect du thème VS Code quand le fond personnalisé est désactivé.

## 14. Performance

Objectif : chargement quasi instantané.

À éviter :

- frameworks lourds si inutiles ;
- grosses dépendances frontend ;
- appels réseau synchrones ;
- animations continues ;
- polling agressif des statistiques système ;
- recalcul complet du DOM à chaque mise à jour.

Les informations dynamiques doivent être mises à jour seulement lorsque nécessaire.

## 15. Robustesse

Une fonctionnalité secondaire ne doit jamais empêcher l'affichage de la page.

Exemple : si la météo échoue, la page doit quand même s'afficher.

Même logique pour :

- statistiques système ;
- projet supprimé ;
- extension tierce absente ;
- repository inaccessible ;
- API externe indisponible.

Afficher un état visuel discret plutôt qu'une exception utilisateur.

## 16. Sécurité

La Webview doit utiliser une CSP stricte.

Exemple de principe :

```html
<meta
  http-equiv="Content-Security-Policy"
  content="default-src 'none'; img-src ${webview.cspSource} data:; style-src ${webview.cspSource}; script-src ${webview.cspSource};"
/>
```

La valeur réelle doit être générée correctement depuis l'extension.

Ne pas injecter directement de contenu non contrôlé dans le HTML.

## 17. Internationalisation

V1 : français uniquement.

Toutefois, les chaînes principales doivent être centralisées afin de rendre possible une traduction ultérieure.

## 18. Icônes

Privilégier les icônes familières à l'écosystème VS Code lorsque disponibles.

Pour les produits/services spécifiques, éviter les logos propriétaires récupérés à distance.

Les assets nécessaires doivent être embarqués dans l'extension ou remplacés par des icônes SVG simples.

## 19. État et persistance

Utiliser :

- `workspaceState` pour les informations spécifiques au workspace ;
- `globalState` pour les préférences globales, la note du jour, etc. ;
- `settings` pour les éléments que l'utilisateur doit pouvoir modifier depuis l'interface VS Code.

Ne pas utiliser un fichier JSON personnel caché dans le dossier de l'utilisateur sans raison.

## 20. V1 — périmètre obligatoire

La première version doit au minimum fournir :

- page d'accueil personnalisée ;
- design cyberpunk violet conforme au visuel de référence ;
- background local ;
- branding Jean-Rémy / JR ;
- Accès rapides fonctionnels ;
- liste de projets configurables ;
- ouverture des projets ;
- liste des récents ;
- carte Outils & Services ;
- commande « Open Welcome Page » ;
- ouverture automatique configurable ;
- paramètres exposés dans les settings ;
- fonctionnement sans Internet ;
- absence de modification des fichiers internes de VS Code.

## 21. V1 — fonctionnalités secondaires

À traiter après validation du socle :

- statistiques système ;
- météo ;
- note du jour ;
- graphiques ;
- raccourcis supplémentaires ;
- détection automatique des projets ;
- intégration plus poussée de Claude Code ;
- intégration Power Platform ;
- synchronisation éventuelle de la configuration.

## 22. Détection des projets

Une évolution possible consiste à permettre :

- scan d'un ou plusieurs répertoires ;
- détection de dossiers contenant `.git` ;
- détection de projets Node (`package.json`) ;
- détection d'autres types de projets ;
- ajout automatique à la liste « Mes projets ».

Cette fonctionnalité n'est pas obligatoire en V1.

## 23. Installation et distribution

La livraison finale doit permettre :

1. build de l'extension ;
2. génération d'un fichier `.vsix` ;
3. installation via « Install from VSIX… » ;
4. exécution sans dépendance à un serveur externe.

Prévoir un script de build et un script de package.

## 24. Validation visuelle

Avant livraison :

- comparer la page au visuel de référence ;
- vérifier la lisibilité sur un écran 1080p ;
- vérifier sur une largeur de panneau plus faible ;
- vérifier que les textes ne débordent pas ;
- vérifier les états hover/focus ;
- vérifier qu'aucun élément ne masque une fonctionnalité VS Code importante.

Le visuel de référence doit servir de guide de composition, mais pas imposer une reproduction pixel-perfect si cela dégrade l'intégration réelle dans VS Code.

## 25. Critères d'acceptation

L'extension sera considérée comme acceptable lorsque :

- elle s'installe proprement dans VS Code ;
- la page s'ouvre sans erreur ;
- l'interface ressemble clairement au mockup cyberpunk retenu ;
- les projets configurés s'ouvrent réellement ;
- les commandes principales fonctionnent ;
- aucun hack de fichiers internes de VS Code n'est nécessaire ;
- l'extension reste utilisable hors ligne ;
- une mise à jour de VS Code ne doit pas nécessiter de réappliquer un patch manuel du client.

## 26. Principes à respecter pendant le développement

Ne pas chercher à reproduire artificiellement toute la page native de VS Code.

Construire une véritable interface de dashboard spécialisée développement.

Ne pas ajouter de fonctionnalités simplement parce qu'elles sont visuellement séduisantes : chaque élément doit avoir une utilité.

Conserver la priorité suivante :

```text
Utilité > Lisibilité > Intégration VS Code > Performance > Effets visuels
```

Le rendu visuel doit rester fidèle à la référence cyberpunk violet choisie par l'utilisateur, avec une identité personnelle « Jean-Rémy / JR », mais sans mascotte dans cette version.
