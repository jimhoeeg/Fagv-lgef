import { describe, expect, it } from 'vitest';
import { buildProfile, parsePackageSubjects, resolveChain, subjectPlanFor } from '../../src/engine';
import { config, data, TODAY } from '../helpers/load';

const ids = (fam: string, target: string, from = 'ingen') => resolveChain(data.subjects, fam, target, from)?.map((s) => s.id) ?? null;

describe('Fagkæde-resolver (lag 3)', () => {
  it('Dansk A fra start → ét kursus', () => expect(ids('dansk', 'A')).toEqual(['dansk-0-a']));
  it('Matematik B fra start → 0-C + C-B (der findes ikke Matematik 0-B)', () =>
    expect(ids('matematik', 'B')).toEqual(['matematik-0-c', 'matematik-c-b']));
  it('Biologi B med C bestået → C-B', () => expect(ids('biologi', 'B', 'C')).toEqual(['biologi-c-b']));
  it('Engelsk B fra start → 0-B', () => expect(ids('engelsk', 'B')).toEqual(['engelsk-0-b']));
  it('Samfundsfag B fra start → 0-B', () => expect(ids('samfundsfag', 'B')).toEqual(['samfundsfag-0-b']));
  it('Tysk A fra B → fortsættersprog B-A', () => expect(ids('tysk', 'A', 'B')).toEqual(['tysk-fortsaettersprog-b-a']));
  it('Matematik A fra start → tre kurser', () =>
    expect(ids('matematik', 'A')).toEqual(['matematik-0-c', 'matematik-c-b', 'matematik-b-a']));
  it('allerede dækket → tom kæde', () => expect(ids('dansk', 'C', 'A')).toEqual([]));
  it('ingen kæde → null', () => {
    expect(ids('italiensk', 'A')).toBeNull();
    expect(ids('findes-ikke', 'C')).toBeNull();
  });
  it('AVU: Dansk FED fra start → G + FED', () => expect(ids('dansk-avu', 'FED')).toEqual(['dansk-g', 'dansk-fed']));
});

describe('Pakkernes fagtekster', () => {
  it('læser «Biologi C» + «Biologi B» som Biologi B og «ELLER» som alternativer', () => {
    const syg = data.profession_packages.find((p) => p.id === 'hf-fagpakke-sygeplejerske')!;
    expect(parsePackageSubjects(syg.subjects, config)).toEqual([
      { familie: 'dansk', niveau: 'A' },
      { familie: 'engelsk', niveau: 'B' },
      { familie: 'samfundsfag', niveau: 'C' },
      { familie: 'biologi', niveau: 'B' },
    ]);
    const f = data.profession_packages.find((p) => p.id === 'faengselsbetjent')!;
    const parsed = parsePackageSubjects(f.subjects, config);
    expect(parsed).toContainEqual({ any_of: [{ familie: 'idraet', niveau: 'C' }, { familie: 'psykologi', niveau: 'C' }] });
  });
  it('alle pakker kan læses fuldt', () => {
    for (const p of data.profession_packages) {
      const parsed = parsePackageSubjects(p.subjects, config);
      expect(parsed.length, p.id).toBeGreaterThan(0);
    }
  });
});

describe('Fagplaner', () => {
  it('markerer fag som allerede dækket ud fra beståede fag', () => {
    const p = buildProfile({ goal: 'sygeplejerske', subjects_passed: { dansk: 'A', biologi: 'C' } }, config);
    const plan = subjectPlanFor('hf-professionsfagpakke', data, config, p, TODAY)!;
    const dansk = plan.lines.find((l) => l.familie === 'dansk')!;
    expect(dansk.status).toBe('allerede_daekket');
    const bio = plan.lines.find((l) => l.familie === 'biologi')!;
    expect(bio.courses.map((c) => c.id)).toEqual(['biologi-c-b']);
  });
  it('fuld HF til universitet har udvidet fagpakke', () => {
    const p = buildProfile({ goal: 'universitet' }, config);
    const plan = subjectPlanFor('fuld-hf-enkeltfag', data, config, p, TODAY)!;
    expect(plan.lines).toHaveLength(10);
    expect(plan.university_extra).toMatch(/B→A|B-A/);
    expect(plan.elective_combinations).toHaveLength(5);
  });
});
