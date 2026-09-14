# BrandMyStudio — index projet

Extension **VS Code** (TypeScript) : remplace l'écran d'accueil par une page personnalisée cyberpunk
violet, dans un `WebviewPanel`, plus un thème de couleurs assorti. Usage personnel, distribution par
`.vsix` local — **pas** de publication Marketplace.

**Dépôt public** : https://github.com/vynarim/BrandMyStudio — ce fichier y est visible. Y écrire ce
qui aide à reprendre le code, pas des notes de conversation.

## État courant

**Tous les lots (0 → 8) sont écrits**, plus une refonte « presets ».
`brand-my-studio-0.2.0.vsix` est packagé et **installé dans le VS Code réel** du poste.

### Presets — l'identité visuelle est une donnée, plus du code

Un fichier `presets/<id>.json` porte palette, image de fond, libellés et couleurs du chrome.
Trois livrés : `neon` (défaut), `slate` (sans image), `vscode` (suit le thème de l'éditeur).

- Palette → variables `--bms-*` posées par le CSSOM. `styles.css` ne parle qu'en **rôles**, ses
  valeurs ne sont qu'un repli.
- Libellés → `src/labels.ts`, fusionnés preset puis settings. Plus un seul texte en dur dans
  `webview/`.
- Voile → composé **côté extension** : elle seule peut convertir la couleur de fond en `rgba`.
- Couleurs validées par liste blanche (`isColor`) : `url()` et consorts refusés.
- `npm run build:presets` génère les thèmes de fenêtre et réécrit `contributes.themes` +
  l'énumération du setting. Appelé par `build` et `package`.

**Pour créer un thème, ne jamais éditer `styles.css` ni les JSON de `themes/`** — écrire un preset.
Mode d'emploi : [docs/presets.md](docs/presets.md).

### À reprendre au prochain contact

1. **Le rendu du preset `neon` après la refonte n'a jamais été vérifié à l'écran.** Les valeurs sont
   reprises telles quelles de l'ancien CSS, donc l'aspect devrait être identique — mais ce n'est pas
   constaté. À contrôler avant toute autre chose.
2. **La recette n'a pas été jouée.** 111 tests dans [docs/tests.md](docs/tests.md), aucun résultat
   remonté à ce jour.
3. **Aucune capture du rendu réel** dans le dépôt : le README affiche encore la maquette de
   conception. À remplacer par une vraie capture dès que la recette est passée.

### Dettes connues

- `media/icon.png` absent → pas de champ `icon` au manifeste, l'extension s'affiche sans vignette.
  D'autant plus visible depuis que le dépôt est public.
- Actions sans déclencheur dans l'interface : `refreshDashboard` (aucun bouton) et `openSettings`
  (atteignable seulement en cible d'outil). `refreshDashboard` est probablement à retirer du
  protocole — une action inatteignable est du code mort.

### État git

Trois commits sur `main`, poussés sur `origin`. `vsce package` ne produit plus aucun avertissement.

```
7f4c094  docs: README public, normalisation des fins de ligne
86e690d  docs: plan de référence, recette et guide des presets
53d9b1a  feat: page d'accueil personnalisée pour VS Code
```

Convention maintenue : **pas de commit automatique**, attendre `/ship`.

### Environnement du poste

Le `.vsix` 0.2.0 est **installé dans le VS Code réel**, pas seulement dans l'hôte de développement.
Conséquences : un onglet Accueil s'ouvre dans toute fenêtre sans dossier, et la notification sur
`workbench.startupEditor` a pu modifier les settings utilisateur.
Retour arrière : `code --uninstall-extension jeanremy.brand-my-studio`.

<details>
<summary>Détail par lot</summary>

**Lot 0 fait** : squelette exécutable. `F5` lance l'Extension Development Host, la commande ouvre un
onglet « Accueil » nu, CSP stricte + nonce en place, handshake `ready` → `init` câblé.
`npm run typecheck` et `npm run build` passent.

`icon` reste retiré du manifeste — `media/icon.png` n'existe pas encore (prérequis §10 du plan).

**Lot 1 fait, validé à l'écran** : protocole figé dans sa forme réelle, grille CSS 12 colonnes
(3 → 2 → 1), tokens de couleur, six cartes, codicons embarqués via `@vscode/codicons` recopié dans
`dist/` par esbuild.

Deux bugs y ont été trouvés puis corrigés, tous deux invisibles jusqu'à ce que l'image de fond
arrive — les garder en tête, ils peuvent réapparaître :

- `.backdrop` était **dans** `#app`. Un descendant positionné à `z-index: 0` se peint au-dessus du
  texte des descendants non positionnés : tout le contenu du hero passait derrière le voile. Il est
  désormais **frère** de `#app`.
- `encodeURI` était appliqué à l'URI d'`asWebviewUri`, qui contient déjà `%3A` : le ré-encodage
  donnait `%253A` et les masques d'icônes SVG ne chargeaient plus.

**Lot 5 écrit** : thème « BrandMyStudio Neon » dérivé de **Dark Modern** (écart au plan, motivé
dans PLAN §6). Chaîne d'héritage embarquée dans `themes/base/` — `include` n'accepte qu'un chemin
interne à l'extension. Les 53 identifiants de couleur sont vérifiés contre le binaire VS Code.

**Assets livrés** : `media/backgrounds/neon.webp` (2560 × 1440, 202 Ko), `media/icons/*.svg` (jeu
neutre de 5 icônes fourni par l'utilisateur, plus 7 icônes météo écrites ici — les codicons n'ont
pas de soleil). Les SVG sont tracés en `currentColor` et rendus **en masque CSS**, pas en `<img>` —
dans un `<img>`, `currentColor` retombe sur le noir et l'icône disparaît sur fond sombre.

**Lot 2 écrit** : `actions.ts` (table fermée `Record<ActionId, handler>`), `config.ts` (lecture typée
des settings + expansion `~` / `${userHome}`), `state.ts` (assemblage de l'état, chaque tranche dans
son `try/catch`). Les settings `userName`, `tagline`, `badges`, `projects` et `tools` sont déclarés
au manifeste ; `projects` vaut `[]` par défaut, donc la carte est vide tant qu'on ne la configure pas.
Les cibles d'outils sont des chaînes préfixées : `command:` / `url:` / `uri:`.

**Lots 3 et 4 écrits** : `startup.ts` (ouverture au démarrage, proposition unique de neutraliser
`workbench.startupEditor`), `WebviewPanelSerializer` enregistré — les `options` du webview ne
survivent pas à la sérialisation, `WelcomePanel.restore()` les repose. `services/RecentService.ts`
sur `globalState` : dédup insensible à la casse sous Windows, `Intl.RelativeTimeFormat('fr')` côté
extension, existence vérifiée paresseusement sur les seules entrées affichées.

**Lots 6, 7 et 8 écrits** : `SystemStatsService` (CPU par delta de `os.cpus()`, RAM, disque via
`fs.statfsSync` derrière feature-detect, réseau par résolution DNS à sa propre cadence de 30 s),
`WeatherService` (Open-Meteo, géocodage mis en cache dans `globalState`, `AbortSignal.timeout`,
cache 30 min), `LICENSE`, README autonome, `.vsix` packagé.

Polling stats 3 s, démarré/arrêté sur `onDidChangeViewState`, timer libéré au `dispose`.
Note du jour dans `setKeysForSync` — elle suit Settings Sync ; les récents restent locaux.

</details>

## Documents

- [PLAN.md](PLAN.md) — **document de référence** : décisions actées, écarts assumés, identifiants
  figés, lots, settings, déploiement. À lire avant toute intervention.
- [docs/presets.md](docs/presets.md) — créer une identité visuelle. Le rôle de chacune des neuf
  couleurs, le voile, le chrome, les libellés.
- [docs/tests.md](docs/tests.md) — les 111 tests fonctionnels, numérotés `T-xx`. Les 26 marqués `★`
  forment le **socle** : ceux qui décident si l'extension est saine. Commencer par eux.
- [docs/recette.html](docs/recette.html) — les mêmes tests en page cochable, servie par GitHub
  Pages. ⚠️ **Contenu dupliqué avec `tests.md` : toute modification doit toucher les deux.** Le
  HTML est un document autonome (doctype, charset, script inclus), à éditer directement.
- [themes/base/PROVENANCE.md](themes/base/PROVENANCE.md) — origine des thèmes VS Code recopiés et
  procédure de mise à jour après une montée de version de l'éditeur.
- [docs/spec.md](docs/spec.md) — spécification fonctionnelle d'origine (renommée BrandMyStudio, sinon
  inchangée). Elle décrit encore des sparklines et une carte Récents alimentée par VS Code : en cas
  de contradiction, `PLAN.md` fait foi.
- `docs/mockup.png` — visuel de référence d'origine. La page s'en écarte volontairement : pas de
  sparklines, icônes génériques au lieu de logos de marques.

## Identifiants figés

Ne jamais les renommer après la première utilisation réelle : changer le namespace orpheline les
settings existants, changer le `viewType` casse la restauration des onglets ouverts.

```
name brand-my-studio · settings brandMyStudio.* · viewType brandMyStudio.welcome
commande brandMyStudio.openWelcomePage · artefact brand-my-studio.vsix
```

## Arborescence réelle

L'arborescence de `PLAN.md` §4 est **dépassée** : `presets/`, `scripts/` et `media/backgrounds/`
sont venus après, et `src/demoState.ts` a disparu. Référence :

```
presets/<id>.json      identité visuelle : palette, image, chrome, libellés
scripts/build-presets.js  génère themes/*.json + réécrit contributes.themes
src/  extension · WelcomePanel · protocol · actions · config · state
      presets · labels · icons · strings · startup
      services/  RecentService · SystemStatsService · WeatherService
webview/  main · cards · dom · styles.css
media/  backgrounds/*.webp · icons/*.svg
themes/  <généré> + base/  (copie MIT de VS Code, ne pas modifier)
```

## Contraintes structurantes

- **Deux bundles esbuild séparés** : `src/` en node/cjs (accès `os`, `fs`, `vscode`),
  `webview/` en browser/iife (aucun accès système). `src/protocol.ts` est partagé.
- **Le webview n'a aucune logique système** : il émet un `ActionId`, reçoit un état, rend.
- **Rien venant des settings n'est concaténé dans le HTML** — tout passe par `postMessage`.
- **Aucune fausse donnée** : une métrique non mesurable affiche « Non disponible ».
- Une fonctionnalité secondaire qui échoue ne doit jamais empêcher la page de s'afficher.
- **L'identité visuelle est une donnée** : elle vit dans `presets/`, jamais dans `styles.css` ni
  dans les JSON de `themes/`, qui sont générés.
- **`style-src` est restreint à la source du webview** : tout style dynamique passe par le CSSOM
  (`el.style.setProperty`), jamais par un attribut `style=""`, qui serait bloqué.
- Vérifier les identifiants VS Code (couleurs de thème, commandes) **contre le binaire** de
  l'éditeur avant de les utiliser : une clé inconnue est ignorée en silence.

## Conventions

- **Pas de commit/push automatique.** Faire les modifs, puis attendre `/ship`.
- **Aucun trailer `Co-Authored-By`** ni mention d'assistant dans les messages de commit ni dans les
  corps de PR.
- Messages de commit : `type(scope): description` (`feat`, `fix`, `docs`, `chore`, `refactor`).
- Travail directement sur `main`.
- Bumper `version` du manifeste à chaque `.vsix` livré — réinstaller la même version laisse VS Code
  servir l'ancienne depuis son cache.

## Bandeau skills
À CHAQUE réponse, afficher **à la toute fin** (dernier élément du message, jamais au début ni pendant la réflexion) ce bandeau, une ligne par origine :
> 🧰 **claude-utils** : /audit · /deploy · /doc · /eco · /garde-fou · /kit-sync · /perms · /reprise · /ship · /test · /update-plugins
