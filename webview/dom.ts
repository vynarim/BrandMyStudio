/**
 * Micro-helpers DOM. Aucune bibliothèque : le webview doit rester un iife de
 * quelques kilo-octets.
 *
 * Règle absolue : rien n'est jamais construit par `innerHTML`. Tout le texte
 * passe par `textContent`, donc une valeur de settings ne peut pas devenir du
 * balisage. C'est la seconde moitié de la protection dont la CSP est la
 * première.
 */

type Attrs = Record<string, string | undefined>;
type Child = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  children: Child[] = []
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined) {
      node.setAttribute(key, value);
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

/** Icône codicon. `aria-hidden` : le libellé voisin porte déjà le sens. */
export function icon(name: string, extraClass?: string): HTMLElement {
  const cls = `codicon codicon-${name}${extraClass ? ` ${extraClass}` : ''}`;
  return el('span', { class: cls, 'aria-hidden': 'true' });
}

/**
 * Icône SVG de `media/icons`, rendue en **masque** et non en `<img>`.
 *
 * Nos SVG sont tracés en `currentColor` ; dans un `<img>`, le fichier est un
 * document autonome où `currentColor` retombe sur le noir initial — l'icône
 * serait invisible sur fond sombre. En masque, c'est `background-color` qui
 * peint, donc le CSS reprend la main sur la couleur.
 *
 * L'URL passe par le CSSOM et non par un attribut `style` (bloqué par
 * `style-src`), et relève de `img-src`, que la CSP autorise.
 */
export function svgIcon(uri: string, extraClass?: string): HTMLElement {
  const node = el('span', {
    class: `icon-svg${extraClass ? ` ${extraClass}` : ''}`,
    'aria-hidden': 'true',
  });
  // Surtout pas de ré-encodage : `asWebviewUri` rend déjà une URL valide, où
  // le `c:` du chemin est un `%3A`. L'encoder à nouveau donnerait `%253A`.
  const value = `url("${uri}")`;
  node.style.setProperty('-webkit-mask-image', value);
  node.style.setProperty('mask-image', value);
  return node;
}

export function clear(node: HTMLElement): void {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}
