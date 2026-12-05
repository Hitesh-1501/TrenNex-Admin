import { Button } from '@/components/ui/button';

export function CatalogRecoveryNotice({
  label,
  status,
  onResume,
}: {
  label: string;
  status: 'pending' | 'uncertain';
  onResume: () => void;
}) {
  return (
    <div role="status" className="catalog-notice">
      <p>
        {status === 'pending'
          ? `${label} is still awaiting confirmation.`
          : `${label} could not be confirmed. Retry the same operation before starting another change.`}
      </p>
      <Button
        variant="secondary"
        disabled={status === 'pending'}
        onClick={onResume}
      >
        Review and retry
      </Button>
    </div>
  );
}
