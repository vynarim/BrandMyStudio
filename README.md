# BrandMyStudio

Une page d'accueil sur mesure pour VS Code, dans un onglet d'éditeur, avec un thème de fenêtre
assorti. Projets épinglés, espaces de travail récents, outils, statistiques système, note du jour.

L'apparence n'est pas codée en dur : elle vit dans un fichier de **preset** — palette, image de
fond, libellés, couleurs de la fenêtre. En changer, c'est écrire un JSON, jamais toucher au CSS.

![La page d'accueil](docs/mockup.png)

> Maquette de conception. Le rendu s'en écarte volontairement sur deux points, expliqués plus bas :
> pas de courbes dans les statistiques, et des pictogrammes génériques à la place des logos de
> marques.

## Documentation

| | |
|---|---|
| **[Recette fonctionnelle](https://vynarim.github.io/BrandMyStudio/recette.html)** | Les 111 tests en page cochable, avec avancement conservé, filtre sur le socle et procédure de création d'un thème. Version Markdown : [docs/tests.md](docs/tests.md) |
| [Créer une identité visuelle](docs/presets.md) | Le rôle de chacune des neuf couleurs, le voile, le chrome, les libellés |
| [PLAN.md](PLAN.md) | Les décisions techniques et leurs motifs, y compris les écarts assumés |

---

## Installation

L'extension n'est **pas** publiée sur le Marketplace : elle est faite pour un poste, pas pour une
audience. Elle s'installe depuis les sources.

```powershell
git clone https://github.com/vynarim/BrandMyStudio.git
cd BrandMyStudio
npm install
npm run package
code --install-extension .\brand-my-studio-0.2.0.vsix --force
```

Puis recharger la fenêtre. Le thème n'est pas imposé : pour l'activer, `Ctrl+K Ctrl+T` →
« BrandMyStudio Neon ».

**À chaque mise à jour, bumper `version` dans `package.json`.** Réinstaller un `.vsix` de même
version laisse VS Code servir l'ancienne depuis son cache, et l'on croit à tort que rien n'a changé.

---

## Configuration

Tout est sous `brandMyStudio.*`.

### Identité

| Réglage | Défaut | Rôle |
|---|---|---|
| `userName` | *(vide)* | Prénom affiché. Vide → le nom de la session |
| `tagline` | `Bon code, beaux projets !` | Phrase sous le prénom. Vide → ligne masquée |
| `badges` | 3 étiquettes | Étiquettes sous la tagline |

### Contenu

| Réglage | Défaut | Rôle |
|---|---|---|
| `projects` | `[]` | Projets épinglés |
| `tools` | 5 entrées | Carte « Outils & services » |
| `recents.max` | `5` | Espaces de travail affichés |
| `stats.enabled` | `true` | Carte « Statistiques système » |
| `weather.enabled` | `false` | Carte « Météo » |
| `weather.city` | `Lyon` | Ville de la météo |

### Apparence

| Réglage | Défaut | Rôle |
|---|---|---|
| `preset` | `neon` | Identité visuelle. `neon`, `slate` ou `vscode` |
| `palette` | `{}` | Surcharges de couleurs, par-dessus le preset |
| `labels` | `{}` | Surcharges de textes |
| `background.enabled` | `true` | Afficher l'image de fond |
| `background.image` | *(vide)* | Image explicite, prioritaire sur celle du preset |
| `background.veil` | `{}` | Opacités du voile sur l'image |

### Démarrage

| Réglage | Défaut | Rôle |
|---|---|---|
| `openOnStartup` | `true` | Ouvrir la page au démarrage |
| `onlyWhenNoFolder` | `true` | Seulement dans une fenêtre sans dossier ouvert |

### Projets

`~` et `${userHome}` sont expansés dans les chemins. VS Code ne le fait pas sur des valeurs de
settings arbitraires : c'est ce qui rend la configuration portable d'un poste à l'autre, même quand
le nom d'utilisateur diffère.

```json
"brandMyStudio.projects": [
  { "path": "${userHome}/Code/Azalee" },
  { "name": "Némésis", "path": "${userHome}/Code/Nemesis" }
]
```

Le nom est facultatif : sans lui, c'est le dernier segment du chemin. Un dossier introuvable
apparaît grisé plutôt que de disparaître — un disque externe débranché ne doit pas effacer une
entrée.

### Outils & services

```json
{
  "id": "azure-devops",
  "title": "Azure DevOps",
  "description": "Pipelines, Boards, Repos",
  "icon": "cloud.svg",
  "target": "url:https://dev.azure.com",
  "extensionId": "ms-azure-devops.azure-pipelines"
}
```

`target` prend trois formes : `command:<id>` exécute une commande VS Code, `url:<https://…>` ouvre
le navigateur, `uri:<…>` ouvre une URI. `icon` est un nom de [codicon](https://microsoft.github.io/vscode-codicons/dist/codicon.html),
ou un fichier de `media/icons` si la valeur finit par `.svg`. Avec `extensionId`, l'entrée est
grisée et porte une infobulle explicite tant que l'extension n'est pas installée.

---

## Créer sa propre identité visuelle

Trois étapes, aucune ligne de CSS :

1. déposer une image dans `media/backgrounds/` ;
2. écrire `presets/<id>.json` — neuf couleurs, un chemin d'image, huit couleurs de fenêtre ;
3. `npm run build:presets`, qui génère le thème et met le manifeste à jour.

Le guide complet, avec le rôle précis de chaque couleur, est dans
**[docs/presets.md](docs/presets.md)**.

Un preset sans image est parfaitement valide : `slate` en est la démonstration, il tient sur une
palette à plat. `vscode` va plus loin et emprunte ses couleurs au thème de l'éditeur actif, clair ou
sombre.

---

## Ce que l'extension ne fait pas, et pourquoi

**Elle ne remplace pas la page d'accueil native.** Aucune API ne le permet, et les approches par
patch des fichiers du client — Custom CSS/JS, APC — cassent à chaque mise à jour de l'éditeur.
L'extension propose **une seule fois** de neutraliser la page native
(`workbench.startupEditor: "none"`) et ouvre la sienne à côté. La réponse est mémorisée, la question
n'est jamais reposée.

**Les badges de raccourcis sont décoratifs.** Aucune API ne donne le raccourci effectivement actif
pour une commande. `Ctrl + N` est écrit dans la configuration, pas détecté : rebinder la commande ne
changera pas le badge.

**La carte « Récents » est vide à l'installation.** VS Code n'expose pas son historique aux
extensions, et la commande interne qui existe n'est pas supportée. L'extension tient donc sa propre
liste, alimentée à chaque ouverture d'un dossier. Elle ne connaîtra jamais les *fichiers* récents,
seulement les espaces de travail, et seulement depuis l'installation. « Plus… » renvoie vers la
liste native, qui elle est complète.

**Aucune fausse donnée.** Une métrique non mesurable affiche « Non disponible » plutôt qu'un zéro :
l'espace disque quand `fs.statfs` n'est pas disponible, le processeur tant qu'un second relevé n'a
pas eu lieu — il se mesure par différence, et afficher un chiffre au premier instant reviendrait à
l'inventer. Les courbes de la maquette ont été retirées pour la même raison : elles n'auraient été
honnêtes que pour le CPU et la RAM.

**Les néons de la maquette s'arrêtent au webview.** À l'intérieur, le rendu est libre. Autour —
barre d'activité, onglets, barre d'état — seul un thème de couleurs peut agir, en aplats.

---

## Vie privée

Le webview n'a **aucun accès réseau** : sa CSP l'interdit, `connect-src` est absent. Deux appels
sortants existent, tous deux côté extension :

- **Météo**, désactivée par défaut : `open-meteo.com`, avec la ville configurée. Sans clé, sans
  compte, sans donnée personnelle.
- **Test de connectivité** de la carte Statistiques : une résolution DNS toutes les 30 secondes, et
  uniquement quand l'onglet est visible.

La note du jour suit Settings Sync. Les récents restent locaux : ils décrivent une machine.

---

## Développement

```powershell
npm install
npm run watch          # esbuild en veille
# F5 dans VS Code      → Extension Development Host

npm run typecheck      # deux passes : src/ puis webview/
npm run build          # presets + bundles, mode debug
npm run build:presets  # thèmes de fenêtre + manifeste
npm run package        # .vsix
```

### Architecture

```
presets/<id>.json          identité visuelle : palette, image, chrome, libellés
scripts/build-presets.js   génère themes/*.json et réécrit contributes.themes
src/                       extension, panel, actions, config, état, services
webview/                   rendu, cartes, styles
media/                     images de fond, icônes SVG
themes/                    généré, plus base/ (copie MIT de VS Code)
```

Deux points structurants pour qui lit le code :

**Deux bundles esbuild distincts.** `src/` cible node/cjs et accède à `os`, `fs`, `vscode` ;
`webview/` cible browser/iife et n'a aucun accès système. `src/protocol.ts` est partagé, et deux
`tsconfig` séparés empêchent chaque côté d'appeler ce qui ne le regarde pas.

**Le webview ne décide de rien.** Il émet un identifiant d'action, reçoit un état, rend. Aucune
valeur de settings n'est concaténée dans le HTML : tout transite par `postMessage`. La CSP est
stricte, à nonce, et tout style dynamique passe par le CSSOM — un attribut `style` serait bloqué.

Le raisonnement derrière chaque décision, y compris les écarts assumés, est dans
**[PLAN.md](PLAN.md)**. La recette fonctionnelle est dans **[docs/tests.md](docs/tests.md)**.

---

## Licence

MIT — voir [LICENSE](LICENSE).

Le dossier `themes/base/` contient une copie des thèmes par défaut de VS Code
([microsoft/vscode](https://github.com/microsoft/vscode), MIT) : `include` n'accepte qu'un chemin
interne à l'extension, dériver d'un thème intégré impose donc d'en emporter une copie. Voir
[themes/base/PROVENANCE.md](themes/base/PROVENANCE.md).

La police codicon vient de
[microsoft/vscode-codicons](https://github.com/microsoft/vscode-codicons), sous licence CC BY 4.0.
