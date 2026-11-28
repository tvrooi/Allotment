// Household only mode's routing, kept apart from the hooks so it can be tested on its own

/** The simple screen, the only page while the mode is on */
export const SIMPLE_PATH = '/split';

/** Where a page must go while the mode is on (every page but the simple screen), or null */
export function simpleModeRedirect(householdOnly: boolean, pathname: string): string | null {
  if (!householdOnly || pathname === SIMPLE_PATH) return null;
  return SIMPLE_PATH;
}

/**
 * Resolves Household only mode from live auth + server-mode, or from the person's restored
 * offline copy when reloading without the server (auth-status unavailable).
 */
export function resolveHouseholdMode(input: {
  /** Live auth.multiUser, or undefined when auth-status has not loaded (e.g. offline reload) */
  multiUser: boolean | undefined;
  mode: { householdOnly: boolean; available: boolean } | undefined;
  isLoading: boolean;
  offlineRestored: boolean;
}): { householdOnly: boolean; available: boolean; isLoading: boolean } {
  if (input.multiUser === false) {
    return { householdOnly: false, available: false, isLoading: false };
  }
  if (input.multiUser === true) {
    return {
      householdOnly: !!input.mode?.householdOnly,
      available: !!input.mode?.available,
      isLoading: input.isLoading,
    };
  }
  if (input.offlineRestored && input.mode) {
    return {
      householdOnly: !!input.mode.householdOnly,
      available: !!input.mode.available,
      isLoading: false,
    };
  }
  return { householdOnly: false, available: false, isLoading: false };
}
