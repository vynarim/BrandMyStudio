import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

export interface ProjectConfig {
  name: string;
  path: string;
}

export interface ToolConfig {
  id: string;
  title: string;
  description: string;
  /** Nom de codicon, ou fichier de `media/icons` si la valeur finit par `.svg`. */
  icon: string;
  /** `command:<id>`, `url:<https://…>` ou `uri:<…>`. Voir runTarget(). */
  target: string;
  /** Si renseigné, l'entrée est grisée quand l'extension n'est pas installée. */
  extensionId?: string;
  enabled?: boolean;
}

export interface BrandConfig {
  userName: string;
  tagline: string;
  badges: string[];
  projects: ProjectConfig[];
  tools: ToolConfig[];
  backgroundEnabled: boolean;
  /** Identifiant de preset ; le fichier `presets/<id>.json` porte l'identité visuelle. */
  preset: string;
  /** Surcharges ponctuelles de la palette du preset. */
  palette: unknown;
  veil: unknown;
  labels: unknown;
  /** Chemin d'image explicite, qui l'emporte sur celui du preset. */
  backgroundImage: string;
  recentsMax: number;
  statsEnabled: boolean;
  weatherEnabled: boolean;
  weatherCity: string;
}

export function readConfig(): BrandConfig {
  const c = vscode.workspace.getConfiguration('brandMyStudio');

  return {
    // Pas de prénom configuré → celui de la session Windows. C'est une donnée
    // réelle, pas un « Utilisateur » de remplissage.
    userName: c.get<string>('userName')?.trim() || os.userInfo().username,
    tagline: c.get<string>('tagline')?.trim() ?? '',
    badges: sanitizeStrings(c.get<string[]>('badges')),
    projects: sanitizeProjects(c.get<ProjectConfig[]>('projects')),
    tools: sanitizeTools(c.get<ToolConfig[]>('tools')),
    backgroundEnabled: c.get<boolean>('background.enabled', true),
    preset: c.get<string>('preset')?.trim() || 'neon',
    palette: c.get<unknown>('palette'),
    veil: c.get<unknown>('background.veil'),
    labels: c.get<unknown>('labels'),
    backgroundImage: c.get<string>('background.image')?.trim() ?? '',
    recentsMax: clamp(c.get<number>('recents.max', 5), 1, 20),
    statsEnabled: c.get<boolean>('stats.enabled', true),
    // Désactivée par défaut : elle sort sur le réseau, ce n'est pas à nous de
    // le décider à la place de l'utilisateur.
    weatherEnabled: c.get<boolean>('weather.enabled', false),
    weatherCity: c.get<string>('weather.city')?.trim() ?? '',
  };
}

function clamp(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : min;
}

/**
 * Expanse `~` et `${userHome}`. VS Code ne le fait **pas** sur une valeur de
 * setting arbitraire : sans ça, un chemin partagé entre deux postes casse dès
 * que le nom d'utilisateur Windows diffère.
 */
export function expandPath(value: string): string {
  const home = os.homedir();
  let out = value.trim().replace(/\$\{userHome\}/g, home);
  if (out === '~') {
    out = home;
  } else if (out.startsWith('~/') || out.startsWith('~\\')) {
    out = path.join(home, out.slice(2));
  }
  return out ? path.normalize(out) : '';
}

/** « Marie Dupont » → « MD », « Jean-Rémy » → « JR », « mdupont » → « M ». */
export function initialsFrom(name: string): string {
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  const letters = (parts.length > 1 ? [parts[0], parts[1]] : [parts[0] ?? ''])
    .map((part) => [...part][0] ?? '')
    .join('');
  return letters.toLocaleUpperCase('fr') || '?';
}

/**
 * Un setting est saisi à la main : il peut contenir n'importe quoi. Tout ce
 * qui est mal formé est écarté en silence plutôt que de faire planter le
 * rendu — une page d'accueil ne doit jamais refuser de s'afficher.
 */
function sanitizeStrings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map((v) => v.trim())
    : [];
}

function sanitizeProjects(value: unknown): ProjectConfig[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((entry): entry is ProjectConfig => isRecord(entry) && typeof entry.path === 'string')
    .map((entry) => {
      const expanded = expandPath(entry.path);
      return {
        path: expanded,
        // Nom absent → le dernier segment du chemin. Mieux qu'une case vide.
        name: (typeof entry.name === 'string' && entry.name.trim()) || path.basename(expanded),
      };
    })
    .filter((entry) => entry.path !== '');
}

function sanitizeTools(value: unknown): ToolConfig[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter(
      (entry): entry is ToolConfig =>
        isRecord(entry) &&
        typeof entry.id === 'string' &&
        typeof entry.title === 'string' &&
        typeof entry.target === 'string' &&
        entry.enabled !== false
    )
    .map((entry) => ({
      id: entry.id,
      title: entry.title,
      description: typeof entry.description === 'string' ? entry.description : '',
      icon: typeof entry.icon === 'string' && entry.icon ? entry.icon : 'tool-generic.svg',
      target: entry.target,
      extensionId:
        typeof entry.extensionId === 'string' && entry.extensionId ? entry.extensionId : undefined,
    }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
