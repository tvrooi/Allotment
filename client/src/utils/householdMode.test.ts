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
        mode: { householdOnly: true, available: true },
        isLoading: false,
        offlineRestored: true,
      }),
    ).toEqual({ householdOnly: true, available: true, isLoading: false });
  });

  it('stays in full mode on an offline reload when the saved copy had householdOnly off or unset', () => {
    expect(
      resolveHouseholdMode({
        multiUser: undefined,
        mode: { householdOnly: false, available: true },
        isLoading: false,
        offlineRestored: true,
      }),
    ).toEqual({ householdOnly: false, available: true, isLoading: false });

    expect(
      resolveHouseholdMode({
        multiUser: undefined,
        mode: undefined,
        isLoading: false,
        offlineRestored: true,
      }),
    ).toEqual({ householdOnly: false, available: false, isLoading: false });
  });

  it('never enables householdOnly when live auth reports single-user mode', () => {
    expect(
      resolveHouseholdMode({
        multiUser: false,
        mode: { householdOnly: true, available: true },
        isLoading: false,
        offlineRestored: true,
      }),
    ).toEqual({ householdOnly: false, available: false, isLoading: false });
  });

  it('waits while multi-user server-mode is loading live', () => {
    expect(
      resolveHouseholdMode({
        multiUser: true,
        mode: undefined,
        isLoading: true,
        offlineRestored: false,
      }),
    ).toEqual({ householdOnly: false, available: false, isLoading: true });
  });
});
