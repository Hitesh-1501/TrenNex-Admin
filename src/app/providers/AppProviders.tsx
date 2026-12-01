import type { ReactNode } from 'react';
import { AuthProvider } from '@/features/auth';
import { AuthorizationProvider } from '@/features/authorization';

/** Mounted only by the validated staging route tree. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <AuthorizationProvider>{children}</AuthorizationProvider>
    </AuthProvider>
  );
}
