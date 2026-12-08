/*
 * Samler de tre lag: regler (status) → pointscore → fagplan, og vælger 1–3 hovedforslag.
 */
import type {
  Answers,
  MatchingConfig,
  ProgramResult,
  Recommendation,
  Rule,
  VucvData,
} from './types';
import { buildProfile } from './profile';
import { fireRules, pointsFrom, statusFrom } from './rules';
import { attrs, goalFit, goalRoutes, labelFor, scoreProgram } from './score';
import { subjectPlanFor } from './subjects';
import {
  assessSu,
  buildReasons,
  contactsFor,
  externalInfo,
  howLines,
  priceLines,
  programLinks,
  signupUrl,
} from './explain';
import * as da from '../i18n/da.json';

const T = da.engine;
const DAY = 24 * 60 * 60 * 1000;

export interface RecommendOptions {
  today?: Date;
}

export function dataAgeDays(retrieved: string, today: Date): number {
  const r = new Date(`${retrieved}T00:00:00`);
  return Math.floor((today.getTime() - r.getTime()) / DAY);
}

export function recommend(
  data: VucvData,
  rules: Rule[],
  config: MatchingConfig,
  answers: Answers,
  opts: RecommendOptions = {},
): Recommendation {
  const today = opts.today ?? new Date();
  const profile = buildProfile(answers, config);
  const roles = config.program_roles;
  const ids = [
    ...roles.candidates,
    ...roles.supplements_always_shown_as_info,
    ...roles.supplements_when_relevant,
    ...roles.not_offered,
  ];
  const ext = externalInfo(data, config, profile);
  const routesForGoal = new Set(goalRoutes(data, config, profile).map((r) => r.program));
  const goalFitOf = (id: string) => goalFit(id, data, config, profile).points;

  const all: ProgramResult[] = [];
  for (const id of ids) {
    const program = data.programs.find((p) => p.id === id);
    if (!program) continue;
    const fired = fireRules(id, rules, profile, roles.candidates.includes(id));
    const status = statusFrom(fired, program.offered);
    const su = assessSu(program, profile, config);
    const { boost, penalty } = pointsFrom(fired);
    const sc = scoreProgram(id, data, config, profile, su.status, boost, penalty);
    const plan = status === 'eligible' || status === 'conditional' ? subjectPlanFor(id, data, config, profile, today) : undefined;
    const pkg = plan?.package_id ? data.profession_packages.find((p) => p.id === plan.package_id) : undefined;
    const caveats = fired.filter((r) => r.effect === 'condition');
    const infos = fired.filter((r) => r.effect === 'info');
    const blocks = fired.filter((r) => r.effect === 'block');
    const signup = pkg?.signup_url ?? signupUrl(program);
    const easySignup = status === 'eligible' && !!signup && id !== 'erhvervsakademi-pakker';
    const c = data.institution.counselling;
    const links = programLinks(program);
    if (pkg) links.unshift({ label: `${T.link_package} ${pkg.title}`, url: pkg.url });
    all.push({
      id,
      name: program.name,
      status,
      score: status === 'blocked' || status === 'not_offered' ? 0 : sc.total,
      label: labelFor(sc.total, config),
      breakdown: sc.breakdown,
      goal_fit: sc.breakdown.goal_fit,
      rules: fired,
      reasons: buildReasons(program, profile, config, sc.goalKind, fired, su),
      caveats,
      infos,
      blocks,
      how: howLines(program),
      price: priceLines(program, data, profile, pkg?.fee_dkk),
      su,
      subjectPlan: plan,
      external:
        ext && ['hf-professionsfagpakke', 'fuld-hf-enkeltfag', 'hf-enkeltfag', 'erhvervsakademi-pakker'].includes(id)
          ? ext
          : undefined,
      links,
      cta: easySignup
        ? { kind: 'tilmeld', label: T.cta_signup, url: signup! }
        : { kind: 'book', label: T.cta_book, url: c.booking },
      contacts: contactsFor(id, data, profile),
      summary: program.summary,
      verified: program.verified === true,
    });
  }

  const priceOf = (id: string) => attrs(config, id)?.price_order ?? Number.MAX_SAFE_INTEGER;
  const sorter = (a: ProgramResult, b: ProgramResult) =>
    b.score - a.score ||
    b.goal_fit - a.goal_fit ||
    a.caveats.length - b.caveats.length ||
    priceOf(a.id) - priceOf(b.id) ||
    a.name.localeCompare(b.name, 'da');

  const candidates = all
    .filter((r) => roles.candidates.includes(r.id) && !roles.never_recommend.includes(r.id))
    .filter((r) => r.status === 'eligible' || r.status === 'conditional')
    .sort(sorter);
  // Hovedforslag: kun forløb der passer til målet/profilen (goal_fit eller boost) og mindst "måske"
  const relevant = (r: ProgramResult) => r.goal_fit > 0 || r.breakdown.boost > 0;
  const main = candidates
    .filter((r) => relevant(r) && r.score >= config.labels.maaske)
    .slice(0, config.max_main_results);
  const alternatives = candidates
    .filter((r) => !main.includes(r) && r.score >= config.labels.maaske)
    .sort((a, b) => Number(relevant(b)) - Number(relevant(a)) || sorter(a, b))
    .slice(0, 2);

  // "Hvorfor ikke …?": blokerede/ikke-udbudte forløb, som hører til brugerens mål eller profil
  const whyNot = all.filter(
    (r) =>
      (r.status === 'blocked' || r.status === 'not_offered') &&
      (routesForGoal.has(r.id) || goalFitOf(r.id) > 0),
  );

  const supplements = all.filter((r) => {
    if (roles.supplements_always_shown_as_info.includes(r.id)) return true;
    if (roles.supplements_when_relevant.includes(r.id)) return r.infos.length > 0 || routesForGoal.has(r.id);
    return false;
  });

  const ageDays = dataAgeDays(data.meta.retrieved, today);
  return {
    main,
    alternatives,
    whyNot,
    supplements,
    all,
    noMatch: main.length === 0,
    profile,
    stale: ageDays > config.staleness_warning_days,
    ageDays,
    retrieved: data.meta.retrieved,
  };
}
