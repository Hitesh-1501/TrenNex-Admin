import { AlertCircle, CloudOff, Inbox, LockKeyhole } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';

export function EmptyState({
  title = 'Nothing to show yet',
  description = 'Real activity will appear after the secure data connection is built.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="state">
      <Inbox size={27} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="state">
      <AlertCircle size={27} aria-hidden="true" />
      <h3>Preview state unavailable</h3>
      <p>This is a component demonstration. No network request was made.</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try preview again
        </Button>
      )}
    </div>
  );
}

export function OfflineState() {
  return (
    <div className="state">
      <CloudOff size={27} aria-hidden="true" />
      <h3>Offline preview</h3>
      <p>This foundation works locally. Live data is not connected in C1.</p>
    </div>
  );
}

export function UnauthorizedState() {
  return (
    <div className="state large-state">
      <LockKeyhole size={30} aria-hidden="true" />
      <span className="eyebrow">Access state preview</span>
      <h1>Authorization is not available yet</h1>
      <p>
        Administrator sign-in and server-verified permissions arrive in C2. This
        local design preview cannot access protected data.
      </p>
      <Link className="button button-secondary" to="/">
        Return to overview
      </Link>
    </div>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="skeleton-stack" role="status" aria-label="Loading preview">
      {Array.from({ length: lines }, (_, index) => (
        <div className="skeleton" key={index} />
      ))}
    </div>
  );
}
