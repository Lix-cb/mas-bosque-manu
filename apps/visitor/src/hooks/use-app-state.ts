import { useContext } from 'react';

import { AppStateContext, type AppStateValue } from '@/context/app-state';

/** Returns the visitor app state. Must be called inside `<AppStateProvider>`. */
export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside <AppStateProvider>.');
  return ctx;
}
