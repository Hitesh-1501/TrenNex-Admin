import type { ReactNode } from 'react';
import { AuthProvider } from '@/features/auth';

/** Mounted only by the validated staging route tree. */
export function AppProviders({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
