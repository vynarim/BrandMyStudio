import type { Labels } from './protocol';

/**
 * Tous les textes visibles de la page, en un seul endroit.
 *
 * Ils vivaient en dur dans `webview/cards.ts`. Les remonter ici les rend
 * surchargeables par preset **et** par settings, ce qui est la condition pour
 * décliner une autre identité sans toucher au code.
 */
export const DEFAULT_LABELS: Labels = {
  welcome: 'Bienvenue',
  nameDecoration: '👋',
  taglineDecoration: '</>',

  cards: {
    quick: 'Accès rapides',
    projects: 'Mes projets',
    tools: 'Outils & services',
    recents: 'Récents',
    stats: 'Statistiques système',
    note: 'Note du jour',
    weather: 'Météo',
  },

  links: {
    customizeShortcuts: 'Personnaliser les raccourcis',
    openProject: 'Ouvrir un projet…',
    manageExtensions: 'Gérer les extensions',
    moreRecents: 'Plus…',
    editNote: 'Modifier la note',
  },

  empty: {
    projects: 'Aucun projet configuré.',
    tools: 'Aucun outil configuré.',
    recents: 'Vos espaces de travail apparaîtront ici.',
    unavailable: 'Non disponible',
  },

  stats: {
    cpu: 'CPU',
    ram: 'RAM',
    disk: 'Disque',
    network: 'Réseau',
    online: 'Connecté',
    offline: 'Hors ligne',
  },

  missing: 'introuvable',
};

/**
 * Fusion profonde mais **sur une seule génération de sous-objets** : la forme
 * de `Labels` est fixe et connue, inutile de récurser sans limite sur une
 * valeur venant des settings.
 */
export function mergeLabels(...layers: Array<unknown>): Labels {
  const result: Labels = structuredClone(DEFAULT_LABELS);

  for (const layer of layers) {
    if (!isRecord(layer)) {
      continue;
    }
    for (const [key, value] of Object.entries(layer)) {
      if (!(key in result)) {
        continue; // clé inconnue : ignorée, pas d'erreur
      }
      const target = result as unknown as Record<string, unknown>;
      const current = target[key];

      if (typeof current === 'string' && typeof value === 'string' && value.trim() !== '') {
        target[key] = value;
      } else if (isRecord(current) && isRecord(value)) {
        for (const [subKey, subValue] of Object.entries(value)) {
          if (subKey in current && typeof subValue === 'string' && subValue.trim() !== '') {
            (current as Record<string, unknown>)[subKey] = subValue;
          }
        }
      }
    }
  }

  return result;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
