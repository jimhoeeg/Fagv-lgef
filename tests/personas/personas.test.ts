/*
 * Afsnit 12: persona-tests. Navnene er fiktive.
 * Afvigelser mellem forventning og data står i docs/ANTAGELSER.md (ikke tilpasset i det stille).
 */
import { describe, expect, it } from 'vitest';
import { byId, run } from '../helpers/load';
import { personas } from '../helpers/personas';

const mainIds = (r: ReturnType<typeof run>) => r.main.map((m) => m.id);
const shownIds = (r: ReturnType<typeof run>) => [...r.main, ...r.alternatives, ...r.supplements].map((m) => m.id);
const allText = (p: ReturnType<typeof byId>) =>
  [...p.caveats, ...p.infos].map((x) => x.msg).join(' ') + ' ' + (p.external?.text ?? '') + ' ' + p.su.text + ' ' + p.price.join(' ');

describe('Fælles krav', () => {
  for (const [name, a] of Object.entries(personas)) {
    it(`${name}: aldrig fejl, højst 3 hovedforslag, aldrig ikke-udbudte eller blokerede som forslag, altid begrundelse`, () => {
      const r = run(a);
      expect(r.main.length).toBeLessThanOrEqual(3);
      for (const m of [...r.main, ...r.alternatives]) {
        expect(['eligible', 'conditional']).toContain(m.status);
        expect(m.reasons.length).toBeGreaterThan(0);
        expect(m.reasons.length).toBeLessThanOrEqual(4);
      }
      expect(mainIds(r)).not.toContain('hf-2aarig');
      expect(mainIds(r)).not.toContain('sof-overbygning');
      expect(mainIds(r)).not.toContain('gsk');
      // Der er altid noget at vise: forslag, alternativer eller "ingen sikkert match"-skærmen
      expect(r.main.length + r.alternatives.length > 0 || r.noMatch).toBe(true);
    });
  }
});

