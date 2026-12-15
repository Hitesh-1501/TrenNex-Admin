import { Button } from '@/components/ui/button';
import { useMarketingTargets } from '../hooks/useMarketingData';
import type { Target } from '../schemas/marketing.schema';

export function TargetPicker({
  type,
  ids,
  limit,
  purpose,
  onChange,
}: {
  type: Target['type'];
  ids: string[];
  limit: number;
  purpose?: 'CAMPAIGN' | 'HOME';
  onChange: (ids: string[]) => void;
}) {
  const query = useMarketingTargets(type, purpose);
  const items = query.data?.pages.flatMap((page) => page.result.items) ?? [];
  return (
    <div className="marketing-picker">
      <p className="catalog-note">
        Select up to {limit} eligible {type.toLowerCase()} targets. The trusted
        backend checks eligibility again when saving or publishing.
      </p>
      {ids
        .filter((id) => !items.some((item) => item.id === id))
        .map((id) => (
          <label key={id} className="marketing-picker-option">
            <input
              type="checkbox"
              checked
              onChange={() => onChange(ids.filter((value) => value !== id))}
            />
            Saved target · {id} (not loaded or unavailable)
          </label>
        ))}
      {items.map((item) => (
        <label key={item.id} className="marketing-picker-option">
          <input
            type="checkbox"
            checked={ids.includes(item.id)}
            disabled={!ids.includes(item.id) && ids.length >= limit}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...ids, item.id]
                  : ids.filter((value) => value !== item.id),
              )
            }
          />
          {item.name}
          {item.availability === 'OUT_OF_STOCK' ? ' · out of stock' : ''}
        </label>
      ))}
      {query.isPending && <p role="status">Loading targets…</p>}
      {query.isError && (
        <p role="alert">
          Eligible targets are unavailable. Refresh or retry later.
        </p>
      )}
      {query.hasNextPage && (
        <Button
          variant="secondary"
          busy={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          More targets
        </Button>
      )}
    </div>
  );
}
