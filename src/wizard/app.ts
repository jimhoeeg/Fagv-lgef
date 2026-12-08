/* Wizard-appen: trin, navigation, fokus og resultat. Svar ligger KUN i hukommelsen. */
import type { Answers, MatchingConfig, Recommendation, Rule, VucvData } from '../engine/types';
import { recommend } from '../engine/recommend';
import { append, fill, h } from './dom';
import { icon } from './icons';
import { STEPS, type Step, type StepCtx } from './steps';
import { renderResult } from './result';
import * as da from '../i18n/da.json';

export interface AiHooks {
  steps: Step[];
  resultSlot: (rec: Recommendation, answers: Answers) => HTMLElement | null;
}

export interface AppOptions {
  data: VucvData;
  rules: Rule[];
  config: MatchingConfig;
  advisor: boolean;
  ai?: AiHooks;
  onResize?: () => void;
}

export class App {
  private answers: Answers = {};
  private index = 0;
  private showingResult = false;
  private visitedResult = false;
  private steps: Step[];
  readonly root: HTMLElement;
  private main: HTMLElement;
  private live: HTMLElement;

  constructor(private opts: AppOptions) {
    this.steps = [...STEPS, ...(opts.ai?.steps ?? [])];
    this.live = h('p', { class: 'sr-only', 'aria-live': 'polite', role: 'status' });
    this.main = h('div', { class: 'main' });
    this.root = h('div', { class: 'vucv', lang: 'da' }, this.live, this.main);
    this.render(false);
  }

  private ctx(): StepCtx {
    return {
      answers: this.answers,
      set: (key, value) => {
        if (value === undefined) delete this.answers[key];
        else this.answers[key] = value;
      },
      data: this.opts.data,
      config: this.opts.config,
      aiEnabled: !!this.opts.ai,
    };
  }

  private go(index: number) {
    this.index = Math.max(0, Math.min(index, this.steps.length - 1));
    this.showingResult = false;
    this.render(true);
  }

  private finish() {
    this.showingResult = true;
    this.visitedResult = true;
    this.render(true);
  }

  private restart() {
    this.answers = {};
    this.visitedResult = false;
    this.go(0);
  }

  private next(stepEl: HTMLElement) {
    const step = this.steps[this.index];
    if (step.validate && step.validate(this.ctx(), stepEl)) return;
    if (this.index === this.steps.length - 1) this.finish();
    else this.go(this.index + 1);
  }

  private render(focus: boolean) {
    const { data, config } = this.opts;
    if (this.showingResult) {
      const rec = recommend(data, this.opts.rules, config, this.answers);
      const el = renderResult({
        rec,
        data,
        config,
        steps: this.steps.filter((s) => s.summary !== undefined),
        advisor: this.opts.advisor,
        onEdit: (i) => this.go(i),
        onRestart: () => this.restart(),
        onExplore: (goal) => {
          this.answers.goal = goal as Answers['goal'];
          delete this.answers.ea_education;
          this.render(true);
        },
        aiSlot: this.opts.ai ? (r) => this.opts.ai!.resultSlot(r, this.answers) : undefined,
      });
      this.main.replaceChildren(el);
      this.live.textContent = rec.noMatch ? da.result.no_match_title : da.result.title;
    } else {
      const step = this.steps[this.index];
      const total = this.steps.length;
      const progressText = fill(da.nav.step_of, { n: this.index + 1, total });
      const heading = h('h2', { class: 'step-heading', tabindex: -1 }, step.title);
      const stepEl = h('form', { class: 'step', novalidate: true, 'aria-labelledby': undefined },
        step.render(this.ctx()));
      const isLast = this.index === total - 1;
      const nav = h('div', { class: 'nav' },
        this.index > 0
          ? h('button', { type: 'button', class: 'btn btn--secondary', onclick: () => this.go(this.index - 1) }, da.nav.back)
          : null,
        h('button', { type: 'submit', class: 'btn btn--primary' }, isLast ? da.nav.see_result : da.nav.next),
        this.index > 0 && !isLast
          ? h('button', { type: 'button', class: 'btn btn--link', onclick: () => this.go(this.index + 1) }, da.nav.skip)
          : null,
        this.visitedResult && !isLast
          ? h('button', { type: 'button', class: 'btn btn--link', onclick: () => {
              const s = this.steps[this.index];
              if (!s.validate || !s.validate(this.ctx(), stepEl)) this.finish();
            } }, da.nav.see_result)
          : null,
      );
      stepEl.appendChild(nav);
      stepEl.addEventListener('submit', (e) => {
        e.preventDefault();
        this.next(stepEl);
      });
      const first = this.index === 0;
      const progress = h('div', { class: 'progress' },
        h('p', { class: 'progress__text' }, progressText),
        h('div', { class: 'progress__bar', 'aria-hidden': 'true' },
          ...this.steps.map((_, i) => h('span', { class: i < this.index ? 'done' : i === this.index ? 'now' : undefined }))));
      const contact = h('a', { class: 'topbar__contact', href: data.institution.counselling.page, target: '_blank', rel: 'noopener' },
        icon('chat'), da.app.contact, h('span', { class: 'sr-only' }, ' (åbner i nyt vindue)'));
      const top = first
        ? h('div', { class: 'dark' },
            h('div', { class: 'topbar' }, h('span'), contact),
            h('header', { class: 'hero' },
              h('div', { class: 'hero__inner' },
                h('div', { class: 'hero__head' },
                  h('p', { class: 'hero__title' }, da.app.hero_title),
                  h('p', { class: 'hero__text' }, da.app.hero_text),
                  h('ul', { class: 'promises' },
                    ...da.app.promises.map((t, i) => h('li', {}, icon(['clock', 'user', 'lock'][i]), t)))),
                progress)))
        : h('div', { class: 'dark' },
            h('div', { class: 'topbar' }, h('div', { class: 'topbar__brand' }, h('p', { class: 'topbar__name' }, da.app.title)), contact),
            progress);
      const kicker = (da.steps.kicker as Record<string, string>)[step.id];
      this.main.replaceChildren();
      append(this.main, [
        top,
        h('div', { class: 'wrap' },
          heading,
          kicker ? h('p', { class: 'kicker' }, kicker) : null,
          stepEl,
          h('details', { class: 'glossary' },
            h('summary', {}, da.glossary.title),
            h('dl', {}, ...da.glossary.items.flatMap(([t, d]) => [h('dt', {}, t), h('dd', {}, d)]))),
          h('p', { class: 'disclaimer' }, da.app.disclaimer)),
      ]);
      this.live.textContent = `${progressText}: ${step.title}`;
    }
    if (focus) {
      this.main.querySelector<HTMLElement>('.step-heading')?.focus();
      this.root.scrollIntoView?.({ block: 'start', behavior: 'auto' });
    }
    this.opts.onResize?.();
  }
}
