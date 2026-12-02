import { AlertTriangle, CloudOff, DatabaseZap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DashboardFailureKind } from '../types/dashboard.types';

export function DashboardState({
  kind,
  retry,
}: {
  kind: DashboardFailureKind | 'no-scopes';
  retry?: () => void;
}) {
  const content = {
    'no-scopes': [
      'No dashboard metrics in your grant',
      'Your current administrator scopes do not include catalog, inventory, orders or promotions.',
    ],
    offline: [
      'You are offline',
      'Reconnect and retry to load current dashboard data.',
    ],
    unavailable: [
      'Dashboard service unavailable',
      'The trusted dashboard service is not available. It may not be deployed to staging yet.',
    ],
    'invalid-response': [
      'Dashboard data unavailable',
      'The service returned data that did not match the approved contract.',
    ],
    'invalid-argument': [
      'Dashboard options unavailable',
      'The service rejected these dashboard options.',
    ],
    expired: ['Session expired', 'Sign in again to continue.'],
    denied: [
      'Administrator access unavailable',
      'Your current grant does not permit this request.',
    ],
  }[kind];
  const Icon =
    kind === 'offline'
      ? CloudOff
      : kind === 'no-scopes'
        ? DatabaseZap
        : AlertTriangle;
  return (
    <div
      className="surface state dashboard-state"
      role={kind === 'no-scopes' ? 'status' : 'alert'}
    >
      <Icon size={27} aria-hidden="true" />
      <h3>{content[0]}</h3>
      <p>{content[1]}</p>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}
