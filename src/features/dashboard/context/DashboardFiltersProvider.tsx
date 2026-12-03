import { useState, type ReactNode } from 'react';
import { dashboardDefaults } from '../utils/dashboard';
import type { DashboardOptions } from '../types/dashboard.types';
import { DashboardFiltersContext } from './DashboardFiltersContext';

/** Mounted for the authenticated identity, across routine grant rechecks. */
export function DashboardFiltersProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [options, setOptions] = useState<DashboardOptions>(dashboardDefaults);
  return (
    <DashboardFiltersContext.Provider value={{ options, setOptions }}>
      {children}
    </DashboardFiltersContext.Provider>
  );
}
