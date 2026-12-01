export type SessionIdentity = Readonly<{ uid: string; email: string | null }>;

export type AuthClient = {
  subscribe: (listener: (user: SessionIdentity | null) => void) => () => void;
  signIn: (email: string, password: string) => Promise<SessionIdentity>;
  sendReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export type SessionState =
  | {
      status: 'initializing' | 'signed-out' | 'authenticating' | 'failure';
      user: null;
    }
  | { status: 'authorization-pending'; user: SessionIdentity };

export type AuthContextValue = {
  session: SessionState;
  signIn: (email: string, password: string) => Promise<void>;
  sendReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};
