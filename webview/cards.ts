import { el, icon, svgIcon } from './dom';
import type {
  ActionId,
  DailyNote,
  IconRef,
  Metric,
  ProjectEntry,
  QuickAction,
  RecentEntry,
  SystemStats,
  Labels,
  ToolEntry,
  WeatherView,
} from '../src/protocol';

/**
 * Libellés courants, posés une fois à chaque `init`.
 *
 * Variable de module plutôt que paramètre passé de proche en proche : les
 * cartes sont aussi reconstruites par les `patch`, qui n'ont pas l'état
 * complet sous la main. Le webview est mono-instance, il n'y a pas de risque
 * de collision.
 */
let L: Labels;

export function setLabels(labels: Labels): void {
  L = labels;
}

/** Coquille commune : en-tête à icône, corps, pied optionnel. */
function card(
  area: string,
  headIcon: string,
  title: string,
  body: HTMLElement,
  foot?: HTMLElement
): HTMLElement {
  return el('section', { class: 'card', 'data-area': area }, [
    el('header', { class: 'card__head' }, [
      icon(headIcon, 'card__icon'),
      el('h2', { class: 'card__title' }, [title]),
    ]),
    body,
    foot,
  ]);
}

/** Lien de pied de carte, toujours un vrai bouton : focus et clavier gratuits. */
function footLink(action: ActionId, label: string): HTMLElement {
  return el('footer', { class: 'card__foot' }, [
    el('button', { type: 'button', class: 'foot-link', 'data-action': action }, [
      el('span', {}, [label]),
      icon('chevron-right'),
    ]),
  ]);
}

export function heroCard(actions: QuickAction[]): HTMLElement {
  const body = el(
    'ul',
    { class: 'card__body quick-list' },
    actions.map((action) =>
      el('li', {}, [
        el('button', { type: 'button', class: 'row row--quick', 'data-action': action.id }, [
          icon(action.icon, 'row__icon'),
          el('span', { class: 'row__label' }, [action.label]),
          action.keys ? keyHint(action.keys) : null,
        ]),
      ])
    )
  );

  return card(
    'quick',
    'zap',
    L.cards.quick,
    body,
    footLink('openKeyboardShortcuts', L.links.customizeShortcuts)
  );
}

/**
 * Badges de raccourcis. Décoratifs et assumés : aucune API ne donne le
 * keybinding réellement actif (PLAN §2). D'où `aria-hidden` — un lecteur
 * d'écran annoncerait un raccourci qu'on ne peut pas garantir.
 */
function keyHint(chords: string[][]): HTMLElement {
  return el(
    'span',
    { class: 'keys', 'aria-hidden': 'true' },
    chords.map((chord) =>
      el(
        'span',
        { class: 'keys__chord' },
        chord.flatMap((key, index) => [
          index > 0 ? el('span', { class: 'keys__plus' }, ['+']) : null,
          el('kbd', {}, [key]),
        ])
      )
    )
  );
}

export function projectsCard(projects: ProjectEntry[]): HTMLElement {
  const body = el('div', { class: 'card__body' }, [
    projects.length
      ? el(
          'ul',
          { class: 'list' },
          projects.map((project) =>
            el('li', {}, [
              el(
                'button',
                {
                  type: 'button',
                  class: 'row row--project',
                  'data-action': 'openProject',
                  'data-payload': project.path,
                  disabled: project.exists ? undefined : '',
                  title: project.exists ? project.path : `${project.path} — ${L.missing}`,
                },
                [
                  icon('folder', 'row__icon row__icon--boxed'),
                  el('span', { class: 'row__stack' }, [
                    el('span', { class: 'row__label' }, [project.name]),
                    el('span', { class: 'row__sub' }, [project.path]),
                  ]),
                  icon('chevron-right', 'row__chevron'),
                ]
              ),
            ])
          )
        )
      : emptyState(L.empty.projects),
  ]);

  return card('projects', 'folder', L.cards.projects, body, footLink('openFolder', L.links.openProject));
}

export function toolsCard(tools: ToolEntry[]): HTMLElement {
  const body = el('div', { class: 'card__body' }, [
    tools.length
      ? el(
          'ul',
          { class: 'list' },
          tools.map((tool) =>
            el('li', {}, [
              el(
                'button',
                {
                  type: 'button',
                  class: 'row row--tool',
                  'data-action': 'openTool',
                  'data-payload': tool.id,
                  disabled: tool.available ? undefined : '',
                  title: tool.available ? tool.title : (tool.unavailableReason ?? tool.title),
                },
                [
                  renderIcon(tool.icon, 'row__icon row__icon--tool'),
                  el('span', { class: 'row__stack' }, [
                    el('span', { class: 'row__label' }, [tool.title]),
                    el('span', { class: 'row__sub' }, [tool.description]),
                  ]),
                ]
              ),
            ])
          )
        )
      : emptyState(L.empty.tools),
  ]);

  return card('tools', 'tools', L.cards.tools, body, footLink('manageExtensions', L.links.manageExtensions));
}

