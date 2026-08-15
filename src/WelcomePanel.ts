import * as vscode from 'vscode';
import { strings } from './strings';
import { createActionTable, type ActionHandler } from './actions';
import { initialsFrom, readConfig } from './config';
import { buildState, extraResourceRoot, readNote, toWeatherView, NOTE_KEY } from './state';
import { SystemStatsService } from './services/SystemStatsService';
import { WeatherService } from './services/WeatherService';
import type { ActionId, ExtensionMessage, WebviewMessage } from './protocol';

export const VIEW_TYPE = 'brandMyStudio.welcome';

/** Cadence du relevé système. Assez fin pour être vivant, assez lâche pour ne rien coûter. */
const STATS_INTERVAL_MS = 3_000;

/**
 * Le panel « Accueil ». Singleton : une seule instance vivante à la fois,
 * on revele l'existante plutôt que d'ouvrir un second onglet.
 */
export class WelcomePanel {
  private static current: WelcomePanel | undefined;

  private readonly disposables: vscode.Disposable[] = [];
  private readonly actions: Record<ActionId, ActionHandler>;
  private readonly stats = new SystemStatsService();
  private readonly weather: WeatherService;

  private statsTimer: NodeJS.Timeout | undefined;
  private disposed = false;

  static createOrShow(context: vscode.ExtensionContext): void {
    const column = vscode.window.activeTextEditor?.viewColumn ?? vscode.ViewColumn.One;

    if (WelcomePanel.current) {
      WelcomePanel.current.panel.reveal(column);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      VIEW_TYPE,
      strings.panelTitle,
      column,
      WelcomePanel.webviewOptions(context.extensionUri)
    );

    WelcomePanel.current = new WelcomePanel(panel, context);
  }

  /**
   * Reprise d'un onglet restauré par VS Code au redémarrage.
   *
   * Les `options` du webview ne survivent **pas** à la sérialisation : sans
   * les reposer, `enableScripts` retombe à false et la page reste blanche.
   */
  static restore(panel: vscode.WebviewPanel, context: vscode.ExtensionContext): void {
    panel.webview.options = WelcomePanel.webviewOptions(context.extensionUri);

    if (WelcomePanel.current) {
      panel.dispose(); // un seul onglet Accueil, jamais deux
      return;
    }

    WelcomePanel.current = new WelcomePanel(panel, context);
  }

  static webviewOptions(
    extensionUri: vscode.Uri
  ): vscode.WebviewPanelOptions & vscode.WebviewOptions {
    const roots = [
      vscode.Uri.joinPath(extensionUri, 'dist'),
      vscode.Uri.joinPath(extensionUri, 'media'),
    ];

    // Une image de fond posée ailleurs sur le disque n'est chargeable que si
    // son dossier est explicitement autorisé.
    const extra = extraResourceRoot();
    if (extra) {
      roots.push(extra);
    }

    return {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: roots,
    };
  }

  private constructor(
    private readonly panel: vscode.WebviewPanel,
    private readonly context: vscode.ExtensionContext
  ) {
    this.weather = new WeatherService(context);

    this.actions = createActionTable({
      tools: () => readConfig().tools,
      refresh: () => this.sendInit(),
      editNote: () => this.editNote(),
    });

    this.panel.webview.html = this.render();

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);

    // Séquence de démarrage : le webview annonce `ready`, on répond `init`.
    // Sans ça, course entre le chargement du script et le premier postMessage.
    this.panel.webview.onDidReceiveMessage(
      (message: WebviewMessage) => void this.onMessage(message),
      null,
      this.disposables
    );

    // Onglet caché = personne ne regarde : on arrête de sonder la machine.
    this.panel.onDidChangeViewState(
      () => (this.panel.visible ? this.startStats() : this.stopStats()),
      null,
      this.disposables
    );

