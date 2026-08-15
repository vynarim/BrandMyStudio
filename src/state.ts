import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { expandPath, initialsFrom, readConfig, type BrandConfig } from './config';
import { resolveIcon } from './icons';
import { mergeLabels } from './labels';
import {
  applyPaletteOverrides,
  composeVeil,
  loadPreset,
  resolveVeil,
  type Preset,
} from './presets';
import { RecentService } from './services/RecentService';
import { DEFAULT_NOTE, strings } from './strings';
import type {
  FullState,
  ProjectEntry,
  QuickAction,
  ToolEntry,
  Weather,
  WeatherView,
} from './protocol';

export const NOTE_KEY = 'brandMyStudio.note';

/**
 * Assemble l'état envoyé au webview.
 *
 * Chaque tranche est isolée dans `safely()` : la règle transverse du plan veut
 * que l'`init` parte même si trois services sur cinq ont échoué.
 *
 * Synchrone à dessein. Ce qui demande le réseau (météo) ou une différence
 * entre deux relevés (CPU) arrive plus tard, par `patch` — la page ne doit
 * jamais attendre pour s'afficher.
 */
export function buildState(
  context: vscode.ExtensionContext,
  webview: vscode.Webview,
  version: string
): FullState {
  const config = readConfig();
  const initials = initialsFrom(config.userName);
  const preset = loadPreset(context.extensionUri, config.preset);
  const palette = applyPaletteOverrides(preset.palette, config.palette);
  const background = backgroundUri(webview, context.extensionUri, config, preset);

  return {
    version,
    palette,
    // Pas d'image, pas de voile : la page se peint à plat depuis la palette.
    veilGradient: background
      ? composeVeil(palette.background, resolveVeil(preset, config.veil))
      : null,
    labels: mergeLabels(preset.labels, config.labels),
    backgroundUri: background,
    profile: {
      initials,
      userName: config.userName,
      tagline: config.tagline,
      badges: config.badges,
    },
    quickActions: QUICK_ACTIONS,
    projects: safely('projects', () => readProjects(config), []),
    tools: safely('tools', () => readTools(config, webview, context.extensionUri), []),
    recents: safely('recents', () => new RecentService(context).list(config.recentsMax), []),
    stats: null,
    note: { text: readNote(context), author: initials },
    weather: null,
    cards: { stats: config.statsEnabled, weather: config.weatherEnabled },
  };
}

export function readNote(context: vscode.ExtensionContext): string {
  return context.globalState.get<string>(NOTE_KEY)?.trim() || DEFAULT_NOTE;
}

/** Résout l'icône météo, seule donnée de service à en porter une. */
export function toWeatherView(
  weather: Weather | null,
  webview: vscode.Webview,
  extensionUri: vscode.Uri
): WeatherView | null {
  return weather
    ? { ...weather, icon: resolveIcon(webview, extensionUri, weather.icon) }
    : null;
}

/**
 * Décoratifs et assumés : aucune API ne donne le keybinding effectif d'une
 * commande, donc ces libellés sont figés ici (PLAN §2).
 */
const QUICK_ACTIONS: QuickAction[] = [
  { id: 'newFile', label: 'Nouveau fichier', icon: 'new-file', keys: [['Ctrl', 'N']] },
  { id: 'openFile', label: 'Ouvrir un fichier…', icon: 'file-code', keys: [['Ctrl', 'O']] },
  {
    id: 'openFolder',
    label: 'Ouvrir un dossier…',
    icon: 'folder-opened',
    keys: [['Ctrl', 'K'], ['Ctrl', 'O']],
  },
  { id: 'cloneRepository', label: 'Cloner un dépôt Git…', icon: 'source-control' },
  { id: 'connectTo', label: 'Se connecter à…', icon: 'remote' },
  { id: 'openTerminal', label: 'Terminal', icon: 'terminal', keys: [['Ctrl', '`']] },
];

function readProjects(config: BrandConfig): ProjectEntry[] {
  return config.projects.map((project) => ({
    name: project.name,
    path: project.path,
    exists: isDirectory(project.path),
  }));
}

function readTools(
  config: BrandConfig,
  webview: vscode.Webview,
  extensionUri: vscode.Uri
): ToolEntry[] {
  return config.tools.map((tool) => {
    // Détection au moment de l'`init` : une extension installée depuis la
    // dernière ouverture de la page réapparaît au prochain rafraîchissement.
    const missing =
      tool.extensionId !== undefined && !vscode.extensions.getExtension(tool.extensionId);

    return {
      id: tool.id,
      title: tool.title,
      description: tool.description,
      icon: resolveIcon(webview, extensionUri, tool.icon),
      available: !missing,
      unavailableReason: missing ? strings.extensionMissing(tool.extensionId!) : undefined,
    };
  });
}

/**
 * Résout l'image de fond. Trois sources, par priorité décroissante :
 *   1. `background.image` des settings — chemin absolu, `~` ou `${userHome}` ;
 *   2. le `background` du preset, relatif à `media/` ;
 *   3. rien : la page se peint à plat depuis la palette.
 *
 * Un chemin hors de l'extension doit être ajouté aux `localResourceRoots`,
 * sinon le webview refuse de le charger : d'où `extraResourceRoot()`.
 */
function backgroundUri(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  config: BrandConfig,
  preset: Preset
): string | null {
  if (!config.backgroundEnabled) {
    return null;
  }

  const custom = config.backgroundImage;
  if (custom) {
    const file = path.isAbsolute(expandPath(custom))
      ? vscode.Uri.file(expandPath(custom))
      : vscode.Uri.joinPath(extensionUri, 'media', custom);
    return fs.existsSync(file.fsPath) ? webview.asWebviewUri(file).toString() : null;
  }

  if (!preset.background) {
    return null;
  }
  const file = vscode.Uri.joinPath(extensionUri, 'media', preset.background);
  return fs.existsSync(file.fsPath) ? webview.asWebviewUri(file).toString() : null;
}

/**
 * Dossier supplémentaire à autoriser dans le webview quand l'image de fond
 * vit hors de l'extension. Calculé avant la création du panel — les
 * `localResourceRoots` ne se modifient pas après coup.
 */
export function extraResourceRoot(): vscode.Uri | null {
  const custom = readConfig().backgroundImage;
  if (!custom) {
    return null;
  }
  const expanded = expandPath(custom);
  return path.isAbsolute(expanded) ? vscode.Uri.file(path.dirname(expanded)) : null;
}

function isDirectory(target: string): boolean {
  try {
    return fs.statSync(target).isDirectory();
  } catch {
    return false;
  }
}

function safely<T>(slice: string, produce: () => T, fallback: T): T {
  try {
    return produce();
  } catch (error) {
    console.error(`[BrandMyStudio] tranche « ${slice} » en échec :`, error);
    return fallback;
  }
}
