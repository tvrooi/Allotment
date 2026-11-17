import { test, expect, type Page } from '@playwright/test';
import { openGallery, specimen } from './gallery';

// The shared searchable list (SearchList in client/src/components/ui/Combobox.tsx) in the
// controls gallery: the category picker's keyboard rules, proved before the picker moves onto it
// (#267, plan 02-10). With a search typed Enter picks the first match; with none it picks nothing.

const row = (page: Page) => specimen(page, 'Searchable list', 'Default');
const opener = (page: Page) => row(page).getByRole('button', { name: /^Envelope:/ });
const search = (page: Page) => page.getByRole('textbox', { name: 'Search envelopes' });
const list = (page: Page) => page.getByRole('listbox', { name: 'Search envelopes' });
const readout = (page: Page) => page.getByTestId('search-list-readout');

async function openList(page: Page) {
  await opener(page).click();
  await expect(search(page)).toBeFocused();
}

test('opens with focus in the search field; a typed search filters and Enter picks its first match', async ({
  page,
}) => {
  await openGallery(page);
  await openList(page);
  // A text field, not a search field: the role specs find it by
  await expect(page.getByRole('searchbox')).toHaveCount(0);
  await expect(list(page).getByRole('group', { name: 'Everyday' })).toBeVisible();

  // Mixed case: the caller's lower-cased substring match
  await page.keyboard.type('fUeL');
  await expect(list(page).getByRole('option')).toHaveText(['No envelope', 'Fuel']);
  await page.keyboard.press('Enter');
  await expect(search(page)).toHaveCount(0);
  await expect(readout(page)).toHaveText('Chosen: fuel');
});

test('Enter with nothing typed picks nothing and leaves the list open', async ({ page }) => {
  await openGallery(page);
  await openList(page);
  await page.keyboard.press('Enter');
  await expect(search(page)).toBeFocused();
  await expect(readout(page)).toHaveText('Chosen: none');
});

test('ArrowDown from an empty search reaches the pinned row first; while searching it is skipped', async ({
  page,
}) => {
  await openGallery(page);
  await openList(page);
  await page.keyboard.type('rent');
  await page.keyboard.press('Enter');
  await expect(readout(page)).toHaveText('Chosen: rent');

  await openList(page);
  await page.keyboard.press('ArrowDown');
  const pinned = list(page).getByRole('option', { name: 'No envelope' });
  await expect(search(page)).toHaveAttribute(
    'aria-activedescendant',
    (await pinned.getAttribute('id'))!,
  );
  await page.keyboard.press('ArrowUp');
  await expect(pinned).toHaveAttribute('data-focused', 'true');
  await page.keyboard.press('Enter');
  await expect(readout(page)).toHaveText('Chosen: none');

  // While searching, the pinned row shows but the first match is the highlighted one
  await openList(page);
  await page.keyboard.type('o');
  await expect(pinned).toBeVisible();
  await expect(pinned).not.toHaveAttribute('data-focused', 'true');
  await expect(list(page).getByRole('option', { name: 'Groceries' })).toHaveAttribute(
    'data-focused',
    'true',
  );
});

test('a search with no match shows the empty text while the pinned row still shows', async ({
  page,
}) => {
  await openGallery(page);
  await openList(page);
  await page.keyboard.type('zzz');
  await expect(row(page).page().getByText('No envelopes found')).toBeVisible();
  await expect(list(page).getByRole('option')).toHaveText(['No envelope']);
  // Nothing to pick: Enter does nothing
  await page.keyboard.press('Enter');
  await expect(search(page)).toBeFocused();
  await expect(readout(page)).toHaveText('Chosen: none');
});

test('Escape and a click outside close with no pick; focus returns to the opening button', async ({
  page,
}) => {
  await openGallery(page);
  await openList(page);
  await page.keyboard.type('gro');
  await page.keyboard.press('Escape');
  await expect(search(page)).toHaveCount(0);
  await expect(opener(page)).toBeFocused();
  await expect(readout(page)).toHaveText('Chosen: none');

  await openList(page);
  // The popover's underlay takes a click outside, so nothing behind it acts on it
  await page.mouse.click(8, 8);
  await expect(search(page)).toHaveCount(0);
  await expect(readout(page)).toHaveText('Chosen: none');
});

test('a click on an option picks it', async ({ page }) => {
  await openGallery(page);
  await openList(page);
  await list(page).getByRole('option', { name: 'Power and gas' }).click();
  await expect(search(page)).toHaveCount(0);
  await expect(readout(page)).toHaveText('Chosen: power');
  await openList(page);
  await expect(list(page).getByRole('option', { name: 'Power and gas' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});
