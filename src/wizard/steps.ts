/* Spørgeflowet (afsnit 3): ét tema pr. skærm. */
import type { Answers, Level, MatchingConfig, VucvData, WantedSubject } from '../engine/types';
import { append, h, fill } from './dom';
import { choiceGroup, optionsFrom, selectField, showError, type Option } from './fields';
import * as da from '../i18n/da.json';

const A = da.answers;
const S = da.steps;

export interface StepCtx {
  answers: Answers;
  set: <K extends keyof Answers>(key: K, value: Answers[K]) => void;
  data: VucvData;
  config: MatchingConfig;
  aiEnabled: boolean;
}

export interface Step {
  id: string;
  title: string;
  render: (ctx: StepCtx) => HTMLElement;
  /** Returnerer fejlbesked (og fokuserer feltet) eller null. */
  validate?: (ctx: StepCtx, root: HTMLElement) => string | null;
  summary: (a: Answers) => string | null;
  enabled?: (ctx: StepCtx) => boolean;
}

/** Hjælper: et område der kan gentegnes, når et styrende svar ændres. */
function slot(build: () => (HTMLElement | null)[]): { el: HTMLDivElement; refresh: () => void } {
  const el = h('div', { class: 'slot' });
  const refresh = () => el.replaceChildren(...(build().filter(Boolean) as HTMLElement[]));
  refresh();
  return { el, refresh };
}

const label = (map: Record<string, string>, v: string | undefined) => (v ? map[v] : undefined);
const yesNo = (v: boolean | undefined) => (v === undefined ? undefined : v ? 'ja' : 'nej');

/* ---------- Trin 1: Mål ---------- */

function wantedPicker(ctx: StepCtx): HTMLElement {
  const families = ['dansk', 'engelsk', 'matematik', 'samfundsfag', 'psykologi', 'biologi', 'kemi', 'fysik', 'historie',
    'religion', 'geografi', 'tysk', 'spansk', 'fransk', 'italiensk', 'arabisk', 'tyrkisk', 'filosofi', 'idraet', 'musik',
    'billedkunst', 'mediefag', 'afsaetning', 'erhvervsoekonomi', 'dansk-som-andetsprog', 'naturvidenskab']
    .filter((f) => ctx.data.subjects.some((s) => s.familie === f || s.familie === `${f}-avu`));
  const famOptions: Option[] = families.map((f) => ({
    value: f,
    label: ctx.config.subject_family_names[f] ?? ctx.config.subject_family_names[`${f}-avu`]?.replace(' (AVU)', '') ?? f,
  }));
  const levelOptions = optionsFrom(A.wanted_levels);
  const rows = h('div', { class: 'wanted-rows' });
  const fs = h('fieldset', { class: 'group', 'data-name': 'wanted_subjects' },
    h('legend', { class: 'sr-only' }, S.goal.wanted_legend),
    h('p', { class: 'help' }, S.goal.wanted_help),
    rows);
  const list: Partial<WantedSubject>[] = ctx.answers.wanted_subjects?.length ? [...ctx.answers.wanted_subjects] : [{}];
  const commit = () =>
    ctx.set('wanted_subjects', list.filter((w) => w.familie && w.niveau) as WantedSubject[]);
  const draw = () => {
    rows.replaceChildren();
    append(rows, [
      ...list.map((w, i) =>
        h('div', { class: 'wanted-row', 'data-row': i },
          selectField({ label: `${S.goal.wanted_subject} ${i + 1}`, options: famOptions, value: w.familie,
            placeholder: S.goal.wanted_none, onChange: (v) => { list[i].familie = v; commit(); } }),
          selectField({ label: `${S.goal.wanted_level} ${i + 1}`, options: levelOptions, value: w.niveau,
            placeholder: '–', onChange: (v) => { list[i].niveau = v as Level; commit(); } }),
          list.length > 1
            ? h('button', { type: 'button', class: 'btn btn--link', onclick: () => { list.splice(i, 1); commit(); draw(); } },
                S.goal.wanted_remove, h('span', { class: 'sr-only' }, ` ${S.goal.wanted_subject} ${i + 1}`))
            : null),
      ),
      list.length < 4
        ? h('button', { type: 'button', class: 'btn btn--secondary', onclick: () => {
            list.push({}); draw();
            rows.querySelector<HTMLSelectElement>(`[data-row="${list.length - 1}"] select`)?.focus();
          } }, S.goal.wanted_add)
        : null,
    ]);
  };
  draw();
  return h('details', { class: 'more', open: (ctx.answers.wanted_subjects?.length ?? 0) > 0 },
    h('summary', {}, S.goal.wanted_legend), fs);
}

