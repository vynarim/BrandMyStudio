# BrandMyStudio — plan d'implémentation

Extension VS Code : page d'accueil personnalisée (webview) + thème de couleurs assorti.
Document de référence du projet. La spécification d'origine (« EscaleAzur Welcome ») reste la
source fonctionnelle ; ce plan acte les arbitrages techniques et les écarts assumés.

---

## 1. Principe retenu

On ne remplace **pas** la page d'accueil native de VS Code : aucune API ne le permet, et les
approches par patch des fichiers du client (Custom CSS/JS, APC) cassent à chaque mise à jour de
l'éditeur.

On **neutralise** la page native (`workbench.startupEditor: "none"`, proposé à l'utilisateur, jamais
imposé) et on ouvre la nôtre dans un `WebviewPanel` d'éditeur intitulé « Accueil ».

À l'intérieur du webview, le rendu est libre à 100 %. Autour (barre d'activité, onglets, barre
d'état), seul un **thème de couleurs** peut agir, en aplats — pas de glow ni de dégradé.

---

## 2. Décisions actées

| Sujet | Décision | Motif |
|---|---|---|
| Récents | **Liste maison** dans `globalState` | Aucune API publique pour lire les récents de VS Code ; la commande interne existante est non supportée et peut disparaître |
| Sparklines stats | **Supprimées** | Ne seraient honnêtes que pour CPU/RAM ; barres de progression sur valeurs mesurées uniquement |
| Réseau / disque | Valeur réelle ou « Non disponible » | Jamais de fausse donnée (principe de la spec §15) |
| Thème de fenêtre | **Livré avec l'extension** (`contributes.themes`) | Seul moyen d'approcher le visuel hors du webview |
| Distribution | `.vsix` local, pas de Marketplace | Usage personnel, branding en dur |

### Écarts assumés vis-à-vis de la spec

- **Récents** : la carte est **vide à l'installation** et se remplit à l'usage. Elle ne connaîtra
  jamais les *fichiers* récents, seulement les workspaces. « Plus… » renvoie vers
  `workbench.action.openRecent` (quick-pick native), qui couvre le vrai historique complet.
- **Badges de raccourcis** (`Ctrl + N`) : aucune API ne permet de lire le keybinding effectif d'une
  commande. Ils sont **configurés, donc décoratifs**. À documenter dans le README.
- **Chrome de la fenêtre** : le thème donne des aplats violets ; les néons de la maquette sur la
  barre d'activité ne sont pas reproductibles.

---

## 3. Identifiants figés

Ne pas les changer après la première utilisation réelle : renommer le namespace orpheline les
settings existants, renommer le `viewType` casse la restauration des onglets ouverts.

```
Dossier / repo      BrandMyStudio
name                brand-my-studio
displayName         BrandMyStudio
publisher           jeanremy               (libre tant qu'on ne publie pas)
Settings            brandMyStudio.*
Commandes           brandMyStudio.openWelcomePage
Catégorie palette   BrandMyStudio          → « BrandMyStudio: Ouvrir la page d'accueil »
viewType webview    brandMyStudio.welcome
Thème (label)       BrandMyStudio Neon
Artefact            brand-my-studio.vsix
```

---

## 4. Stack et arborescence

TypeScript, esbuild, **zéro dépendance runtime** (codicons = fichier de police embarqué).
`engines.vscode` aligné sur la version installée moins une mineure.

Deux bundles esbuild distincts — c'est structurant :

- `src/extension.ts` → cible **node / cjs**, accès à `os`, `fs`, `vscode`
- `webview/main.ts` → cible **browser / iife**, aucun accès système, aucun `require`

