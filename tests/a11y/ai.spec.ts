import { expect, test } from '@playwright/test';
import { w } from './helpers';

// Kører mod AI-bundlen (npm run build:ai). Proxyen er simuleret – intet forlader maskinen.
test('AI slået til: kun det anonyme objekt sendes, svaret mærkes som AI', async ({ page }) => {
  const bodies: unknown[] = [];
  await page.route('**/ai-test.html', (r) =>
    r.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="da"><head><meta charset="utf-8"><title>AI-test</title></head><body>
        <script src="/vucv-matchmaker.ai.js" defer></script>
        <vucv-matchmaker data-src="/vestegnen.json" data-ai-endpoint="/api/explain"></vucv-matchmaker></body></html>`,
    }),
  );
  await page.route('**/api/explain', async (r) => {
    bodies.push(r.request().postDataJSON());
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ text: 'Du kan starte med en fagpakke.' }) });
  });
  await page.goto('/ai-test.html');
  await w(page).getByLabel('Pædagog').check();
  await w(page).getByRole('button', { name: 'Næste' }).click();
  await w(page).getByLabel('Afsluttet 10. klasse').check();
  await w(page).getByLabel('For mere end 1 år siden').check();
  await w(page).getByRole('button', { name: 'Næste' }).click();
  await w(page).getByLabel('25 år eller ældre').check();
  for (let i = 0; i < 4; i++) await w(page).getByRole('button', { name: 'Næste' }).click();
  await w(page).getByLabel('Jeg er døv eller hørehæmmet').check();
  await w(page).getByRole('button', { name: 'Næste' }).click();
  await expect(w(page).locator('.progress__text')).toHaveText('Trin 8 af 8');
  // CPR-nummer afvises
  await w(page).locator('textarea').fill('mit cpr er 010190-1234');
  await w(page).getByRole('button', { name: 'Se mit resultat' }).click();
  await expect(w(page).locator('.error')).toBeVisible();
  await w(page).locator('textarea').fill('Jeg kan godt lide at arbejde med børn.');
  await w(page).getByLabel('Jeg forstår og vil gerne have en AI-forklaring').check();
  await w(page).getByRole('button', { name: 'Se mit resultat' }).click();
  await expect(w(page).getByText('Forklaring skrevet af AI')).toBeVisible();
  expect(bodies).toHaveLength(1);
  const sent = JSON.stringify(bodies[0]);
  expect(Object.keys(bodies[0] as object).sort()).toEqual(
    ['age_band', 'education_summary', 'form_pref', 'freetext', 'goal', 'location', 'reasons_ids', 'recommended_program_ids'].sort(),
  );
  expect(sent).not.toMatch(/doev|ordblind|support|residence|psykisk/);
});

test('AI uden samtykke: intet netværkskald', async ({ page }) => {
  let calls = 0;
  await page.route('**/ai-test2.html', (r) =>
    r.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="da"><head><meta charset="utf-8"><title>AI-test</title></head><body>
        <script src="/vucv-matchmaker.ai.js" defer></script>
        <vucv-matchmaker data-src="/vestegnen.json" data-ai-endpoint="/api/explain"></vucv-matchmaker></body></html>`,
    }),
  );
  await page.route('**/api/explain', (r) => { calls++; return r.abort(); });
  await page.goto('/ai-test2.html');
  await w(page).getByLabel('Pædagog').check();
  for (let i = 0; i < 7; i++) await w(page).getByRole('button', { name: 'Næste' }).click();
  await w(page).getByRole('button', { name: 'Se mit resultat' }).click();
  await expect(w(page).locator('.result')).toBeVisible();
  expect(calls).toBe(0);
});
