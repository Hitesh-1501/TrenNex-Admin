import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthorization } from '@/features/authorization';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import {
  CatalogLoading,
  CatalogStatus,
} from '@/components/catalog/CatalogStates';
import { CatalogFailure, catalogOwner } from '@/lib/catalog/catalog';
import { StockAdjustmentDialog } from '../components/StockAdjustmentDialog';
import { MovementHistory } from '../components/MovementHistory';
import {
  useInventoryDetail,
  useInventoryList,
  useStockAdjustment,
} from '../hooks/useInventory';
import type { InventoryRow } from '../schemas/inventory.schema';
import {
  reconcileStockOperation,
  type StockAdjustment,
} from '../services/inventory.service';
import {
  normalizedProductPrefix,
  normalizedSkuPrefix,
} from '../utils/adjustment';
import {
  forgetInventoryOperation,
  recoveryFor,
  rememberInventoryOperation,
} from '../utils/recovery';
import { inventoryMessage } from '../utils/message';

type Attempt = { owner: string; request: StockAdjustment };
export function InventoryPage() {
  const { failClosed } = useAuthorization();
  const [productInput, setProductInput] = useState('');
  const [skuInput, setSkuInput] = useState('');
  const [productPrefix, setProductPrefix] = useState('');
  const [skuPrefix, setSkuPrefix] = useState('');
  const [active, setActive] = useState<'active' | 'inactive' | 'all'>('active');
  const [stockState, setStockState] = useState<
    'all' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'
  >('all');
  const [selected, setSelected] = useState<InventoryRow | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [notice, setNotice] = useState('');
  const [checking, setChecking] = useState(false);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const inFlight = useRef(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const product = normalizedProductPrefix(productInput);
      const sku = normalizedSkuPrefix(skuInput);
      if (!productInput.trim() || product) setProductPrefix(product);
      if (!skuInput.trim() || sku) setSkuPrefix(sku);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [productInput, skuInput]);
  const inventory = useInventoryList({
    limit: 25,
    ...(productPrefix ? { productPrefix } : {}),
    ...(skuPrefix ? { skuPrefix } : {}),
    ...(active !== 'all' ? { active: active === 'active' } : {}),
    ...(stockState !== 'all' ? { stockState } : {}),
  });
  const owner = inventory.session ? catalogOwner(inventory.session) : null;
  const [marker, setMarker] = useState(() =>
    owner ? recoveryFor(owner) : null,
  );
  const currentMarker = owner
    ? marker?.owner === owner
      ? marker
      : recoveryFor(owner)
    : null;
  const detail = useInventoryDetail(selected?.variantId ?? null);
  const mutation = useStockAdjustment();
  const rows =
    inventory.query.data?.pages.flatMap((page) => page.result.items) ?? [];
  const latest = detail.data?.result.inventory ?? selected;
  const refresh = () => void inventory.query.refetch({ cancelRefetch: false });
  const committed = (operationId: string, result: InventoryRow) => {
    if (!owner) return;
    forgetInventoryOperation(owner, operationId);
    setMarker(null);
    setAttempt(null);
    setAdjusting(false);
    if (selected?.variantId === result.variantId) setSelected(result);
    setNotice(
      `Stock change confirmed for ${result.sku}. Inventory data is refreshing.`,
    );
    void inventory.query.refetch({ cancelRefetch: false });
    if (selected?.variantId === result.variantId)
      void detail.refetch({ cancelRefetch: false });
  };
  const send = async (request: StockAdjustment, requestOwner: string) => {
    if (inFlight.current || checking || owner !== requestOwner) return;
    inFlight.current = true;
    try {
      const response = await mutation.mutateAsync(request);
      if (owner === requestOwner)
        committed(request.operationId, response.result.inventory);
    } catch (error) {
      if (owner !== requestOwner) return;
      setNotice(inventoryMessage(error));
      if (
        error instanceof CatalogFailure &&
        ![
          'uncertain',
          'offline',
          'invalid-response',
          'denied',
          'expired',
        ].includes(error.kind)
      ) {
        forgetInventoryOperation(requestOwner, request.operationId);
        setMarker(null);
        setAttempt(null);
        if (error.kind === 'conflict')
          void detail.refetch({ cancelRefetch: false });
      }
    } finally {
      inFlight.current = false;
    }
  };
  const adjust = async (request: Omit<StockAdjustment, 'operationId'>) => {
    if (!owner || currentMarker || inFlight.current || mutation.isPending)
      return;
    const operationId = crypto.randomUUID();
    try {
      rememberInventoryOperation({
        owner,
        variantId: request.variantId,
        operationId,
      });
    } catch {
      setNotice(
        'Unable to protect this operation for recovery. No stock change was sent.',
      );
      return;
    }
    const full = { ...request, operationId };
    setMarker({ owner, variantId: request.variantId, operationId });
    setAttempt({ owner, request: full });
    await send(full, owner);
  };
  const reconcile = async () => {
    if (!currentMarker || !owner || checking || inFlight.current) return;
    const operationId = currentMarker.operationId;
    setChecking(true);
    try {
      const result = (await reconcileStockOperation(operationId)).result;
      if (result.state === 'COMMITTED') {
        committed(operationId, result.response.inventory);
        setNotice(
          'Trusted backend confirmed the stock change. Inventory data is refreshing.',
        );
      } else
        setNotice(
          'This operation is still unconfirmed. Keep its ID. Retry the exact action in this tab if available, or request operator reconciliation before a new change.',
        );
    } catch (error) {
      if (
        error instanceof CatalogFailure &&
        (error.kind === 'denied' || error.kind === 'expired')
      )
        failClosed(error.kind);
      setNotice(inventoryMessage(error));
    } finally {
      setChecking(false);
    }
  };
  return (
    <div className="page-stack catalog-page inventory-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">INVENTORY / STAGING</span>
          <h1>Inventory</h1>
          <p>Review variant stock and record trusted adjustments.</p>
        </div>
        <Button
          variant="secondary"
          busy={inventory.query.isFetching}
          busyLabel="Refreshing…"
          onClick={refresh}
        >
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </Button>
      </header>
      <div className="catalog-toolbar inventory-toolbar">
        <label>
          Product name prefix
          <input
            className="field"
            value={productInput}
            maxLength={80}
            placeholder="Name begins with…"
            onChange={(event) => setProductInput(event.target.value)}
          />
        </label>
        <label>
          SKU prefix
          <input
            className="field"
            value={skuInput}
            maxLength={80}
            placeholder="SKU begins with…"
            onChange={(event) => setSkuInput(event.target.value)}
          />
        </label>
        <label>
          Variant status
          <select
            className="field"
            value={active}
            onChange={(event) => setActive(event.target.value as typeof active)}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="all">All</option>
          </select>
        </label>
        <label>
          Stock state
          <select
            className="field"
            value={stockState}
            onChange={(event) =>
              setStockState(event.target.value as typeof stockState)
            }
          >
            <option value="all">All stock states</option>
            <option value="IN_STOCK">In stock</option>
            <option value="LOW_STOCK">Low stock</option>
            <option value="OUT_OF_STOCK">Out of stock</option>
          </select>
        </label>
      </div>
      {((productInput.trim() && !normalizedProductPrefix(productInput)) ||
        (skuInput.trim() && !normalizedSkuPrefix(skuInput))) && (
        <p role="alert" className="catalog-error">
          Search prefixes must start with a letter or number and use supported
          characters.
        </p>
      )}
      {notice && (
        <p role="status" className="catalog-note">
          {notice}
        </p>
      )}
      {currentMarker && (
        <div className="surface catalog-state" role="alert">
          <h2>Inventory operation requires reconciliation</h2>
          <p>
            New stock changes are paused until the trusted backend confirms this
            operation.
          </p>
          <span className="catalog-id">
            Operation {currentMarker.operationId}
          </span>
          <div className="inventory-actions">
            <Button
              variant="secondary"
              busy={checking}
              busyLabel="Checking…"
              onClick={() => void reconcile()}
            >
              Check trusted status
            </Button>
            {attempt?.request.operationId === currentMarker.operationId && (
              <Button
                variant="secondary"
                busy={mutation.isPending || checking}
                busyLabel="Retrying…"
                onClick={() => void send(attempt.request, attempt.owner)}
              >
                Retry same action
              </Button>
            )}
          </div>
        </div>
      )}
      {inventory.query.isPending && (
        <CatalogLoading label="Loading inventory" rows={5} />
      )}
      {inventory.query.isError && !inventory.query.data && (
        <div className="surface catalog-state" role="alert">
          <h2>Inventory unavailable</h2>
          <p>{inventoryMessage(inventory.query.error)}</p>
          <Button variant="secondary" onClick={refresh}>
            Retry
          </Button>
        </div>
      )}
      {inventory.query.isError && inventory.query.data && (
        <p role="alert" className="catalog-error">
          Refresh failed. Showing an earlier inventory snapshot.
        </p>
      )}
      {inventory.query.isFetching && inventory.query.data && (
        <p role="status" className="catalog-note">
          Refreshing inventory…
        </p>
      )}
      {inventory.query.data && (
        <section
          className="surface catalog-surface"
          aria-label="Inventory records"
        >
          {rows.length ? (
            <div className="catalog-table-scroll">
              <table className="catalog-table inventory-table">
                <thead>
                  <tr>
                    <th scope="col">Product / variant</th>
                    <th scope="col">SKU</th>
                    <th scope="col">On hand</th>
                    <th scope="col">Reserved</th>
                    <th scope="col">Available</th>
                    <th scope="col">Threshold</th>
                    <th scope="col">Stock state</th>
                    <th scope="col">Updated</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.variantId}>
                      <td>
                        <strong>{row.productName}</strong>
                        <span>
                          {row.variantName} · {row.productStatus}
                        </span>
                        <CatalogStatus active={row.active} />
                      </td>
                      <td className="inventory-sku">{row.sku}</td>
                      <td>{row.onHand}</td>
                      <td>{row.reserved}</td>
                      <td>
                        <strong>{row.available}</strong>
                      </td>
                      <td>{row.lowStockThreshold}</td>
                      <td>
                        <span
                          className={`inventory-stock inventory-stock-${row.stockState.toLowerCase().replaceAll('_', '-')}`}
                        >
                          {row.stockState.replaceAll('_', ' ').toLowerCase()}
                        </span>
                      </td>
                      <td>
                        {row.updatedAt
                          ? new Date(row.updatedAt).toLocaleString()
                          : 'Unknown'}
                      </td>
                      <td>
                        <Button
                          variant="secondary"
                          onClick={() => setSelected(row)}
                        >
                          Details
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="catalog-empty">
              <h2>
                {inventory.query.hasNextPage
                  ? 'No matches in loaded pages yet'
                  : 'No inventory in this view'}
              </h2>
              <p>
                {inventory.query.hasNextPage
                  ? 'This filter can produce short or empty pages. Continue searching.'
                  : 'Try another search or filter.'}
              </p>
            </div>
          )}
          {inventory.query.hasNextPage && (
            <div className="catalog-pager">
              <Button
                variant="secondary"
                busy={inventory.query.isFetchingNextPage}
                busyLabel="Loading…"
                onClick={() => void inventory.query.fetchNextPage()}
              >
                Load next inventory page
              </Button>
            </div>
          )}
        </section>
      )}
      <CatalogDialog
        open={Boolean(selected) && !adjusting}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={
          selected
            ? `${selected.productName} / ${selected.variantName}`
            : 'Inventory details'
        }
        description="Current trusted stock and movement history"
      >
        {selected && (
          <div className="inventory-detail">
            {detail.isPending && (
              <CatalogLoading label="Loading inventory details" rows={2} />
            )}
            {detail.isError && (
              <p role="alert" className="catalog-error">
                {inventoryMessage(detail.error)}{' '}
                <Button
                  variant="secondary"
                  onClick={() => void detail.refetch()}
                >
                  Retry
                </Button>
              </p>
            )}
            {latest && (
              <>
                <div className="inventory-quantities">
                  <div>
                    <span>On hand</span>
                    <strong>{latest.onHand}</strong>
                  </div>
                  <div>
                    <span>Reserved</span>
                    <strong>{latest.reserved}</strong>
                  </div>
                  <div>
                    <span>Available</span>
                    <strong>{latest.available}</strong>
                  </div>
                  <div>
                    <span>Low-stock threshold</span>
                    <strong>{latest.lowStockThreshold}</strong>
                  </div>
                </div>
                <p>
                  SKU <strong>{latest.sku}</strong> · Revision {latest.revision}{' '}
                  · {latest.active ? 'Active' : 'Inactive'} variant ·{' '}
                  {latest.productStatus} product
                </p>
                <p>
                  Updated{' '}
                  {latest.updatedAt
                    ? new Date(latest.updatedAt).toLocaleString()
                    : 'Unknown'}
                </p>
                <div className="inventory-actions">
                  <Button
                    variant="secondary"
                    onClick={() => void detail.refetch()}
                  >
                    Refresh details
                  </Button>
                  <Button
                    disabled={
                      Boolean(currentMarker) ||
                      detail.isPending ||
                      detail.isError
                    }
                    onClick={() => setAdjusting(true)}
                  >
                    Adjust stock
                  </Button>
                </div>
              </>
            )}
            <MovementHistory variantId={selected.variantId} />
          </div>
        )}
      </CatalogDialog>
      {selected && latest && (
        <StockAdjustmentDialog
          key={selected.variantId}
          open={adjusting}
          onOpenChange={setAdjusting}
          record={latest}
          latest={latest}
          busy={mutation.isPending}
          attempt={attempt?.request ?? null}
          onAdjust={adjust}
          onRetry={async () => {
            if (attempt) await send(attempt.request, attempt.owner);
          }}
        />
      )}
    </div>
  );
}
