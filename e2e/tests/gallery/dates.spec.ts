import { test, expect, type Locator, type Page } from '@playwright/test';
import { fillDate } from '../fixtures';
import { openGallery, specimen } from './gallery';

// The shared DatePicker in the controls gallery: typed segments in the Date format preference's
// order on desktop, the native date input under 768 px (D-04), and fillDate, the one way specs
// enter a date (D-07) (#267).

/** The text of each visible <label> in `scope` that points at no field (accessibility.spec.ts) */
const strayLabels = (scope: Locator) =>
  scope.evaluate((root) =>
    [...root.querySelectorAll('label')]
      .filter((el) => el.getBoundingClientRect().width > 0 && !(el as HTMLLabelElement).control)
      .map((el) => el.textContent?.trim()),
  );

const dateCard = (page: Page) => page.getByRole('region', { name: 'DatePicker', exact: true });
const shown = (page: Page, state: string) => specimen(page, 'DatePicker', state).locator('output');

for (const width of [1280, 390] as const)
  test(`fillDate sets the Default date at ${width} px`, async ({ page }) => {
    await openGallery(page, { width });
    const row = specimen(page, 'DatePicker', 'Default');
    await fillDate(row, 'Date', '2026-03-09');
    await expect(shown(page, 'Default')).toHaveText('9 Mar 2026');
    if (width === 390)
      await expect(row.getByLabel('Date', { exact: true })).toHaveValue('2026-03-09');
  });

test('the segments are day, month, year under the default preference', async ({ page }) => {
  await openGallery(page);
  const group = specimen(page, 'DatePicker', 'Default').getByRole('group', { name: 'Date' });
  const types = await group
    .getByRole('spinbutton')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-type')));
  expect(types).toEqual(['day', 'month', 'year']);
  await expect(group).toContainText('16/11/2026');
});

test('nothing in the DatePicker card is a stray label, at either width', async ({ page }) => {
  await openGallery(page);
  expect(await strayLabels(dateCard(page))).toEqual([]);
  await openGallery(page, { width: 390 });
  expect(await strayLabels(dateCard(page))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
