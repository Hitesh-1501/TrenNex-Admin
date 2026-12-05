import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApprovedMediaPicker } from '../components/ApprovedMediaPicker';
import { useApprovedMedia } from '../hooks/useApprovedMedia';

vi.mock('../hooks/useApprovedMedia', () => ({ useApprovedMedia: vi.fn() }));
const product = {
  id: 'prd_source',
  name: 'Copper Lamp',
  thumbnail: { url: 'https://example.test/lamp.png', altText: 'Lamp image' },
};
const variant = {
  id: 'var_source',
  name: 'Large lamp',
  sku: 'LAMP_L',
  image: { url: 'https://example.test/large.png', altText: 'Large lamp image' },
};
function fixtures() {
  vi.mocked(useApprovedMedia).mockReturnValue({
    products: {
      data: { pages: [{ result: { items: [product] } }] },
      isFetching: false,
      isError: false,
      hasNextPage: false,
    },
    variants: {
      data: { result: { items: [variant] } },
      isFetching: false,
      isError: false,
    },
  } as never);
}

describe('approved media browsing', () => {
  it('selects an existing approved product image by name and preview', () => {
    fixtures();
    const select = vi.fn();
    render(<ApprovedMediaPicker variant={false} onSelect={select} />);
    expect(screen.getByAltText('Lamp image')).toBeInTheDocument();
    expect(screen.getByText('Copper Lamp')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use this image' }));
    expect(select).toHaveBeenCalledWith('prd_source');
  });

  it('uses one bounded variant list and selects an approved variant image', () => {
    fixtures();
    const select = vi.fn();
    render(<ApprovedMediaPicker variant onSelect={select} />);
    fireEvent.click(screen.getByRole('button', { name: 'Browse variants' }));
    expect(useApprovedMedia).toHaveBeenLastCalledWith('', 'prd_source');
    expect(screen.getByAltText('Large lamp image')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use variant image' }));
    expect(select).toHaveBeenCalledWith('prd_source', 'var_source');
  });
});
