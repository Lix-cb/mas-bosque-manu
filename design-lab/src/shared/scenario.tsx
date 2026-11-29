import { createContext, useContext, type ReactNode } from 'react';

/**
 * Which moment the screens show: the park server reachable, or out of reach. The lab
 * switches it for every frame at once, so the three proposals are compared on the same
 * degraded state.
 */
export type Scenario = 'normal' | 'sin-conexion';

export const SCENARIO_LABEL: Record<Scenario, string> = {
  normal: 'Con servidor',
  'sin-conexion': 'Sin conexión',
};

const ScenarioContext = createContext<Scenario>('normal');

export function ScenarioProvider({ value, children }: { value: Scenario; children: ReactNode }) {
  return <ScenarioContext.Provider value={value}>{children}</ScenarioContext.Provider>;
}

/** True when the screens should show the park server out of reach. */
export function useOffline(): boolean {
  return useContext(ScenarioContext) === 'sin-conexion';
}