const GOAL_SECTIONS = [
  ['paedagog', 'sygeplejerske', 'socialraadgiver', 'bioanalytiker', 'radiograf', 'ergoterapeut', 'laerer', 'politi', 'faengselsbetjent'],
  ['universitet', 'erhvervsakademi', 'eux_erhvervsuddannelse'],
  ['hf_eksamen', 'faa_9_10_klasse', 'et_fag', 'forbedre_basis'],
  ['ved_ikke'],
];

const goalStep: Step = {
  id: 'goal',
  title: S.goal.title,
  render(ctx) {
    const extra = slot(() => [
      ctx.answers.goal === 'ved_ikke'
        ? choiceGroup({ name: 'interests', legend: S.goal.interests_legend, help: S.goal.interests_help,
            options: optionsFrom(A.interests), multiple: true, value: ctx.answers.interests, columns: true,
            onChange: (v) => ctx.set('interests', v as string[]) })
        : null,
      ctx.answers.goal === 'erhvervsakademi'
        ? selectField({
            label: S.goal.ea_label,
            options: ctx.config.ea_educations.list.map(([n]) => ({ value: n, label: n })),
            value: ctx.answers.ea_education,
            placeholder: S.goal.ea_unknown,
            onChange: (v) => ctx.set('ea_education', v),
          })
        : null,
    ]);
    return h('div', {},
      choiceGroup({
        name: 'goal', legend: S.goal.title, hideLegend: true, help: S.goal.help, options: optionsFrom(A.goal), value: ctx.answers.goal,
        icons: true,
        sections: GOAL_SECTIONS.map((values, i) => ({ title: S.goal.sections[i], values, tiles: i === 0 })),
        subs: { ved_ikke: S.goal.ved_ikke_sub },
        feature: ['ved_ikke'],
        onChange: (v) => { ctx.set('goal', v as Answers['goal']); if (v !== 'erhvervsakademi') ctx.set('ea_education', undefined); extra.refresh(); },
      }),
      extra.el,
      wantedPicker(ctx),
      h('p', { class: 'help' }, S.goal.footnote),
    );
  },
  validate(ctx, root) {
    const fs = root.querySelector<HTMLFieldSetElement>('fieldset[data-name="goal"]')!;
    if (!ctx.answers.goal) {
      showError(fs, S.goal.error);
      fs.querySelector('input')?.focus();
      return S.goal.error;
    }
    showError(fs, null);
    const incomplete = root.querySelectorAll('.wanted-row');
    for (const row of incomplete) {
      const [fam, lvl] = row.querySelectorAll('select');
      if (fam.value && !lvl.value) {
        lvl.setAttribute('aria-invalid', 'true');
        const errId = `${lvl.id}-err`;
        if (!row.querySelector(`#${errId}`)) {
          lvl.parentElement!.appendChild(h('p', { class: 'error', id: errId }, S.goal.wanted_error));
          lvl.setAttribute('aria-describedby', errId);
        }
        lvl.focus();
        return S.goal.wanted_error;
      }
    }
    return null;
  },
  summary(a) {
    const parts = [label(A.goal, a.goal)];
    if (a.ea_education) parts.push(a.ea_education);
    if (a.wanted_subjects?.length) parts.push(a.wanted_subjects.map((w) => `${w.familie} ${w.niveau}`).join(', '));
    return parts.filter(Boolean).join(' · ') || null;
  },
};

/* ---------- Trin 2: Uddannelse ---------- */

