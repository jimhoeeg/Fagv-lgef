/*
 * Valgfrit AI-lag (afsnit 8). Kun med i bundlen ved `npm run build:ai`, og kun aktivt når
 * data-ai-endpoint er sat. AI skriver KUN en venlig forklaring af et resultat, som reglerne
 * allerede har bestemt. Ingen API-nøgler i browseren – kaldet går til skolens egen proxy.
 */
import type { Answers, MatchingConfig, Recommendation } from '../engine/types';
import type { AiHooks } from '../wizard/app';
import type { Step } from '../wizard/steps';
import { fill, h, nextId } from '../wizard/dom';
import { aiAllowed, buildAiPayload, freetextHasPii } from './payload';
import * as da from '../i18n/da.json';

const F = da.ai.freetext;
const R = da.result;

interface Opts {
  endpoint: string;
  config: MatchingConfig;
}

/** Skabelonforklaring (regelbaseret) – bruges ved fejl/timeout. */
export function templateExplanation(rec: Recommendation): string {
  if (!rec.main.length) return R.no_match_text;
  const top = rec.main[0];
  const why = top.reasons.filter((r) => r.ok).map((r) => r.text).slice(0, 2).join(' ');
  return `${top.name} ${R.label[top.label].toLowerCase()} til dig. ${why} ${da.app.disclaimer}`;
}

/** Afvis svar, der nævner forløb, som ikke var i input. */
export function validateAiText(text: string, rec: Recommendation, allNames: string[]): boolean {
  const allowed = new Set(rec.main.map((m) => m.name));
  return !allNames.some((n) => !allowed.has(n) && text.includes(n));
}

export function createAiHooks(opts: Opts): AiHooks {
  const max = opts.config.ai.max_freetext_chars ?? 500;
  let consent = false;

  const freetextStep: Step = {
    id: 'freetext',
    title: F.title,
    render(ctx) {
      // Ikke på ordblinde-sporet som standard: trinnet kan altid springes over
      const id = nextId('free');
      const consentId = nextId('consent');
      const ta = h('textarea', { id, maxlength: max, rows: 5 }, ctx.answers.freetext ?? '');
      ta.addEventListener('input', () => ctx.set('freetext', ta.value || undefined));
      const cb = h('input', { type: 'checkbox', id: consentId, checked: consent });
      cb.addEventListener('change', () => (consent = cb.checked));
      return h('div', {},
        h('p', { class: 'help' }, F.help),
        h('p', { class: 'fact' }, F.consent),
        h('div', { class: 'option' }, cb, h('label', { for: consentId }, F.consent_check)),
        h('div', { class: 'field' }, h('label', { for: id }, fill(F.label, { max })), ta),
      );
    },
    validate(ctx, root) {
      const text = ctx.answers.freetext ?? '';
      const ta = root.querySelector('textarea')!;
      const err = (msg: string) => {
        let p = root.querySelector<HTMLElement>('.error');
        if (!p) {
          p = h('p', { class: 'error', id: `${ta.id}-err` });
          ta.insertAdjacentElement('afterend', p);
        }
        p.textContent = msg;
        ta.setAttribute('aria-invalid', 'true');
        ta.setAttribute('aria-describedby', p.id);
        ta.focus();
        return msg;
      };
      if (text.length > max) return err(F.too_long);
      if (text && freetextHasPii(text)) return err(F.pii_error);
      return null;
    },
    summary: () => null,
  };

  return {
    steps: [freetextStep],
    resultSlot(rec: Recommendation, answers: Answers) {
      if (!consent || !aiAllowed(rec)) return null;
      const box = h('section', { class: 'card', 'aria-live': 'polite' }, h('p', {}, da.app.loading));
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), opts.config.ai.timeout_ms ?? 8000);
      const payload = { ...buildAiPayload(rec), freetext: answers.freetext && !freetextHasPii(answers.freetext) ? answers.freetext.slice(0, max) : undefined };
      const show = (text: string, ai: boolean) =>
        box.replaceChildren(h('p', {}, text), ...(ai ? [h('p', { class: 'note' }, da.ai.label)] : []));
      fetch(opts.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((j: { text?: string }) => {
          const names = rec.all.map((a) => a.name);
          if (j.text && validateAiText(j.text, rec, names)) show(j.text, true);
          else show(templateExplanation(rec), false);
        })
        .catch(() => show(templateExplanation(rec), false))
        .finally(() => clearTimeout(timer));
      return box;
    },
  };
}
