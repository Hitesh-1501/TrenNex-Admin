import { useState } from 'react';
import { useAuth } from '@/features/auth';
import { AuthLayout } from '@/layouts/AuthLayout';
import { useAuthorization } from '../hooks/useAuthorization';

export function AuthorizationError({ expired }: { expired: boolean }) {
  const { retry } = useAuthorization();
  const { signOut } = useAuth();
  const [signOutFailed, setSignOutFailed] = useState(false);
  return (
    <AuthLayout>
      <span className="eyebrow">SECURE ADMIN ACCESS</span>
      <h2>{expired ? 'Session expired.' : 'Authorization unavailable.'}</h2>
      <p role="alert">
        {expired
          ? 'Your administrator session could not be verified. Sign in again.'
          : 'The authorization service could not confirm access. Management pages are closed.'}
      </p>
      {signOutFailed && (
        <p role="alert">Unable to sign out right now. Please try again.</p>
      )}
      {!expired && (
        <button className="button button-primary" onClick={retry}>
          Retry verification
        </button>
      )}
      <button
        className="button button-secondary"
        onClick={() => {
          void signOut().catch(() => setSignOutFailed(true));
        }}
      >
        Sign out
      </button>
    </AuthLayout>
  );
}
