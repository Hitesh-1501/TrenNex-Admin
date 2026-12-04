import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import {
  CatalogViewContext,
  initialCategories,
  initialBrands,
  initialProducts,
  type CatalogAttempt,
  type CatalogAttemptSlot,
} from './CatalogViewContext';

export function CatalogViewProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState(initialCategories);
  const [brands, setBrands] = useState(initialBrands);
  const [products, setProducts] = useState(initialProducts);
  const [variantViews, setVariantViews] = useState({});
  const [attempts, setAttempts] = useState<
    Partial<Record<CatalogAttemptSlot, CatalogAttempt>>
  >({});
  const recordAttempt = useCallback(
    (slot: CatalogAttemptSlot, attempt: CatalogAttempt) => {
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
  const { session: identity } = useAuth();
  const { state } = useAuthorization();
  const fingerprint =
    state.status === 'authorized' && state.session.uid === identity.user?.uid
      ? `${state.session.uid}:${state.session.grantVersion}:${[...state.session.scopes].sort().join(',')}`
      : null;
  const previous = useRef<string | null>(null);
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
      {children}
    </CatalogViewContext.Provider>
  );
}
