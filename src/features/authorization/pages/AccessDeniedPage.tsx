import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/features/auth';

export function AccessDeniedPage({
  routeDenied = false,
}: {
  routeDenied?: boolean;
}) {
  const { signOut } = useAuth();
  const [signOutFailed, setSignOutFailed] = useState(false);
  return (
    <div className="state large-state" role="alert">
      <span className="eyebrow">ACCESS DENIED</span>
      <h1>
        {routeDenied
          ? 'This area is outside your permissions.'
          : 'Administrator access is unavailable.'}
      </h1>
      <p>
        {routeDenied
          ? 'Your verified administrator scope does not include this area.'
          : 'Your identity was confirmed, but an active administrator grant was not verified.'}
      </p>
      {signOutFailed && <p>Unable to sign out right now. Please try again.</p>}
      {routeDenied && (
        <Link className="button button-secondary" to="/">
          Return to overview
        </Link>
      )}
      <button
        className="button button-primary"
        onClick={() => {
          void signOut().catch(() => setSignOutFailed(true));
        }}
      >
        Sign out
      </button>
    </div>
  );
}
