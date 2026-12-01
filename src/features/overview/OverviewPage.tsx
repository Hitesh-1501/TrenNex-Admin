import {
  ArrowRight,
  CircleHelp,
  Package,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback/states';
import { previewRoutes } from '@/config/navigation';

export default function OverviewPage() {
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <span className="eyebrow">COMMERCE OVERVIEW / FOUNDATION</span>
          <h1>Good work starts with a clear view.</h1>
          <p>One place for the commerce tools that will shape TrenNex.</p>
        </div>
        <span className="page-edition">01 / C1</span>
      </div>
      <section className="notice" aria-label="Foundation preview notice">
        <Sparkles size={20} aria-hidden="true" />
        <div>
          <strong>Foundation preview</strong>
          <p>
            This workspace is local and disconnected. Real statistics,
            administrator access, and business actions are scheduled for later
            milestones.
          </p>
        </div>
        <Link to="/components">
          Explore components <ArrowRight size={15} />
        </Link>
      </section>
      <section aria-labelledby="pulse-title">
        <div className="section-heading">
          <div>
            <span className="eyebrow">AT A GLANCE</span>
            <h2 id="pulse-title">Commerce pulse</h2>
          </div>
          <span className="section-aside">Live metrics arrive in C3</span>
        </div>
        <div className="metric-grid">
          {[
            ['Paid revenue', 'Unavailable', 'Requires authorized order data'],
            ['Pending orders', 'Unavailable', 'Requires authorized order data'],
            [
              'Catalog items',
              'Unavailable',
              'Requires authorized catalog data',
            ],
            [
              'Inventory alerts',
              'Unavailable',
              'Requires authorized stock data',
            ],
          ].map(([name, value, description]) => (
            <article className="metric-card" key={name}>
              <span>{name}</span>
              <strong aria-label={`${name}: ${value}`}>—</strong>
              <small>{description}</small>
            </article>
          ))}
        </div>
      </section>
      <div className="overview-columns">
        <section
          className="surface activity-panel"
          aria-labelledby="activity-title"
        >
          <div className="surface-heading">
            <div>
              <span className="eyebrow">OPERATIONS</span>
              <h2 id="activity-title">Recent activity</h2>
            </div>
            <span className="status-dot">No connection</span>
          </div>
          <EmptyState
            title="Activity will appear here"
            description="Authorized staging activity arrives with the secure dashboard in C3."
          />
        </section>
        <section className="surface next-panel" aria-labelledby="next-title">
          <span className="eyebrow">EXPLORE THE FOUNDATION</span>
          <h2 id="next-title">Preview the workspace</h2>
          <p>
            Move through the future management areas. Each route shows its
            planned milestone.
          </p>
          <div className="quick-links">
            <Link to="/products">
              <Package size={18} /> Catalog structure <ArrowRight size={16} />
            </Link>
            <Link to="/audit">
              <ShieldCheck size={18} /> Security boundary{' '}
              <ArrowRight size={16} />
            </Link>
            <Link to="/components">
              <CircleHelp size={18} /> UI components <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      </div>
      <section className="route-strip" aria-label="Preview routes">
        <span>COMING INTO FOCUS</span>
        <div>
          {previewRoutes
            .filter((item) => item.path !== '/')
            .slice(0, 5)
            .map((item) => (
              <Link key={item.path} to={item.path}>
                {item.label}
                <span>{item.milestone}</span>
              </Link>
            ))}
        </div>
      </section>
    </div>
  );
}
