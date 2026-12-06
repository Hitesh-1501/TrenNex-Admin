import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import { catalogMessage } from '@/lib/catalog/catalog';
import {
  CatalogViewContext,
  initialCategories,
  initialBrands,
  initialProducts,
  type CatalogAttempt,
  type CatalogAttemptSlot,
} from './CatalogViewContext';
import {
  forgetAttempt,
  reconcileOperation,
  recoveryFor,
  rememberAttempt,
  type RecoveryMarker,
} from './recovery';

const attemptLabels: Record<CatalogAttemptSlot, string> = {
  categorySave: 'Category save',
  brandSave: 'Brand save',
  categoryActive: 'Category status change',
  brandActive: 'Brand status change',
  productSave: 'Product save',
  variantSave: 'Variant save',
  variantActive: 'Variant status change',
  productPublish: 'Product publication',
  productArchive: 'Product archive',
};

export function CatalogViewProvider({
  children,
  onConfirmed,
}: {
  children: ReactNode;
  onConfirmed?: () => void;
}) {
  const [categories, setCategories] = useState(initialCategories);
  const [brands, setBrands] = useState(initialBrands);
  const [products, setProducts] = useState(initialProducts);
  const [variantViews, setVariantViews] = useState({});
  const [attempts, setAttempts] = useState<
    Partial<Record<CatalogAttemptSlot, CatalogAttempt>>
  >({});
  const { session: identity } = useAuth();
  const { state } = useAuthorization();
  const fingerprint =
    state.status === 'authorized' && state.session.uid === identity.user?.uid
      ? `${state.session.uid}:${state.session.grantVersion}:${[...state.session.scopes].sort().join(',')}`
      : null;
  const [recovery, setRecovery] = useState<{
    owner: string | null;
    markers: RecoveryMarker[];
  }>(() => ({
    owner: fingerprint,
    markers: fingerprint ? recoveryFor(fingerprint) : [],
  }));
  const restored =
    recovery.owner === fingerprint
      ? recovery.markers
      : fingerprint
        ? recoveryFor(fingerprint)
        : [];
  const [reconciling, setReconciling] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState('');
  const currentFingerprint = useRef(fingerprint);
  useLayoutEffect(() => {
    currentFingerprint.current = fingerprint;
  }, [fingerprint]);
  if (recovery.owner !== fingerprint) {
    setRecovery({
      owner: fingerprint,
      markers: fingerprint ? recoveryFor(fingerprint) : [],
    });
    setRecoveryMessage('');
  }
  const recordAttempt = useCallback(
    (slot: CatalogAttemptSlot, attempt: CatalogAttempt) => {
      rememberAttempt(attempt.owner, slot, attempt.operationId);
      setAttempts((current) => ({ ...current, [slot]: attempt }));
    },
    [],
  );
  const settleAttempt = useCallback(
    (
      slot: CatalogAttemptSlot,
      operationId: string,
      status: 'uncertain' | null,
    ) => {
      if (!status) forgetAttempt(operationId);
      setAttempts((current) => {
        if (current[slot]?.operationId !== operationId) return current;
        const next = { ...current };
        if (status) next[slot] = { ...current[slot], status } as CatalogAttempt;
        else delete next[slot];
        return next;
      });
    },
    [],
  );
  const previous = useRef<string | null>(null);
  const reconcile = async () => {
    if (!fingerprint || !restored.length || reconciling) return;
    const operationId = restored[0].operationId;
    const owner = fingerprint;
    setReconciling(true);
    setRecoveryMessage('');
    try {
      const result = await reconcileOperation(operationId);
      if (currentFingerprint.current !== owner) return;
      if (result.result.state === 'COMMITTED') {
        forgetAttempt(operationId);
        setAttempts((current) => {
          const next = { ...current };
          for (const slot of Object.keys(next) as CatalogAttemptSlot[]) {
            if (next[slot]?.operationId === operationId) delete next[slot];
          }
          return next;
        });
        onConfirmed?.();
        setRecovery({ owner, markers: recoveryFor(owner) });
        setRecoveryMessage(
          'The trusted backend confirmed the operation. Catalog data is refreshing.',
        );
      } else {
        setRecoveryMessage(
          'The operation is not confirmed. It may still be in flight. Keep this operation ID and request operator reconciliation before a new change.',
        );
      }
    } catch (error) {
      if (currentFingerprint.current === owner)
        setRecoveryMessage(catalogMessage(error));
    } finally {
      setReconciling(false);
    }
  };
  useEffect(() => {
    if (fingerprint && previous.current && fingerprint !== previous.current) {
      setCategories(initialCategories);
      setBrands(initialBrands);
      setProducts(initialProducts);
      setVariantViews({});
      setAttempts({});
    }
    if (fingerprint) previous.current = fingerprint;
  }, [fingerprint]);
  return (
    <CatalogViewContext.Provider
      value={{
        categories,
        setCategories,
        brands,
        setBrands,
        products,
        setProducts,
        variantViews,
        setVariantViews,
        attempts,
        recordAttempt,
        settleAttempt,
      }}
    >
      {restored.length ? (
        <section className="surface catalog-state" role="alert">
          <h1>Catalog operation requires reconciliation</h1>
          <p>
            A prior catalog change has an unconfirmed response. New catalog
            changes are paused until the trusted backend confirms its outcome.
          </p>
          <p className="catalog-id">
            {attemptLabels[restored[0].slot]} · Operation{' '}
            {restored[0].operationId}
          </p>
          {recoveryMessage && <p role="status">{recoveryMessage}</p>}
          <Button
            busy={reconciling}
            busyLabel="Checking status…"
            onClick={() => void reconcile()}
          >
            Check trusted operation status
          </Button>
        </section>
      ) : (
        children
      )}
    </CatalogViewContext.Provider>
  );
}
