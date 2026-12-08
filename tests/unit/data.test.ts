import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
// @ts-expect-error – .mjs uden typer
import { validateAll } from '../../scripts/validate-lib.mjs';
import { config, data, rules } from '../helpers/load';

const schema = JSON.parse(readFileSync(resolve(__dirname, '../../data/schema.json'), 'utf8'));
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const check = (over: Partial<{ data: unknown; rules: unknown; config: unknown }> = {}) =>
  validateAll({ schema, data, rules, config, ...over }) as { errors: string[]; warnings: string[] };

describe('Dataintegritet (afsnit 12, nr. 20)', () => {
  it('npm run validate består på de rigtige datafiler', () => {
    expect(check().errors).toEqual([]);
  });
  it('alle url-felter er syntaktisk gyldige', () => {
    const urls = [
      ...data.subjects.flatMap((s) => [s.url, s.tilmeld]),
      ...data.profession_packages.flatMap((p) => [p.url, p.signup_url]),
      ...rules.map((r) => r.source),
    ];
    for (const u of urls) expect(() => new URL(u), u).not.toThrow();
  });
  it('ingen duplikerede id’er og alle goal_map-programmer findes', () => {
    const ids = data.programs.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const sids = data.subjects.map((s) => s.id);
    expect(new Set(sids).size).toBe(sids.length);
    for (const g of data.goal_map) for (const [pid] of g.routes) expect(ids, g.goal).toContain(pid);
  });
  it('vægtene summerer til 100', () => {
    expect(Object.values(config.weights).reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('programmer med offered:false er i not_offered', () => {
    for (const p of data.programs.filter((x) => x.offered === false)) expect(config.program_roles.not_offered).toContain(p.id);
  });
});

describe('Danske fejlbeskeder', () => {
  it('manglende felt i et fag', () => {
    const d = clone(data);
    delete (d.subjects.find((s) => s.id === 'psykologi-c-b') as Partial<(typeof d.subjects)[0]>).url;
    expect(check({ data: d }).errors).toContain("vestegnen.json: Faget 'psykologi-c-b' mangler feltet 'url'");
  });
  it('mål der peger på et program, som ikke findes', () => {
    const d = clone(data);
    d.goal_map[0].routes.push(['findes-ikke', null]);
    expect(check({ data: d }).errors.join('\n')).toMatch(/Målet 'Pædagog' peger på programmet 'findes-ikke'/);
  });
  it('adresse uden for vucv.dk', () => {
    const d = clone(data);
    d.subjects[0].url = 'https://example.com/fag';
    expect(check({ data: d }).errors.join('\n')).toMatch(/ikke starter med https:\/\/vucv\.dk\//);
  });
  it('ugyldig regel-effekt og vægte der ikke summerer til 100', () => {
    const r = clone(rules);
    r[0].effect = 'forbyd' as never;
    expect(check({ rules: r }).errors.join('\n')).toMatch(/Reglen 'BLOCK-GYM-hf-professionsfagpakke'.*ugyldig værdi/);
    const c = clone(config);
    c.weights.goal_fit = 40;
    expect(check({ config: c }).errors.join('\n')).toMatch(/summerer til 105/);
  });
  it('dublet-id', () => {
    const d = clone(data);
    d.subjects.push(clone(d.subjects[0]));
    expect(check({ data: d }).errors.join('\n')).toMatch(/findes to gange/);
  });
});