```
BrandMyStudio/
├─ package.json          commands, configuration, themes, activationEvents
├─ esbuild.js            2 bundles
├─ src/
│  ├─ extension.ts       activation, cycle de vie, serializer
│  ├─ WelcomePanel.ts    création/restauration du panel, HTML + CSP + nonce
│  ├─ protocol.ts        types des messages (partagé ext ↔ webview)
│  ├─ actions.ts         table id → handler (l'« API interne » de la spec §9)
│  ├─ config.ts          lecture typée des settings + expansion des chemins
│  ├─ strings.ts         toutes les chaînes fr, centralisées
│  └─ services/
│     ├─ ProjectsService.ts
│     ├─ RecentService.ts
│     ├─ SystemStatsService.ts
│     ├─ WeatherService.ts
│     └─ NoteService.ts
├─ webview/
│  ├─ main.ts            rendu + délégation d'événements + patch DOM ciblé
│  └─ styles.css
├─ media/                background.webp, codicon.ttf, icons/*.svg, icon.png
├─ themes/
│  └─ brandmystudio-neon-color-theme.json
└─ README.md
```

---

## 5. Contrat de messages

Pièce à figer avant tout le reste. Un seul type d'entrée, un seul type de sortie. `protocol.ts` est
la source de vérité, importée par les deux bundles.

```ts
// webview → extension
{ type: 'ready' }
{ type: 'action', id: ActionId, payload?: unknown }

// extension → webview
{ type: 'init',  state: FullState }
{ type: 'patch', slice: 'recents' | 'stats' | 'weather' | 'note', data: … }
```

`ActionId` est une **union fermée** : `openProject`, `openRecent`, `openSettings`, `openTerminal`,
`openFolder`, `cloneRepository`, `manageExtensions`, `editDailyNote`, `refreshDashboard`, …

Le webview n'a aucune logique système : il émet un id, il reçoit un état, il rend.

**Séquence de démarrage** : le webview envoie `ready` → l'extension répond `init` avec l'état
complet. Sans ça, course entre le chargement du script et le premier `postMessage`, et la page
démarre vide une fois sur cinq.

**Sécurité** : les valeurs venant des settings (nom, tagline, note, chemins) transitent
**uniquement** par `postMessage`, jamais concaténées dans le HTML.

---

## 6. Lots

### Lot 0 — Squelette exécutable
Manifeste, esbuild, `F5` qui lance une Extension Development Host, commande
`BrandMyStudio: Ouvrir la page d'accueil` qui ouvre un onglet « Accueil » blanc avec CSP stricte et
nonce en place.

CSP à poser **maintenant**, pas à la fin :
```
default-src 'none';
img-src ${cspSource} data:;
style-src ${cspSource};
font-src ${cspSource};
script-src 'nonce-${nonce}';
```
`connect-src` reste absent : le webview ne fait aucun appel réseau.

Conséquence sur le build : les bundles `webview/` utilisent des **source maps inline**
(`sourcemap: 'inline'`). Un fichier `.map` voisin est récupéré par `fetch`, donc soumis à
`connect-src` — absent, rabattu sur `default-src 'none'`, bloqué : deux erreurs CSP dans la console
dès qu'on ouvre les DevTools. `src/` garde des maps externes, il n'y a pas de CSP côté Node.

**Fini quand** : l'onglet s'ouvre, la console du webview est vide d'erreurs CSP. ✅

