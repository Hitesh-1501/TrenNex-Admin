import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import App from '@/app/App';
import { environment } from '@/config/environment';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('C1 preview shell', () => {
  it('renders a disconnected overview with no fabricated metrics', () => {
    renderAt('/');
    expect(
      screen.getByRole('heading', { name: /good work starts/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/local and disconnected/i)).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(4);
    expect(screen.queryByText(/\$\d/)).not.toBeInTheDocument();
  });

  it('navigates to a milestone placeholder and marks its route active', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(
      within(
        screen.getByRole('navigation', { name: 'Main navigation' }),
      ).getByRole('link', { name: 'Products' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Products' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/planned for C4/i)).toBeInTheDocument();
    expect(
      within(
        screen.getByRole('navigation', { name: 'Main navigation' }),
      ).getByRole('link', { name: 'Products' }),
    ).toHaveClass('nav-link-active');
  });

  it('collapses and expands the desktop sidebar', async () => {
    const user = userEvent.setup();
    const { container } = renderAt('/');
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(container.querySelector('.app-shell')).toHaveClass('is-collapsed');
    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(container.querySelector('.app-shell')).not.toHaveClass(
      'is-collapsed',
    );
  });

  it('opens mobile navigation and closes it after choosing a route', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(screen.getByRole('button', { name: 'Open navigation' }));
    const drawer = screen.getByLabelText('Mobile navigation');
    expect(drawer).toHaveClass('mobile-sidebar-open');
    await user.click(within(drawer).getByRole('link', { name: 'Orders' }));
    expect(screen.getByRole('heading', { name: 'Orders' })).toBeInTheDocument();
    expect(drawer).not.toHaveClass('mobile-sidebar-open');
  });

  it('dismisses the mobile drawer on Escape and restores trigger focus', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const trigger = screen.getByRole('button', { name: 'Open navigation' });
    await user.click(trigger);
    expect(
      screen.getByRole('button', { name: 'Close navigation' }),
    ).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.getByLabelText('Mobile navigation')).not.toHaveClass(
      'mobile-sidebar-open',
    );
    expect(trigger).toHaveFocus();
  });

  it('closes an open drawer when the viewport crosses to desktop', async () => {
    const user = userEvent.setup();
    let notifyDesktop: ((event: MediaQueryListEvent) => void) | undefined;
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      media: '(min-width: 851px)',
      addEventListener: (_event: string, callback: typeof notifyDesktop) => {
        notifyDesktop = callback;
      },
      removeEventListener: vi.fn(),
    }));
    try {
      renderAt('/');
      await user.click(screen.getByRole('button', { name: 'Open navigation' }));
      expect(screen.getByLabelText('Mobile navigation')).toHaveClass(
        'mobile-sidebar-open',
      );
      await act(async () => {
        notifyDesktop?.({ matches: true } as MediaQueryListEvent);
      });
      expect(screen.getByLabelText('Mobile navigation')).not.toHaveClass(
        'mobile-sidebar-open',
      );
      expect(
        screen.getByRole('button', { name: 'Collapse sidebar' }),
      ).toHaveFocus();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('shows unauthorized and not-found states', () => {
    const { unmount } = renderAt('/unauthorized');
    expect(
      screen.getByRole('heading', { name: /authorization is not available/i }),
    ).toBeInTheDocument();
    unmount();
    renderAt('/unknown-route');
    expect(
      screen.getByRole('heading', { name: /not in the studio/i }),
    ).toBeInTheDocument();
  });

  it('keeps login visual only and all privileged integration disabled', () => {
    renderAt('/login');
    expect(
      screen.getByRole('button', { name: /sign in unavailable/i }),
    ).toBeDisabled();
    expect(screen.getByLabelText('Email address')).toBeDisabled();
    expect(environment).toEqual({
      mode: 'local-preview',
      firebaseEnabled: false,
      privilegedOperationsEnabled: false,
      authenticated: false,
    });
  });

  it('links to the login preview and component library from navigation', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const navigation = screen.getByRole('navigation', {
      name: 'Main navigation',
    });
    await user.click(
      within(navigation).getByRole('link', { name: 'Component library' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Made for clear decisions.' }),
    ).toBeInTheDocument();
    await user.click(
      within(navigation).getByRole('link', { name: 'Login preview' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Welcome to the studio.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/visual preview and does not accept credentials/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Sign in unavailable in C1' }),
    ).toBeDisabled();
    await user.click(
      screen.getByRole('link', { name: /continue to local preview/i }),
    );
    expect(
      screen.getByRole('heading', { name: /good work starts/i }),
    ).toBeInTheDocument();
  });
});
