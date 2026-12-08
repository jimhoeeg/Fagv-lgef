import { expect, test } from '@playwright/test';
import { axeCheck, noHorizontalScroll, w } from './helpers';

test.describe('Tilgængelighed (axe) på alle trin og resultat', () => {
  test('alle trin + resultat uden alvorlige fund, ingen vandret scroll', async ({ page }) => {
    await page.goto('/index.html');
    await expect(w(page).locator('.step-heading')).toHaveText('Hvad drømmer du om?');
    // Fejlbesked uden valg
    await w(page).getByRole('button', { name: 'Næste' }).click();
    await expect(w(page).locator('.error').first()).toBeVisible();
    await axeCheck(page, 'trin 1 med fejl');
    await w(page).getByLabel('Pædagog').check();
    await w(page).locator('summary', { hasText: 'Ved du allerede' }).click();
    await axeCheck(page, 'trin 1');
    await noHorizontalScroll(page);
    await w(page).getByRole('button', { name: 'Næste' }).click();
    await w(page).getByLabel('Dansk er mit andet sprog – jeg har bestået Danskuddannelse 2 modul 6').check();
    await w(page).locator('summary', { hasText: 'Fag du allerede har bestået' }).click();
    await axeCheck(page, 'trin 2');
    await noHorizontalScroll(page);
    await w(page).getByRole('button', { name: 'Næste' }).click();
    await w(page).getByLabel('18–24 år').check();
    await axeCheck(page, 'trin 3');
    for (let i = 4; i <= 7; i++) {
      await w(page).getByRole('button', { name: 'Næste' }).click();
      if (i === 5) await w(page).getByLabel('En blanding').check();
      {
        await expect(w(page).locator('.progress__text')).toHaveText(`Trin ${i} af 7`);
        await axeCheck(page, `trin ${i}`);
        await noHorizontalScroll(page);
      }
    }
    await w(page).getByRole('button', { name: 'Se mit resultat' }).click();
    await expect(w(page).locator('.result')).toBeVisible();
    await w(page).locator('details').evaluateAll((els) => els.forEach((d) => ((d as HTMLDetailsElement).open = true)));
    await axeCheck(page, 'resultat');
    await noHorizontalScroll(page);
  });

  test('vejledertilstand viser regel-id’er og kilder', async ({ page }) => {
    await page.goto('/index.html?advisor=1');
    await w(page).getByLabel('Pædagog').check();
    for (let i = 0; i < 6; i++) await w(page).getByRole('button', { name: 'Næste' }).click();
    await w(page).getByRole('button', { name: 'Se mit resultat' }).click();
    await expect(w(page).locator('.advisor').first()).toBeVisible();
    await w(page).locator('details.advisor').first().click();
    await expect(w(page).locator('details.advisor code').first()).toBeVisible();
    await axeCheck(page, 'vejleder');
  });
});

test('hele forløbet kan klares kun med tastatur, og fokus flyttes til overskriften', async ({ page }) => {
  await page.goto('/index.html');
  await expect(w(page).locator('.step-heading')).toBeVisible();
  // Tab til første radioknap og vælg med pil/mellemrum
  const tabUntil = async (pred: () => Promise<boolean>, max = 250) => {
    for (let i = 0; i < max; i++) {
      if (await pred()) return;
      await page.keyboard.press('Tab');
    }
    throw new Error('Fandt ikke elementet med Tab');
  };
  const activeIs = (sel: string) => () =>
    page.evaluate((s) => {
      const host = document.querySelector('vucv-matchmaker')!;
      const a = host.shadowRoot!.activeElement;
      return !!a && a.matches(s);
    }, sel);
  await tabUntil(activeIs('input[type=radio]'));
  await page.keyboard.press('Space');
  await tabUntil(activeIs('button[type=submit]'));
  await page.keyboard.press('Enter');
  // Fokus skal være på trinnets overskrift
  expect(await activeIs('.step-heading')()).toBe(true);
  for (let i = 2; i <= 7; i++) {
    await tabUntil(activeIs('button[type=submit]'));
    await page.keyboard.press('Enter');
  }
  await expect(w(page).locator('.result')).toBeVisible();
  expect(await activeIs('.step-heading')()).toBe(true);
  // Ret svar via tastatur
  await tabUntil(activeIs('.summary button'));
  await page.keyboard.press('Enter');
  await expect(w(page).locator('.step-heading')).toHaveText('Hvad drømmer du om?');
});

test('værtssidens CSS påvirker ikke widgetten', async ({ page }) => {
  await page.goto('/index.html');
  const color = await w(page).locator('legend, label').first().evaluate((el) => getComputedStyle(el).color);
  expect(color).toBe('rgb(20, 63, 77)');
});
