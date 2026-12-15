import type {
  BannerDestination,
  BannerFormValues,
  ManagedBanner,
} from '../schemas/banner.schema';
import type { SaveBanner } from '../services/banner.service';

export function localDateTime(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
export function utcDateTime(local: string): string | null {
  return local ? new Date(local).toISOString() : null;
}
export function defaultBannerValues(
  record: ManagedBanner | null,
): BannerFormValues {
  return {
    title: record?.title ?? '',
    subtitle: record?.subtitle ?? '',
    altText: record?.altText ?? '',
    mediaAssetId: record?.mediaAssetId ?? '',
    placement: 'HOME_HERO',
    destinationType: record?.destination.type ?? 'DISPLAY_ONLY',
    destinationId:
      record?.destination.type === 'DISPLAY_ONLY'
        ? ''
        : (record?.destination.id ?? ''),
    sortOrder: record?.sortOrder ?? 0,
    startLocal: localDateTime(record?.startAt ?? null),
    endLocal: localDateTime(record?.endAt ?? null),
  };
}
export function saveRequest(
  values: BannerFormValues,
  record: ManagedBanner | null,
  operationId: string,
): SaveBanner {
  const destination: BannerDestination =
    values.destinationType === 'DISPLAY_ONLY'
      ? { type: 'DISPLAY_ONLY' }
      : { type: values.destinationType, id: values.destinationId };
  return {
    operationId,
    ...(record ? { bannerId: record.id } : {}),
    expectedRevision: record?.revision ?? 0,
    title: values.title,
    subtitle: values.subtitle,
    altText: values.altText,
    mediaAssetId: values.mediaAssetId,
    placement: 'HOME_HERO',
    destination,
    sortOrder: values.sortOrder,
    startAt: utcDateTime(values.startLocal),
    endAt: utcDateTime(values.endLocal),
  };
}
