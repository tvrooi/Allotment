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

// The browser's clock is pinned, so "today" is a known day: 20 November 2026, inside the
// Ranged specimen's November and after the Before today specimen's last day (31 October)
const TODAY = new Date(2026, 10, 20, 10, 0, 0);

/** A DatePicker specimen's date group, named by the field's label */
const dateGroup = (page: Page, state: string) =>
  specimen(page, 'DatePicker', state).getByRole('group').first();
const calendarButton = (page: Page, state: string) =>
  specimen(page, 'DatePicker', state).getByRole('button', { name: 'Choose from a calendar' });
/** Moves focus out of every field, the way a person clicks on the page */
const leaveField = (page: Page) => page.getByRole('heading', { level: 1 }).click();

test('Select today sets today, closes the calendar and returns focus to the field', async ({
  page,
}) => {
  await page.clock.setFixedTime(TODAY);
  await openGallery(page);
  await calendarButton(page, 'Optional').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const today = dialog.getByRole('button', { name: 'Select today' });
  await expect(today).toHaveText('Today');
  await today.click();
  await expect(dialog).toHaveCount(0);
  await expect(shown(page, 'Optional')).toHaveText('20 Nov 2026');
  expect(
    await dateGroup(page, 'Optional').evaluate((el) => el.contains(document.activeElement)),
  ).toBe(true);
});

test('Select today is disabled when today is outside the range', async ({ page }) => {
  await page.clock.setFixedTime(TODAY);
  await openGallery(page);
  await calendarButton(page, 'Before today').click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Select today' }),
  ).toBeDisabled();
  await page.keyboard.press('Escape');
  // The first calendar closes before the next opens, so only one dialog is on the page
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await calendarButton(page, 'Ranged').click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Select today' }),
  ).toBeEnabled();
  await page.keyboard.press('Escape');
});

test('both bounds are allowed; a day outside shows the range line', async ({ page }) => {
  await openGallery(page);
  const row = specimen(page, 'DatePicker', 'Ranged');
  for (const day of ['2026-11-01', '2026-11-30']) {
    await fillDate(row, 'Start date', day);
    await leaveField(page);
    await expect(row.getByText(/^Enter a date/)).toHaveCount(0);
    await expect(dateGroup(page, 'Ranged')).not.toHaveAttribute('data-invalid');
  }
  await fillDate(row, 'Start date', '2026-12-01');
  await expect(row.getByText('Enter a date between 1 Nov 2026 and 30 Nov 2026')).toBeVisible();
  await expect(dateGroup(page, 'Ranged')).toHaveAttribute('data-invalid', 'true');

  const floor = specimen(page, 'DatePicker', 'From a day');
  await fillDate(floor, 'Paid from', '2026-10-31');
  await expect(floor.getByText('Enter a date on or after 1 Nov 2026')).toBeVisible();
  await fillDate(floor, 'Paid from', '2026-11-01');
  await expect(floor.getByText(/^Enter a date/)).toHaveCount(0);
});

test('a half-typed required date is no value and asks for the full date', async ({ page }) => {
  await openGallery(page);
  const group = dateGroup(page, 'Required');
  await group.locator('[data-type="day"]').click();
  await page.keyboard.type('16');
  await group.locator('[data-type="month"]').click();
  await page.keyboard.type('11');
  await leaveField(page);
  const row = specimen(page, 'DatePicker', 'Required');
  await expect(row.getByText('Enter the full date, like 16/11/2026')).toBeVisible();
  await expect(shown(page, 'Required')).toHaveText('none');
  await group.locator('[data-type="year"]').click();
  await page.keyboard.type('2026');
  await expect(shown(page, 'Required')).toHaveText('16 Nov 2026');
  await expect(row.getByText(/^Enter the full date/)).toHaveCount(0);
});

test('the calendar moves by arrow keys with a ring, and Escape keeps focus in the field', async ({
  page,
}) => {
  await openGallery(page);
  await calendarButton(page, 'Focus').focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const focused = dialog.locator('[role="gridcell"] [data-focused]');
  await expect(focused).toHaveText('16');
  await page.keyboard.press('ArrowRight');
  await expect(focused).toHaveText('17');
  await page.keyboard.press('ArrowDown');
  await expect(focused).toHaveText('24');
  await expect(focused).not.toHaveCSS('box-shadow', 'none');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(await dateGroup(page, 'Focus').evaluate((el) => el.contains(document.activeElement))).toBe(
    true,
  );
  await expect(dateGroup(page, 'Focus')).toContainText('16/11/2026');
});

test('Tab skips the disabled date; the read-only one takes focus but never changes', async ({
  page,
}) => {
  await openGallery(page);
  await calendarButton(page, 'Focus').focus();
  await page.keyboard.press('Tab');
  await expect(dateGroup(page, 'Invalid').locator('[data-type="day"]')).toBeFocused();
  await expect(calendarButton(page, 'Disabled')).toBeDisabled();

  const readOnly = dateGroup(page, 'Read-only');
  await expect(readOnly).toHaveAttribute('data-readonly', 'true');
  const day = readOnly.locator('[data-type="day"]');
  await day.focus();
  await expect(day).toBeFocused();
  await page.keyboard.type('3');
  await page.keyboard.press('ArrowUp');
  await expect(readOnly).toContainText('16/11/2026');
  await expect(calendarButton(page, 'Read-only')).toBeDisabled();
  await calendarButton(page, 'Read-only').click({ force: true });
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the date group looks like an Input in each state', async ({ page }) => {
  await openGallery(page);
  const looks = (field: Locator) =>
    field.evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.height, style.backgroundColor, style.borderTopColor, style.borderRadius];
    });
  for (const state of ['Default', 'Disabled', 'Invalid', 'Read-only'])
    expect(await looks(dateGroup(page, state)), state).toEqual(
      await looks(specimen(page, 'Input', state).getByRole('textbox')),
    );
});

test('on a phone the native date keeps its range and shows the required line', async ({ page }) => {
  await openGallery(page, { width: 390 });
  const ranged = specimen(page, 'DatePicker', 'Ranged').locator('input');
  await expect(ranged).toHaveAttribute('type', 'date');
  await expect(ranged).toHaveAttribute('min', '2026-11-01');
  await expect(ranged).toHaveAttribute('max', '2026-11-30');
  expect((await ranged.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(ranged).toHaveCSS('font-size', '16px');
  const missing = specimen(page, 'DatePicker', 'Missing').locator('input');
  await expect(missing).toHaveAttribute('aria-invalid', 'true');
  await expect(missing).toHaveAccessibleDescription('Select Due on to continue');
  await expect(specimen(page, 'DatePicker', 'Disabled').locator('input')).toBeDisabled();
  await expect(specimen(page, 'DatePicker', 'Read-only').locator('input')).toHaveAttribute(
    'readonly',
    '',
  );
});
