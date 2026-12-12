import { useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/forms/fields';
import { catalogMessage } from '@/lib/catalog/catalog';
import { CampaignPicker } from '../../shared/components/CampaignPicker';
import { TargetPicker } from '../../shared/components/TargetPicker';
import { useMarketingOperation } from '../../shared/context/marketing-operation-context';
import {
  defaultSection,
  sectionFormSchema,
  sectionPayload,
  type SectionForm as Values,
} from '../../shared/utils/marketing-form';
import type { ManagedSection } from '../../shared/schemas/marketing.schema';

export function SectionForm({ record }: { record: ManagedSection | null }) {
  const navigate = useNavigate();
  const { execute, recovery, busy } = useMarketingOperation();
  const [message, setMessage] = useState('');
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(sectionFormSchema),
    defaultValues: defaultSection(record),
  });
  const values = useWatch({ control }) as Values;
  const submit = handleSubmit(async (form) => {
    if (busy || recovery) return;
    setMessage('');
    try {
      const result = await execute('section', 'SAVE', {
        operationId: crypto.randomUUID(),
        ...(record ? { sectionId: record.id } : {}),
        expectedRevision: record?.revision ?? 0,
        ...sectionPayload(form),
      });
      if ('section' in result) {
        setMessage('The trusted backend confirmed the section draft.');
        navigate(`/home-sections/${result.section.id}`, { replace: !record });
      }
    } catch (error) {
      setMessage(catalogMessage(error));
    }
  });
  const campaignAllowed =
    values.type === 'FLASH_SALES' || values.type === 'PROMOTIONAL_COLLECTION';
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
      <h2>{record ? 'Edit Home section' : 'Create Home section draft'}</h2>
      <p className="catalog-note">
        Times use {Intl.DateTimeFormat().resolvedOptions().timeZone}. Start is
        inclusive and expiry exclusive. Publication is limited to 12 sections
        and 12 products per section.
      </p>
      <div className="marketing-form-grid">
        <label>
          Title{' '}
          <Input
            {...register('title')}
            maxLength={120}
            aria-invalid={!!errors.title}
          />
        </label>
        <label>
          Section type{' '}
          <select
            className="field"
            {...register('type', {
              onChange: (event) => {
                if (
                  !['FLASH_SALES', 'PROMOTIONAL_COLLECTION'].includes(
                    event.target.value,
                  )
                )
                  setValue('campaignId', '', { shouldDirty: true });
              },
            })}
          >
            <option value="FEATURED_PRODUCTS">Featured products</option>
            <option value="NEW_ARRIVALS">New arrivals</option>
            <option value="CURATED_PRODUCTS">Curated products</option>
            <option value="FLASH_SALES">Flash sales</option>
            <option value="PROMOTIONAL_COLLECTION">
              Promotional collection
            </option>
          </select>
        </label>
        <label>
          Display order{' '}
          <Input
            type="number"
            min={0}
            max={999}
            {...register('sortOrder', { valueAsNumber: true })}
          />
        </label>
        <fieldset className="marketing-picker-field">
          <legend>Products · {values.productIds?.length ?? 0}/12</legend>
          <TargetPicker
            type="PRODUCT"
            purpose="HOME"
            ids={values.productIds ?? []}
            limit={12}
            onChange={(ids) =>
              setValue('productIds', ids, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        </fieldset>
        {campaignAllowed && (
          <CampaignPicker
            value={values.campaignId}
            onChange={(id) =>
              setValue('campaignId', id, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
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
      {Object.entries(errors).map(([key, error]) => (
        <p key={key} className="field-error" role="alert">
          {String(error?.message ?? 'Review this field.')}
        </p>
      ))}
      <section
        className="marketing-preview"
        aria-label="Approximate Android Home preview"
      >
        <h3>{values.title || 'Section title'}</h3>
        <p>
          {values.type?.replaceAll('_', ' ')} · {values.productIds?.length ?? 0}{' '}
          selected products
        </p>
        <p className="catalog-note">
          Approximate layout preview only. Android decides final rendering and
          the backend enforces current product and campaign eligibility.
        </p>
      </section>
      {message && <p role="status">{message}</p>}
      <div className="catalog-actions">
        <Button type="submit" busy={busy} disabled={!!recovery}>
          {record ? 'Save changes' : 'Create draft'}
        </Button>
      </div>
    </form>
  );
}
