import { EmptyState } from '@/components/feedback/states';

/** Verified workspace shell only; authorized statistics arrive in C3. */
export default function StagingOverviewPage() {
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <span className="eyebrow">COMMERCE OVERVIEW / STAGING</span>
          <h1>Administrator workspace</h1>
          <p>
            Your identity and active administrator grant were verified by the
            staging server.
          </p>
        </div>
      </div>
      <section className="surface" aria-label="Overview status">
        <EmptyState
          title="Live overview arrives in C3"
          description="No sales, order, customer or inventory data is loaded in this milestone."
        />
      </section>
    </div>
  );
}