    // Un changement de settings se voit sans rouvrir l'onglet.
    vscode.workspace.onDidChangeConfiguration(
      (event) => {
        if (event.affectsConfiguration('brandMyStudio')) {
          this.sendInit();
        }
      },
      null,
      this.disposables
    );
  }

  private async onMessage(message: WebviewMessage): Promise<void> {
    switch (message.type) {
      case 'ready':
        this.sendInit();
        return;

      case 'action': {
        const handler = this.actions[message.id];
        if (!handler) {
          // Le webview a émis un id absent de la table : bug de notre côté,
          // pas une action utilisateur à signaler.
          console.error(`[BrandMyStudio] action inconnue : ${message.id}`);
          return;
        }
        try {
          await handler(message.payload);
        } catch (error) {
          console.error(`[BrandMyStudio] action « ${message.id} » en échec :`, error);
        }
        return;
      }
    }
  }

  /**
   * L'`init` part immédiatement avec ce qui est connu de façon synchrone.
   * Statistiques et météo arrivent ensuite par `patch` : la page ne doit
   * jamais attendre le réseau ni un second relevé CPU pour s'afficher.
   */
  private sendInit(): void {
    this.post({
      type: 'init',
      state: buildState(this.context, this.panel.webview, this.version()),
    });

    this.stopStats();
    if (this.panel.visible) {
      this.startStats();
    }
    void this.refreshWeather();
  }

  private startStats(): void {
    if (this.statsTimer || this.disposed || !readConfig().statsEnabled) {
      return;
    }
    const tick = (): void =>
      this.post({ type: 'patch', slice: 'stats', data: this.stats.sample() });

    tick(); // premier relevé : sert de référence au calcul CPU
    this.statsTimer = setInterval(tick, STATS_INTERVAL_MS);
  }

  private stopStats(): void {
    if (this.statsTimer) {
      clearInterval(this.statsTimer);
      this.statsTimer = undefined;
    }
  }

  private async refreshWeather(): Promise<void> {
    const config = readConfig();
    if (!config.weatherEnabled) {
      return;
    }

    const weather = await this.weather.fetch(config.weatherCity);
    this.post({
      type: 'patch',
      slice: 'weather',
      data: toWeatherView(weather, this.panel.webview, this.context.extensionUri),
    });
  }

  /**
   * Saisie par `showInputBox` : natif, donc zéro CSS à écrire et aucun risque
   * d'injection dans le webview.
   */
  private async editNote(): Promise<void> {
    const value = await vscode.window.showInputBox({
      title: strings.note.prompt,
      prompt: strings.note.prompt,
      placeHolder: strings.note.placeholder,
      value: readNote(this.context),
      validateInput: (input) => (input.length > 280 ? strings.note.tooLong : undefined),
    });

    if (value === undefined) {
      return; // échappé : on ne touche à rien
    }

    await this.context.globalState.update(NOTE_KEY, value.trim());
    this.post({
      type: 'patch',
      slice: 'note',
      data: { text: readNote(this.context), author: initialsFrom(readConfig().userName) },
    });
  }

  private version(): string {
    return this.context.extension.packageJSON.version ?? '0.0.0';
  }

  /** Après `dispose`, poster lève : le timer peut encore avoir un tick en vol. */
  private post(message: ExtensionMessage): void {
    if (this.disposed) {
      return;
    }
    void this.panel.webview.postMessage(message);
  }

  private render(): string {
    const { webview } = this.panel;
    const nonce = makeNonce();
    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'webview.css')
    );
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'webview.js')
    );

    // CSP stricte dès le lot 0. `connect-src` reste absent : le webview ne
    // fait aucun appel réseau, la météo est récupérée côté extension.
    const csp = [
      `default-src 'none'`,
      `img-src ${webview.cspSource} data:`,
      `style-src ${webview.cspSource}`,
      `font-src ${webview.cspSource}`,
      `script-src 'nonce-${nonce}'`,
    ].join('; ');

    // Aucune valeur venant des settings n'est concaténée ici : elles
    // transitent uniquement par postMessage.
    return `<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${csp}" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="${styleUri}" />
    <title>${strings.panelTitle}</title>
  </head>
  <body>
    <main id="app"></main>
    <script nonce="${nonce}" src="${scriptUri}"></script>
  </body>
</html>`;
  }

  private dispose(): void {
    this.disposed = true;
    this.stopStats();
    WelcomePanel.current = undefined;
    this.panel.dispose();
    while (this.disposables.length) {
      this.disposables.pop()?.dispose();
    }
  }
}

function makeNonce(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let nonce = '';
  for (let i = 0; i < 32; i++) {
    nonce += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
  }
  return nonce;
}
