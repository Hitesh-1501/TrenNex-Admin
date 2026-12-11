import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import {
  navigation,
  navigationItemForPath,
  permittedNavigation,
} from '@/config/navigation';
import AdminLayout from '@/layouts/AdminLayout';

describe('route-aware catalog navigation', () => {
  it('resolves nested product routes at segment boundaries and preserves other routes', () => {
    expect(navigationItemForPath(navigation, '/products/prd_abc')?.label).toBe(
      'Products',
    );
    expect(navigationItemForPath(navigation, '/products/new')?.label).toBe(
      'Products',
    );
    expect(
      navigationItemForPath(navigation, '/products-extra'),
    ).toBeUndefined();
    expect(navigationItemForPath(navigation, '/categories')?.label).toBe(
      'Categories',
    );
    expect(navigationItemForPath(navigation, '/')?.label).toBe('Overview');
    expect(navigationItemForPath(navigation, '/banners/new')?.label).toBe(
      'Banners',
    );
    expect(
      permittedNavigation(['promotions'])
        .flatMap((group) => group.items)
        .some((item) => item.path === '/banners'),
    ).toBe(true);
    expect(
      permittedNavigation(['catalog'])
        .flatMap((group) => group.items)
        .some((item) => item.path === '/banners'),
    ).toBe(false);
  });

  it('shows Products on a detail route and keeps its navigation link working', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/products/prd_abc']}>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route
              path="/products/:productId"
              element={<h1>Product detail</h1>}
            />
            <Route path="/products" element={<h1>Products list</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(
      within(screen.getByLabelText('Breadcrumb')).getByText('Products'),
    ).toBeInTheDocument();
    await user.click(
      within(
        screen.getByRole('navigation', { name: 'Main navigation' }),
      ).getByRole('link', { name: 'Products' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Products list' }),
    ).toBeInTheDocument();
  });
});
