/**
 * Toutes les chaînes affichées côté extension, centralisées.
 * Le webview porte les siennes dans son propre bundle.
 */
export const strings = {
  panelTitle: 'Accueil',

  extensionMissing: (extensionId: string) => `Extension requise non installée : ${extensionId}`,
  toolTargetInvalid: (title: string, target: string) =>
    `« ${title} » : cible invalide « ${target} ». Formes acceptées : command:…, url:…, uri:…`,
  commandFailed: (command: string, reason: string) =>
    `La commande « ${command} » a échoué : ${reason}`,

  startupEditor: {
    question:
      "BrandMyStudio peut remplacer la page d'accueil de VS Code au démarrage. Neutraliser la page native ?",
    accept: 'Neutraliser',
    decline: 'Garder',
  },

  note: {
    prompt: 'Note du jour',
    placeholder: 'Une phrase à retrouver demain matin…',
    tooLong: 'La note ne doit pas dépasser 280 caractères.',
  },
} as const;

/** Note affichée tant que l'utilisateur n'en a pas écrit une. */
export const DEFAULT_NOTE = "Écrire du code, c'est comme résoudre une énigme.";
