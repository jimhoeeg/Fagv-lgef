/*
 * <vucv-matchmaker> – custom element med Shadow DOM.
 * Attributter: data-src, data-matching-config, data-rules, data-ai-endpoint (tomt = AI fra), data-theme, data-advisor.
 */
import type { MatchingConfig, Rule, VucvData } from './engine/types';
import { App, type AiHooks } from './wizard/app';
import { h } from './wizard/dom';
import css from './styles/widget.css?inline';
import defaultRules from '../data/matching-rules.json';
import defaultConfig from '../data/matching-config.json';
import embeddedData from '../data/vestegnen.json';
import * as da from './i18n/da.json';

// Scriptets egen adresse – bruges til at finde de selvhostede fonte ved siden af scriptet
const scriptSrc =
  (typeof document !== 'undefined' && (document.currentScript as HTMLScriptElement | null)?.src) || '';

function injectFonts() {
  if (!scriptSrc || document.getElementById('vucv-fonts')) return;
  const base = new URL('fonts/', scriptSrc).href;
  const face = (w: number) =>
    `@font-face{font-family:'Inter';font-style:normal;font-weight:${w};font-display:swap;src:url('${base}inter-latin-${w}-normal.woff2') format('woff2');}`;
  const style = document.createElement('style');
  style.id = 'vucv-fonts';
  style.textContent = [400, 500, 600, 700].map(face).join('');
  document.head.appendChild(style);
}

async function fetchJson<T>(url: string | null | undefined, fallback: T): Promise<{ value: T; ok: boolean }> {
  if (!url) return { value: fallback, ok: true };
  try {
    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) throw new Error(String(res.status));
    return { value: (await res.json()) as T, ok: true };
  } catch {
    return { value: fallback, ok: false };
  }
}

export class VucvMatchmaker extends HTMLElement {
  private started = false;

  async connectedCallback() {
    if (this.started) return;
    this.started = true;
    injectFonts();
    const shadow = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = css;
    shadow.appendChild(style);
    const loading = h('p', { class: 'vucv', role: 'status' }, da.app.loading);
    shadow.appendChild(loading);

    const [dataRes, rulesRes, configRes] = await Promise.all([
      fetchJson<VucvData>(this.dataset.src, embeddedData as unknown as VucvData),
      fetchJson<Rule[]>(this.dataset.rules, defaultRules as Rule[]),
      fetchJson<MatchingConfig>(this.dataset.matchingConfig, defaultConfig as unknown as MatchingConfig),
    ]);
    if (!dataRes.ok) console.warn('[vucv-matchmaker] Kunne ikke hente data-src – bruger indlejret kopi.');
    const data = dataRes.value;
    if (!data?.programs || !Array.isArray(rulesRes.value)) {
      loading.replaceWith(
        h('div', { class: 'vucv', role: 'alert' },
          h('p', { class: 'title' }, da.app.load_error_title),
          h('p', {}, da.app.load_error_text, ' ',
            h('a', { href: 'https://vucv.dk/book-studievejleder/', target: '_blank', rel: 'noopener' }, da.engine.cta_book))),
      );
      return;
    }

    const advisorParam = configRes.value.advisor_query_param ?? 'advisor';
    const advisor =
      this.dataset.advisor === '1' || new URLSearchParams(window.location.search).get(advisorParam) === '1';

    // AI-laget findes kun i bundlen, når der er bygget med VUCV_AI=1 (afsnit 8)
    let ai: AiHooks | undefined;
    const endpoint = (this.dataset.aiEndpoint ?? '').trim();
    if (__AI_ENABLED__ && endpoint && configRes.value.ai) {
      const mod = await import('./ai/index');
      ai = mod.createAiHooks({ endpoint, config: configRes.value });
    }

    if (this.dataset.theme) this.setAttribute('data-theme-applied', this.dataset.theme);
    const app = new App({
      data,
      rules: rulesRes.value,
      config: configRes.value,
      advisor,
      ai,
      onResize: () => this.dispatchEvent(new CustomEvent('vucv-resize', { bubbles: true, composed: true })),
    });
    loading.replaceWith(app.root);
  }
}

export function define(tag = 'vucv-matchmaker') {
  if (!customElements.get(tag)) customElements.define(tag, VucvMatchmaker);
}
