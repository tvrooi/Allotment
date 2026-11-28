import { describe, expect, it } from 'vitest';
import { resolveHouseholdMode, SIMPLE_PATH, simpleModeRedirect } from './householdMode';

describe('simpleModeRedirect', () => {
  it('redirects every route except /split when householdOnly is on', () => {
    expect(simpleModeRedirect(true, '/budget')).toBe(SIMPLE_PATH);
    expect(simpleModeRedirect(true, '/')).toBe(SIMPLE_PATH);
    expect(simpleModeRedirect(true, SIMPLE_PATH)).toBeNull();
    expect(simpleModeRedirect(false, '/budget')).toBeNull();
  });
});

describe('resolveHouseholdMode', () => {
  it('keeps Household only active on an offline reload from the restored copy', () => {
    expect(
      resolveHouseholdMode({
        multiUser: undefined,
        authError: true,
        mode: { householdOnly: true, available: true },
        modePending: false,
        offlineRestored: true,
      }),
    ).toEqual({ householdOnly: true, available: true, isLoading: false });
  });

  it('waits while online auth is still loading when the restored copy had householdOnly on', () => {
    expect(
      resolveHouseholdMode({
        multiUser: undefined,
        authError: false,
        mode: { householdOnly: true, available: true },
        modePending: false,
        offlineRestored: true,
      }),
    ).toEqual({ householdOnly: false, available: true, isLoading: true });
  });

  it('stays in full mode on an offline reload when the saved copy had householdOnly off or unset', () => {
    expect(
      resolveHouseholdMode({
        multiUser: undefined,
        authError: true,
        mode: { householdOnly: false, available: true },
        modePending: false,
        offlineRestored: true,
      }),
    ).toEqual({ householdOnly: false, available: true, isLoading: false });

    expect(
      resolveHouseholdMode({
        multiUser: undefined,
        authError: true,
        mode: undefined,
        modePending: false,
        offlineRestored: true,
      }),
    ).toEqual({ householdOnly: false, available: false, isLoading: false });
  });

  it('never enables householdOnly when live auth reports single-user mode', () => {
    expect(
      resolveHouseholdMode({
        multiUser: false,
        authError: false,
        mode: { householdOnly: true, available: true },
        modePending: false,
        offlineRestored: true,
      }),
    ).toEqual({ householdOnly: false, available: false, isLoading: false });
  });

  it('waits while multi-user server-mode is loading live', () => {
    expect(
      resolveHouseholdMode({
        multiUser: true,
        authError: false,
        mode: { householdOnly: true, available: true },
        modePending: true,
        offlineRestored: true,
      }),
    ).toEqual({ householdOnly: false, available: false, isLoading: true });
  });
});
