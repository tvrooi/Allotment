import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as serverApi from '../api/server';
import { useOfflineCopy } from '../offline/snapshot';
import { resolveHouseholdMode } from '../utils/householdMode';
import { useAuthStatus } from './useServer';

export { SIMPLE_PATH, simpleModeRedirect } from '../utils/householdMode';

// Household only mode (docs/HOUSEHOLDS.md): behind the multi-user gateway a person's whole app
// can be the phone-first household screen. The setting is stored in their budget (server side),
// so it follows them from phone to computer, and is saved in their offline copy so an offline
// reload stays in Household only mode with their cached balances and recent entries.

/** Whether the mode is on; only asked in multi-user mode (it isn't offered anywhere else) */
export function useHouseholdMode() {
  const { data: auth } = useAuthStatus();
  const offlineRestored = useOfflineCopy((s) => s.restored);
  const multiUser = auth ? !!auth.multiUser : undefined;
  const query = useQuery({
    queryKey: ['server-mode'],
    queryFn: serverApi.getServerMode,
    staleTime: 60_000,
    enabled: multiUser === true,
  });
  return resolveHouseholdMode({
    multiUser,
    mode: query.data,
    isLoading: query.isLoading,
    offlineRestored,
  });
}

export function useSetHouseholdMode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (householdOnly: boolean) => serverApi.setServerMode(householdOnly),
    onSuccess: (mode) => {
      qc.setQueryData(['server-mode'], mode);
      void qc.invalidateQueries({ queryKey: ['server-mode'] });
    },
  });
}
