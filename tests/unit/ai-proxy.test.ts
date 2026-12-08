import { describe, expect, it } from 'vitest';
// @ts-expect-error – .mjs uden typer
import { answerOk, handle, rateLimited, sanitize } from '../../server-example/explain.mjs';
import { freetextHasPii } from '../../src/ai/payload';

describe('AI-proxy-eksempel', () => {
  it('smider ukendte felter væk (fx support/helbred)', () => {
    const s = sanitize({ goal: 'paedagog', support: ['psykisk_saarbar'], residence_permit: 'nej', name: 'X', recommended_program_ids: ['avu'] });
    expect(s).toEqual({ goal: 'paedagog', recommended_program_ids: ['avu'] });
  });
  it('afviser fritekst med CPR, e-mail eller telefon', () => {
    expect(sanitize({ freetext: 'Mit cpr er 010190-1234' })).toBeNull();
    expect(sanitize({ freetext: 'skriv til a@b.dk' })).toBeNull();
    expect(sanitize({ freetext: 'ring 20 90 38 82' })).toBeNull();
    expect(sanitize({ freetext: 'Jeg vil gerne arbejde med børn' })).toEqual({ freetext: 'Jeg vil gerne arbejde med børn' });
    expect(freetextHasPii('010190-1234')).toBe(true);
    expect(freetextHasPii('Jeg kan lide matematik')).toBe(false);
  });
  it('rate-limit', () => {
    const t = 1_000_000;
    for (let i = 0; i < 10; i++) expect(rateLimited('k', t)).toBe(false);
    expect(rateLimited('k', t)).toBe(true);
    expect(rateLimited('k', t + 61_000)).toBe(false);
  });
  it('afviser svar, der nævner forløb, som ikke var i input', () => {
    expect(answerOk('Prøv avu', ['avu'], ['avu', 'fvu'])).toBe(true);
    expect(answerOk('Prøv fvu', ['avu'], ['avu', 'fvu'])).toBe(false);
  });
  it('sender kun det rensede objekt videre og bruger nøgle fra miljøet', async () => {
    let sent: { headers: Record<string, string>; body: string } | undefined;
    const fetchImpl = async (_url: string, init: { headers: Record<string, string>; body: string }) => {
      sent = init;
      return { ok: true, json: async () => ({ content: [{ type: 'text', text: 'Hej' }] }) };
    };
    const out = await handle({ goal: 'paedagog', support: ['ordblind'] }, 'x', { fetchImpl, apiKey: 'test' });
    expect(out).toEqual({ status: 200, body: { text: 'Hej' } });
    expect(sent!.body).not.toMatch(/ordblind|support/);
    expect(sent!.headers['x-api-key']).toBe('test');
  });
});
