import { useState } from 'react';
import { Package } from 'lucide-react';
import { orderImageUrl } from '../utils/order-view';

export function OrderItemImage({
  url,
  name,
}: {
  url: string | null;
  name: string;
}) {
  const [broken, setBroken] = useState(false);
  const safeUrl = orderImageUrl(url);
  return safeUrl && !broken ? (
    <img
      className="order-item-image"
      src={safeUrl}
      alt=""
      loading="lazy"
      onError={() => setBroken(true)}
    />
  ) : (
    <div
      className="order-item-image order-item-fallback"
      role="img"
      aria-label={`Image unavailable for ${name}`}
    >
      <Package size={22} aria-hidden="true" />
    </div>
  );
}
