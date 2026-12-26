import { expect, test, type Page } from '@playwright/test';

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
});

test.afterEach(() => expect(errors).toEqual([]));

const need = (page: Page) => page.getByLabel('What do you need to say?');

test('send: writes a message and reads it back', async ({ page }) => {
  await need(page).fill('kal chhutti chahiye');
  await page.getByRole('button', { name: /^Write it in/ }).click();
  await expect(page.getByLabel('Your message, editable')).toHaveValue('May I take leave tomorrow?');
  await expect(page.getByText('Kya main kal chhutti le sakta hoon?')).toBeVisible();

  // An edited message must be checked again before it can be shared.
  await page.getByLabel('Your message, editable').fill('Changed');
  await expect(page.getByRole('button', { name: 'Share' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
});

test('send: the draft survives a reload', async ({ page }) => {
  await need(page).fill('kal nahi aaunga');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('meaningit:send-draft')))
    .toContain('kal nahi aaunga');
  await page.reload();
  await expect(need(page)).toHaveValue('kal nahi aaunga');
});

test('docs: explains a file and hides empty sections', async ({ page }) => {
  await page.getByRole('tab', { name: 'Docs' }).click();
  await page.locator('input[accept=".pdf,.docx,.txt"]').setInputFiles({
    name: 'notice.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Please pay Rs 12000 by 5 January to avoid a penalty.'),
  });
  await page.getByRole('button', { name: 'Explain this document' }).click();
  await expect(page.getByRole('heading', { name: 'Document summary' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dates and money' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Watch out for' })).toHaveCount(0);
});

test('docs: says why a long file was refused', async ({ page }) => {
  await page.getByRole('tab', { name: 'Docs' }).click();
  await page.locator('input[accept=".pdf,.docx,.txt"]').setInputFiles({
    name: 'long.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('word '.repeat(3500)),
  });
  await page.getByRole('button', { name: 'Explain this document' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'too long' })).toBeVisible();
});

test('unknown address shows the 404 page', async ({ page }) => {
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Back to MeaningIt' })).toBeVisible();
});