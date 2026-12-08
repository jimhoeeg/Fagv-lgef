/* Små DOM-hjælpere (ingen framework). */
import { icon } from './icons';

type Child = Node | string | number | false | null | undefined | Child[];
type Attrs = Record<string, string | number | boolean | EventListener | undefined | null>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else if (k === 'class') {
      el.className = String(v);
    } else if (v === true) {
      el.setAttribute(k, '');
    } else {
      el.setAttribute(k, String(v));
    }
  }
  append(el, children);
  return el;
}

export function append(el: Node, children: Child[]): void {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
}

let uid = 0;
export function nextId(prefix: string): string {
  uid += 1;
  return `${prefix}-${uid}`;
}

export function fill(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

/** Åbent link i ny fane med tydelig tekst for skærmlæsere. */
export function extLink(url: string, text: string, cls = 'link'): HTMLAnchorElement {
  return h('a', { href: url, target: '_blank', rel: 'noopener', class: cls }, text, h('span', { class: 'sr-only' }, ' (åbner i nyt vindue)'));
}

/** Link i vucv.dk-stil: fed tekst med pil. Åbner i ny fane. */
export function arrowLink(url: string, text: string, srExtra = ''): HTMLAnchorElement {
  return h('a', { href: url, target: '_blank', rel: 'noopener', class: 'arrow-link' },
    text, srExtra ? h('span', { class: 'sr-only' }, ` ${srExtra}`) : null,
    h('span', { class: 'sr-only' }, ' (åbner i nyt vindue)'), icon('arrow'));
}
