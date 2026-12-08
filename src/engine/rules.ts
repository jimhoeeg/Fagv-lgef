/*
 * Lille regelmotor uden eval. Regler er data (data/matching-rules.json).
 * Operatorer: eq, in, has, isTrue, isFalse, unknown, gte. Kombinatorer: all, any, not.
 */
import type { Condition, FiredRule, Profile, Rule, Status } from './types';
import { levelRank } from './levels';

function getField(profile: Profile, field: string): unknown {
  // Understøt punktum-notation, fx "subjects_passed.dansk"
  return field.split('.').reduce<unknown>((obj, key) => {
    if (obj && typeof obj === 'object') return (obj as Record<string, unknown>)[key];
    return undefined;
  }, profile);
}

function isUnknown(v: unknown): boolean {
  return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
}

export function evaluate(cond: Condition, profile: Profile): boolean {
  if ('all' in cond) return cond.all.every((c) => evaluate(c, profile));
  if ('any' in cond) return cond.any.some((c) => evaluate(c, profile));
  if ('not' in cond) return !evaluate(cond.not, profile);
  const v = getField(profile, cond.field);
  switch (cond.op) {
    case 'eq':
      return v === cond.value;
    case 'in':
      return Array.isArray(cond.value) && cond.value.includes(v as never);
    case 'has':
      return Array.isArray(v) && v.includes(cond.value as never);
    case 'isTrue':
      return v === true;
    case 'isFalse':
      return v === false;
    case 'unknown':
      return isUnknown(v);
    case 'gte':
      if (typeof v === 'number' && typeof cond.value === 'number') return v >= cond.value;
      if (typeof v === 'string' && typeof cond.value === 'string') return levelRank(v) >= levelRank(cond.value);
      return false;
    default:
      throw new Error(`Ukendt operator i regel: ${(cond as { op: string }).op}`);
  }
}

/** Regler for et program. Regler med program "*" gælder alle kandidater (ikke supplerende tilbud). */
export function rulesFor(programId: string, rules: Rule[], isCandidate = true): Rule[] {
  return rules.filter((r) => r.program === programId || (isCandidate && r.program === '*'));
}

export function fireRules(programId: string, rules: Rule[], profile: Profile, isCandidate = true): FiredRule[] {
  return rulesFor(programId, rules, isCandidate)
    .filter((r) => evaluate(r.when, profile))
    .map((r) => ({ id: r.id, effect: r.effect, msg: r.msg_da, source: r.source, points: r.points }));
}

/** Lag 1: status ud fra fyrede regler og om programmet udbydes. */
export function statusFrom(fired: FiredRule[], offered: boolean | null | undefined): Status {
  if (offered === false) return 'not_offered';
  if (fired.some((r) => r.effect === 'block')) return 'blocked';
  if (fired.some((r) => r.effect === 'condition')) return 'conditional';
  return 'eligible';
}

export function pointsFrom(fired: FiredRule[]): { boost: number; penalty: number } {
  let boost = 0;
  let penalty = 0;
  for (const r of fired) {
    if (r.effect === 'boost') boost += r.points ?? 0;
    if (r.effect === 'penalty') penalty += r.points ?? 0;
  }
  return { boost, penalty };
}
