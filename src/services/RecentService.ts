import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import type { RecentEntry } from '../protocol';

interface RecentRecord {
  name: string;
  path: string;
  lastOpened: number;
}

const KEY = 'brandMyStudio.recents';

/**
 * Plafond de **stockage**, distinct du plafond d'affichage
 * (`brandMyStudio.recents.max`) : on garde un peu d'historique pour que
 * réduire l'affichage puis l'augmenter ne perde rien.
 */
const STORED_MAX = 40;

/**
 * Liste maison des espaces de travail récents.
 *
 * Aucune API publique ne donne les récents de VS Code, et la commande interne
 * qui existe n'est pas supportée (PLAN §2). D'où cette liste, alimentée à
 * chaque activation : **vide à l'installation**, elle se remplit à l'usage et
 * ne connaîtra jamais les *fichiers* récents, seulement les workspaces.
 * « Plus… » renvoie vers `workbench.action.openRecent`, qui couvre le vrai
 * historique complet.
 */
export class RecentService {
  constructor(private readonly context: vscode.ExtensionContext) {}

  /** Appelé à l'activation. Sans dossier ouvert, il n'y a rien à retenir. */
  async record(): Promise<void> {
    const current = currentWorkspace();
    if (!current) {
      return;
    }

    const others = this.stored().filter((entry) => dedupKey(entry.path) !== dedupKey(current.path));
    const merged = [{ ...current, lastOpened: Date.now() }, ...others]
      .sort((a, b) => b.lastOpened - a.lastOpened)
      .slice(0, STORED_MAX);

    await this.context.globalState.update(KEY, merged);
  }

  /**
   * Liste affichable. La vérification d'existence est **paresseuse** : un
   * `statSync` par entrée affichée seulement, jamais sur tout l'historique.
   * Un chemin disparu est grisé, pas supprimé — un disque externe débranché
   * ne doit pas effacer l'entrée.
   */
  list(max: number): RecentEntry[] {
    return this.stored()
      .slice(0, Math.max(0, max))
      .map((entry) => ({
        name: entry.name,
        path: entry.path,
        relativeLabel: relativeLabel(entry.lastOpened),
        exists: isDirectory(entry.path),
      }));
  }

  private stored(): RecentRecord[] {
    const raw = this.context.globalState.get<unknown>(KEY);
    if (!Array.isArray(raw)) {
      return [];
    }
    // Le globalState survit aux mises à jour de l'extension : il peut contenir
    // une forme écrite par une version antérieure.
    return raw
      .filter(
        (entry): entry is RecentRecord =>
          typeof entry === 'object' &&
          entry !== null &&
          typeof (entry as RecentRecord).path === 'string' &&
          typeof (entry as RecentRecord).name === 'string' &&
          typeof (entry as RecentRecord).lastOpened === 'number'
      )
      .sort((a, b) => b.lastOpened - a.lastOpened);
  }
}

function currentWorkspace(): Omit<RecentRecord, 'lastOpened'> | null {
  // Workspace multi-racines enregistré : c'est le `.code-workspace` qu'il faut
  // retenir, pas l'un de ses dossiers. `untitled:` = jamais sauvegardé.
  const file = vscode.workspace.workspaceFile;
  if (file && file.scheme === 'file') {
    return { name: path.basename(file.fsPath, '.code-workspace'), path: file.fsPath };
  }

  const folder = vscode.workspace.workspaceFolders?.[0];
  if (folder && folder.uri.scheme === 'file') {
    return { name: folder.name, path: folder.uri.fsPath };
  }

  return null;
}

/** Windows est insensible à la casse : `C:\Apps` et `c:\apps` sont le même dossier. */
function dedupKey(target: string): string {
  const normalized = path.normalize(target).replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

/**
 * Dates relatives calculées **côté extension** : le webview n'a pas à savoir
 * quel jour on est, et `Intl` avec l'ICU complet n'est garanti que côté Node.
 */
function relativeLabel(timestamp: number): string {
  const format = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
  const delta = timestamp - Date.now();
  const abs = Math.abs(delta);

  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  const MONTH = 30 * DAY;
  const YEAR = 365 * DAY;

  if (abs < MINUTE) {
    return "À l'instant";
  }
  if (abs < HOUR) {
    return format.format(Math.round(delta / MINUTE), 'minute');
  }
  if (abs < DAY) {
    return format.format(Math.round(delta / HOUR), 'hour');
  }
  if (abs < MONTH) {
    return format.format(Math.round(delta / DAY), 'day');
  }
  if (abs < YEAR) {
    return format.format(Math.round(delta / MONTH), 'month');
  }
  return format.format(Math.round(delta / YEAR), 'year');
}

function isDirectory(target: string): boolean {
  try {
    const stat = fs.statSync(target);
    // Un `.code-workspace` est un fichier, pas un dossier : les deux comptent.
    return stat.isDirectory() || stat.isFile();
  } catch {
    return false;
  }
}
