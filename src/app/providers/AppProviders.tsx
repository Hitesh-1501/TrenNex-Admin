import type { ReactNode } from 'react';
import { AuthProvider } from '@/features/auth';
import { AuthorizationProvider } from '@/features/authorization';
import { AppCheckDiagnostic } from './AppCheckDiagnostic';

/** Mounted only by the validated staging route tree. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <>
      <AuthProvider>
        <AuthorizationProvider>{children}</AuthorizationProvider>
      </AuthProvider>
      {import.meta.env.DEV && <AppCheckDiagnostic />}
    </>
  );
}
