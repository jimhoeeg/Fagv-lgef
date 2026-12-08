/*
 * Forklaringer: begrundelser (✔/⚠), SU-vurdering, pris, "sådan foregår det", links, CTA og kontakter.
 * Alle fakta hentes fra data. Mangler data, siger vi det.
 */
import type {
  ExternalInfo,
  FiredRule,
  MatchingConfig,
  Profile,
  Program,
  Reason,
  SuAssessment,
  VucvData,
} from './types';
import { attrs, type GoalFitKind } from './score';
import * as da from '../i18n/da.json';

const T = da.engine;

const HF_TYPE = new Set([
  'hf-enkeltfag',
  'fuld-hf-enkeltfag',
  'hf-professionsfagpakke',
  'hf-ordblinde-3aarig',
  'hfx-3aarig',
  'forkursus-eux-faengsel',
  'erhvervsakademi-pakker',
]);

export function fill(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

/** SU i grove træk – altid vejledende. */
export function assessSu(program: Program, profile: Profile, config: MatchingConfig): SuAssessment {
  const id = program.id;
  const threshold =
    profile.child_under7_at_home === 'ja'
      ? Number(config.su_hours_guess.child_under7_threshold_hours)
      : Number(config.su_hours_guess.standard_threshold_hours);
  if (!program.su) return { status: 'ukendt', text: T.su_unknown };
  if (program.su.eligible === false) {
    return { status: 'nej', text: fill(T.su_no_program, { cond: program.su.conditions ?? '' }) };
  }
  if (profile.age_band === 'under18') return { status: 'nej', text: T.su_under18 };
  if (profile.has_gymnasial_exam && HF_TYPE.has(id)) return { status: 'nej', text: T.su_no_gym };
  if (
    ['avu', 'basispakken', 'fvu'].includes(id) &&
    profile.age_band === '18_24' &&
    (profile.employed20 === true || profile.self_supporting === true)
  ) {
    return { status: 'nej', text: T.su_no_exception };
  }
  const a = attrs(config, id);
  const fulltime = a?.load === 'hoej' && !(profile.form_pref === 'online' && a.elearning);
  const guess = profile.su_hours_guess;
  const base = fill(T.su_threshold, { hours: threshold });
  if (fulltime) {
    return { status: 'ja', text: `${T.su_fulltime} ${base}` };
  }
  if (!guess) return { status: 'ukendt', text: `${T.su_depends} ${base}` };
  if (guess === 'ja') return { status: 'ja', text: `${T.su_hours_ok} ${base}` };
  if (guess === 'maaske') return { status: 'maaske', text: `${T.su_hours_maybe} ${base}` };
  return { status: 'sandsynligvis_ikke', text: `${T.su_hours_low} ${base}` };
}

/** Pris i grove træk ud fra programmets prisfelter. */
export function priceLines(program: Program, data: VucvData, profile: Profile, pkgFee?: number | null): string[] {
  const out: string[] = [];
  const p = (program.price ?? {}) as Record<string, unknown>;
  if (typeof pkgFee === 'number') out.push(fill(T.price_package, { fee: pkgFee.toLocaleString('da-DK') }));
  if (typeof p.per_subject_dkk === 'string') {
    // Brug skolens generelle prisoplysning, når fagsiden ikke siger hvilke fag der koster hvad
    const v = /1\.400/.test(p.per_subject_dkk) ? data.economy.hf_per_subject.standard : p.per_subject_dkk;
    out.push(fill(T.price_per_subject, { v }));
  }
  if (typeof p.per_level_dkk === 'number') out.push(fill(T.price_per_level, { v: p.per_level_dkk }));
  if (typeof p.total_dkk === 'number') out.push(p.total_dkk === 0 ? T.price_free : fill(T.price_total, { v: p.total_dkk }));
  if (typeof p.tuition_dkk === 'number' && p.tuition_dkk === 0) out.push(T.price_free);
  if (typeof p.tuition === 'string') out.push(p.tuition);
  if (typeof p.hf_per_subject_dkk === 'string') out.push(fill(T.price_per_subject, { v: `${p.hf_per_subject_dkk} kr.` }));
  if (!out.length && typeof p.note === 'string') {
    // Står beløbet ikke på siden, siger vi det tydeligt – og viser skolens egen tekst bagefter
    if (/IKKE angivet/i.test(p.note)) out.push(T.price_unknown);
    out.push(p.note);
  }
  if (typeof p.computer_deposit_dkk === 'number') out.push(fill(T.price_deposit, { v: p.computer_deposit_dkk }));
  if (!out.length) out.push(T.price_unknown);
  if (profile.has_higher_ed && !['fvu', 'obu', 'ikv', 'selvstuderende'].includes(program.id)) {
    out.push(data.economy.higher_education_holders.rule);
  }
  return out;
}

function startText(program: Program): string | undefined {
  const s = program.start;
  if (!s) return undefined;
  if (typeof s === 'string') return s;
  return [s.next, s.hold, s.elearning, s.next_2027, s.pattern].filter(Boolean).join(' · ') || undefined;
}

export function howLines(program: Program): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  if (program.duration) out.push({ label: T.how_duration, value: program.duration });
  if (program.forms?.length) out.push({ label: T.how_forms, value: program.forms.join(' · ') });
  if (program.locations?.length) out.push({ label: T.how_where, value: program.locations.join(' · ') });
  if (typeof program.schedule === 'string') out.push({ label: T.how_schedule, value: program.schedule });
  const st = startText(program);
  if (st) out.push({ label: T.how_start, value: st });
  return out;
}

