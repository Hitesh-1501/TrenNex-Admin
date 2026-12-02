import type { Permission } from '../utils/permissions';

export type AdminSession = Readonly<{
  schemaVersion: 1;
  uid: string;
  role: 'admin';
  scopes: readonly Permission[];
  grantVersion: number;
  verifiedAt: number;
}>;

export type AuthorizationState =
  | {
      status: 'signed-out' | 'verifying' | 'denied' | 'unavailable' | 'expired';
      session: null;
    }
  | { status: 'authorized'; session: AdminSession };

export type AuthorizationClient = {
  verify: (uid: string) => Promise<AdminSession>;
  subscribeTokenChanges: (uid: string, listener: () => void) => () => void;
};

export type AuthorizationContextValue = {
  state: AuthorizationState;
  retry: () => void;
  failClosed: (kind: 'denied' | 'expired') => void;
};
