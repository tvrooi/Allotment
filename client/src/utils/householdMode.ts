// Household only mode's routing, kept apart from the hooks so it can be tested on its own

/** The simple screen, the only page while the mode is on */
export const SIMPLE_PATH = '/split';

/** Where a page must go while the mode is on (every page but the simple screen), or null */
export function simpleModeRedirect(householdOnly: boolean, pathname: string): string | null {
  if (!householdOnly || pathname === SIMPLE_PATH) return null;
  return SIMPLE_PATH;
}
