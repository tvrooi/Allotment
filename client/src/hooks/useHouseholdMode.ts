import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as serverApi from '../api/server';
import { useAuthStatus } from './useServer';

export { SIMPLE_PATH, simpleModeRedirect } from '../utils/householdMode';

// Household only mode (docs/HOUSEHOLDS.md): behind the multi-user gateway a person's whole app
// can be the phone-first household screen. The setting is stored in their budget (server side),
// so it follows them from phone to computer.

/** Whether the mode is on; only asked in multi-user mode (it isn't offered anywhere else) */
export function useHouseholdMode() {
  const { data: auth } = useAuthStatus();
  const multiUser = !!auth?.multiUser;
  const query = useQuery({
    queryKey: ['server-mode'],
    queryFn: serverApi.getServerMode,
    staleTime: 60_000,
    enabled: multiUser,
  });
  return {
    householdOnly: multiUser && !!query.data?.householdOnly,
    available: multiUser && !!query.data?.available,
    /** Still finding out: a multi-user page waits rather than flash the full app */
    isLoading: multiUser && query.isLoading,
  };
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
