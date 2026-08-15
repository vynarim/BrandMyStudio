import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { DEFAULT_LABELS } from './labels';
import type { Palette, Veil } from './protocol';

export interface Preset {
  id: string;
  label: string;
  description?: string;
  /** Chemin relatif à `media/`, ou null pour un fond plat. */
  background: string | null;
  veil?: Partial<Veil>;
  palette: Palette;
  chrome?: Record<string, string> | null;
  labels?: Record<string, unknown>;
}

export const DEFAULT_VEIL: Veil = { top: 0.22, middle: 0.62, bottom: 0.93 };

const PALETTE_KEYS = Object.keys({
  background: '',
  surface: '',
  border: '',
  text: '',
  textMuted: '',
  primary: '',
  secondary: '',
  tertiary: '',
  hover: '',
} satisfies Palette) as Array<keyof Palette>;

/**
 * Charge un preset depuis `presets/<id>.json`.
 *
 * Un preset introuvable ou illisible ne doit jamais empêcher la page de
 * s'afficher : on retombe sur le preset par défaut, et si lui-même manque, sur
 * une palette de secours codée ici.
 */
export function loadPreset(extensionUri: vscode.Uri, id: string): Preset {
  return readPreset(extensionUri, id) ?? readPreset(extensionUri, 'neon') ?? FALLBACK_PRESET;
}

/** Inventaire des presets livrés, pour l'énumération des settings et la génération de thèmes. */
export function listPresets(extensionUri: vscode.Uri): Preset[] {
  const directory = vscode.Uri.joinPath(extensionUri, 'presets').fsPath;
  try {
    return fs
      .readdirSync(directory)
      .filter((file) => file.endsWith('.json') && !file.endsWith('.schema.json'))
      .map((file) => readPreset(extensionUri, path.basename(file, '.json')))
      .filter((preset): preset is Preset => preset !== null);
  } catch {
    return [];
  }
}

function readPreset(extensionUri: vscode.Uri, id: string): Preset | null {
  // `id` vient d'un setting : il ne doit pas pouvoir sortir du dossier.
  if (!/^[a-z0-9-]+$/.test(id)) {
    return null;
  }

  const file = vscode.Uri.joinPath(extensionUri, 'presets', `${id}.json`).fsPath;
  try {
    const raw: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (typeof raw !== 'object' || raw === null) {
      return null;
    }
    const preset = raw as Partial<Preset>;
    const palette = sanitizePalette(preset.palette);
    if (!palette || typeof preset.id !== 'string') {
      return null;
    }

    return {
      id: preset.id,
      label: typeof preset.label === 'string' ? preset.label : preset.id,
      description: typeof preset.description === 'string' ? preset.description : undefined,
      background: typeof preset.background === 'string' ? preset.background : null,
      veil: preset.veil,
      palette,
      chrome: preset.chrome ?? null,
      labels: preset.labels,
    };
  } catch (error) {
    console.error(`[BrandMyStudio] preset « ${id} » illisible :`, error);
    return null;
  }
}

/**
 * Fusionne une surcharge de palette venant des settings.
 * Toute valeur qui n'est pas une couleur reconnue est ignorée : elle
 * casserait le rendu sans le moindre message d'erreur.
 */
export function applyPaletteOverrides(base: Palette, overrides: unknown): Palette {
  if (typeof overrides !== 'object' || overrides === null) {
    return base;
  }
  const result = { ...base };
  for (const key of PALETTE_KEYS) {
    const value = (overrides as Record<string, unknown>)[key];
    if (typeof value === 'string' && isColor(value)) {
      result[key] = value;
    }
  }
  return result;
}

export function resolveVeil(preset: Preset, overrides: unknown): Veil {
  const merged: Veil = { ...DEFAULT_VEIL, ...(preset.veil ?? {}) };
  if (typeof overrides === 'object' && overrides !== null) {
    for (const key of ['top', 'middle', 'bottom'] as const) {
      const value = (overrides as Record<string, unknown>)[key];
      if (typeof value === 'number' && value >= 0 && value <= 1) {
        merged[key] = value;
      }
    }
  }
  return merged;
}

