import * as vscode from 'vscode';
import { strings } from './strings';
import type { ActionId } from './protocol';
import type { ToolConfig } from './config';

export type ActionHandler = (payload: unknown) => Promise<void>;

export interface ActionDeps {
  /** Relu à chaque clic : les settings peuvent avoir changé entre-temps. */
  tools: () => ToolConfig[];
  refresh: () => void;
  editNote: () => Promise<void>;
}

/**
 * L'« API interne » de la spec §9 : une table fermée `ActionId → handler`.
 * Le webview n'émet qu'un identifiant, il ne sait rien de `vscode`.
 *
 * `Record<ActionId, …>` et non `Partial<…>` : ajouter un `ActionId` au
 * protocole sans écrire son handler ne compile pas.
 */
export function createActionTable(deps: ActionDeps): Record<ActionId, ActionHandler> {
  return {
    newFile: () => run('workbench.action.files.newUntitledFile'),

    // Sous macOS un seul sélecteur couvre fichiers et dossiers ; ailleurs les
    // deux commandes sont distinctes.
    openFile: () =>
      run(
        process.platform === 'darwin'
          ? 'workbench.action.files.openFileFolder'
          : 'workbench.action.files.openFile'
      ),
    openFolder: () => run('workbench.action.files.openFolder'),

    cloneRepository: () => run('git.clone'),
    connectTo: () => run('workbench.action.remote.showMenu'),
    openTerminal: () => run('workbench.action.terminal.new'),
    openKeyboardShortcuts: () => run('workbench.action.openGlobalKeybindings'),
    manageExtensions: () => run('workbench.view.extensions'),
    openMoreRecents: () => run('workbench.action.openRecent'),
    openSettings: () => run('workbench.action.openSettings', '@ext:jeanremy.brand-my-studio'),

    openProject: (payload) => openFolderAt(payload),
    openRecent: (payload) => openFolderAt(payload),

    openTool: async (payload) => {
      const id = asString(payload);
      const tool = deps.tools().find((candidate) => candidate.id === id);
      if (!tool) {
        return;
      }
      await runTarget(tool.target, tool.title);
    },

    editDailyNote: () => deps.editNote(),

    refreshDashboard: async () => deps.refresh(),
  };
}

/**
 * Cible d'un outil. Trois formes, celles du plan :
 *   command:workbench.view.scm
 *   url:https://github.com
 *   uri:vscode://ms-vscode.powershell
 */
async function runTarget(target: string, title: string): Promise<void> {
  const separator = target.indexOf(':');
  const kind = separator === -1 ? '' : target.slice(0, separator);
  const value = target.slice(separator + 1).trim();

  if (!value) {
    void vscode.window.showWarningMessage(strings.toolTargetInvalid(title, target));
    return;
  }

  switch (kind) {
    case 'command':
      await run(value);
      return;
    case 'url':
    case 'uri':
      await vscode.env.openExternal(vscode.Uri.parse(value, true));
      return;
    default:
      void vscode.window.showWarningMessage(strings.toolTargetInvalid(title, target));
  }
}

async function openFolderAt(payload: unknown): Promise<void> {
  const target = asString(payload);
  if (!target) {
    return;
  }
  await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(target), {
    forceNewWindow: false,
  });
}

/**
 * Une commande peut ne pas exister : extension désinstallée, commande retirée
 * d'une version de VS Code. L'échec est dit à l'utilisateur, jamais avalé en
 * silence — mais il ne remonte pas non plus jusqu'au webview.
 */
async function run(command: string, ...args: unknown[]): Promise<void> {
  try {
    await vscode.commands.executeCommand(command, ...args);
  } catch (error) {
    void vscode.window.showWarningMessage(strings.commandFailed(command, describe(error)));
  }
}

function asString(payload: unknown): string | null {
  return typeof payload === 'string' && payload.trim() !== '' ? payload : null;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
