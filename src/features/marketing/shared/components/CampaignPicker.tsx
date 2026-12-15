import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useMarketingList } from '../hooks/useMarketingData';

export function CampaignPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const [cursor, setCursor] = useState('');
  const query = useMarketingList('campaign', {
    status: 'PUBLISHED',
    active: true,
    ...(cursor ? { cursor } : {}),
  });
  const data = query.data?.result;
  const campaigns = data?.items ?? [];
  return (
    <div className="marketing-picker">
      <label>
        Active published campaign{' '}
        <select
          className="field"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">No campaign</option>
          {value && !campaigns.some((item) => item.id === value) && (
            <option value={value}>
              Saved campaign · {value} (not loaded or unavailable)
            </option>
          )}
          {campaigns.map((item) => (
            <option key={item.id} value={item.id}>
              {'label' in item ? item.label : item.id}
            </option>
          ))}
        </select>
      </label>
      {query.isError && (
        <p role="alert">
          Campaigns unavailable. A previously selected ID may no longer be
          eligible.
        </p>
      )}
      {data?.nextCursor && (
        <Button variant="secondary" onClick={() => setCursor(data.nextCursor!)}>
          More campaigns
        </Button>
      )}
    </div>
  );
}
