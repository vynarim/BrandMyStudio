/**
 * Génère un thème de couleurs VS Code par preset, et réécrit
 * `contributes.themes` + l'énumération du setting `brandMyStudio.preset`
 * dans le manifeste.
 *
 *   node scripts/build-presets.js
 *
 * Raison d'être : `contributes.themes` est **statique**, on ne peut pas
 * fabriquer un thème de fenêtre depuis un setting. Sans ce script, ajouter un
 * preset habillerait le webview mais laisserait le chrome de VS Code inchangé,
 * et il faudrait éditer trois fichiers à la main sans en oublier un.
 *
 * Le périmètre des couleurs surchargées est celui de PLAN §6 : chrome
 * uniquement, `editor.background` jamais touché.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PRESETS = path.join(ROOT, 'presets');
const THEMES = path.join(ROOT, 'themes');

/** Fond d'éditeur de Dark Modern : l'onglet actif s'y fond. */
const DEFAULT_EDITOR_BG = '#1F1F1F';

function main() {
  const presets = fs
    .readdirSync(PRESETS)
    .filter((file) => file.endsWith('.json') && !file.endsWith('.schema.json'))
    .map((file) => ({
      file,
      data: JSON.parse(fs.readFileSync(path.join(PRESETS, file), 'utf8')),
    }));

  const contributions = [];

  for (const { file, data } of presets) {
    const id = path.basename(file, '.json');
    if (data.id !== id) {
      fail(`presets/${file} : le champ "id" vaut « ${data.id} », attendu « ${id} ».`);
    }
    if (!data.chrome) {
      console.log(`  · ${id} — pas de bloc "chrome", aucun thème généré`);
      continue;
    }

    const target = `brandmystudio-${id}-color-theme.json`;
    fs.writeFileSync(path.join(THEMES, target), buildTheme(data), 'utf8');
    contributions.push({
      label: `BrandMyStudio ${data.label}`,
      uiTheme: 'vs-dark',
      path: `./themes/${target}`,
    });
    console.log(`  ✓ themes/${target}`);
  }

  updateManifest(contributions, presets);
}

function buildTheme(preset) {
  const c = preset.chrome;
  const editor = c.editorBackground || DEFAULT_EDITOR_BG;

  const theme = {
    $schema: 'vscode://schemas/color-theme',
    name: `BrandMyStudio ${preset.label}`,
    include: './base/dark_modern.json',
    colors: {
      focusBorder: c.accent,

      'titleBar.activeBackground': c.base,
      'titleBar.activeForeground': c.text,
      'titleBar.inactiveBackground': c.base,
      'titleBar.inactiveForeground': c.textMuted,
      'titleBar.border': c.border,

      'activityBar.background': c.base,
      'activityBar.foreground': c.text,
      'activityBar.inactiveForeground': c.textMuted,
      'activityBar.border': c.border,
      'activityBar.activeBorder': c.accentStrong,
      'activityBar.activeBackground': c.raised,
      'activityBar.activeFocusBorder': c.accentStrong,
      'activityBarBadge.background': c.accent,
      'activityBarBadge.foreground': '#FFFFFF',

      'statusBar.background': c.base,
      'statusBar.foreground': c.text,
      'statusBar.border': c.border,
      'statusBar.focusBorder': c.accent,
      'statusBar.noFolderBackground': c.base,
      'statusBar.noFolderForeground': c.text,
      'statusBar.noFolderBorder': c.border,
      'statusBar.debuggingBackground': c.accentStrong,
      'statusBar.debuggingForeground': c.base,
      'statusBar.debuggingBorder': c.accentStrong,
      'statusBarItem.remoteBackground': c.accent,
      'statusBarItem.remoteForeground': '#FFFFFF',
      'statusBarItem.hoverBackground': '#F1F1F133',
      'statusBarItem.hoverForeground': '#FFFFFF',
      'statusBarItem.focusBorder': c.accent,
      'statusBarItem.prominentBackground': c.border,

      // Garde le fond de l'éditeur : sinon une couture apparaît en haut de
      // chaque fichier ouvert, l'onglet actif ne s'y fondant plus.
      'tab.activeBackground': editor,
      'tab.activeForeground': c.text,
      'tab.activeBorder': editor,
      'tab.activeBorderTop': c.accentStrong,
      'tab.inactiveBackground': c.base,
      'tab.inactiveForeground': c.textMuted,
      'tab.hoverBackground': c.raised,
      'tab.hoverForeground': c.text,
      'tab.border': c.border,
      'tab.unfocusedActiveBackground': editor,
      'tab.unfocusedActiveBorder': editor,
      'tab.unfocusedActiveBorderTop': c.border,
      'tab.unfocusedHoverBackground': c.raised,
      'tab.lastPinnedBorder': c.border,

      'editorGroupHeader.tabsBackground': c.base,
      'editorGroupHeader.tabsBorder': c.border,
      'editorGroupHeader.noTabsBackground': c.base,
      'editorGroupHeader.border': c.border,

      'list.activeSelectionBackground': c.border,
      'list.activeSelectionForeground': c.text,
      'list.activeSelectionIconForeground': c.accentStrong,
    },
  };

  return `${JSON.stringify(theme, null, 2)}\n`;
}

function updateManifest(themes, presets) {
  const file = path.join(ROOT, 'package.json');
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));

  manifest.contributes.themes = themes;

  const setting = manifest.contributes.configuration.properties['brandMyStudio.preset'];
  if (setting) {
    setting.enum = presets.map(({ data }) => data.id);
    setting.enumDescriptions = presets.map(
      ({ data }) => data.description || data.label
    );
  }

  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`  ✓ package.json — ${themes.length} thème(s), ${presets.length} preset(s)`);
}

function fail(message) {
  console.error(`\n  ✗ ${message}\n`);
  process.exit(1);
}

main();
