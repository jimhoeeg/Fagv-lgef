import { expect, test } from '@playwright/test';
import { w } from './helpers';

test('privatliv: kun script, data og selvhostede fonte hentes; intet gemmes', async ({ page, context }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/index.html');
  await w(page).getByLabel('Sygeplejerske').check();
  await w(page).getByRole('button', { name: 'Næste' }).click();
  await w(page).getByLabel('Afsluttet 10. klasse').check();
  await w(page).getByRole('button', { name: 'Næste' }).click();
  await w(page).getByLabel('25 år eller ældre').check();
  for (let i = 0; i < 4; i++) await w(page).getByRole('button', { name: 'Næste' }).click();
  await w(page).getByLabel('Jeg er ordblind', { exact: true }).check();
  await w(page).getByRole('button', { name: 'Se mit resultat' }).click();
  await expect(w(page).locator('.result')).toBeVisible();
  await page.waitForLoadState('networkidle');

  const allowed = /\/(index\.html(\?.*)?|vucv-matchmaker\.js|vestegnen\.json|fonts\/inter-latin-\d+-normal\.woff2|favicon\.ico)$/;
  const other = requests.filter((u) => !allowed.test(new URL(u).pathname + new URL(u).search));
  expect(other).toEqual([]);
  expect(requests.every((u) => u.startsWith('http://localhost:4174/'))).toBe(true);

  const storage = await page.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, cookie: document.cookie }));
  expect(storage).toEqual({ ls: 0, ss: 0, cookie: '' });
  expect(await context.cookies()).toEqual([]);
  expect(page.url()).toBe('http://localhost:4174/index.html');
});

test('data-reservekopi: virker selvom data-src ikke kan hentes', async ({ page }) => {
  await page.route('**/vestegnen.json', (r) => r.abort());
  await page.goto('/index.html');
  await expect(w(page).locator('.step-heading')).toHaveText('Hvad drømmer du om?');
});

test('iframe-indlejring sender kun højde', async ({ page }) => {
  const msgs: unknown[] = [];
  await page.exposeFunction('report', (m: unknown) => msgs.push(m));
  await page.setContent(`<iframe src="http://localhost:4174/embed.html" title="Find dit forløb" style="width:100%;border:0"></iframe>
    <script>addEventListener('message', (e) => window.report(e.data));</script>`);
  await expect.poll(() => msgs.length, { timeout: 10_000 }).toBeGreaterThan(0);
  for (const m of msgs) expect(Object.keys(m as object).sort()).toEqual(['height', 'type']);
});
