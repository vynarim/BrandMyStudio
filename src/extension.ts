import * as vscode from 'vscode';
import { WelcomePanel, VIEW_TYPE } from './WelcomePanel';
import { RecentService } from './services/RecentService';
import { openOnStartup, proposeStartupEditor } from './startup';
import { NOTE_KEY } from './state';

export function activate(context: vscode.ExtensionContext): void {
  /**
   * La note du jour suit Settings Sync d'un poste à l'autre. Les récents,
   * eux, restent volontairement locaux : ils décrivent une machine.
   */
  context.globalState.setKeysForSync([NOTE_KEY]);

  context.subscriptions.push(
    vscode.commands.registerCommand('brandMyStudio.openWelcomePage', () => {
      WelcomePanel.createOrShow(context);
    })
  );

  /**
   * C'est le serializer qui donne l'impression d'une vraie page d'accueil :
   * l'onglet réapparaît instantanément après un redémarrage, restauré par
   * VS Code lui-même, sans attendre notre activation.
   */
  context.subscriptions.push(
    vscode.window.registerWebviewPanelSerializer(VIEW_TYPE, {
      async deserializeWebviewPanel(panel: vscode.WebviewPanel): Promise<void> {
        WelcomePanel.restore(panel, context);
      },
    })
  );

  // Aucune de ces trois étapes ne doit pouvoir empêcher l'extension de
  // s'activer : chacune est isolée.
  void guard('recents', () => new RecentService(context).record());
  void guard('openOnStartup', async () => openOnStartup(context));
  void guard('startupEditor', () => proposeStartupEditor(context));
}

export function deactivate(): void {
  // rien à libérer : tout passe par context.subscriptions
}

async function guard(step: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (error) {
    console.error(`[BrandMyStudio] étape « ${step} » en échec :`, error);
  }
}
