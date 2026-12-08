/*
 * Lag 2: pointscore (præference). Vægte ligger i data/matching-config.json.
 * Hvert kriterie giver 0..1 som ganges med vægten. Boost/penalty-regler lægges til bagefter.
 */
import type { MatchingConfig, Profile, ProgramAttributes, VucvData } from './types';
import { normalizeWanted } from './subjects';

export type GoalFitKind = 'primary' | 'secondary' | 'generic' | 'none';

const HF_TYPE = new Set([
  'hf-enkeltfag',
  'fuld-hf-enkeltfag',
  'hf-professionsfagpakke',
  'hf-ordblinde-3aarig',
  'hfx-3aarig',
  'forkursus-eux-faengsel',
  'erhvervsakademi-pakker',
]);
const BASIC_TYPE = new Set(['avu', 'basispakken', 'fvu']);

export function attrs(config: MatchingConfig, id: string): ProgramAttributes | undefined {
  const a = config.program_attributes[id];
  return typeof a === 'object' ? a : undefined;
}

/** Ruter for brugerens mål: [programId, hint, primær?] */
export function goalRoutes(
  data: VucvData,
  config: MatchingConfig,
  profile: Profile,
): { program: string; hint: string | null; primary: boolean; source: string }[] {
  const out: { program: string; hint: string | null; primary: boolean; source: string }[] = [];
  const push = (routes: [string, string | null][], source: string, primaryFirst: boolean) => {
    routes.forEach(([program, hint], i) => out.push({ program, hint, primary: primaryFirst && i === 0, source }));
  };
  const goal = profile.goal;
  if (goal) {
    const name = config.goal_id_to_goal_map[goal];
    const entry = name ? data.goal_map.find((g) => g.goal === name) : undefined;
    if (entry) push(entry.routes, entry.goal, true);
    const extra = config.extra_goal_routes[goal];
    if (Array.isArray(extra)) push(extra, goal, true);
  }
  // Ønskede fag → HF-enkeltfag eller AVU som primær rute
  const wanted = normalizeWanted(data, profile.wanted_subjects ?? []);
  if (wanted.some((w) => !w.familie.endsWith('-avu'))) push([['hf-enkeltfag', null]], 'wanted_subjects', true);
  if (wanted.some((w) => w.familie.endsWith('-avu'))) push([['avu', null]], 'wanted_subjects', true);

  // Profilbaserede indgange (ordblind, psykisk sårbar, dansk som andetsprog)
  const pg = config.profile_goal_routes;
  const general: (string | null)[] = pg.general_goals ?? [];
  const isGeneral = general.includes(goal ?? null) || goal === undefined;
  const add = (flag: boolean, key: string) => {
    if (!flag) return;
    const entry = data.goal_map.find((g) => g.goal === pg[key]);
    if (entry) push(entry.routes, entry.goal, isGeneral);
  };
  add(profile.ordblind_flag, 'ordblind_flag');
  add(profile.psykisk_saarbar, 'psykisk_saarbar');
  add(
    profile.is_dansk_andetsprog &&
      (profile.needs_9_10 || ['faa_9_10_klasse', 'forbedre_basis', 'ved_ikke', 'eux_erhvervsuddannelse', undefined].includes(goal)),
    'dansk_andetsprog_basis',
  );
  return out;
}

export function goalFit(
  programId: string,
  data: VucvData,
  config: MatchingConfig,
  profile: Profile,
): { points: number; kind: GoalFitKind } {
  const gp = config.goal_fit_points;
  const routes = goalRoutes(data, config, profile).filter((r) => r.program === programId);
  if (routes.some((r) => r.primary)) return { points: gp.primary, kind: 'primary' };
  const generic =
    (!profile.goal || profile.goal === 'ved_ikke') && gp.unknown_goal_generic.programs.includes(programId);
  if (routes.length) {
    return generic && gp.unknown_goal_generic.points > gp.secondary
      ? { points: gp.unknown_goal_generic.points, kind: 'generic' }
      : { points: gp.secondary, kind: 'secondary' };
  }
  if ((!profile.goal || profile.goal === 'ved_ikke') && gp.unknown_goal_generic.programs.includes(programId)) {
    // Ved "ved ikke" giver de generelle programmer mindst `unknown_goal_generic.points`
    return { points: gp.unknown_goal_generic.points, kind: 'generic' };
  }
  return { points: 0, kind: 'none' };
}

function readiness(id: string, p: Profile): number {
  const known = (p.education?.length ?? 0) > 0 || Object.keys(p.subjects_passed ?? {}).length > 0;
  if (!known && !p.danish_background) return 0.5;
  if (p.danish_background === 'andetsprog_laverenivau') {
    if (id === 'fvu') return 1;
    if (id === 'basispakken') return 0.6;
    if (BASIC_TYPE.has(id)) return 0.5;
    return 0.1;
  }
  if (p.needs_9_10) {
    if (p.is_dansk_andetsprog && id === 'basispakken') return 1;
    if (id === 'avu') return p.is_dansk_andetsprog ? 0.6 : 1;
    if (BASIC_TYPE.has(id)) return 0.8;
    if (id === 'hf-ordblinde-3aarig' || id === 'obu') return 0.5;
    if (HF_TYPE.has(id)) return 0.2;
    return 0.5;
  }
  if (HF_TYPE.has(id)) return 0.8;
  if (BASIC_TYPE.has(id)) return 0.3;
  return 0.5;
}

