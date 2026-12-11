import type { BannerFormValues } from '../schemas/banner.schema';

export function BannerPreview({
  values,
  imageUrl,
}: {
  values: BannerFormValues;
  imageUrl: string | null;
}) {
  const target =
    values.destinationType === 'DISPLAY_ONLY'
      ? 'Display only · no tap action'
      : values.destinationType === 'PROMOTION'
        ? 'Promotion destination · draft only'
        : `${values.destinationType.toLowerCase()} · ${values.destinationId || 'Choose a target'}`;
  return (
    <section
      className="surface banner-preview-section"
      aria-label="Approximate banner preview"
    >
      <div className="section-heading">
        <div>
          <h2>Home banner preview</h2>
          <p>
            Approximate mobile composition. Current Android Home shows the image
            only.
          </p>
        </div>
      </div>
      <div className="banner-phone-frame">
        <div className="banner-phone-top">trennex. · HOME</div>
        <div className="banner-preview-card">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={values.altText || 'Selected banner image'}
            />
          ) : (
            <div className="banner-preview-empty">
              Choose approved media to preview
            </div>
          )}
        </div>
        <div className="banner-preview-copy">
          <strong>{values.title || 'Your banner title'}</strong>
          {values.subtitle && <span>{values.subtitle}</span>}
        </div>
        <p className="banner-preview-target">{target}</p>
      </div>
    </section>
  );
}
