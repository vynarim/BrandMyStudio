import * as fs from 'fs';
import * as vscode from 'vscode';
import type { IconRef } from './protocol';

/**
 * Résout la déclaration d'icône d'un outil.
 *
 * Règle unique, tenable dans un setting écrit à la main (lot 2) :
 *   - `"automation.svg"` → fichier de `media/icons`
 *   - `"settings-gear"`  → nom de codicon
 *
 * Un SVG annoncé mais introuvable retombe sur `fallback.svg`, et si celui-ci
 * manque aussi, sur un codicon. Une icône ne doit jamais faire échouer le
 * rendu d'une carte.
 */
export function resolveIcon(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  spec: string
): IconRef {
  if (!spec.toLowerCase().endsWith('.svg')) {
    return { kind: 'codicon', name: spec };
  }

  for (const candidate of [spec, 'fallback.svg']) {
    const file = vscode.Uri.joinPath(extensionUri, 'media', 'icons', candidate);
    if (fs.existsSync(file.fsPath)) {
      return { kind: 'svg', uri: webview.asWebviewUri(file).toString() };
    }
  }
  return { kind: 'codicon', name: 'tools' };
}