export function buildReasons(
  program: Program,
  profile: Profile,
  config: MatchingConfig,
  goalKind: GoalFitKind,
  fired: FiredRule[],
  su: SuAssessment,
): Reason[] {
  const reasons: Reason[] = [];
  const a = attrs(config, program.id);
  const goalLabel = profile.goal
    ? ((da.answers.goal_short as Record<string, string>)[profile.goal] ??
      (da.answers.goal as Record<string, string>)[profile.goal]?.toLowerCase())
    : undefined;
  if (goalKind === 'primary' || goalKind === 'secondary') {
    reasons.push({
      id: `goal_fit:${goalKind}`,
      ok: true,
      text: goalLabel && profile.goal !== 'ved_ikke' ? fill(T.r_goal, { goal: goalLabel }) : T.r_goal_profile,
    });
  } else if (goalKind === 'generic') {
    reasons.push({ id: 'goal_fit:generic', ok: true, text: T.r_goal_generic });
  }
  for (const b of fired.filter((r) => r.effect === 'boost')) reasons.push({ id: b.id, ok: true, text: b.msg });
  if (a && profile.form_pref && profile.form_pref !== 'ved_ikke') {
    if (profile.form_pref === 'online') {
      reasons.push(
        a.elearning
          ? { id: 'form_fit:online', ok: true, text: T.r_online_ok }
          : { id: 'form_fit:online', ok: false, text: T.r_online_no },
      );
    } else if (profile.form_pref === 'hold_dag') {
      reasons.push(
        a.hold
          ? { id: 'form_fit:hold', ok: true, text: T.r_hold_ok }
          : { id: 'form_fit:hold', ok: false, text: T.r_hold_no },
      );
    } else if (a.hold && a.elearning) {
      reasons.push({ id: 'form_fit:blanding', ok: true, text: T.r_mix_ok });
    }
  }
  if (a && profile.location && profile.location !== 'begge' && profile.location !== 'kun_online') {
    const where = da.answers.location[profile.location];
    reasons.push(
      a.locations.includes(profile.location)
        ? { id: 'location_fit', ok: true, text: fill(T.r_location_ok, { where }) }
        : { id: 'location_fit', ok: false, text: fill(T.r_location_no, { where }) },
    );
  }
  if (a && profile.tempo === 'hurtigt' && (a.tempo === '1aar' || a.tempo === 'halvaar')) {
    reasons.push({ id: 'tempo_time_fit', ok: true, text: T.r_fast_ok });
  }
  if (a && profile.tempo === 'eget_tempo' && a.tempo === 'flex') {
    reasons.push({ id: 'tempo_time_fit', ok: true, text: T.r_own_pace_ok });
  }
  if (profile.su_important === 'ja') {
    if (su.status === 'nej' || su.status === 'sandsynligvis_ikke') {
      reasons.push({ id: 'su_fit', ok: false, text: T.r_su_bad });
    } else if (su.status === 'ja') {
      reasons.push({ id: 'su_fit', ok: true, text: T.r_su_ok });
    }
  }
  for (const p of fired.filter((r) => r.effect === 'penalty')) reasons.push({ id: p.id, ok: false, text: p.msg });
  if (!reasons.length) reasons.push({ id: 'default', ok: true, text: T.r_default });
  // Sorter: ✔ først, så ⚠. Højst 4.
  return [...reasons.filter((r) => r.ok), ...reasons.filter((r) => !r.ok)].slice(0, 4);
}

