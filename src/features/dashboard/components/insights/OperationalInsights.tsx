import type { DashboardResponse } from '../../schemas/dashboard.schema';
import { operationalInsights } from '../../utils/operational-insights';

export function OperationalInsights({ data }: { data: DashboardResponse }) {
  const insights = operationalInsights(data);
  if (insights.length === 0) return null;
  return (
    <section className="dashboard-section" aria-labelledby="insights-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">OPERATIONS</span>
          <h2 id="insights-title">Operational insights</h2>
        </div>
      </div>
      <ul className="dashboard-insights">
        {insights.map((insight) => (
          <li
            key={insight.id}
            className={`surface dashboard-insight dashboard-insight-${insight.tone}`}
          >
            <strong>{insight.title}</strong>
            <p>{insight.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