function formFit(a: ProgramAttributes | undefined, p: Profile): number {
  if (!a || (!a.elearning && !a.hold)) return 0.5;
  let v: number;
  switch (p.form_pref) {
    case 'online':
      v = a.elearning ? 1 : 0.2;
      if (a.elearning && (p.self_study === 1 || p.computer_ok === 'nej')) v -= 0.5;
      break;
    case 'hold_dag':
      v = a.hold ? 1 : 0.2;
      break;
    case 'blanding':
      v = a.hold && a.elearning ? 1 : 0.6;
      break;
    default:
      v = 0.7;
  }
  return Math.max(0, v);
}

function locationFit(a: ProgramAttributes | undefined, p: Profile): number {
  if (!a) return 0.5;
  switch (p.location) {
    case 'kun_online':
      return a.elearning ? 1 : 0;
    case 'albertslund':
    case 'roedovre':
      if (a.locations.includes(p.location)) return 1;
      return a.elearning ? 0.6 : 0.3;
    case 'begge':
      return a.locations.length || a.elearning ? 1 : 0.5;
    default:
      return 0.8;
  }
}

function tempoTimeFit(a: ProgramAttributes | undefined, p: Profile): number {
  if (!a) return 0.5;
  let v: number;
  switch (p.tempo) {
    case 'hurtigt':
      v = { '1aar': 1, halvaar: 1, flex: 0.6, '3aar': 0.2 }[a.tempo];
      break;
    case 'eget_tempo':
      v = { flex: 1, '1aar': 0.4, halvaar: 0.5, '3aar': 0.5 }[a.tempo];
      break;
    default:
      v = 0.7;
  }
  if (a.load === 'hoej' && (p.hours_per_week === 'lt10' || p.hours_per_week === '10_20')) v -= 0.5;
  if (a.load === 'hoej' && p.hours_per_week === '20_30') v -= 0.2;
  return Math.max(0, Math.min(1, v));
}

function startFit(a: ProgramAttributes | undefined, p: Profile): number {
  if (!a || !a.start.length) return 0.5;
  switch (p.start_wish) {
    case 'hurtigst':
      if (a.start.includes('hurtigst')) return 1;
      if (a.start.includes('jan_2027')) return 0.6;
      return 0.2;
    case 'jan_2027':
      if (a.start.includes('jan_2027')) return 1;
      if (a.start.includes('hurtigst')) return 0.8;
      return 0.2;
    case 'aug_2027':
      if (a.start.includes('aug_2027')) return 1;
      if (a.start.includes('hurtigst')) return 0.8;
      return 0.4;
    default:
      return 0.8;
  }
}

function suFit(suStatus: string, p: Profile): number {
  if (p.su_important !== 'ja') return 0.8;
  return { ja: 1, maaske: 0.6, sandsynligvis_ikke: 0.2, nej: 0, ukendt: 0.4 }[suStatus] ?? 0.4;
}

function interestSupportFit(id: string, config: MatchingConfig, p: Profile): number {
  let v = 0.25;
  for (const i of p.interests ?? []) {
    if ((config.interest_to_programs[i] ?? []).includes(id)) v += 0.5;
  }
  if ((p.interests?.length ?? 0) > 0 && (id === 'hf-enkeltfag' || id === 'fuld-hf-enkeltfag')) v += 0.25;
  if (p.ordblind_flag && (id === 'obu' || id === 'hf-ordblinde-3aarig')) v = 1;
  if (p.psykisk_saarbar && (id === 'hfx-3aarig' || id === 'sps')) v = 1;
  return Math.min(1, v);
}

export interface ScoreResult {
  total: number;
  breakdown: Record<string, number>;
  goalKind: GoalFitKind;
}

export function scoreProgram(
  id: string,
  data: VucvData,
  config: MatchingConfig,
  profile: Profile,
  suStatus: string,
  boost: number,
  penalty: number,
): ScoreResult {
  const w = config.weights;
  const a = attrs(config, id);
  const g = goalFit(id, data, config, profile);
  const parts: Record<string, number> = {
    goal_fit: g.points,
    readiness: readiness(id, profile) * w.readiness,
    form_fit: formFit(a, profile) * w.form_fit,
    location_fit: locationFit(a, profile) * w.location_fit,
    tempo_time_fit: tempoTimeFit(a, profile) * w.tempo_time_fit,
    start_fit: startFit(a, profile) * w.start_fit,
    su_fit: suFit(suStatus, profile) * w.su_fit,
    interest_support_fit: interestSupportFit(id, config, profile) * w.interest_support_fit,
  };
  const rounded: Record<string, number> = {};
  for (const [k, v] of Object.entries(parts)) rounded[k] = Math.round(v * 10) / 10;
  rounded.boost = boost;
  rounded.penalty = -penalty;
  const raw = Object.values(parts).reduce((s, x) => s + x, 0) + boost - penalty;
  return { total: Math.max(0, Math.min(100, Math.round(raw))), breakdown: rounded, goalKind: g.kind };
}

export function labelFor(score: number, config: MatchingConfig) {
  const l = config.labels;
  if (score >= l.passer_rigtig_godt) return 'passer_rigtig_godt' as const;
  if (score >= l.passer_godt) return 'passer_godt' as const;
  if (score >= l.maaske) return 'maaske' as const;
  return 'lav' as const;
}

