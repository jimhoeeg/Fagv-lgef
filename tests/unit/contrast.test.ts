import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// WCAG 2.1 kontrastberegning for alle farvekombinationer, widgetten bruger.
function lum(hex: string) {
  const c = hex.replace('#', '').match(/../g)!.map((x) => parseInt(x, 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

const css = readFileSync(resolve(__dirname, '../../src/styles/widget.css'), 'utf8');
const v = (name: string) => new RegExp(`--vucv-${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css)![1];

describe('Kontrast (WCAG AA)', () => {
  const text: [string, string, string][] = [
    ['tekst på hvid', v('text'), v('bg')],
    ['hvid tekst på primær knap', '#ffffff', v('primary')],
    ['links på hvid', v('link'), v('bg')],
    ['links på lysegrå', v('link'), v('bg-soft')],
    ['tekst på lime', v('text'), v('accent')],
    ['tekst på lysegrå', v('text'), v('bg-soft')],
    ['advarselstekst på hvid', v('warn-text'), v('bg')],
    ['fejltekst på hvid', '#8a1c1c', v('bg')],
    ['tekst på vejlederlag', v('text'), '#fffbe6'],
    ['hvid tekst på blå kort og valgte svar', '#ffffff', v('link')],
    ['gul tekst på blå kort', v('accent'), v('link')],
    ['gul tekst på mørkt bånd', v('accent'), v('primary')],
    ['tekst på grå svarmuligheder', v('text'), v('grey')],
    ['tekst på grå svarmulighed (hover)', v('text'), '#d3d9d3'],
    ['advarselstekst på lysegrå', v('warn-text'), v('bg-soft')],
  ];
  for (const [name, a, b] of text) {
    it(`${name} ≥ 4,5:1`, () => expect(contrast(a, b)).toBeGreaterThanOrEqual(4.5));
  }
  const ui: [string, string, string][] = [
    ['fokusring mod hvid', v('focus'), v('bg')],
    ['fokusring mod lime', v('focus'), v('accent')],
    ['formularkant mod hvid', v('border-strong'), v('bg')],
    ['afkrydsningsfelt mod grå', v('border-strong'), v('grey')],
    ['gul fokusring mod blå', v('accent'), v('link')],
    ['gul fokusring mod mørkt bånd', v('accent'), v('primary')],
  ];
  for (const [name, a, b] of ui) {
    it(`${name} ≥ 3:1`, () => expect(contrast(a, b)).toBeGreaterThanOrEqual(3));
  }
  it('koral bruges ikke til tekst (kun 3,1:1)', () => {
    expect(contrast(v('decor'), v('bg'))).toBeLessThan(4.5);
    expect(css).not.toMatch(/color:\s*var\(--vucv-decor\)/);
  });
});
