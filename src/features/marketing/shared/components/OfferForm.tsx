import { useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/forms/fields';
import { catalogMessage } from '@/lib/catalog/catalog';
import { useMarketingOperation } from '../context/marketing-operation-context';
import {
  defaultOffer,
  discountRule,
  money,
  offerFormSchema,
  offerPayload,
  previewDiscount,
  rupeesMinor,
  type OfferForm as Values,
} from '../utils/marketing-form';
import type { Campaign, Coupon } from '../schemas/marketing.schema';
import { TargetPicker } from './TargetPicker';
import { CouponCodeDialog } from './CouponCodeDialog';

export function OfferForm({
  entity,
  record,
}: {
  entity: 'campaign' | 'coupon';
  record: Campaign | Coupon | null;
}) {
  const navigate = useNavigate();
  const { execute, busy, recovery } = useMarketingOperation();
  const [message, setMessage] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(offerFormSchema),
    defaultValues: defaultOffer(record),
  });
  const value = useWatch({ control }) as Values;
  const rule = discountRule(value.discountType, value.discountInput);
  const sample = 1_000_00;
  const maximum = value.maxInput ? rupeesMinor(value.maxInput) : null;
  const submit = handleSubmit(async (form) => {
    if (busy || recovery) return;
    setMessage('');
    try {
      if (entity === 'campaign') {
        const result = await execute('campaign', 'SAVE', {
          operationId: crypto.randomUUID(),
          ...(record ? { campaignId: record.id } : {}),
          expectedRevision: record?.revision ?? 0,
          ...offerPayload(form),
          kind: form.kind,
          priority: form.priority,
        });
        if ('campaign' in result) {
          setMessage('The trusted backend confirmed the campaign draft.');
          navigate(`/promotions/${result.campaign.id}`, { replace: !record });
        }
      } else {
        const result = await execute('coupon', 'CREATE', {
          operationId: crypto.randomUUID(),
          expectedRevision: 0,
          ...offerPayload(form),
          globalLimit: form.globalLimit,
          perUserLimit: form.perUserLimit,
        });
        if ('coupon' in result) {
          setCode(result.code ?? null);
          setMessage('The trusted backend confirmed coupon creation.');
        }
      }
    } catch (error) {
      setMessage(catalogMessage(error));
    }
  });
  return (
    <form
      className="surface catalog-form marketing-form"
      onSubmit={(event) => {
        if (submitting.current) {
          event.preventDefault();
          return;
        }
        submitting.current = true;
        void submit(event).finally(() => {
          submitting.current = false;
        });
      }}
    >
      <h2>
        {record
          ? 'Edit campaign'
          : entity === 'coupon'
            ? 'Create coupon'
            : 'Create campaign draft'}
      </h2>
      <p className="catalog-note">
        All times use {Intl.DateTimeFormat().resolvedOptions().timeZone}. Start
        is inclusive; expiry is exclusive. Backend validation is authoritative.
      </p>
      <div className="marketing-form-grid">
        <label>
          Label{' '}
          <Input
            {...register('label')}
            maxLength={120}
            aria-invalid={!!errors.label}
          />
        </label>
        {entity === 'campaign' && (
          <>
            <label>
              Campaign type{' '}
              <select className="field" {...register('kind')}>
                <option value="STANDARD">Standard</option>
                <option value="SEASONAL">Seasonal</option>
                <option value="FLASH_SALE">Flash sale</option>
              </select>
            </label>
            <label>
              Priority (0–100){' '}
              <Input
                type="number"
                min={0}
                max={100}
                {...register('priority', { valueAsNumber: true })}
              />
            </label>
          </>
        )}
        <label>
          Target type{' '}
          <select
            className="field"
            {...register('targetType', {
              onChange: () => setValue('targetIds', [], { shouldDirty: true }),
            })}
          >
            <option value="PRODUCT">Products</option>
            <option value="CATEGORY">Categories</option>
            <option value="BRAND">Brands</option>
          </select>
        </label>
        <fieldset className="marketing-picker-field">
          <legend>Eligible targets · {value.targetIds?.length ?? 0}/20</legend>
          <TargetPicker
            type={value.targetType}
            ids={value.targetIds ?? []}
            limit={20}
            onChange={(ids) =>
              setValue('targetIds', ids, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />
          {errors.targetIds && (
            <p className="field-error" role="alert">
              Select 1–20 eligible targets.
            </p>
          )}
        </fieldset>
        <label>
          Discount type{' '}
          <select className="field" {...register('discountType')}>
            <option value="PERCENT_BPS">Percentage</option>
            <option value="FIXED_PER_ITEM">Fixed INR per item</option>
          </select>
        </label>
        <label>
          {value.discountType === 'PERCENT_BPS'
            ? 'Discount (%)'
            : 'Discount (₹)'}{' '}
          <Input
            inputMode="decimal"
            {...register('discountInput')}
            aria-invalid={!!errors.discountInput}
          />
        </label>
        <label>
          Minimum eligible purchase (₹){' '}
          <Input
            inputMode="decimal"
            {...register('minInput')}
            aria-invalid={!!errors.minInput}
          />
        </label>
        <label>
          Maximum discount (₹, optional){' '}
          <Input
            inputMode="decimal"
            {...register('maxInput')}
            aria-invalid={!!errors.maxInput}
          />
        </label>
        {entity === 'coupon' && (
          <>
            <label>
              Global redemption limit{' '}
              <Input
                type="number"
                min={1}
                max={1_000_000}
                {...register('globalLimit', { valueAsNumber: true })}
              />
            </label>
            <label>
              Per-user redemption limit{' '}
              <Input
                type="number"
                min={1}
                max={1000}
                {...register('perUserLimit', { valueAsNumber: true })}
              />
            </label>
          </>
        )}
        <label>
          Start (optional){' '}
          <Input type="datetime-local" {...register('startLocal')} />
        </label>
        <label>
          Expiry (optional){' '}
          <Input type="datetime-local" {...register('endLocal')} />
        </label>
      </div>
      {Object.entries(errors).map(
        ([key, error]) =>
          key !== 'targetIds' && (
            <p key={key} className="field-error" role="alert">
              {String(error?.message ?? 'Review this field.')}
            </p>
          ),
      )}
      <section
        className="marketing-preview"
        aria-label="Illustrative discount preview"
      >
        <h3>Illustrative discount preview</h3>
        <p>Original MRP: unavailable without a selected product.</p>
        <p>Catalog selling price: sample {money(sample)}.</p>
        <p>Catalog MRP savings: unavailable without a selected product.</p>
        <p>
          Automatic promotion discount:{' '}
          {entity === 'campaign' && rule
            ? money(previewDiscount(sample, rule, maximum))
            : 'not applied in this preview'}
          .
        </p>
        <p>
          Coupon discount:{' '}
          {entity === 'coupon' && rule
            ? money(previewDiscount(sample, rule, maximum))
            : 'not applied in this preview'}
          .
        </p>
        <p>
          Effective price:{' '}
          {rule
            ? money(sample - previewDiscount(sample, rule, maximum))
            : 'enter a valid discount'}
          .
        </p>
        <p className="catalog-note">
          Original MRP and catalog MRP savings depend on the product. A valid
          coupon replaces an automatic promotion. Checkout remains
          authoritative; customer coupon redemption and automatic promotional
          pricing are C6.6 work.
        </p>
      </section>
      {entity === 'campaign' && (
        <p className="catalog-note">
          At most 20 campaigns may be published. Higher priority wins; automatic
          campaigns do not stack.
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <div className="catalog-actions">
        <Button type="submit" busy={busy} disabled={Boolean(recovery)}>
          {record
            ? 'Save changes'
            : entity === 'coupon'
              ? 'Create coupon'
              : 'Create draft'}
        </Button>
      </div>
      <CouponCodeDialog
        code={code}
        onClose={() => {
          setCode(null);
          navigate('/coupons');
        }}
      />
    </form>
  );
}
