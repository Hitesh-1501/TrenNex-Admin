export function ProtectedPlaceholderPage({
  title,
  milestone,
}: {
  title: string;
  milestone: string;
}) {
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <span className="eyebrow">STAGING / VERIFIED ACCESS</span>
          <h1>{title}</h1>
          <p>
            Your administrator scope permits this area. Business actions arrive
            in {milestone}.
          </p>
        </div>
      </div>
      <section className="surface feature-preview">
        <span className="eyebrow">PLANNED FOR {milestone}</span>
        <h2>Management tools are not active yet.</h2>
        <p>No business data is read or changed on this page.</p>
      </section>
    </div>
  );
}
