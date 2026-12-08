import { describe, expect, it } from 'vitest';
import { buildProfile, evaluate, statusFrom, type Condition, type Profile } from '../../src/engine';
import { config, rules } from '../helpers/load';

/**
 * Generisk test af hver regel i data/matching-rules.json:
 * vi bygger en profil, der gør reglens betingelse sand (positiv), og en der gør den falsk (negativ).
 */
type Assign = Record<string, unknown>;
const OTHER = '__andet__';

function satisfy(c: Condition, want: boolean): Assign[] {
  // Returnerer mulige tildelinger (første der kan flettes uden konflikt bruges)
  if ('all' in c) {
    if (want) return [merge(c.all.map((x) => satisfy(x, true)))].filter(Boolean) as Assign[];
    return c.all.flatMap((x) => satisfy(x, false));
  }
  if ('any' in c) {
    if (want) return c.any.flatMap((x) => satisfy(x, true));
    return [merge(c.any.map((x) => satisfy(x, false)))].filter(Boolean) as Assign[];
  }
  if ('not' in c) return satisfy(c.not, !want);
  const f = c.field;
  switch (c.op) {
    case 'eq':
      return [{ [f]: want ? c.value : OTHER }];
    case 'in':
      return [{ [f]: want ? (c.value as unknown[])[0] : OTHER }];
    case 'has':
      return [{ [f]: want ? [c.value] : [] }];
    case 'isTrue':
      return [{ [f]: want }];
    case 'isFalse':
      return [{ [f]: !want }];
    case 'unknown':
      return [{ [f]: want ? undefined : 'kendt' }];
    case 'gte':
      return [{ [f]: want ? c.value : -1 }];
  }
}

function merge(options: Assign[][]): Assign | null {
  // Vælg én tildeling fra hver liste uden konflikt (simpel backtracking)
  const go = (i: number, acc: Assign): Assign | null => {
    if (i === options.length) return acc;
    for (const o of options[i]) {
      const conflict = Object.keys(o).some(
        (k) => k in acc && JSON.stringify(acc[k]) !== JSON.stringify(o[k]) && !(Array.isArray(acc[k]) && Array.isArray(o[k])),
      );
      if (conflict) continue;
      const next: Assign = { ...acc };
      for (const [k, v] of Object.entries(o)) {
        next[k] = Array.isArray(v) && Array.isArray(next[k]) ? [...(next[k] as unknown[]), ...v] : v;
      }
      const r = go(i + 1, next);
      if (r) return r;
    }
    return null;
  };
  return go(0, {});
}

const base: Profile = buildProfile({}, config);
const isAlways = (c: Condition) => 'all' in c && c.all.length === 0;

describe('Regler i matching-rules.json', () => {
  it('har unikke id’er og gyldige effekter', () => {
    const ids = rules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of rules) {
      expect(['block', 'condition', 'info', 'penalty', 'boost']).toContain(r.effect);
      if (r.effect === 'penalty' || r.effect === 'boost') expect(r.points).toBeGreaterThan(0);
    }
  });

  for (const rule of rules) {
    describe(rule.id, () => {
      it('positiv: reglen fyrer når betingelsen er opfyldt', () => {
        const opts = satisfy(rule.when, true);
        expect(opts.length).toBeGreaterThan(0);
        const p = { ...base, ...opts[0] } as Profile;
        expect(evaluate(rule.when, p)).toBe(true);
      });
      if (isAlways(rule.when)) {
        it('gælder altid (ingen negativ mulig)', () => {
          expect(evaluate(rule.when, base)).toBe(true);
        });
      } else {
        it('negativ: reglen fyrer ikke når betingelsen ikke er opfyldt', () => {
          const opts = satisfy(rule.when, false);
          expect(opts.length).toBeGreaterThan(0);
          const p = { ...base, ...opts[0] } as Profile;
          expect(evaluate(rule.when, p)).toBe(false);
        });
      }
    });
  }
});

describe('Regelmotor', () => {
  it('operatorer virker', () => {
    const p = buildProfile({ education: ['eud'], age_band: '25_plus', subjects_passed: { dansk: 'B' } }, config);
    expect(evaluate({ field: 'education', op: 'has', value: 'eud' }, p)).toBe(true);
    expect(evaluate({ field: 'age_band', op: 'in', value: ['18_24', '25_plus'] }, p)).toBe(true);
    expect(evaluate({ field: 'has_eud', op: 'isTrue' }, p)).toBe(true);
    expect(evaluate({ field: 'goal', op: 'unknown' }, p)).toBe(true);
    expect(evaluate({ field: 'subjects_passed.dansk', op: 'gte', value: 'C' }, p)).toBe(true);
    expect(evaluate({ not: { field: 'age_band', op: 'eq', value: '25_plus' } }, p)).toBe(false);
    expect(evaluate({ any: [] }, p)).toBe(false);
    expect(evaluate({ all: [] }, p)).toBe(true);
  });

  it('afviser ukendte operatorer i stedet for at gætte', () => {
    expect(() => evaluate({ field: 'x', op: 'foo' as never }, base)).toThrow(/Ukendt operator/);
  });

  it('status: not_offered > blocked > conditional > eligible', () => {
    const block = { id: 'b', effect: 'block' as const, msg: '', source: '' };
    const cond = { id: 'c', effect: 'condition' as const, msg: '', source: '' };
    expect(statusFrom([block], false)).toBe('not_offered');
    expect(statusFrom([block, cond], true)).toBe('blocked');
    expect(statusFrom([cond], true)).toBe('conditional');
    expect(statusFrom([], true)).toBe('eligible');
  });
});

describe('Afledte felter (afsnit 4)', () => {
  it('avu_age_ok', () => {
    expect(buildProfile({ age_band: '25_plus' }, config).avu_age_ok).toBe(true);
    expect(buildProfile({ age_band: '18_24' }, config).avu_age_ok).toBe(false);
    expect(buildProfile({ age_band: '18_24', employed20: true }, config).avu_age_ok).toBe(true);
    expect(buildProfile({ age_band: '18_24', education: ['eud', 'mangler_9_10'] }, config).avu_age_ok).toBe(true);
    expect(buildProfile({ age_band: 'under18', employed20: true }, config).avu_age_ok).toBe(false);
  });
  it('needs_9_10 og ordblind_flag', () => {
    expect(buildProfile({ education: ['mangler_9_10'] }, config).needs_9_10).toBe(true);
    expect(buildProfile({ subjects_passed: { matematik: 'ingen' } }, config).needs_9_10).toBe(true);
    expect(buildProfile({ subjects_passed: { matematik: 'G' } }, config).needs_9_10).toBe(false);
    expect(buildProfile({ support: ['ordblind_tror'] }, config).ordblind_flag).toBe(true);
  });
  it('su_hours_guess', () => {
    expect(buildProfile({ hours_per_week: 'lt10' }, config).su_hours_guess).toBe('sandsynligvis_ikke');
    expect(buildProfile({ hours_per_week: '20_30' }, config).su_hours_guess).toBe('maaske');
    expect(buildProfile({ hours_per_week: '30_plus' }, config).su_hours_guess).toBe('ja');
  });
});
