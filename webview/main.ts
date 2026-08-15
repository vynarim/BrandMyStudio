import { clear, el, icon } from './dom';
import {
  heroCard,
  noteCard,
  projectsCard,
  recentsCard,
  setLabels,
  statsCard,
  toolsCard,
  weatherCard,
} from './cards';
import type { ActionId, ExtensionMessage, FullState, Labels, Profile } from '../src/protocol';

declare function acquireVsCodeApi(): {
  postMessage(message: { type: 'ready' } | { type: 'action'; id: ActionId; payload?: unknown }): void;
  getState(): unknown;
  setState(state: unknown): void;
};

const vscode = acquireVsCodeApi();

window.addEventListener('message', (event: MessageEvent<ExtensionMessage>) => {
  const message = event.data;
  if (message.type === 'init') {
    render(message.state);
    return;
  }
  patch(message);
});

/**
 * Remplacement ciblé d'une carte, jamais un re-render complet : sous le
 * polling de 3 s du lot 6, tout reconstruire ferait sauter le focus clavier
 * et la position de défilement.
 */
function patch(message: Extract<ExtensionMessage, { type: 'patch' }>): void {
  switch (message.slice) {
    case 'note':
      swap('note', noteCard(message.data));
      break;
    case 'recents':
      swap('recents', recentsCard(message.data));
      break;
    case 'stats':
      swap('stats', statsCard(message.data));
      break;
    case 'weather':
      swap('weather', weatherCard(message.data));
      break;
  }
}

function swap(area: string, fresh: HTMLElement): void {
  document.querySelector(`[data-area="${area}"]`)?.replaceWith(fresh);
}

function render(state: FullState): void {
  const root = document.getElementById('app');
  if (!root) {
    return;
  }
  clear(root);

  applyPalette(state);
  setLabels(state.labels);

  document.body.classList.toggle('has-background', state.backgroundUri !== null);
  mountBackdrop(state.backgroundUri, state.veilGradient);
  root.appendChild(hero(state));
  // Une carte coupée par réglage n'est pas rendue du tout — à distinguer
  // d'une carte présente qui afficherait « Non disponible ».
  root.appendChild(
    el(
      'div',
      { class: 'grid' },
      [
        projectsCard(state.projects),
        toolsCard(state.tools),
        recentsCard(state.recents),
        state.cards.stats ? statsCard(state.stats) : null,
        noteCard(state.note),
        state.cards.weather ? weatherCard(state.weather) : null,
      ].filter((node): node is HTMLElement => node !== null)
    )
  );
}

/**
 * Le fond passe par un `<img>`, pas par `background-image` : `img-src` est
 * explicitement ouvert par notre CSP là où les styles ne le sont pas.
 * `uri` à null (fond coupé ou image absente) → aucune image, et le CSS
 * retombe sur les couleurs du thème VS Code actif.
 *
 * Il est monté **frère de `#app`, pas dedans**. À l'intérieur, il devenait un
 * descendant positionné à `z-index: 0` : l'ordre de peinture CSS place ceux-là
 * au-dessus du texte des descendants non positionnés, et tout le contenu du
 * hero passait derrière le voile. En frère, `#app` (z-index 1) le domine sans
 * dépendre du moindre détail d'empilement.
 */
function mountBackdrop(uri: string | null, veilGradient: string | null): void {
  document.querySelector('.backdrop')?.remove();

  const layers: HTMLElement[] = [];
  if (uri) {
    const image = el('img', { class: 'backdrop__image', alt: '', decoding: 'async' });
    image.src = uri;
    layers.push(image);
  }

  const veil = el('div', { class: 'backdrop__veil' });
  if (veilGradient) {
    // Composé par l'extension : elle seule sait résoudre la couleur de fond.
    veil.style.setProperty('background', veilGradient);
  }
  layers.push(veil);

  document.body.insertBefore(
    el('div', { class: 'backdrop', 'aria-hidden': 'true' }, layers),
    document.body.firstChild
  );
}

/**
 * Palette posée en variables CSS par le CSSOM.
 *
 * Pas un attribut `style` : `style-src` est restreint à la source du webview
 * et le bloquerait. Les valeurs sont validées côté extension avant d'arriver.
 */
function applyPalette(state: FullState): void {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(state.palette)) {
    root.style.setProperty(`--bms-${kebab(key)}`, value);
  }
}

function kebab(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function hero(state: FullState): HTMLElement {
  return el('header', { class: 'hero' }, [
    el('div', { class: 'hero__identity' }, [monogram(state.profile), identity(state.profile, state.labels)]),
    heroCard(state.quickActions),
  ]);
}

function monogram(profile: Profile): HTMLElement {
  return el('div', { class: 'monogram', 'aria-hidden': 'true' }, [
    el('span', { class: 'monogram__text' }, [profile.initials]),
  ]);
}

function identity(profile: Profile, labels: Labels): HTMLElement {
  // Tagline et badges sont facultatifs : sans valeur configurée, on ne rend
  // pas un élément vide qui laisserait un trou dans la mise en page.
  // Les décorations (main, chevrons) sont des éléments à part et non des
  // pseudo-éléments CSS : elles sont maintenant configurables, donc données.
  return el('div', { class: 'hero__text' }, [
    el('p', { class: 'hero__eyebrow' }, [labels.welcome]),
    el('h1', { class: 'hero__name' }, [
      profile.userName,
      labels.nameDecoration
        ? el('span', { class: 'hero__decoration', 'aria-hidden': 'true' }, [
            ` ${labels.nameDecoration}`,
          ])
        : null,
    ]),
    profile.tagline
      ? el('p', { class: 'hero__tagline' }, [
          profile.tagline,
          labels.taglineDecoration
            ? el('span', { class: 'hero__mark', 'aria-hidden': 'true' }, [
                ` ${labels.taglineDecoration}`,
              ])
            : null,
        ])
      : null,
    profile.badges.length
      ? el(
          'ul',
          { class: 'badges' },
          profile.badges.map((badge) =>
            el('li', { class: 'badge' }, [icon('circle-small-filled'), el('span', {}, [badge])])
          )
        )
      : null,
  ]);
}

/**
 * Délégation unique : un seul écouteur pour toute la page. Les cartes seront
 * remplacées au fil des `patch`, un écouteur par bouton fuirait à chaque fois.
 */
document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }
  const trigger = target.closest<HTMLElement>('[data-action]');
  if (!trigger || trigger.hasAttribute('disabled')) {
    return;
  }
  const id = trigger.dataset.action as ActionId;
  const payload = trigger.dataset.payload;
  vscode.postMessage(payload === undefined ? { type: 'action', id } : { type: 'action', id, payload });
});

// Le webview annonce qu'il est prêt ; l'extension répond `init`.
vscode.postMessage({ type: 'ready' });