Restent en console deux avertissements de VS Code lui-même, non supprimables depuis notre code —
`Unrecognized feature: 'local-network-access'` et `An iframe which has both allow-scripts and
allow-same-origin` (piles d'appel entièrement dans `webviewElement.ts` / `overlayWebview.ts`).

### Lot 1 — Socle visuel
Layout CSS Grid (3 colonnes → 2 → 1), tokens de couleur en variables CSS, cartes, background WebP via
`asWebviewUri` + overlay sombre, hover discrets. Données encore statiques via un `init` codé en dur.

Prévoir le cas `background.enabled: false` → bascule sur `var(--vscode-*)`, page toujours lisible.

**Fini quand** : ressemble à la maquette en 1080p et en fenêtre étroite, sans scroll horizontal.

### Lot 2 — Actions
`actions.ts` : table `Record<ActionId, (payload) => Promise<void>>`. Accès rapides, ouverture de
projet (`vscode.openFolder`), Outils & Services.

Chaque entrée d'Outils & Services déclare une cible (`command` | `uri` | `url`) et, si elle dépend
d'une extension, son `extensionId` → `extensions.getExtension()` au `init`, bouton grisé avec
tooltip explicite si absente.

**Fini quand** : tout ce qui est cliquable agit ou est visiblement désactivé.

### Lot 3 — Cycle de vie
- Activation `onStartupFinished`.
- `WebviewPanelSerializer` enregistré : l'onglet survit au redémarrage et réapparaît instantanément,
  restauré par VS Code lui-même. C'est ça qui donne l'impression d'une vraie page d'accueil.
- `openOnStartup` + `onlyWhenNoFolder` (défaut `true`) : pas d'onglet Accueil dans chaque fenêtre de
  travail.
- Proposition **unique** de passer `workbench.startupEditor` à `none` : notification au premier
  lancement, réponse mémorisée dans `globalState`, jamais reposée.
- Panel singleton : si l'onglet existe, `reveal()` au lieu d'en créer un second.

### Lot 4 — Récents (liste maison)
`RecentService` sur `globalState` :
- à chaque activation, enregistrer le workspace courant `{ name, path, lastOpened }` ;
- dédup par chemin normalisé (casse Windows), tri décroissant, plafond configurable ;
- dates relatives via `Intl.RelativeTimeFormat('fr')`, calculées côté extension ;
- vérification d'existence **paresseuse** : `fs.stat` uniquement sur les entrées affichées ; chemin
  disparu → grisé, pas supprimé d'office ;
- « Plus… » → `workbench.action.openRecent`.

### Lot 5 — Thème
`contributes.themes` → `themes/brandmystudio-neon-color-theme.json`, en ne surchargeant que :
`activityBar.*`, `titleBar.*`, `statusBar.*`, `tab.*`, `editorGroupHeader.*`, `focusBorder`,
`list.activeSelection*`.

**Écart : dérivé de Dark Modern, pas de Dark+.** Dark Modern est le thème par défaut de VS Code
depuis 2022 et celui effectivement actif sur le poste ; repartir de Dark+ ramènerait l'ancien chrome
avant même que nos violets s'appliquent.

`"include"` n'accepte qu'un chemin relatif **interne à l'extension** : dériver d'un thème intégré
impose donc d'en embarquer une copie. La chaîne complète est dans `themes/base/`
(`dark_modern` → `dark_plus` → `dark_vs`, MIT, copiés de VS Code 1.133.0) — sans elle, un thème sans
`tokenColors` afficherait tout le code dans une seule couleur. Voir `themes/base/PROVENANCE.md`.

Fonds de chrome = les gris de Dark Modern teintés violet **à luminance équivalente**
(`#181818` → `#17121F`, `#2B2B2B` → `#2E2440`) : la teinte se voit sans creuser d'écart avec
l'éditeur, qui reste neutre (`editor.background` hors périmètre). `tab.activeBackground` garde le
gris de l'éditeur, sinon une couture apparaît en haut de chaque fichier ouvert.

Non imposé : l'extension ne force pas `workbench.colorTheme`. Le webview doit rester lisible avec un
autre thème actif.

### Lot 6 — Statistiques
Valeurs mesurées uniquement, barres de progression, **aucun graphe** :
- **CPU** : delta de `os.cpus()` entre deux échantillons ;
- **RAM** : `os.totalmem` / `os.freemem` ;
- **Disque** : `fs.statfs` derrière un feature-detect ; indisponible → « Non disponible », pas de
  shell-out PowerShell ;
- **Réseau** : connectivité seule (résolution DNS avec timeout court), « Connecté » / « Hors ligne ».

Polling 3 s, démarré/arrêté sur `onDidChangeViewState`, `dispose()` du timer à la fermeture.
Mises à jour par `patch: 'stats'` ciblé, pas de re-render complet.
Setting `stats.enabled` pour couper la carte.

### Lot 7 — Note du jour & météo
- **Note** : `globalState` + `setKeysForSync`, édition via `window.showInputBox` (natif, zéro CSS,
  zéro risque d'injection). ⚠️ Voir §9 : si la synchro multi-poste compte, la mettre en setting.
- **Météo** : Open-Meteo (sans clé), géocodage de la ville au premier appel puis lat/lon en cache,
  `fetch` **côté extension** avec `AbortSignal.timeout(5000)`, cache 30 min. Désactivée par défaut.
  Échec ou hors ligne → carte neutre, jamais d'erreur remontée, jamais bloquante.

Règle transverse : chaque service dans son propre `try/catch`, le `init` part même si trois services
sur cinq ont échoué.

### Lot 8 — Packaging
`npm run build` (esbuild production), `npm run package` (`@vscode/vsce package`), `.vscodeignore`.
Puis checklist visuelle : 1080p, panneau étroit, hover/focus, débordements de texte, navigation
clavier complète, `prefers-reduced-motion`.

---

## 7. Jalons

- **A — ça s'ouvre et c'est beau** : lots 0 → 1 → 5. Valider la direction visuelle avant d'investir
  dans la logique.
- **B — ça sert** : lots 2 → 3 → 4. Couvre tout le périmètre obligatoire de la spec.
- **C — le confort** : lots 6 → 7 → 8.

Packager un `.vsix` dès la fin du jalon B et l'installer pour de vrai : quelques jours d'usage
trancheront mieux que la spec ce qui mérite d'exister dans les cartes du jalon C.

---

## 8. Settings

```json
{
  "brandMyStudio.openOnStartup": true,
  "brandMyStudio.onlyWhenNoFolder": true,
  "brandMyStudio.userName": "Jean-Rémy",
  "brandMyStudio.tagline": "Bon code, beaux projets !",
  "brandMyStudio.badges": ["Développeur", "Power Platform", "Cloud & DevOps"],
  "brandMyStudio.projects": [{ "name": "", "path": "" }],
  "brandMyStudio.tools": [
    { "id": "", "title": "", "description": "", "target": "", "extensionId": "", "enabled": true }
  ],
  "brandMyStudio.background.enabled": true,
  "brandMyStudio.recents.max": 5,
  "brandMyStudio.stats.enabled": true,
  "brandMyStudio.weather.enabled": false,
  "brandMyStudio.weather.city": "Lyon"
}
```

`config.ts` expanse `~` et `${userHome}` dans les chemins via `os.homedir()` — VS Code ne le fait pas
sur des valeurs de settings arbitraires. C'est ce qui rend l'indépendance au nom d'utilisateur
Windows réellement vraie.

---

## 9. Déploiement

```powershell
npm install -D @vscode/vsce
npm run build
npx vsce package            # -> brand-my-studio.vsix
code --install-extension .\brand-my-studio.vsix --force
```

Prérequis du manifeste pour que `vsce` accepte : `publisher`, `repository`, un fichier `LICENSE`,
et un `.vscodeignore` qui exclut `src/`, `webview/`, `node_modules/`.

**Mise à jour** : bump `version` → `npm run package` → `--force` → recharger la fenêtre.
Toujours bumper : réinstaller la même version laisse VS Code servir l'ancienne depuis son cache.

**Second poste** : Settings Sync ne resynchronise **pas** les extensions installées par VSIX.
Il faut installer le `.vsix` à la main sur chaque machine (le repo étant dans OneDrive, le fichier y
est déjà). Se synchronisent quand même : `settings.json` (donc toute la config) et le thème
sélectionné. Ne se synchronise **pas** : le `globalState` — donc les récents (souhaitable, ils sont
locaux par nature) et la note du jour (à basculer en setting si ça compte).

**Marketplace** : non retenu. Coût = compte Azure DevOps + PAT + publication publique d'une page
affichant prénom et arborescence de projets. Ne redeviendrait pertinent qu'en généralisant
l'extension. Entre les deux : une GitHub Release avec le `.vsix` en asset.

---

## 10. Prérequis non-code

À lancer tôt, le lot 1 en dépend :

- **Image de fond** WebP, ~1920 px, assez sombre pour que les cartes restent lisibles.
- **Jeu d'icônes SVG** pour Outils & Services — pas de logos propriétaires récupérés à distance.

---

## 11. Palette de départ

```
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

Priorité de conception, dans cet ordre :

```
Utilité > Lisibilité > Intégration VS Code > Performance > Effets visuels
```
