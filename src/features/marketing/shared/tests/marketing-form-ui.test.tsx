import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OfferForm } from '../components/OfferForm';
import { LifecycleActions } from '../components/LifecycleActions';
import { SectionForm } from '../../home-sections/components/SectionForm';
import type { Campaign } from '../schemas/marketing.schema';

const execute = vi.fn();
vi.mock('../context/marketing-operation-context', () => ({
  useMarketingOperation: () => ({ execute, recovery: null, busy: false }),
}));
vi.mock('../components/TargetPicker', () => ({
  TargetPicker: ({ onChange }: { onChange: (ids: string[]) => void }) => (
    <button type="button" onClick={() => onChange(['prd_1'])}>
      Select reviewed product
    </button>
  ),
}));
vi.mock('../components/CampaignPicker', () => ({
  CampaignPicker: ({ onChange }: { onChange: (id: string) => void }) => (
    <button type="button" onClick={() => onChange('cmp_1')}>
      Select active campaign
    </button>
  ),
}));
beforeEach(() => execute.mockReset());
const show = (node: React.ReactNode) =>
  render(<MemoryRouter>{node}</MemoryRouter>);
const campaign: Campaign = {
  id: 'cmp_1',
  schemaVersion: 2,
  label: 'Sale',
  kind: 'STANDARD',
  status: 'DRAFT',
  active: false,
  target: { type: 'PRODUCT', ids: ['prd_1'] },
  discount: { type: 'PERCENT_BPS', valueMinorOrBps: 1000 },
  priority: 3,
  minEligibleMinor: 0,
  maxDiscountMinor: null,
  startAt: null,
  endAt: null,
  revision: 1,
  createdAt: null,
  updatedAt: null,
};

describe('C6.5 trusted marketing forms', () => {
  it('creates a campaign with reviewed target, basis points and expected revision', async () => {
    execute.mockResolvedValue({ campaign });
    show(<OfferForm entity="campaign" record={null} />);
    fireEvent.change(screen.getByLabelText('Label'), {
      target: { value: 'Sale' },
    });
    fireEvent.click(screen.getByText('Select reviewed product'));
    fireEvent.change(screen.getByLabelText('Discount (%)'), {
      target: { value: '12.50' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() =>
      expect(execute).toHaveBeenCalledWith(
        'campaign',
        'SAVE',
        expect.objectContaining({
          expectedRevision: 0,
          label: 'Sale',
          target: { type: 'PRODUCT', ids: ['prd_1'] },
          discount: { type: 'PERCENT_BPS', valueMinorOrBps: 1250 },
        }),
      ),
    );
  });
  it('keeps generated coupon code transient and removes it after closing confirmation', async () => {
    execute.mockResolvedValue({ coupon: { id: 'cpn_1' }, code: 'TN12345678' });
    show(<OfferForm entity="coupon" record={null} />);
    fireEvent.change(screen.getByLabelText('Label'), {
      target: { value: 'Welcome' },
    });
    fireEvent.click(screen.getByText('Select reviewed product'));
    fireEvent.click(screen.getByRole('button', { name: 'Create coupon' }));
    await waitFor(() =>
      expect(screen.getByText('TN12345678')).toBeInTheDocument(),
    );
    expect(execute).toHaveBeenCalledWith(
      'coupon',
      'CREATE',
      expect.objectContaining({
        expectedRevision: 0,
        globalLimit: 100,
        perUserLimit: 1,
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(screen.queryByText('TN12345678')).not.toBeInTheDocument(),
    );
  });
  it('creates a flash-sale Home section with bounded products and a campaign', async () => {
    execute.mockResolvedValue({ section: { id: 'sec_1' } });
    show(<SectionForm record={null} />);
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Flash picks' },
    });
    fireEvent.change(screen.getByLabelText('Section type'), {
      target: { value: 'FLASH_SALES' },
    });
    fireEvent.click(screen.getByText('Select reviewed product'));
    fireEvent.click(screen.getByText('Select active campaign'));
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() =>
      expect(execute).toHaveBeenCalledWith(
        'section',
        'SAVE',
        expect.objectContaining({
          expectedRevision: 0,
          type: 'FLASH_SALES',
          productIds: ['prd_1'],
          campaignId: 'cmp_1',
        }),
      ),
    );
  });
  it('publishes using the displayed revision only after confirmation', async () => {
    execute.mockResolvedValue({
      campaign: { ...campaign, status: 'PUBLISHED', revision: 2 },
    });
    show(<LifecycleActions entity="campaign" record={campaign} />);
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(execute).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(execute).toHaveBeenCalledWith(
        'campaign',
        'PUBLISH',
        expect.objectContaining({ campaignId: 'cmp_1', expectedRevision: 1 }),
      ),
    );
  });
});
