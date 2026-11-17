import { test, expect, type Locator, type Page } from '@playwright/test';
import { openGallery, specimen } from './gallery';

// The shared Combobox in the controls gallery: the WAI-ARIA combobox keyboard pattern (type to
// filter, arrows, Enter, Escape, focus kept in the field), the field's looks, and the disabled
// and read-only states (#267).

/** A specimen's text field: the input with the combobox role */
const field = (page: Page, state: string) =>
  specimen(page, 'Combobox', state).getByRole('combobox');

test('typing filters, ArrowDown and Enter choose, and focus stays in the field', async ({
  page,
}) => {
  await openGallery(page);
  await field(page, 'Default').focus();
  await page.keyboard.press('Tab');
  const focus = field(page, 'Focus');
  await expect(focus).toBeFocused();

  // Mixed case still matches: the filter ignores letter case
  await page.keyboard.type('sAV');
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  await expect(list.getByRole('option')).toHaveText(['Savings', 'Holiday savings']);
  await expect(focus).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await expect(list.getByRole('option', { name: 'Savings', exact: true })).toHaveAttribute(
    'data-focused',
    'true',
  );
  await expect(focus).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(list).toHaveCount(0);
  await expect(focus).toHaveValue('Savings');
  await expect(focus).toBeFocused();

  // Escape with the list open closes it and keeps focus in the field
  await page.keyboard.press('ArrowDown');
  await expect(list).toBeVisible();
  await expect(list.getByRole('option', { name: 'Savings', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(focus).toBeFocused();
  await expect(focus).toHaveValue('Savings');
});

test('Tab skips the disabled Combobox; the read-only one takes focus but never changes', async ({
  page,
}) => {
  await openGallery(page);
  await field(page, 'Focus').focus();
  await page.keyboard.press('Tab');
  await expect(field(page, 'Invalid')).toBeFocused();
  await expect(field(page, 'Disabled')).toBeDisabled();

  await page.keyboard.press('Tab');
  const readOnly = field(page, 'Read-only');
  await expect(readOnly).toBeFocused();
  await expect(readOnly).toHaveAttribute('readonly', '');
  for (const key of ['ArrowDown', 'Enter', 'x']) {
    await page.keyboard.press(key);
    await expect(page.getByRole('listbox')).toHaveCount(0);
  }
  await expect(readOnly).toHaveValue('Joint bills');
  await specimen(page, 'Combobox', 'Read-only').getByRole('button').click({ force: true });
  await expect(page.getByRole('listbox')).toHaveCount(0);
});

test('the Combobox looks like an Input in each state', async ({ page }) => {
  await openGallery(page);
  const looks = (box: Locator) =>
    box.evaluate((el) => {
      const style = getComputedStyle(el);
      return [
        style.height,
        style.backgroundColor,
        style.borderTopWidth,
        style.borderTopColor,
        style.borderRadius,
      ];
    });
  /** The visible box: the group around the text field and its buttons */
  const box = (state: string) => specimen(page, 'Combobox', state).getByRole('group').last();
  for (const state of ['Default', 'Disabled', 'Invalid', 'Read-only'])
    expect(await looks(box(state)), state).toEqual(
      await looks(specimen(page, 'Input', state).getByRole('textbox')),
    );
  // The text keeps the field's colour, and disabled text the disabled one
  await expect(field(page, 'Disabled')).toHaveCSS(
    'color',
    await specimen(page, 'Input', 'Disabled')
      .getByRole('textbox')
      .evaluate((el) => getComputedStyle(el).color),
  );
  await expect(field(page, 'Disabled')).toHaveCSS('cursor', 'not-allowed');
  await expect(field(page, 'Read-only')).toHaveCSS('cursor', 'default');

  // Focused, the group draws the brand ring as an Input does
  await field(page, 'Default').focus();
  const ring = await specimen(page, 'Input', 'Default')
    .getByRole('textbox')
    .evaluate((el) => {
      (el as HTMLElement).focus();
      return getComputedStyle(el).boxShadow;
    });
  await field(page, 'Default').focus();
  await expect(box('Default')).toHaveCSS('box-shadow', ring);
});
