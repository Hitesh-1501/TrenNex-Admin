const BANNER_KEY = 'trennex.marketing.banner.recovery.v1';
const MARKETING_KEY = 'trennex.marketing.operation.v1';

export function hasOtherMarketingRecovery(
  current: 'banner' | 'marketing',
): boolean {
  try {
    return (
      sessionStorage.getItem(
        current === 'banner' ? MARKETING_KEY : BANNER_KEY,
      ) !== null
    );
  } catch {
    // Inaccessible recovery evidence must never permit a new operation ID.
    return true;
  }
}
