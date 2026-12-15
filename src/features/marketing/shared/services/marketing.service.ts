import { callCatalog } from '@/lib/catalog/catalog';
import { z } from 'zod';
import {
  campaignDetail,
  campaignList,
  couponCreated,
  couponDetail,
  couponList,
  envelope,
  id,
  managedSection,
  sectionDetail,
  sectionList,
  targetsList,
  type Campaign,
  type Coupon,
  type Discount,
  type ManagedSection,
  type Target,
} from '../schemas/marketing.schema';

export type ListFilters = {
  status?: string;
  active?: boolean;
  limit?: number;
  cursor?: string;
};
export type SaveCampaign = {
  operationId: string;
  campaignId?: string;
  expectedRevision: number;
  label: string;
  kind: Campaign['kind'];
  target: Target;
  discount: Discount;
  priority: number;
  minEligibleMinor: number;
  maxDiscountMinor: number | null;
  startAt: string | null;
  endAt: string | null;
};
export type CreateCoupon = {
  operationId: string;
  expectedRevision: 0;
  label: string;
  target: Target;
  discount: Discount;
  minEligibleMinor: number;
  maxDiscountMinor: number | null;
  globalLimit: number;
  perUserLimit: number;
  startAt: string | null;
  endAt: string | null;
};
export type UpdateCoupon = {
  operationId: string;
  couponId: string;
  expectedRevision: number;
  active?: boolean;
  endAt?: string | null;
  globalLimit?: number;
  perUserLimit?: number;
};
export type SaveSection = {
  operationId: string;
  sectionId?: string;
  expectedRevision: number;
  title: string;
  type: ManagedSection['type'];
  sortOrder: number;
  productIds: string[];
  campaignId: string | null;
  startAt: string | null;
  endAt: string | null;
};
export type Transition = {
  operationId: string;
  expectedRevision: number;
  campaignId?: string;
  sectionId?: string;
  couponId?: string;
  active?: boolean;
};
export type Entity = 'campaign' | 'coupon' | 'section';
export type Action =
  'SAVE' | 'CREATE' | 'UPDATE' | 'PUBLISH' | 'SET_ACTIVE' | 'ARCHIVE';
export type MutationRequest =
  SaveCampaign | CreateCoupon | UpdateCoupon | SaveSection | Transition;
export type MutationResult =
  | { campaign: Campaign }
  | { coupon: Coupon; code?: string }
  | { section: ManagedSection };
const campaignMutation = campaignDetail;
const couponMutation = couponDetail;
const sectionMutation = envelope(z.strictObject({ section: managedSection }));
export const marketingOperation = envelope(
  z.discriminatedUnion('state', [
    z.strictObject({ state: z.literal('UNCONFIRMED'), operationId: z.uuid() }),
    z.strictObject({
      state: z.literal('RECOVERY_EXPIRED'),
      operationId: z.uuid(),
      result: couponDetail.shape.result,
    }),
    z.strictObject({
      state: z.literal('COMMITTED'),
      operationId: z.uuid(),
      result: z.union([
        campaignDetail.shape.result,
        couponDetail.shape.result,
        couponCreated.shape.result,
        sectionMutation.shape.result,
      ]),
    }),
  ]),
);

export const listCampaigns = (filters: ListFilters, signal?: AbortSignal) =>
  callCatalog(
    'listAdminCampaigns',
    { ...filters, limit: 20 },
    campaignList,
    signal,
  );
export const getCampaign = (campaignId: string, signal?: AbortSignal) =>
  callCatalog('getAdminCampaign', { campaignId }, campaignDetail, signal);
export const listCoupons = (filters: ListFilters, signal?: AbortSignal) =>
  callCatalog(
    'listAdminCoupons',
    { ...filters, limit: 20 },
    couponList,
    signal,
  );
export const getCoupon = (couponId: string, signal?: AbortSignal) =>
  callCatalog('getAdminCoupon', { couponId }, couponDetail, signal);
export const listSections = (filters: ListFilters, signal?: AbortSignal) =>
  callCatalog(
    'listAdminHomeSections',
    { ...filters, limit: 20 },
    sectionList,
    signal,
  );
export const getSection = (sectionId: string, signal?: AbortSignal) =>
  callCatalog('getAdminHomeSection', { sectionId }, sectionDetail, signal);
export const listTargets = (
  type: Target['type'],
  cursor?: string,
  signal?: AbortSignal,
) =>
  callCatalog(
    'listAdminMarketingTargets',
    { type, limit: 20, ...(cursor ? { cursor } : {}) },
    targetsList,
    signal,
  );
export const listHomeProducts = (cursor?: string, signal?: AbortSignal) =>
  callCatalog(
    'listAdminBannerDestinations',
    { type: 'PRODUCT', limit: 20, ...(cursor ? { cursor } : {}) },
    targetsList,
    signal,
  );
export const reconcileMarketing = (operationId: string) =>
  callCatalog(
    'reconcileAdminMarketingOperation',
    { operationId },
    marketingOperation,
  );

export async function mutateMarketing(
  entity: Entity,
  action: Action,
  request: MutationRequest,
): Promise<MutationResult> {
  const names: Record<Entity, Partial<Record<Action, string>>> = {
    campaign: {
      SAVE: 'saveAdminCampaign',
      PUBLISH: 'publishAdminCampaign',
      SET_ACTIVE: 'setAdminCampaignActive',
      ARCHIVE: 'archiveAdminCampaign',
    },
    coupon: {
      CREATE: 'createAdminCoupon',
      UPDATE: 'updateAdminCoupon',
      ARCHIVE: 'archiveAdminCoupon',
    },
    section: {
      SAVE: 'saveAdminHomeSection',
      PUBLISH: 'publishAdminHomeSection',
      SET_ACTIVE: 'setAdminHomeSectionActive',
      ARCHIVE: 'archiveAdminHomeSection',
    },
  };
  const name = names[entity][action];
  if (!name) throw new Error('Unsupported marketing action.');
  if (entity === 'campaign')
    return (await callCatalog(name, request, campaignMutation)).result;
  if (entity === 'section')
    return (await callCatalog(name, request, sectionMutation)).result;
  if (action === 'CREATE')
    return (await callCatalog(name, request, couponCreated)).result;
  return (await callCatalog(name, request, couponMutation)).result;
}
export const validId = (value: string) => id.safeParse(value).success;
