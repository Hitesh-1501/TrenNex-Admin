import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TargetPicker } from '../components/TargetPicker';

const useMarketingTargets = vi.fn();
vi.mock('../hooks/useMarketingData', () => ({
  useMarketingTargets: (...args: unknown[]) => useMarketingTargets(...args),
}));
beforeEach(() => useMarketingTargets.mockReset());
describe('bounded promotions reference selection', () => {
  it('allows active out-of-stock campaign targets returned by the trusted selector', () => {
    const onChange = vi.fn();
    useMarketingTargets.mockReturnValue({
      data: {
        pages: [
          {
            result: {
              items: [
                { id: 'prd_1', name: 'Lamp', availability: 'OUT_OF_STOCK' },
              ],
            },
          },
        ],
      },
      isPending: false,
      isError: false,
      hasNextPage: false,
    });
    render(
      <TargetPicker type="PRODUCT" ids={[]} limit={20} onChange={onChange} />,
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: /Lamp.*out of stock/ }),
    );
    expect(onChange).toHaveBeenCalledWith(['prd_1']);
    expect(useMarketingTargets).toHaveBeenCalledWith('PRODUCT', undefined);
  });
  it('prevents selection beyond the reviewed cap while retaining saved IDs for review', () => {
    useMarketingTargets.mockReturnValue({
      data: {
        pages: [{ result: { items: [{ id: 'prd_new', name: 'New item' }] } }],
      },
      isPending: false,
      isError: false,
      hasNextPage: false,
    });
    render(
      <TargetPicker
        type="PRODUCT"
        ids={Array.from({ length: 20 }, (_, i) => `prd_${i}`)}
        limit={20}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('checkbox', { name: 'New item' })).toBeDisabled();
    expect(screen.getByText(/Saved target · prd_0/)).toBeInTheDocument();
  });
});
