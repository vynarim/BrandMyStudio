# BrandMyStudio

Extension VS Code personnelle : une page d'accueil sur mesure à la place de la page « Get Started »
native, plus un thème de couleurs assorti.

- Page d'accueil dans un onglet d'éditeur (`WebviewPanel`), design sombre violet/magenta
- Accès rapides, projets épinglés, outils & services, espaces de travail récents
- Statistiques système mesurées, note du jour, météo optionnelle
- Thème de fenêtre « BrandMyStudio Neon » livré avec l'extension
- Aucun fichier interne de VS Code n'est modifié

## Installation

```powershell
npm install
npm run package
code --install-extension .\brand-my-studio-0.1.0.vsix --force
```

Puis recharger la fenêtre VS Code. **Bumper `version` à chaque `.vsix` livré** : réinstaller la même
version laisse VS Code servir l'ancienne depuis son cache.

Le thème n'est pas imposé. Pour l'activer : `Ctrl+K Ctrl+T`, puis « BrandMyStudio Neon ».

## Configuration

Tout est sous `brandMyStudio.*` dans les settings.

| Réglage | Défaut | Rôle |
|---|---|---|
| `openOnStartup` | `true` | Ouvrir la page au démarrage |
| `onlyWhenNoFolder` | `true` | Seulement dans une fenêtre sans dossier ouvert |
| `userName` | *(vide)* | Prénom affiché ; vide → nom de la session Windows |
| `tagline` | `Bon code, beaux projets !` | Phrase sous le prénom ; vide → ligne masquée |
| `badges` | 3 étiquettes | Étiquettes sous la tagline |
| `projects` | `[]` | Projets épinglés |
| `tools` | 5 entrées | Carte « Outils & services » |
| `background.enabled` | `true` | Image de fond |
| `recents.max` | `5` | Nombre de récents affichés |
| `stats.enabled` | `true` | Carte « Statistiques système » |
| `weather.enabled` | `false` | Carte « Météo » |
| `weather.city` | `Lyon` | Ville de la météo |

### Projets

`~` et `${userHome}` sont expansés dans les chemins — VS Code ne le fait pas sur des valeurs de
settings arbitraires. C'est ce qui rend la configuration portable d'un poste à l'autre.

```json
"brandMyStudio.projects": [
  { "path": "${userHome}/OneDrive/Informatique/Apps/Azalee" },
  { "name": "Némésis", "path": "${userHome}/OneDrive/Informatique/Apps/Nemesis" }
]
```

Le nom est facultatif : sans lui, c'est le dernier segment du chemin. Un dossier introuvable
apparaît grisé plutôt que de disparaître.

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

`target` prend trois formes : `command:<id>` exécute une commande VS Code, `url:<https://…>` ouvre le
navigateur, `uri:<…>` ouvre une URI. `icon` est un nom de codicon, ou un fichier de `media/icons` si
la valeur finit par `.svg`. Si `extensionId` est renseigné et que l'extension n'est pas installée,
l'entrée est grisée avec une infobulle explicite.

## Ce que l'extension ne fait pas, et pourquoi

**Elle ne remplace pas la page d'accueil native.** Aucune API ne le permet, et les approches par
patch des fichiers du client cassent à chaque mise à jour de l'éditeur. L'extension propose une
seule fois de neutraliser la page native (`workbench.startupEditor: "none"`) et ouvre la sienne à
côté. La proposition n'est jamais reposée.

**Les badges de raccourcis** affichés sur la page (`Ctrl + N`, …) sont **configurés, pas détectés** :
aucune API ne donne le raccourci effectivement actif pour une commande. Ils sont décoratifs. Si vous
rebindez une commande, le badge ne suivra pas.

**La carte « Récents » est vide à l'installation** et se remplit à l'usage. VS Code n'expose pas son
propre historique aux extensions, et la commande interne qui existe n'est pas supportée. Elle ne
connaîtra donc jamais les *fichiers* récents, seulement les espaces de travail ouverts depuis
l'installation. « Plus… » renvoie vers la liste native complète, qui elle est exhaustive.

**Aucune fausse donnée.** Une métrique non mesurable affiche « Non disponible » plutôt qu'un zéro :
l'espace disque si `fs.statfs` n'est pas disponible, le CPU tant qu'un second relevé n'a pas eu lieu.

**Les néons de la barre d'activité ne sont pas reproductibles.** Hors du webview, seul un thème de
couleurs peut agir, en aplats.

## Vie privée

Tout fonctionne hors ligne, à deux exceptions près, toutes deux côté extension — le webview n'a
aucun accès réseau, sa CSP l'interdit.

- **Météo** (désactivée par défaut) : interroge `open-meteo.com` avec la ville configurée. Aucune
  clé, aucun compte, aucune donnée personnelle transmise.
- **Test de connectivité** de la carte Statistiques : une résolution DNS toutes les 30 secondes,
  uniquement quand l'onglet est visible.

La note du jour suit Settings Sync. Les récents restent locaux : ils décrivent une machine.

## Licence

MIT. Voir `LICENSE`, qui couvre aussi les thèmes de base repris de VS Code et la police codicon.
