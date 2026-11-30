import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import ComponentShowcase from '@/features/showcase/ComponentShowcase';

describe('component library', () => {
  it('opens and closes an accessible dialog', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ComponentShowcase />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    expect(
      screen.getByRole('dialog', { name: 'A focused decision' }),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('changes shared states and sample pagination locally', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ComponentShowcase />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('button', { name: /^offline$/i }));
    expect(
      screen.getByRole('heading', { name: 'Offline preview' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText(/Page 2 of 2/)).toBeInTheDocument();
  });
});
