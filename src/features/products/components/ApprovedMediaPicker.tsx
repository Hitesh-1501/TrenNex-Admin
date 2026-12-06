import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { catalogMessage } from '@/lib/catalog/catalog';
import { normalizedPrefix } from '../utils/product';
import { useApprovedMedia } from '../hooks/useApprovedMedia';

export function ApprovedMediaPicker({
  variant,
  onSelect,
}: {
  variant: boolean;
  onSelect: (sourceProductId: string, sourceVariantId?: string) => void;
}) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(
      () => setSearch(normalizedPrefix(input)),
      350,
    );
    return () => window.clearTimeout(timer);
  }, [input]);
  const { products, variants } = useApprovedMedia(
    search,
    variant ? selected : null,
  );
  const candidates =
    products.data?.pages.flatMap((page) => page.result.items) ?? [];
  return (
    <div className="catalog-media-picker">
      <label>
        Find an approved source product
        <input
          className="field"
          value={input}
          maxLength={80}
          placeholder="Name begins with…"
          onChange={(event) => {
            setInput(event.target.value);
            setSelected(null);
          }}
        />
      </label>
      {products.isFetching && (
        <p role="status">
          {products.data
            ? 'Refreshing approved sources…'
            : 'Loading approved sources…'}
        </p>
      )}
      {products.isFetching && !products.data && (
        <CatalogLoading label="Loading approved image sources" rows={2} />
      )}
      {products.isError && <p role="alert">{catalogMessage(products.error)}</p>}
      {!products.isFetching &&
        !products.isError &&
        candidates.every((item) => !item.thumbnail) && (
          <p className="catalog-note">
            No approved product images in this page. Search by name or load
            more.
          </p>
        )}
      <div className="catalog-media-options">
        {candidates
          .filter((item) => item.thumbnail)
          .map((item) => (
            <div key={item.id} className="catalog-media-option">
              <img src={item.thumbnail!.url} alt={item.thumbnail!.altText} />
              <span>
                {item.name}
                <small className="catalog-id">{item.id}</small>
              </span>
              <Button
                variant="secondary"
                onClick={() => {
                  if (variant) setSelected(item.id);
                  else onSelect(item.id);
                }}
              >
                {variant ? 'Browse variants' : 'Use this image'}
              </Button>
            </div>
          ))}
      </div>
      {products.hasNextPage && (
        <Button
          variant="secondary"
          busy={products.isFetchingNextPage}
          busyLabel="Loading more sources…"
          onClick={() => void products.fetchNextPage()}
        >
          Load more sources
        </Button>
      )}
      {variant && selected && (
        <div className="catalog-media-variants">
          <p>
            Source product:{' '}
            {candidates.find((item) => item.id === selected)?.name ?? selected}
          </p>
          <Button variant="secondary" onClick={() => onSelect(selected)}>
            Use product image
          </Button>
          {variants.isFetching && (
            <p role="status">
              {variants.data
                ? 'Refreshing variant images…'
                : 'Loading variant images…'}
            </p>
          )}
          {variants.isFetching && !variants.data && (
            <CatalogLoading label="Loading approved variant images" rows={2} />
          )}
          {variants.isError && (
            <p role="alert">{catalogMessage(variants.error)}</p>
          )}
          {!variants.isFetching &&
            variants.data?.result.items.every((item) => !item.image) && (
              <p className="catalog-note">
                No approved variant images in this source.
              </p>
            )}
          <div className="catalog-media-options">
            {variants.data?.result.items
              .filter((item) => item.image)
              .map((item) => (
                <div key={item.id} className="catalog-media-option">
                  <img src={item.image!.url} alt={item.image!.altText} />
                  <span>
                    {item.name}
                    <small className="catalog-id">{item.sku}</small>
                  </span>
                  <Button
                    variant="secondary"
                    onClick={() => onSelect(selected, item.id)}
                  >
                    Use variant image
                  </Button>
                </div>
              ))}
          </div>
        </div>
      )}
      <p className="catalog-note">
        The backend independently verifies every selected reference. Uploads
        remain C5 work.
      </p>
    </div>
  );
}
