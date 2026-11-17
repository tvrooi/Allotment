import { expect, type Locator, type Page } from '@playwright/test';

// Helpers for the gallery project (the development-only controls gallery, served from its own
// build on GALLERY_PORT). The gallery has no server or budget, so these use Playwright's own
// `test`, not the desktop suite's fixtures.

export type GalleryTheme = 'light' | 'dark';
/** The two widths the gallery is checked at: a desktop window and a phone (iPhone 13/14) */
export type GalleryWidth = 1280 | 390;

const HEIGHT: Record<GalleryWidth, number> = { 1280: 800, 390: 844 };

/**
 * Opens the gallery at the given width and theme. Every test calls it, so no test depends on
 * the viewport or theme another one left.
 */
export async function openGallery(
  page: Page,
  { theme = 'light', width = 1280 }: { theme?: GalleryTheme; width?: GalleryWidth } = {},
) {
  await page.setViewportSize({ width, height: HEIGHT[width] });
  // A fresh page follows the device's theme: pin it light, then switch when dark is asked for
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/dev/controls');
  await expect(page.getByRole('heading', { level: 1, name: 'Controls gallery' })).toBeVisible();
  const toDark = page.getByRole('button', { name: 'Switch to dark theme' });
  await expect(toDark).toBeVisible();
  if (theme === 'dark') {
    await toDark.click();
    await expect(page.locator('html')).toHaveClass(/(^|\s)dark(\s|$)/);
  }
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** One specimen row: the group named "<Control>, <State>", for example "Switch, Disabled" */
export function specimen(page: Page, control: string, state: string) {
  return page.getByRole('group', { name: `${control}, ${state}`, exact: true });
}

/**
 * Whether this run compares screenshots. The committed baselines are Linux images (CI's
 * platform) and macOS draws type differently, so pixel tests run on Linux only: in CI, and on a
 * Mac through e2e/gallery-baselines.sh. Every functional gallery test runs everywhere.
 */
export const PIXELS = process.platform === 'linux';

/** Compares one part of the gallery with its committed baseline, once the fonts have loaded */
export async function expectScreenshot(locator: Locator, name: string) {
  await locator.page().evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(locator).toHaveScreenshot(`${name}.png`);
}
