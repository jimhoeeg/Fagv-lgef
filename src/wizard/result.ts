/* Resultatskærm (afsnit 6). */
import type { CourseInfo, MatchingConfig, ProgramResult, Recommendation, SubjectLine, VucvData } from '../engine/types';
import { icon } from './icons';
import { arrowLink, extLink, fill, h } from './dom';
import type { Step } from './steps';
import * as da from '../i18n/da.json';

const R = da.result;
const SU = da.engine.su_label as Record<string, string>;

export interface ResultCtx {
  rec: Recommendation;
  data: VucvData;
  config: MatchingConfig;
  steps: Step[];
  advisor: boolean;
  onEdit: (stepIndex: number) => void;
  onRestart: () => void;
  onExplore: (goal: string) => void;
  aiSlot?: (rec: Recommendation) => HTMLElement | null;
}

function badge(text: string, cls: string) {
  return h('span', { class: `badge ${cls}` }, text);
}

function reasonList(p: ProgramResult) {
  return h('ul', { class: 'reasons' },
    ...p.reasons.map((r) =>
      h('li', { class: r.ok ? 'ok' : 'warn' },
        h('span', { class: 'icon', 'aria-hidden': 'true' }, r.ok ? '✔' : '⚠'),
        h('span', { class: 'sr-only' }, r.ok ? 'Fordel: ' : 'Obs: '),
        r.text,
      ),
    ),
  );
}

function courseItem(c: CourseInfo, data: VucvData) {
  const cols = data.kursusdage_kolonner ?? [];
  const where = c.hold_sted?.length ? ` · ${c.hold_sted.join(', ')}` : '';
  const hasMore = !!(c.hold_start || c.timer?.length || c.kursusdage?.length);
  return h('li', { class: 'course' },
    h('p', { class: 'course__title' }, h('strong', {}, c.titel), h('br', {}), h('span', { class: 'sub' }, `${c.former.join(', ')}${where}`)),
    c.kun?.length ? h('p', { class: 'note' }, c.kun.join(' ')) : null,
    c.su_note ? h('p', { class: 'note note--warn' }, '⚠ ', c.su_note) : null,
    hasMore
      ? h('details', { class: 'more more--small' }, h('summary', {}, `${R.more_about} ${c.titel}`),
          h('dl', { class: 'facts' },
            c.hold_start ? [h('dt', {}, R.start), h('dd', {}, c.hold_start)] : null,
            c.timer?.length ? [h('dt', {}, R.hours), h('dd', {}, c.timer[0] === c.timer[1] ? String(c.timer[0]) : c.timer.join('–'))] : null),
          c.kursusdage?.length
            ? [h('p', { class: 'sub' }, h('strong', {}, R.kursusdage)),
               h('ul', { class: 'plain' }, ...c.kursusdage.map((row) =>
                 h('li', {}, `${row[0]}: ${row[3]} – ${row[2]}` + (cols.length ? ` (fre ${row[4]}, lør ${row[5]}, søn ${row[6]})` : ''))))]
            : null)
      : null,
    h('p', { class: 'course__links' }, extLink(c.url, `${R.read_more}: ${c.titel}`), ' · ', extLink(c.tilmeld, `${R.signup}: ${c.titel}`)),
  );
}

function statusText(l: SubjectLine) {
  return l.status === 'allerede_daekket' ? R.status_daekket : l.status === 'mangler' ? R.status_mangler : R.status_ukendt;
}

function subjectPlan(p: ProgramResult, data: VucvData, open: boolean) {
  const plan = p.subjectPlan;
  if (!plan) return null;
  return h('details', { class: 'more block', open },
    h('summary', {}, R.subjects),
    h('p', { class: 'sub' }, plan.title),
    plan.lines.length
      ? h('ul', { class: 'subject-lines' },
          ...plan.lines.map((l) =>
            h('li', {},
              h('p', {}, h('strong', {}, l.label), ' – ', statusText(l), l.note ? ` – ${l.note}` : ''),
              l.no_chain ? h('p', { class: 'note' }, R.no_chain) : null,
              l.courses.length ? h('ul', { class: 'courses' }, ...l.courses.map((c) => courseItem(c, data))) : null,
            ),
          ))
      : null,
    plan.curriculum ? h('ul', { class: 'plain' }, ...plan.curriculum.map((c) => h('li', {}, c))) : null,
    plan.electives?.length
      ? h('details', { class: 'more' }, h('summary', {}, R.electives),
          h('ul', { class: 'courses' }, ...plan.electives.flatMap((e) => e.courses.map((c) => courseItem(c, data)))))
      : null,
    plan.elective_combinations?.length
      ? h('details', { class: 'more' }, h('summary', {}, R.combinations),
          h('ul', { class: 'plain' }, ...plan.elective_combinations.map((c) => h('li', {}, c))))
      : null,
    plan.university_extra ? h('p', { class: 'note' }, h('strong', {}, `${R.university}: `), plan.university_extra) : null,
    ...plan.notes.map((n) => h('p', { class: 'note' }, n)),
    h('p', { class: 'note' }, R.check_ug),
  );
}

