import { Button } from '@/components/ui/button';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';

export function CouponCodeDialog({
  code,
  onClose,
}: {
  code: string | null;
  onClose: () => void;
}) {
  return (
    <CatalogDialog
      open={Boolean(code)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Coupon created"
      description="Copy the code now. Ordinary coupon list and detail requests show only the last four characters."
    >
      {code && (
        <div className="dialog-body marketing-coupon-code">
          <p className="catalog-id" aria-label="Generated coupon code">
            {code}
          </p>
          <div className="marketing-dialog-actions">
            <Button
              variant="secondary"
              onClick={() => void navigator.clipboard.writeText(code)}
            >
              Copy code
            </Button>
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      )}
    </CatalogDialog>
  );
}
