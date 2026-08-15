# Créer une identité visuelle

Un **preset** rassemble tout ce qui fait l'apparence : palette du webview, image de fond, libellés,
et couleurs du chrome VS Code. Un fichier, une identité.

Rien de tout cela n'est en dur dans le code. Ni `styles.css`, ni `cards.ts`, ni le JSON du thème ne
sont à toucher pour décliner une nouvelle apparence.

---

## Ajouter un preset

### 1. Déposer l'image

```
media/backgrounds/ocean.webp
```

WebP, ~2560 × 1440, sous 400 Ko. Elle passe sous du texte et des cartes translucides : le tiers
gauche doit rester sombre et calme, et aucun point focal ne doit tomber sous 45 % de hauteur, où les
cartes la recouvrent.

Un preset **sans image** est parfaitement valide : mettre `"background": null` donne un fond plat
issu de la palette. Voir `slate.json`.

### 2. Écrire `presets/ocean.json`

```json
{
  "$schema": "./preset.schema.json",
  "id": "ocean",
  "label": "Ocean",
  "description": "Bleu profond, écume turquoise.",
  "background": "backgrounds/ocean.webp",
  "veil": { "top": 0.25, "middle": 0.65, "bottom": 0.94 },
  "palette": {
    "background": "#04121C",
    "surface": "rgba(6, 24, 38, 0.74)",
    "border": "rgba(60, 180, 220, 0.32)",
    "text": "#EAF6FB",
    "textMuted": "#9DB6C4",
    "primary": "#2FB6D9",
    "secondary": "#4FE3C1",
    "tertiary": "#3D7BFF",
    "hover": "rgba(47, 182, 217, 0.12)"
  },
  "chrome": {
    "base": "#0E1820",
    "raised": "#17242E",
    "border": "#22333F",
    "text": "#EAF6FB",
    "textMuted": "#7F94A1",
    "accent": "#2FB6D9",
    "accentStrong": "#4FE3C1"
  }
}
```

Le champ `id` **doit** être le nom du fichier — le script de build refuse de continuer sinon.

### 3. Générer

```powershell
npm run build:presets
```

Le script écrit `themes/brandmystudio-ocean-color-theme.json`, l'inscrit dans `contributes.themes`,
et ajoute `ocean` à l'énumération du setting `brandMyStudio.preset`.

`npm run build` et `npm run package` l'appellent déjà : cette commande n'est utile que pour voir le
résultat sans reconstruire le reste.

### 4. Activer

```json
"brandMyStudio.preset": "ocean"
```

La page se rafraîchit sans rouvrir l'onglet. Pour le chrome de la fenêtre : `Ctrl+K Ctrl+T` →
« BrandMyStudio Ocean ».

---

## Les neuf couleurs

La feuille de style ne parle qu'en **rôles**, jamais en noms de couleurs — d'où ces neuf clés et pas
une palette ouverte.

| Clé | Où ça se voit |
|---|---|
| `background` | Fond de la page, et teinte du voile sur l'image |
| `surface` | Fond des cartes. Translucide s'il y a une image, sinon le fond transparaît |
| `border` | Bordures de cartes, séparateurs, contour des tuiles |
| `text` | Texte principal |
| `textMuted` | Chemins, dates, descriptions, tuiles « Non disponible » |
| `primary` | Liens de pied de carte, icônes d'outils, contour de focus, badges |
| `secondary` | Icônes de titre de carte, trait du monogramme, décoration de tagline |
| `tertiary` | Troisième teinte des dégradés : monogramme, barres de progression |
| `hover` | Fond des lignes survolées, fond des touches de raccourci |

`primary` sert au **contour de focus clavier** : il doit rester visible sur `surface`, sinon la
navigation au clavier devient impraticable.

Chaque valeur accepte un hex, `rgb(a)`, `hsl(a)`, `transparent`, ou une référence
`var(--vscode-*)` avec repli. Le reste est **ignoré en silence** et la valeur du preset est
conservée — une chaîne arbitraire casserait le rendu sans le moindre message d'erreur.

## Le voile

Trois opacités appliquées à `palette.background`, du haut vers le bas : `top` à 0 %, `middle` à
34 %, `bottom` à 62 %, puis opaque à 100 %. Le dégradé est composé côté extension, elle seule
pouvant convertir la couleur de fond en `rgba`.

Baisser `top` fait ressortir l'image derrière le prénom ; le monter protège la lisibilité.

## Le chrome

Huit couleurs, dont le script tire une cinquantaine d'identifiants de thème VS Code. Le périmètre
est volontairement étroit — barre d'activité, barre de titre, barre d'état, onglets, en-tête de
groupe — et `editor.background` n'est **jamais** touché.

`editorBackground` (défaut `#1F1F1F`, celui de Dark Modern) sert uniquement à l'onglet actif, qui
doit s'y fondre. Le changer sans changer de thème de base ferait apparaître une couture en haut de
chaque fichier ouvert.

`"chrome": null` est valide : aucun thème de fenêtre n'est alors généré pour ce preset.

---

## Les textes

Tous les libellés de la page sont surchargeables, par preset (clé `labels`) ou par settings
(`brandMyStudio.labels`), les settings l'emportant. Toute clé absente garde sa valeur par défaut.

```json
"brandMyStudio.labels": {
  "welcome": "Bonjour",
  "nameDecoration": "🌊",
  "taglineDecoration": "~",
  "cards": {
    "projects": "Chantiers",
    "tools": "Boîte à outils",
    "recents": "Reprendre"
  },
  "empty": {
    "recents": "Rien encore. Ouvrez un dossier."
  }
}
```

Structure complète : `welcome`, `nameDecoration`, `taglineDecoration`, `missing`, plus les groupes
`cards`, `links`, `empty` et `stats`. La forme fait foi dans `src/labels.ts`.

Le prénom, la tagline et les badges ne sont pas des libellés : ils ont leurs propres settings
(`userName`, `tagline`, `badges`), parce qu'ils décrivent la personne et non l'habillage.

---

## Sans créer de preset

Pour un ajustement ponctuel, les settings suffisent — ils se posent par-dessus le preset actif :

```json
"brandMyStudio.preset": "neon",
"brandMyStudio.palette": { "primary": "#00E5A0" },
"brandMyStudio.background.image": "${userHome}/Pictures/fond.webp",
"brandMyStudio.background.veil": { "top": 0.4 }
```

Une image hors de l'extension est autorisée : son dossier est ajouté aux ressources permises du
webview. Comme cette autorisation se pose à la création du panneau, **changer ce chemin demande de
fermer et rouvrir l'onglet** — un simple rafraîchissement ne suffit pas.

---

## Vérifier

```powershell
npm run build:presets   # id cohérent, thèmes générés, manifeste à jour
npm run typecheck
```

Une palette incomplète ou une couleur non reconnue rend le preset inutilisable : l'extension
retombe alors sur `neon`, et la raison est écrite dans la console de l'hôte d'extension.