function advisorBlock(p: ProgramResult) {
  return h('details', { class: 'advisor' },
    h('summary', {}, `${R.advisor_title}: ${p.id}`),
    h('p', {}, `${R.advisor_score}: ${p.score} · status: ${p.status}`),
    h('pre', {}, JSON.stringify(p.breakdown, null, 1)),
    h('p', {}, R.advisor_rules),
    h('ul', { class: 'plain' }, ...p.rules.map((r) => h('li', {}, h('code', {}, r.id), ` (${r.effect}${r.points ? ` ${r.points}` : ''}) `, extLink(r.source, R.advisor_sources)))),
    h('p', {}, 'Begrundelser: ', p.reasons.map((r) => r.id).join(', ')),
    !p.verified ? h('p', { class: 'note note--warn' }, R.advisor_unverified) : null,
  );
}

const PROFESSIONS = ['paedagog', 'sygeplejerske', 'socialraadgiver', 'bioanalytiker', 'radiograf', 'ergoterapeut', 'laerer', 'politi', 'faengselsbetjent'];
const GOAL_NAME = da.answers.goal_name as Record<string, string>;

function programSummary(ctx: ResultCtx, id: string): string | undefined {
  return ctx.data.programs.find((x) => x.id === id)?.summary ?? undefined;
}

function card(p: ProgramResult, ctx: ResultCtx, compact = false, index = 0) {
  const headingId = `card-${p.id}`;
  const badges = h('p', { class: 'badges' },
    badge(R.label[p.label], `badge--${p.label}`),
    badge(R.status[p.status], `badge--${p.status}`));
  const reasons = reasonList(p);
  if (compact) {
    const art = h('article', { class: 'card card--compact', 'aria-labelledby': headingId },
      badges, h('h4', { id: headingId }, p.name), reasons,
      h('p', { class: 'cta' }, arrowLink(p.cta.url, p.cta.label, p.name)));
    if (ctx.advisor) art.appendChild(advisorBlock(p));
    return art;
  }
  const summary = programSummary(ctx, p.id);
  const article = h('article', { class: 'card', 'aria-labelledby': headingId },
    h('header', { class: 'card__head blue' },
      h('p', { class: 'card__rank sub' }, index === 0 ? R.best_match : R.other_match),
      badges,
      h('h3', { id: headingId }, p.name),
      summary ? h('p', { class: 'card__summary' }, summary) : null,
      h('p', { class: 'card__cta' },
        arrowLink(p.cta.url, p.cta.label, p.name),
        p.links[0] ? arrowLink(p.links[0].url, R.read_cta, p.name) : null),
    ),
  );
  const body = h('div', { class: 'card__body' },
    h('h4', {}, R.why_fits),
    reasons,
    h('dl', { class: 'keyfacts' },
      h('div', { class: 'keyfact' }, h('dt', {}, R.su, ' ', badge(R.guiding, 'badge--guiding')),
        h('dd', {}, h('span', { class: 'keyfact__big' }, SU[p.su.status] ?? p.su.status), p.su.text)),
      h('div', { class: 'keyfact' }, h('dt', {}, R.price, ' ', badge(R.guiding, 'badge--guiding')),
        h('dd', {}, ...p.price.map((x) => h('span', { class: 'line' }, x))))),
  );
  article.appendChild(body);
  const caveats = [...p.caveats, ...p.infos];
  if (caveats.length) {
    body.appendChild(h('section', { class: 'block' }, h('h4', {}, R.caveats),
      h('ul', { class: 'reasons' }, ...caveats.map((c) =>
        h('li', { class: c.effect === 'condition' ? 'warn' : 'info' },
          h('span', { class: 'icon', 'aria-hidden': 'true' }, c.effect === 'condition' ? '⚠' : 'ℹ'), c.msg)))));
  }
  const sp = subjectPlan(p, ctx.data, index === 0);
  if (sp) body.appendChild(sp);
  if (p.how.length) {
    body.appendChild(h('details', { class: 'more' }, h('summary', {}, R.how),
      h('dl', { class: 'facts' }, ...p.how.flatMap((x) => [h('dt', {}, x.label), h('dd', {}, x.value)]))));
  }
  if (p.external) {
    body.appendChild(h('details', { class: 'more' },
      h('summary', {}, p.external.verified ? R.external_title : R.external_unverified),
      h('p', {}, h('strong', {}, p.external.name), ': ', p.external.text),
      h('p', { class: 'sub' }, ...p.external.sources.slice(0, 2).flatMap((s, i) => [i ? ' · ' : '', extLink(s, s.replace(/^https?:\/\/(www\.)?/, ''))]))));
  }
  if (p.links.length > 1) {
    body.appendChild(h('details', { class: 'more' }, h('summary', {}, R.links),
      h('ul', { class: 'plain' }, ...p.links.map((l) => h('li', {}, extLink(l.url, l.label))))));
  }
  body.appendChild(h('details', { class: 'more' }, h('summary', {}, R.contacts),
    h('dl', { class: 'facts' }, ...p.contacts.flatMap((c) => [h('dt', {}, c.label), h('dd', {}, c.value)]))));
  if (ctx.advisor) body.appendChild(advisorBlock(p));
  return article;
}