function sanitizePalette(value: unknown): Palette | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const source = value as Record<string, unknown>;
  const palette = {} as Palette;

  for (const key of PALETTE_KEYS) {
    const color = source[key];
    if (typeof color !== 'string' || !isColor(color)) {
      return null; // palette incomplète : preset inutilisable
    }
    palette[key] = color;
  }
  return palette;
}

/**
 * Ces valeurs finissent dans une propriété CSS custom via le CSSOM. Une chaîne
 * arbitraire ne peut pas exécuter de script, mais elle peut casser le rendu en
 * silence, et `url(…)` n'a rien à faire dans une couleur. D'où la liste
 * blanche stricte plutôt qu'un simple contrôle de longueur.
 */
export function isColor(value: string, depth = 0): boolean {
  const candidate = value.trim();

  if (candidate.length > 160 || depth > 4) {
    return false;
  }
  // Ce qui n'a rien à faire dans une couleur, quelle que soit la forme.
  if (/url\s*\(|image-set|expression|@import/i.test(candidate)) {
    return false;
  }

  if (
    /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(candidate) ||
    /^rgba?\(\s*[\d.\s,%/]+\)$/i.test(candidate) ||
    /^hsla?\(\s*[\d.\s,%/deg]+\)$/i.test(candidate) ||
    /^transparent$/i.test(candidate)
  ) {
    return true;
  }

  // Variable de thème VS Code. Le repli est lui-même une couleur, donc
  // validé récursivement : `var(--a, var(--b, #fff))` est légitime.
  const reference = /^var\(\s*(--vscode-[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(candidate);
  if (!reference) {
    return false;
  }
  return reference[2] === undefined || isColor(reference[2], depth + 1);
}

/**
 * Compose le dégradé du voile à partir de la couleur de fond du preset.
 *
 * Fait ici et non en CSS : le webview reçoit `background` comme une chaîne
 * opaque, éventuellement `var(--vscode-…)`, et ne peut pas en tirer des `rgba`.
 * Une couleur illisible retombe sur du noir — un voile un peu froid vaut mieux
 * qu'une page dont le texte devient illisible.
 */
export function composeVeil(background: string, veil: Veil): string {
  const [r, g, b] = toRgb(background) ?? [0, 0, 0];
  const stop = (alpha: number): string => `rgba(${r}, ${g}, ${b}, ${clamp01(alpha)})`;

  return [
    'linear-gradient(180deg',
    `${stop(veil.top)} 0%`,
    `${stop(veil.middle)} 34%`,
    `${stop(veil.bottom)} 62%`,
    `${stop(1)} 100%)`,
  ].join(', ');
}

function toRgb(color: string): [number, number, number] | null {
  const value = color.trim();

  const hex = /^#([0-9a-f]{3,8})$/i.exec(value);
  if (hex) {
    const digits = hex[1];
    const expand = digits.length <= 4 ? digits.slice(0, 3).replace(/./g, (c) => c + c) : digits;
    const int = Number.parseInt(expand.slice(0, 6), 16);
    return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
  }

  const rgb = /^rgba?\(([^)]+)\)$/i.exec(value);
  if (rgb) {
    const parts = rgb[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) {
      return [parts[0], parts[1], parts[2]];
    }
  }

  return null; // hsl(), var(--vscode-…) : non résolubles hors du webview
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Dernier recours si `presets/` est absent du paquet. */
const FALLBACK_PRESET: Preset = {
  id: 'fallback',
  label: 'Repli',
  background: null,
  palette: {
    background: 'var(--vscode-editor-background)',
    surface: 'var(--vscode-editorWidget-background)',
    border: 'var(--vscode-widget-border, rgba(128, 128, 128, 0.35))',
    text: 'var(--vscode-foreground)',
    textMuted: 'var(--vscode-descriptionForeground)',
    primary: 'var(--vscode-textLink-foreground)',
    secondary: 'var(--vscode-textLink-activeForeground)',
    tertiary: 'var(--vscode-textLink-foreground)',
    hover: 'var(--vscode-list-hoverBackground)',
  },
  chrome: null,
  labels: DEFAULT_LABELS as unknown as Record<string, unknown>,
};
