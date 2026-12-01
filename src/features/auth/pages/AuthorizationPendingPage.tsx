import { useState } from 'react';
import { Navigate } from 'react-router';
import { AuthLayout } from '@/layouts/AuthLayout';
import { useAuth } from '../hooks/useAuth';
import { authErrorMessage } from '../utils/auth.errors';

export function AuthorizationPendingPage() {
  const { session, signOut } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (session.status !== 'authorization-pending')
    return <Navigate to="/login" replace />;
  return (
    <AuthLayout>
      <span className="eyebrow">IDENTITY CONFIRMED</span>
      <h2>Authorization pending.</h2>
      <p>
        Administrator access has not yet been verified. Management pages remain
        unavailable until server authorization is in place.
      </p>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="button button-primary auth-submit"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await signOut();
          } catch (cause) {
            setError(authErrorMessage(cause, 'sign-out'));
            setBusy(false);
          }
        }}
      >
        Sign out
      </button>
    </AuthLayout>
  );
}