function heroTitle(rec: Recommendation): string {
  const goal = rec.profile.goal;
  if (rec.noMatch) return R.no_match_title;
  if (goal && PROFESSIONS.includes(goal)) return fill(R.hero_profession, { goal: GOAL_NAME[goal].toLowerCase() });
  return (goal && (R.hero_goal as Record<string, string>)[goal]) || R.title;
}

function route(rec: Recommendation) {
  const p = rec.main[0];
  if (!p) return null;
  const goal = rec.profile.goal;
  const end = goal && goal !== 'ved_ikke' && !['et_fag', 'forbedre_basis', 'hf_eksamen', 'faa_9_10_klasse'].includes(goal)
    ? GOAL_NAME[goal] : R.route_goal_open;
  const item = (label: string, value: string) =>
    h('li', {}, h('span', { class: 'route__label' }, label), h('span', { class: 'route__value' }, value));
  return h('div', {},
    h('h3', { class: 'sr-only' }, R.route_title),
    h('ol', { class: 'route' },
      item(R.route_now, R.route_now_value),
      item(R.route_program, p.name),
      item(R.route_goal, end)));
}

const SUPPORT_SPS = ['psykisk_saarbar', 'doev_hoerehaemmet', 'andet_sps'];

function nextSteps(ctx: ResultCtx) {
  const { rec, data } = ctx;
  const c = data.institution.counselling;
  const support = rec.profile.support ?? [];
  const items: HTMLElement[] = [];
  const step = (title: string, text: string, link?: [string, string]) =>
    items.push(h('li', {}, h('p', {}, h('strong', {}, title)), h('p', { class: 'sub' }, text), link ? arrowLink(link[0], link[1]) : null));
  step(R.next_talk, R.next_talk_text, [c.booking, R.next_talk_link]);
  if (support.includes('ordblind') || support.includes('ordblind_tror')) {
    step(R.next_dyslexia, fill(R.next_dyslexia_text, { email: c.dyslexia.email, phone: c.dyslexia.phone, hours: c.dyslexia.phone_hours }));
  }
  if (support.some((s) => SUPPORT_SPS.includes(s))) step(R.next_sps, R.next_sps_text, [c.sps.page, R.next_sps_link]);
  const top = rec.main[0];
  if (top && (top.su.status === 'ja' || top.su.status === 'maaske')) {
    step(R.next_su, fill(R.next_su_text, { phone: c.su_counselling.phone, hours: c.su_counselling.phone_hours }),
      [c.su_counselling.self_help, R.next_su_link]);
  }
  if (c.tour?.page) step(R.next_tour, R.next_tour_text, [c.tour.page, R.next_tour_link]);
  if (top && top.status !== 'blocked' && top.status !== 'not_offered' && top.cta.url !== c.booking) {
    step(fill(R.next_signup, { program: top.name }), R.next_signup_text, [top.cta.url, top.cta.label]);
  }
  return h('section', { class: 'section', 'aria-labelledby': 'next-h' },
    h('h3', { id: 'next-h' }, R.next_title),
    h('p', { class: 'section__lead' }, R.next_lead),
    h('ol', { class: 'steps-list' }, ...items));
}