const educationStep: Step = {
  id: 'education',
  title: S.education.title,
  render(ctx) {
    const passed = ctx.answers.subjects_passed ?? {};
    const passedLevels = optionsFrom(A.passed_levels);
    const table = h('div', { class: 'passed-grid' },
      ...ctx.config.passed_subject_keys.map((k) =>
        selectField({
          label: ctx.config.subject_family_names[k] ?? k,
          options: passedLevels,
          value: passed[k],
          placeholder: '–',
          onChange: (v) => {
            const next = { ...(ctx.answers.subjects_passed ?? {}) };
            if (v) next[k] = v as Level; else delete next[k];
            ctx.set('subjects_passed', next);
          },
        }),
      ));
    return h('div', {},
      choiceGroup({ name: 'education', legend: S.education.edu_legend, options: optionsFrom(A.education),
        value: ctx.answers.education, multiple: true, onChange: (v) => ctx.set('education', v as string[]) }),
      choiceGroup({ name: 'danish_background', legend: S.education.danish_legend, options: optionsFrom(A.danish_background),
        value: ctx.answers.danish_background, onChange: (v) => ctx.set('danish_background', v as Answers['danish_background']) }),
      choiceGroup({ name: 'left_school_over_1yr', legend: S.education.left_school_legend, options: optionsFrom(A.left_school_over_1yr),
        value: ctx.answers.left_school_over_1yr, onChange: (v) => ctx.set('left_school_over_1yr', v as Answers['left_school_over_1yr']) }),
      h('details', { class: 'more', open: Object.keys(passed).length > 0 },
        h('summary', {}, S.education.passed_legend),
        h('p', { class: 'help' }, S.education.passed_help),
        table),
    );
  },
  summary(a) {
    const parts = (a.education ?? []).map((e) => label(A.education, e));
    if (a.danish_background) parts.push(label(A.danish_background, a.danish_background));
    return parts.filter(Boolean).join(' · ') || null;
  },
};

/* ---------- Trin 3: Alder og situation ---------- */

const ageStep: Step = {
  id: 'age',
  title: S.age.title,
  render(ctx) {
    const extra = slot(() => {
      const out: HTMLElement[] = [];
      if (ctx.answers.age_band === '18_24') {
        const keys = ['employed20', 'self_supporting', 'on_maternity_leave', 'in_youth_education'] as const;
        out.push(choiceGroup({
          name: 'age_extra', legend: S.age.extra_legend, options: optionsFrom(A.age_extra), multiple: true,
          value: keys.filter((k) => ctx.answers[k] === true),
          onChange: (v) => { const vals = v as string[]; keys.forEach((k) => ctx.set(k, vals.includes(k))); },
        }));
      }
      if (ctx.answers.danish_background?.startsWith('andetsprog')) {
        out.push(choiceGroup({ name: 'residence_permit', legend: S.age.residence_legend, options: optionsFrom(A.yes_no_private),
          value: ctx.answers.residence_permit, onChange: (v) => ctx.set('residence_permit', v as Answers['residence_permit']) }));
      }
      return out;
    });
    return h('div', {},
      choiceGroup({ name: 'age_band', legend: S.age.age_legend, options: optionsFrom(A.age_band), value: ctx.answers.age_band,
        onChange: (v) => {
          ctx.set('age_band', v as Answers['age_band']);
          if (v !== '18_24') (['employed20', 'self_supporting', 'on_maternity_leave', 'in_youth_education'] as const).forEach((k) => ctx.set(k, undefined));
          if (v !== '25_plus') ctx.set('pensioner_60plus', undefined);
          extra.refresh();
        } }),
      extra.el,
    );
  },
  summary(a) {
    return label(A.age_band, a.age_band) ?? null;
  },
};

/* ---------- Trin 4: Tid og livssituation ---------- */