export function recentsCard(recents: RecentEntry[]): HTMLElement {
  const body = el('div', { class: 'card__body' }, [
    recents.length
      ? el(
          'ul',
          { class: 'list' },
          recents.map((entry) =>
            el('li', {}, [
              el(
                'button',
                {
                  type: 'button',
                  class: 'row row--recent',
                  'data-action': 'openRecent',
                  'data-payload': entry.path,
                  disabled: entry.exists ? undefined : '',
                  title: entry.exists ? entry.path : `${entry.path} — ${L.missing}`,
                },
                [
                  el('span', { class: 'row__stack' }, [
                    el('span', { class: 'row__label' }, [entry.name]),
                    el('span', { class: 'row__sub' }, [entry.path]),
                  ]),
                  el('span', { class: 'row__when' }, [entry.relativeLabel]),
                ]
              ),
            ])
          )
        )
      : // Carte vide à l'installation, elle se remplit à l'usage (PLAN §2).
        emptyState(L.empty.recents),
  ]);

  return card('recents', 'history', L.cards.recents, body, footLink('openMoreRecents', L.links.moreRecents));
}

/**
 * Statistiques. Une métrique absente affiche « Non disponible » — jamais une
 * valeur inventée, jamais un zéro qui ressemblerait à une mesure.
 */
export function statsCard(stats: SystemStats | null): HTMLElement {
  const body = el('div', { class: 'card__body stats' }, [
    gauge(L.stats.cpu, 'cpu', stats?.cpu ?? null),
    gauge(L.stats.ram, 'ram', stats?.ram ?? null),
    gauge(L.stats.disk, 'disk', stats?.disk ?? null),
    networkTile(stats?.network ?? null),
  ]);

  return card('stats', 'pulse', L.cards.stats, body);
}

function gauge(label: string, kind: string, metric: Metric | null): HTMLElement {
  return el('div', { class: 'tile' }, [
    el('span', { class: 'tile__label' }, [label]),
    metric
      ? el('span', { class: 'tile__value' }, [metric.label])
      : el('span', { class: 'tile__value tile__value--none' }, [L.empty.unavailable]),
    metric
      ? el(
          'div',
          {
            class: 'bar',
            role: 'progressbar',
            'aria-label': label,
            'aria-valuenow': String(Math.round(metric.percent)),
            'aria-valuemin': '0',
            'aria-valuemax': '100',
          },
          [barFill(kind, metric.percent)]
        )
      : null,
  ]);
}

/**
 * La largeur est une donnée mesurée, elle ne peut pas vivre dans la feuille de
 * style. Elle passe par le CSSOM (`style.width = …`) et non par un attribut
 * `style="…"` : la CSP fixe `style-src` à la seule source du webview, ce qui
 * bloque l'attribut mais laisse passer le CSSOM.
 */
function barFill(kind: string, percent: number): HTMLElement {
  const fill = el('div', { class: `bar__fill bar__fill--${kind}` });
  fill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
  return fill;
}

function networkTile(network: { online: boolean } | null): HTMLElement {
  return el('div', { class: 'tile' }, [
    el('span', { class: 'tile__label' }, [L.stats.network]),
    network
      ? el('span', { class: 'tile__value' }, [network.online ? L.stats.online : L.stats.offline])
      : el('span', { class: 'tile__value tile__value--none' }, [L.empty.unavailable]),
    network
      ? el('div', { class: `dot dot--${network.online ? 'on' : 'off'}` }, [])
      : null,
  ]);
}

export function noteCard(note: DailyNote): HTMLElement {
  const body = el('div', { class: 'card__body note' }, [
    el('blockquote', { class: 'note__text' }, [note.text]),
    el('cite', { class: 'note__author' }, [`– ${note.author}`]),
  ]);

  const foot = el('footer', { class: 'card__foot card__foot--right' }, [
    el(
      'button',
      { type: 'button', class: 'icon-button', 'data-action': 'editDailyNote', title: L.links.editNote },
      [icon('edit'), el('span', { class: 'sr-only' }, [L.links.editNote])]
    ),
  ]);

  return card('note', 'quote', L.cards.note, body, foot);
}

export function weatherCard(weather: WeatherView | null): HTMLElement {
  if (!weather) {
    // Service en échec, hors ligne ou relevé pas encore arrivé : carte neutre,
    // jamais d'erreur remontée à l'utilisateur.
    return card(
      'weather',
      'cloud',
      L.cards.weather,
      el('div', { class: 'card__body' }, [emptyState(L.empty.unavailable)])
    );
  }

  const body = el('div', { class: 'card__body weather' }, [
    renderIcon(weather.icon, 'weather__glyph'),
    el('div', { class: 'weather__main' }, [
      el('p', { class: 'weather__temp' }, [weather.temperature, el('span', { class: 'weather__unit' }, ['°C'])]),
      el('p', { class: 'weather__condition' }, [weather.condition]),
    ]),
    el(
      'p',
      { class: 'weather__detail' },
      [weather.humidity, weather.humidity && weather.wind ? ' · ' : null, weather.wind].filter(Boolean) as string[]
    ),
  ]);

  return card('weather', 'cloud', `${L.cards.weather} · ${weather.city}`, body);
}

function renderIcon(ref: IconRef, extraClass?: string): HTMLElement {
  return ref.kind === 'svg' ? svgIcon(ref.uri, extraClass) : icon(ref.name, extraClass);
}

function emptyState(message: string): HTMLElement {
  return el('p', { class: 'empty' }, [message]);
}