function counsel(ctx: ResultCtx) {
  const { rec, data } = ctx;
  const c = data.institution.counselling;
  const sc = c.study_counselling;
  const support = (rec.profile.support ?? []).filter((s) => s !== 'ingen' && s !== 'vil_ikke_sige');
  const why = rec.noMatch || rec.profile.goal === 'ved_ikke' || rec.main.some((p) => p.status === 'conditional') || support.length > 0;
  return h('section', { class: 'counsel dark', 'aria-labelledby': 'counsel-h' },
    h('h3', { id: 'counsel-h' }, R.counsel_title),
    h('p', {}, R.counsel_text),
    why ? h('p', { class: 'counsel__why' }, R.counsel_why) : null,
    h('dl', { class: 'counsel__grid' },
      h('div', {}, h('dt', {}, R.counsel_phone), h('dd', {}, sc.phone, h('span', { class: 'sub' }, sc.phone_hours))),
      h('div', {}, h('dt', {}, R.counsel_dropin), h('dd', {}, h('span', { class: 'sub' }, sc.drop_in))),
      h('div', {}, h('dt', {}, R.counsel_mail), h('dd', {}, sc.email, h('span', { class: 'sub' }, sc.email_sla)))),
    h('a', { class: 'btn btn--yellow', href: c.booking, target: '_blank', rel: 'noopener' },
      R.counsel_book, h('span', { class: 'sr-only' }, ' (åbner i nyt vindue)'), icon('arrow')));
}

function explore(ctx: ResultCtx) {
  const { rec, config } = ctx;
  const map = config.interest_to_goals ?? {};
  const goals: string[] = [];
  for (const i of rec.profile.interests ?? []) {
    const list = map[i];
    if (Array.isArray(list)) for (const g of list) if (g !== rec.profile.goal && !goals.includes(g)) goals.push(g);
  }
  if (!goals.length) return null;
  return h('section', { class: 'section explore-section', 'aria-labelledby': 'explore-h' },
    h('h3', { id: 'explore-h' }, R.explore_title),
    h('p', { class: 'section__lead' }, R.explore_lead),
    h('ul', { class: 'explore' }, ...goals.slice(0, 6).map((g) =>
      h('li', {}, h('button', { type: 'button', class: 'btn', onclick: () => ctx.onExplore(g) },
        icon(g), fill(R.explore_btn, { goal: GOAL_NAME[g] ?? g }))))));
}

export function resultText(rec: Recommendation, steps: Step[]): string {
  const lines: string[] = [da.app.title, '', `${R.summary_title}:`];
  for (const s of steps) {
    const v = s.summary(rec.profile);
    if (v) lines.push(`- ${s.title}: ${v}`);
  }
  lines.push('', R.title + ':');
  for (const p of rec.main) {
    lines.push('', `${p.name} – ${R.label[p.label]} (${R.status[p.status]})`);
    for (const r of p.reasons) lines.push(`  ${r.ok ? '✔' : '⚠'} ${r.text}`);
    if (p.subjectPlan?.lines.length)
      lines.push(`  ${R.subjects} ${p.subjectPlan.lines.map((l) => `${l.label}: ${l.courses.map((c) => c.titel).join(' + ') || statusText(l)}`).join('; ')}`);
    lines.push(`  ${R.price}: ${p.price.join(' ')}`, `  ${R.su}: ${SU[p.su.status]} – ${p.su.text}`);
    for (const c of p.caveats) lines.push(`  ⚠ ${c.msg}`);
    lines.push(`  ${p.cta.label}: ${p.cta.url}`);
  }
  lines.push('', da.app.disclaimer, fill(da.app.data_updated, { date: rec.retrieved }));
  return lines.join('\n');
}

