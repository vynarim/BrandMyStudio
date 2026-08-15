import * as vscode from 'vscode';
import { WelcomePanel, VIEW_TYPE } from './WelcomePanel';
import { strings } from './strings';

const STARTUP_EDITOR_ASKED = 'brandMyStudio.startupEditorAsked';

/**
 * Ouverture au démarrage.
 *
 * Le serializer restaure lui-même l'onglet s'il était ouvert au dernier arrêt.
 * On regarde donc les onglets **avant** d'en créer un : sans ça, un onglet
 * restauré et un onglet neuf coexisteraient le temps d'un battement, et la
 * position du premier serait perdue.
 */
export function openOnStartup(context: vscode.ExtensionContext): void {
  const config = vscode.workspace.getConfiguration('brandMyStudio');

  if (!config.get<boolean>('openOnStartup', true)) {
    return;
  }
  // Défaut `true` : pas d'onglet Accueil qui s'invite dans chaque fenêtre de
  // travail, seulement dans une fenêtre sans dossier.
  if (config.get<boolean>('onlyWhenNoFolder', true) && hasWorkspace()) {
    return;
  }
  if (welcomeTabExists()) {
    return;
  }

  WelcomePanel.createOrShow(context);
}

function hasWorkspace(): boolean {
  return (vscode.workspace.workspaceFolders?.length ?? 0) > 0;
}

/**
 * Le modèle d'onglets connaît l'onglet restauré avant même que le serializer
 * ait fini. `viewType` y est préfixé par l'hôte (`mainThreadWebview-…`), d'où
 * le `includes` plutôt qu'une égalité.
 */
function welcomeTabExists(): boolean {
  return vscode.window.tabGroups.all.some((group) =>
    group.tabs.some(
      (tab) => tab.input instanceof vscode.TabInputWebview && tab.input.viewType.includes(VIEW_TYPE)
    )
  );
}

/**
 * Proposition **unique** de neutraliser la page d'accueil native.
 *
 * On ne la remplace pas — aucune API ne le permet — on la neutralise, et
 * seulement si l'utilisateur le veut : jamais imposé (PLAN §1). La réponse est
 * mémorisée dans `globalState` et la question n'est jamais reposée, y compris
 * si la notification est simplement fermée.
 */
export async function proposeStartupEditor(context: vscode.ExtensionContext): Promise<void> {
  if (context.globalState.get<boolean>(STARTUP_EDITOR_ASKED)) {
    return;
  }

  const workbench = vscode.workspace.getConfiguration('workbench');
  if (workbench.get<string>('startupEditor') === 'none') {
    // Déjà dans l'état souhaité : rien à demander, et on ne demandera plus.
    await context.globalState.update(STARTUP_EDITOR_ASKED, true);
    return;
  }

  const answer = await vscode.window.showInformationMessage(
    strings.startupEditor.question,
    strings.startupEditor.accept,
    strings.startupEditor.decline
  );

  await context.globalState.update(STARTUP_EDITOR_ASKED, true);

  if (answer === strings.startupEditor.accept) {
    await workbench.update('startupEditor', 'none', vscode.ConfigurationTarget.Global);
  }
}
