/* Resultatskærm (afsnit 6). */
import type { CourseInfo, ProgramResult, Recommendation, SubjectLine, VucvData } from '../engine/types';
import { extLink, fill, h } from './dom';
import type { Step } from './steps';
import * as da from '../i18n/da.json';

const R = da.result;
const SU = da.engine.su_label as Record<string, string>;

export interface ResultCtx {
  rec: Recommendation;
  data: VucvData;
  steps: Step[];
  advisor: boolean;
  onEdit: (stepIndex: number) => void;
  onRestart: () => void;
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

function card(p: ProgramResult, ctx: ResultCtx, compact = false, first = false) {
  const headingId = `card-${p.id}`;
  const article = h('article', { class: `card${compact ? ' card--compact' : ''}`, 'aria-labelledby': headingId },
    h('header', { class: 'card__head' },
      h(compact ? 'h4' : 'h3', { id: headingId }, p.name),
      h('p', { class: 'badges' },
        badge(R.label[p.label], `badge--${p.label}`),
        badge(R.status[p.status], `badge--${p.status}`)),
    ),
    reasonList(p),
  );
  if (!compact) {
    if (p.how.length) {
      article.appendChild(h('details', { class: 'more' }, h('summary', {}, R.how),
        h('dl', { class: 'facts' }, ...p.how.flatMap((x) => [h('dt', {}, x.label), h('dd', {}, x.value)]))));
    }
    const sp = subjectPlan(p, ctx.data, first);
    if (sp) article.appendChild(sp);
    article.appendChild(h('section', { class: 'block' },
      h('h4', {}, R.price_su, ' ', badge(R.guiding, 'badge--guiding')),
      h('dl', { class: 'facts' },
        h('dt', {}, R.price), h('dd', {}, ...p.price.map((x) => h('span', { class: 'line' }, x))),
        h('dt', {}, R.su), h('dd', {}, h('strong', {}, SU[p.su.status] ?? p.su.status), ' – ', p.su.text)),
    ));
    const caveats = [...p.caveats, ...p.infos];
    if (caveats.length) {
      article.appendChild(h('section', { class: 'block' }, h('h4', {}, R.caveats),
        h('ul', { class: 'reasons' }, ...caveats.map((c) =>
          h('li', { class: c.effect === 'condition' ? 'warn' : 'info' },
            h('span', { class: 'icon', 'aria-hidden': 'true' }, c.effect === 'condition' ? '⚠' : 'ℹ'), c.msg)))));
    }
    if (p.external) {
      article.appendChild(h('section', { class: 'block block--external' },
        h('h4', {}, p.external.verified ? R.external_title : R.external_unverified),
        h('p', {}, h('strong', {}, p.external.name), ': ', p.external.text),
        h('p', { class: 'sub' }, ...p.external.sources.slice(0, 2).flatMap((s, i) => [i ? ' · ' : '', extLink(s, s.replace(/^https?:\/\/(www\.)?/, ''))]))));
    }
    if (p.links.length) {
      article.appendChild(h('section', { class: 'block' }, h('h4', {}, R.links),
        h('ul', { class: 'plain' }, ...p.links.map((l) => h('li', {}, extLink(l.url, l.label))))));
    }
    article.appendChild(h('details', { class: 'more' }, h('summary', {}, R.contacts),
      h('dl', { class: 'facts' }, ...p.contacts.flatMap((c) => [h('dt', {}, c.label), h('dd', {}, c.value)]))));
  }
  article.appendChild(h('p', { class: 'cta' }, extLink(p.cta.url, p.cta.label, 'btn btn--primary')));
  if (ctx.advisor) article.appendChild(advisorBlock(p));
  return article;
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
  root.appendChild(h('h2', { tabindex: -1, class: 'step-heading' }, rec.noMatch ? R.no_match_title : R.title));

  if (rec.stale) root.appendChild(h('p', { class: 'alert', role: 'note' }, fill(da.app.stale_warning, { days: rec.ageDays })));

  // Opsummering med "Ret svar"
  const summary = h('section', { class: 'summary', 'aria-labelledby': 'sum-h' }, h('h3', { id: 'sum-h' }, R.summary_title));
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
  root.appendChild(summary);

  if (ctx.aiSlot) {
    const ai = ctx.aiSlot(rec);
    if (ai) root.appendChild(ai);
  }

  if (rec.noMatch) {
    root.appendChild(h('div', { class: 'card' },
      h('p', {}, R.no_match_text),
      h('ul', { class: 'plain' }, ...['hf-enkeltfag', 'ikv', 'avu', 'fvu'].map((id) => {
        const prog = ctx.data.programs.find((x) => x.id === id)!;
        const url = prog.url ?? prog.urls?.page ?? prog.urls?.overview;
        return h('li', {}, url ? extLink(url, prog.name) : prog.name, prog.summary ? ` – ${prog.summary}` : '');
      })),
      h('p', { class: 'cta' }, extLink(ctx.data.institution.counselling.booking, da.engine.cta_book, 'btn btn--primary')),
    ));
  } else {
    root.appendChild(h('div', { class: 'cards' }, ...rec.main.map((p, i) => card(p, ctx, false, i === 0))));
  }

  if (rec.whyNot.length) {
    root.appendChild(h('details', { class: 'section-details', open: rec.noMatch },
      h('summary', {}, h('h3', { class: 'inline' }, R.why_not)),
      h('ul', { class: 'plain why-not' }, ...rec.whyNot.map((w) => {
        const prog = ctx.data.programs.find((p) => p.id === w.id)!;
        const msg = w.blocks[0]?.msg ?? prog.status ?? '';
        const url = prog.url ?? prog.urls?.page;
        return h('li', {}, h('strong', {}, w.name), ` – ${R.status[w.status]}. `, msg, ' ', url ? extLink(url, 'Læs mere') : null);
      })),
    ));
  }

  if (rec.alternatives.length) {
    root.appendChild(h('section', { class: 'alternatives', 'aria-labelledby': 'alt-h' },
      h('h3', { id: 'alt-h' }, R.alternatives),
      h('div', { class: 'cards cards--compact' }, ...rec.alternatives.map((p) => card(p, ctx, true)))));
  }

  if (rec.supplements.length) {
    root.appendChild(h('section', { class: 'supplements', 'aria-labelledby': 'sup-h' },
      h('h3', { id: 'sup-h' }, R.supplements),
      h('ul', { class: 'plain' }, ...rec.supplements.map((s) => {
        const prog = ctx.data.programs.find((p) => p.id === s.id)!;
        const url = prog.url ?? prog.urls?.page;
        const extra = s.infos.map((i) => i.msg).join(' ');
        return h('li', {}, h('strong', {}, s.name), ` – ${extra || prog.summary || ''} `, url ? extLink(url, 'Læs mere') : null);
      })),
    ));
  }

  // Handlinger
  const status = h('p', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  root.appendChild(h('div', { class: 'actions no-print' },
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
    root.appendChild(h('details', { class: 'advisor' }, h('summary', {}, R.advisor_gaps),
      h('ul', { class: 'plain' }, ...ctx.data.gaps_and_unverified.map((g) => h('li', {}, g)))));
  }

  root.appendChild(h('footer', { class: 'disclaimer' },
    h('p', {}, da.app.disclaimer),
    h('p', {}, fill(da.app.data_updated, { date: rec.retrieved }))));
  return root;
}