export function renderResult(ctx: ResultCtx): HTMLElement {
  const { rec } = ctx;
  const root = h('div', { class: 'result' });
  const n = rec.main.length;
  root.appendChild(h('div', { class: 'result-hero dark' },
    h('div', { class: 'result-hero__inner' },
      h('div', { class: 'result-hero__head' },
        h('h2', { tabindex: -1, class: 'step-heading' }, heroTitle(rec)),
        h('p', { class: 'result-hero__text' },
          rec.noMatch ? R.no_match_text : n === 1 ? R.hero_text_one : fill(R.hero_text_many, { n }))),
      rec.noMatch ? null : route(rec))));

  const wrap = h('div', { class: 'wrap wrap--wide' });
  root.appendChild(wrap);
  if (rec.stale) wrap.appendChild(h('p', { class: 'alert', role: 'note' }, fill(da.app.stale_warning, { days: rec.ageDays })));

  if (ctx.aiSlot) {
    const ai = ctx.aiSlot(rec);
    if (ai) wrap.appendChild(ai);
  }

  // Er man i tvivl om målet, er idéerne det vigtigste – vis dem først
  const ex = explore(ctx);
  const unsure = rec.profile.goal === 'ved_ikke';
  if (ex && unsure) wrap.appendChild(ex);

  if (rec.noMatch) {
    wrap.appendChild(h('section', { class: 'section' },
      h('ul', { class: 'steps-list' }, ...['hf-enkeltfag', 'ikv', 'avu', 'fvu'].map((id) => {
        const prog = ctx.data.programs.find((x) => x.id === id)!;
        const url = prog.url ?? prog.urls?.page ?? prog.urls?.overview;
        return h('li', {}, h('p', {}, h('strong', {}, prog.name)), prog.summary ? h('p', { class: 'sub' }, prog.summary) : null,
          url ? arrowLink(url, R.read_cta, prog.name) : null);
      }))));
  } else {
    wrap.appendChild(h('div', { class: 'cards' }, ...rec.main.map((p, i) => card(p, ctx, false, i))));
  }

  wrap.appendChild(nextSteps(ctx));
  wrap.appendChild(counsel(ctx));
  if (ex && !unsure) wrap.appendChild(ex);

  if (rec.alternatives.length) {
    wrap.appendChild(h('section', { class: 'section alternatives', 'aria-labelledby': 'alt-h' },
      h('h3', { id: 'alt-h' }, R.alternatives),
      h('div', { class: 'cards cards--compact' }, ...rec.alternatives.map((p) => card(p, ctx, true)))));
  }

  if (rec.supplements.length) {
    wrap.appendChild(h('section', { class: 'section supplements', 'aria-labelledby': 'sup-h' },
      h('h3', { id: 'sup-h' }, R.supplements),
      h('ul', { class: 'steps-list steps-list--plain' }, ...rec.supplements.map((s) => {
        const prog = ctx.data.programs.find((p) => p.id === s.id)!;
        const url = prog.url ?? prog.urls?.page;
        const extra = s.infos.map((i) => i.msg).join(' ');
        return h('li', {}, h('p', {}, h('strong', {}, s.name)), h('p', { class: 'sub' }, extra || prog.summary || ''),
          url ? arrowLink(url, R.read_cta, s.name) : null);
      })),
    ));
  }

  if (rec.whyNot.length) {
    wrap.appendChild(h('details', { class: 'section-details section', open: rec.noMatch },
      h('summary', {}, h('h3', { class: 'inline' }, R.why_not)),
      h('ul', { class: 'plain why-not' }, ...rec.whyNot.map((w) => {
        const prog = ctx.data.programs.find((p) => p.id === w.id)!;
        const msg = w.blocks[0]?.msg ?? prog.status ?? '';
        const url = prog.url ?? prog.urls?.page;
        return h('li', {}, h('strong', {}, w.name), ` – ${R.status[w.status]}. `, msg, ' ', url ? extLink(url, R.read_cta) : null);
      })),
    ));
  }

  // Opsummering med "Ret svar"
  const summary = h('section', { class: 'section summary', 'aria-labelledby': 'sum-h' }, h('h3', { id: 'sum-h' }, R.answers_title));
  const dl = h('dl', { class: 'summary__list' });
  ctx.steps.forEach((s, i) => {
    const v = s.summary(rec.profile);
    dl.append(
      h('dt', {}, s.title),
      h('dd', {}, v ?? '–', ' ',
        h('button', { type: 'button', class: 'btn btn--link no-print', onclick: () => ctx.onEdit(i) },
          R.edit, h('span', { class: 'sr-only' }, `: ${s.title}`))),
    );
  });
  summary.appendChild(dl);
  wrap.appendChild(summary);

  // Handlinger
  const status = h('p', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  wrap.appendChild(h('div', { class: 'actions no-print' },
    h('button', { type: 'button', class: 'btn btn--secondary', onclick: () => window.print() }, R.print),
    h('button', { type: 'button', class: 'btn btn--secondary', onclick: async () => {
      try {
        await navigator.clipboard.writeText(resultText(rec, ctx.steps));
        status.textContent = R.copied;
      } catch {
        status.textContent = R.copy_failed;
      }
    } }, R.copy),
    h('button', { type: 'button', class: 'btn btn--secondary', onclick: ctx.onRestart }, da.nav.restart),
    status,
  ));

  if (ctx.advisor) {
    wrap.appendChild(h('details', { class: 'advisor' }, h('summary', {}, R.advisor_gaps),
      h('ul', { class: 'plain' }, ...ctx.data.gaps_and_unverified.map((g) => h('li', {}, g)))));
  }

  wrap.appendChild(h('footer', { class: 'disclaimer' },
    h('p', {}, da.app.disclaimer),
    h('p', {}, fill(da.app.data_updated, { date: rec.retrieved }))));
  return root;
}