const timeStep: Step = {
  id: 'time',
  title: S.time.title,
  render(ctx) {
    const a = ctx.answers;
    return h('div', {},
      choiceGroup({ name: 'hours_per_week', legend: S.time.hours_legend, options: optionsFrom(A.hours_per_week), value: a.hours_per_week,
        onChange: (v) => ctx.set('hours_per_week', v as Answers['hours_per_week']) }),
      choiceGroup({ name: 'work', legend: S.time.work_legend, options: optionsFrom(A.work), value: a.work,
        onChange: (v) => ctx.set('work', v as Answers['work']) }),
      choiceGroup({ name: 'child_under7_at_home', legend: S.time.child_legend, options: optionsFrom(A.yes_no_private), value: a.child_under7_at_home,
        onChange: (v) => ctx.set('child_under7_at_home', v as Answers['child_under7_at_home']) }),
      choiceGroup({ name: 'tempo', legend: S.time.tempo_legend, options: optionsFrom(A.tempo), value: a.tempo,
        onChange: (v) => ctx.set('tempo', v as Answers['tempo']) }),
      choiceGroup({ name: 'su_important', legend: S.time.su_legend, options: optionsFrom(A.yes_no_unknown), value: a.su_important,
        onChange: (v) => ctx.set('su_important', v as Answers['su_important']) }),
      choiceGroup({ name: 'start_wish', legend: S.time.start_legend, options: optionsFrom(A.start_wish), value: a.start_wish,
        onChange: (v) => ctx.set('start_wish', v as Answers['start_wish']) }),
      a.age_band === '25_plus'
        ? choiceGroup({ name: 'pensioner_60plus', legend: S.time.pension_legend, options: optionsFrom(A.yes_no),
            value: yesNo(a.pensioner_60plus), onChange: (v) => ctx.set('pensioner_60plus', v === 'ja') })
        : null,
    );
  },
  summary(a) {
    return [label(A.hours_per_week, a.hours_per_week), label(A.tempo, a.tempo), label(A.start_wish, a.start_wish)]
      .filter(Boolean).join(' · ') || null;
  },
};

/* ---------- Trin 5: Hvordan vil du lære? ---------- */

const formStep: Step = {
  id: 'form',
  title: S.form.title,
  render(ctx) {
    const extra = slot(() =>
      ctx.answers.form_pref === 'online' || ctx.answers.form_pref === 'blanding'
        ? [
            h('p', { class: 'fact' }, S.form.fact),
            choiceGroup({ name: 'self_study', legend: S.form.self_study_legend, options: optionsFrom(A.self_study),
              value: ctx.answers.self_study ? String(ctx.answers.self_study) : undefined,
              onChange: (v) => ctx.set('self_study', Number(v) as Answers['self_study']) }),
            choiceGroup({ name: 'computer_ok', legend: S.form.computer_legend, options: optionsFrom(A.computer_ok),
              value: ctx.answers.computer_ok, onChange: (v) => ctx.set('computer_ok', v as Answers['computer_ok']) }),
          ]
        : [],
    );
    return h('div', {},
      choiceGroup({ name: 'form_pref', legend: S.form.form_legend, options: optionsFrom(A.form_pref), value: ctx.answers.form_pref,
        onChange: (v) => { ctx.set('form_pref', v as Answers['form_pref']); extra.refresh(); } }),
      extra.el,
    );
  },
  summary(a) {
    return label(A.form_pref, a.form_pref) ?? null;
  },
};

/* ---------- Trin 6: Hvor? ---------- */

const locationStep: Step = {
  id: 'location',
  title: S.location.title,
  render(ctx) {
    return h('div', {},
      choiceGroup({ name: 'location', legend: S.location.legend, options: optionsFrom(A.location), value: ctx.answers.location,
        help: fill(S.location.info, { list: ctx.data.institution.catchment_municipalities.join(', ') }),
        onChange: (v) => ctx.set('location', v as Answers['location']) }),
    );
  },
  summary(a) {
    return label(A.location, a.location) ?? null;
  },
};

/* ---------- Trin 7: Interesser og støtte ---------- */

const interestsStep: Step = {
  id: 'interests',
  title: S.interests.title,
  render(ctx) {
    return h('div', {},
      choiceGroup({ name: 'interests', legend: S.interests.interests_legend, options: optionsFrom(A.interests), multiple: true,
        value: ctx.answers.interests, columns: true, onChange: (v) => ctx.set('interests', v as string[]) }),
      choiceGroup({ name: 'support', legend: S.interests.support_legend, help: S.interests.support_help,
        options: optionsFrom(A.support), multiple: true, value: ctx.answers.support,
        onChange: (v) => ctx.set('support', v as string[]) }),
    );
  },
  // Følsomme svar vises ikke i opsummeringen/kopieret tekst
  summary(a) {
    return (a.interests ?? []).map((i) => label(A.interests, i)).filter(Boolean).join(' · ') || null;
  },
};

export const STEPS: Step[] = [goalStep, educationStep, ageStep, timeStep, formStep, locationStep, interestsStep];