describe('Personas (afsnit 12)', () => {
  it('1 Mette, 34, sygeplejerske, online → professionsfagpakke (e-learning) + fag + erhvervserfaring-forbehold', () => {
    const r = run(personas.mette);
    expect(mainIds(r)[0]).toBe('hf-professionsfagpakke');
    const top = r.main[0];
    expect(top.subjectPlan?.package_id).toBe('hf-fagpakke-sygeplejerske');
    const labels = top.subjectPlan!.lines.map((l) => l.label);
    expect(labels).toEqual(['Dansk A', 'Engelsk B', 'Samfundsfag C', 'Biologi B']);
    // Afvigelse: Biologi B fra start = Biologi 0-C + C-B (se ANTAGELSER.md)
    expect(top.subjectPlan!.lines[3].courses.map((c) => c.id)).toEqual(['biologi-0-c', 'biologi-c-b']);
    expect(top.external?.text).toMatch(/9 måneders erhvervserfaring/);
    expect(top.reasons.some((x) => x.ok && /e-learning/.test(x.text))).toBe(true);
    expect(shownIds(r)).toContain('fuld-hf-enkeltfag');
  });

  it('2 Amir, dansk som andetsprog (DU2 modul 6), hold → Basis-pakken, sekundært AVU/FVU; HF-pakker ikke bedst', () => {
    const r = run(personas.amir);
    expect(mainIds(r)[0]).toBe('basispakken');
    expect(mainIds(r)).toEqual(expect.arrayContaining(['avu']));
    expect(['hf-professionsfagpakke', 'fuld-hf-enkeltfag', 'hf-enkeltfag']).not.toContain(mainIds(r)[0]);
    const b = byId(r, 'basispakken');
    expect(b.how.find((h) => h.label === 'Sted')?.value).toMatch(/Brøndby Strand/);
    expect(b.how.find((h) => h.label === 'Former')?.value).toMatch(/fremmøde/);
  });

  it('3 Sofie, 17, vil have HF → 2-årig HF ikke udbudt, AVU og HF-enkeltfag med forbehold, aldrig tomt', () => {
    const r = run(personas.sofie);
    expect(byId(r, 'hf-2aarig').status).toBe('not_offered');
    expect(r.whyNot.map((w) => w.id)).toContain('hf-2aarig');
    expect(byId(r, 'avu').status).toBe('conditional');
    expect(byId(r, 'avu').caveats.map((c) => c.id)).toContain('COND-AGE-U18-avu');
    expect(byId(r, 'hf-enkeltfag').status).toBe('conditional');
    expect(byId(r, 'hf-enkeltfag').caveats.map((c) => c.id)).toContain('COND-GAP-hf-enkeltfag');
    expect(r.main.length).toBeGreaterThan(0);
  });

  it('4 Lars, 41, pædagoguddannet, Matematik B → HF-enkeltfag 0-C + C-B, fuld pris, ingen/tvivlsom SU', () => {
    const r = run(personas.lars);
    expect(mainIds(r)[0]).toBe('hf-enkeltfag');
    const top = r.main[0];
    expect(top.subjectPlan!.lines[0].courses.map((c) => c.id)).toEqual(['matematik-0-c', 'matematik-c-b']);
    expect(top.caveats.map((c) => c.id)).toContain('COND-HIGHERED-hf-enkeltfag');
    expect(allText(top)).toMatch(/fuld pris/);
    expect(['nej', 'sandsynligvis_ikke', 'ukendt']).toContain(top.su.status);
  });

  it('5 Nadia, 22, ordblind → HF for ordblinde (Albertslund, aug. 2027, optagelse.dk 1. marts), OBU som supplement', () => {
    const r = run(personas.nadia);
    expect(mainIds(r)[0]).toBe('hf-ordblinde-3aarig');
    const top = r.main[0];
    expect(top.infos.map((i) => i.msg).join(' ')).toMatch(/optagelse\.dk senest 1\. marts kl\. 12/);
    expect(top.how.map((h) => h.value).join(' ')).toMatch(/Albertslund/);
    expect(top.how.map((h) => h.value).join(' ')).toMatch(/August 2027/);
    expect(shownIds(r)).toContain('obu');
  });

  it('6 Peter, 52, mangler 9. klasse, uden eksamen → FVU (gratis, screening, ingen SU)', () => {
    const r = run(personas.peter);
    expect(mainIds(r)[0]).toBe('fvu');
    const top = r.main[0];
    expect(top.price.join(' ')).toMatch(/Gratis/);
    expect(top.su.status).toBe('nej');
    expect(top.contacts.map((c) => c.value).join(' ')).toMatch(/fvu-screening/);
  });

  it('7 Jonas, elektriker, Automationsteknolog → erhvervsakademi-pakker højest, uden egen side → kontakt vejleder; HF-enkeltfag som alternativ', () => {
    const r = run(personas.jonas);
    expect(mainIds(r)[0]).toBe('erhvervsakademi-pakker');
    const top = r.main[0];
    expect(top.caveats.map((c) => c.id)).toContain('COND-EA-NOPAGE');
    expect(top.cta.kind).toBe('book');
    expect(shownIds(r).concat(r.alternatives.map((a) => a.id))).toEqual(
      expect.arrayContaining([expect.stringMatching(/hf-enkeltfag|fuld-hf-enkeltfag|hf-professionsfagpakke/)]),
    );
    expect(top.caveats.map((c) => c.msg).join(' ')).toMatch(/HF-enkeltfag/);
  });

  it('8 Emma, STX, pædagog → fagpakke blokeret med "søg direkte"; ingen SU til HF-enkeltfag', () => {
    const r = run(personas.emma);
    const pk = byId(r, 'hf-professionsfagpakke');
    expect(pk.status).toBe('blocked');
    expect(pk.blocks[0].msg).toMatch(/søge direkte/);
    expect(pk.blocks[0].msg).toMatch(/ug\.dk/);
    expect(r.whyNot.map((w) => w.id)).toContain('hf-professionsfagpakke');
    expect(mainIds(r)).not.toContain('hf-professionsfagpakke');
    expect(byId(r, 'hf-enkeltfag').su.status).toBe('nej');
    // HF-enkeltfag er ikke hovedforslag, når der ikke er nævnt et bestemt fag
    expect(mainIds(r)).not.toContain('hf-enkeltfag');
  });

  it('9 Mikkel, 24, arbejder 25 t/uge → AVU eligible via undtagelse, ingen SU', () => {
    const r = run(personas.mikkel);
    const avu = byId(r, 'avu');
    expect(avu.status).toBe('eligible');
    expect(mainIds(r)[0]).toBe('avu');
    expect(avu.infos.map((i) => i.id)).toContain('INFO-NOSU-EXC-avu');
    expect(avu.su.status).toBe('nej');
    expect(avu.subjectPlan!.lines.map((l) => l.courses.map((c) => c.id))).toEqual([
      ['dansk-g', 'dansk-fed'],
      ['matematik-g', 'matematik-f-e-d'],
    ]);
  });

  it('10 Sara, 23, ingen undtagelse → AVU conditional (aldersregel) med vej til vejleder', () => {
    const r = run(personas.sara);
    const avu = byId(r, 'avu');
    expect(avu.status).toBe('conditional');
    expect(avu.caveats.map((c) => c.id)).toContain('COND-AGE-1824-avu');
    expect(avu.cta.kind).toBe('book');
    expect(avu.cta.url).toBe('https://vucv.dk/book-studievejleder/');
  });

  it('11 Oliver, 20, psykisk sårbar → HFx, HF-enkeltfag som alternativ, SPS nævnes', () => {
    const r = run(personas.oliver);
    expect(mainIds(r)[0]).toBe('hfx-3aarig');
    expect(shownIds(r)).toContain('hf-enkeltfag');
    expect(r.supplements.map((s) => s.id)).toContain('sps');
    expect(byId(r, 'hfx-3aarig').how.map((h) => h.value).join(' ')).toMatch(/August 2027/);
  });

  it('12 Henrik, 45, universitet, kun 9. klasse → fuld HF med udvidet fagpakke; SOF ikke udbudt; SSO + EP', () => {
    const r = run(personas.henrik);
    expect(mainIds(r)[0]).toBe('fuld-hf-enkeltfag');
    const plan = r.main[0].subjectPlan!;
    expect(plan.lines).toHaveLength(10);
    expect(plan.university_extra).toBeTruthy();
    expect(plan.elective_combinations!.length).toBe(5);
    expect(plan.notes.join(' ')).toMatch(/SSO/);
    expect(plan.notes.join(' ')).toMatch(/EP/);
    expect(plan.electives!.length).toBeGreaterThan(0);
    expect(byId(r, 'sof-overbygning').status).toBe('not_offered');
    expect(r.whyNot.map((w) => w.id)).toContain('sof-overbygning');
    expect(r.main[0].infos.map((i) => i.msg).join(' ')).toMatch(/ug\.dk/);
  });

  it('13 Fatima, 26, fængselsbetjent → forkursus / EA-pakke Fængselsbetjent med forbehold om ekstra adgangskrav', () => {
    const r = run(personas.fatima);
    expect(mainIds(r).slice(0, 2).sort()).toEqual(['erhvervsakademi-pakker', 'forkursus-eux-faengsel']);
    const ea = byId(r, 'erhvervsakademi-pakker');
    expect(ea.subjectPlan?.package_id).toBe('faengselsbetjent');
    for (const id of ['forkursus-eux-faengsel', 'erhvervsakademi-pakker']) {
      expect(byId(r, id).infos.map((i) => i.msg).join(' ')).toMatch(/blivfaengselsbetjent\.dk/);
    }
  });

  it('14 Julie, 33, barn på 5, 15 t/uge, online, SU vigtig → HF-enkeltfag; SU sandsynligvis ikke (17 timer)', () => {
    const r = run(personas.julie);
    expect(mainIds(r)[0]).toBe('hf-enkeltfag');
    const top = r.main[0];
    expect(top.su.status).toBe('sandsynligvis_ikke');
    expect(top.su.text).toMatch(/17 SU-timer/);
  });

  it('15 Bent, 62, pensionist, italiensk for sjov → Italiensk 0-B (kun e-learning), 750 kr ekstra, ingen SU som sikker', () => {
    const r = run(personas.bent);
    expect(mainIds(r)[0]).toBe('hf-enkeltfag');
    const top = r.main[0];
    const course = top.subjectPlan!.lines[0].courses[0];
    expect(course.id).toBe('italiensk-0-b');
    expect(course.kun?.join(' ')).toMatch(/kun dette fag på e-learning/);
    expect(top.infos.map((i) => i.msg).join(' ')).toMatch(/750 kr/);
    expect(top.su.status).not.toBe('ja');
  });

  it('16 «Ved ikke» → HF-enkeltfag, IKV, AVU/FVU-info, stærk CTA til vejledning, aldrig fejl', () => {
    const r = run(personas.vedIkke);
    expect(mainIds(r)).toContain('hf-enkeltfag');
    expect(r.supplements.map((s) => s.id)).toContain('ikv');
    expect(shownIds(r)).toEqual(expect.arrayContaining(['avu']));
    for (const m of r.main) expect(m.cta.kind).toBe('book');
  });

  it('17a Edge: under 18 + ordblind → HF for ordblinde', () => {
    const r = run(personas.under18Ordblind);
    expect(mainIds(r)[0]).toBe('hf-ordblinde-3aarig');
    expect(byId(r, 'hf-ordblinde-3aarig').status).toBe('eligible');
  });

  it('17b Edge: dansk som andetsprog uden opholdstilladelse → forbehold om opholdstilladelse', () => {
    const r = run(personas.dsaNoPermit);
    for (const id of ['avu', 'basispakken', 'fvu']) {
      const p = byId(r, id);
      expect(p.status).toBe('conditional');
      expect(p.caveats.map((c) => c.msg).join(' ')).toMatch(/opholdstilladelse/);
    }
  });
});

describe('AI-sikkerhed (persona 11)', () => {
  it('det anonyme AI-objekt indeholder aldrig støtte-/helbredsoplysninger', async () => {
    const { buildAiPayload } = await import('../../src/ai/payload');
    const r = run(personas.oliver);
    const payload = buildAiPayload(r);
    const json = JSON.stringify(payload);
    expect(Object.keys(payload).sort()).toEqual(
      ['age_band', 'education_summary', 'form_pref', 'goal', 'location', 'reasons_ids', 'recommended_program_ids'].sort(),
    );
    expect(json).not.toMatch(/psykisk|ordblind|support|residence|saarbar|hfx|BOOST-/);
  });

  it('AI bruges ikke, når det øverste forslag i sig selv afslører helbred (fx HF for ordblinde)', async () => {
    const { aiAllowed } = await import('../../src/ai/payload');
    expect(aiAllowed(run(personas.nadia))).toBe(false);
    expect(aiAllowed(run(personas.oliver))).toBe(false);
    expect(aiAllowed(run(personas.mette))).toBe(true);
  });
});
