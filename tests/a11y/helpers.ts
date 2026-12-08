import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export async function axeCheck(page: Page, label: string) {
  const results = await new AxeBuilder({ page: page as never }).include('vucv-matchmaker').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${label}: ${v.id} – ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)).toEqual([]);
}

export async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

export const w = (page: Page) => page.locator('vucv-matchmaker');
