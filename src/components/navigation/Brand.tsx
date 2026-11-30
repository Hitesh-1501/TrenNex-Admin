import { Link } from 'react-router';
import { cn } from '@/utils/cn';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      to="/"
      className={cn('brand', compact && 'brand-compact')}
      aria-label="TrenNex Admin Studio, overview"
    >
      <span className="brand-mark">
        <img src="/brand/trennex-logo-original.png" alt="" />
      </span>
      {!compact && (
        <span className="brand-words">
          <strong>
            trennex<span>.</span>
          </strong>
          <small>ADMIN STUDIO</small>
        </span>
      )}
    </Link>
  );
}