export function externalInfo(data: VucvData, config: MatchingConfig, profile: Profile): ExternalInfo | undefined {
  if (!profile.goal) return undefined;
  const ext = data.external_requirements;
  const goalName = config.goal_id_to_goal_map[profile.goal];
  const entry = data.goal_map.find((g) => g.goal === goalName);
  if (entry?.ext) {
    const prog = (ext.programmes as any[]).find((p) => String(p.name).startsWith(entry.ext!));
    if (prog) {
      const text = [prog.other_access, prog.via_gymnasial_exam ? `${T.ext_via_gym} ${prog.via_gymnasial_exam}` : '']
        .filter(Boolean)
        .join(' ');
      return { name: prog.name, text, verified: true, sources: ext.source_urls };
    }
  }
  const nv: string[] = ext.not_verified ?? [];
  const keyword: Record<string, string> = {
    politi: 'Politi',
    socialraadgiver: 'Socialrådgiver',
    bioanalytiker: 'bioanalytiker',
    radiograf: 'radiograf',
    ergoterapeut: 'ergoterapeut',
    universitet: 'Universitet',
  };
  const kw = keyword[profile.goal];
  if (kw) {
    const line = nv.find((l) => l.includes(kw));
    if (line) return { name: goalName ?? kw, text: line, verified: false, sources: ['https://www.ug.dk/'] };
  }
  return undefined;
}

export function programLinks(program: Program): { label: string; url: string }[] {
  const links: { label: string; url: string }[] = [];
  const page = program.url ?? program.urls?.page ?? program.urls?.overview;
  if (page) links.push({ label: T.link_page, url: page });
  const el = (program as any).elearning_url ?? program.urls?.elearning;
  if (el) links.push({ label: T.link_elearning, url: el });
  return links;
}

export function signupUrl(program: Program): string | undefined {
  return (
    program.signup_url ??
    program.urls?.signup ??
    program.urls?.signup_hold ??
    program.urls?.application ??
    (typeof (program as any).signup === 'string' && /^https?:/.test((program as any).signup) ? (program as any).signup : undefined)
  );
}

export function contactsFor(programId: string, data: VucvData, profile: Profile): { label: string; value: string }[] {
  const c = data.institution.counselling;
  const out: { label: string; value: string }[] = [];
  const sc = c.study_counselling;
  out.push({
    label: T.c_study,
    value: `${T.phone} ${sc.phone} (${sc.phone_hours}) · ${T.dropin} ${sc.drop_in} · ${sc.email} (${sc.email_sla})`,
  });
  const a = profile.form_pref === 'online';
  if (a) out.push({ label: T.c_elearning, value: `${c.elearning.email}, ${T.phone} ${c.elearning.phone} (${c.elearning.phone_hours})` });
  if (programId === 'fvu' || programId === 'basispakken')
    out.push({ label: T.c_fvu, value: `${c.fvu.name}, ${c.fvu.email}, ${T.phone} ${c.fvu.phone} · ${c.fvu.screening_booking}` });
  if (profile.ordblind_flag || programId === 'obu' || programId === 'hf-ordblinde-3aarig')
    out.push({ label: T.c_dyslexia, value: `${c.dyslexia.email}, ${T.phone} ${c.dyslexia.phone} (${c.dyslexia.phone_hours})` });
  if (profile.su_important === 'ja')
    out.push({ label: T.c_su, value: `${c.su_counselling.email}, ${T.phone} ${c.su_counselling.phone} (${c.su_counselling.phone_hours})` });
  if ((profile.support ?? []).some((s) => ['ordblind', 'psykisk_saarbar', 'doev_hoerehaemmet', 'andet_sps'].includes(s)))
    out.push({ label: T.c_sps, value: `${c.sps.name}, ${c.sps.email}, ${T.phone} ${c.sps.phone}` });
  if (programId === 'hfx-3aarig') out.push({ label: T.c_hfx, value: `${c.hfx.albertslund} · ${c.hfx.roedovre}` });
  if (
    ['hf-professionsfagpakke', 'fuld-hf-enkeltfag', 'erhvervsakademi-pakker'].includes(programId) ||
    ['universitet', 'laerer', 'politi'].includes(profile.goal ?? '')
  )
    out.push({ label: T.c_studievalg, value: `${c.studievalg.name}, ${c.studievalg.email}, ${T.phone} ${c.studievalg.phone}` });
  return out;
}
