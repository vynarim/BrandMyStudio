# Thèmes de base — copie, ne pas modifier

Les trois fichiers de ce dossier sont repris **tels quels** de l'extension intégrée
`theme-defaults` de VS Code (dépôt `microsoft/vscode`, licence MIT) :

```
resources/app/extensions/theme-defaults/themes/{dark_modern,dark_plus,dark_vs}.json
```

Copiés depuis VS Code **1.133.0** le 2026-08-15.

## Pourquoi les embarquer

`"include"` n'accepte qu'un chemin **relatif interne à l'extension** : il n'existe aucun moyen de
dériver d'un thème intégré de VS Code sans en emporter une copie. La chaîne complète est nécessaire,
chaque fichier incluant le suivant :

```
brandmystudio-neon-color-theme.json
  └─ base/dark_modern.json    126 couleurs de workbench
       └─ base/dark_plus.json  15 tokenColors
            └─ base/dark_vs.json  32 couleurs + 50 tokenColors + semantic highlighting
```

Sans cette chaîne, un thème sans `tokenColors` afficherait tout le code dans une seule couleur.

## Entretien

Ces copies sont figées : elles ne suivront pas les mises à jour de VS Code. Si le thème se met à
jurer avec l'éditeur après une montée de version, recopier les trois fichiers depuis la nouvelle
installation. Rien d'autre à faire — nos surcharges vivent dans le fichier parent.
