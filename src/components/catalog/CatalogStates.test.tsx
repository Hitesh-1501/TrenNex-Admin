import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/button';
import { CatalogDialog } from './CatalogDialog';
import { CatalogLoading } from './CatalogStates';

describe('shared catalog feedback', () => {
  it('announces an initial skeleton while keeping decorative rows hidden', () => {
    render(<CatalogLoading label="Loading categories…" rows={3} />);
    expect(screen.getByRole('status')).toHaveAccessibleName(
      'Loading categories…',
    );
    expect(document.querySelectorAll('.catalog-loading-row')).toHaveLength(3);
    expect(
      document.querySelectorAll('.catalog-loading-row[aria-hidden="true"]'),
    ).toHaveLength(3);
  });

  it('locks a busy action and announces its specific pending label', () => {
    const click = vi.fn();
    render(
      <Button busy busyLabel="Creating…" onClick={click}>
        Create category
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Creating…' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(button);
    expect(click).not.toHaveBeenCalled();
  });

  it('keeps a pending dialog mounted when its close control is used', () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <CatalogDialog
        open
        busy
        title="Saving"
        description="Wait for confirmation"
        onOpenChange={onOpenChange}
      >
        <p>Unsaved form</p>
      </CatalogDialog>,
    );
    expect(screen.getByRole('button', { name: 'Close dialog' })).toBeDisabled();
    expect(screen.getByText('Unsaved form')).toBeInTheDocument();
    rerender(
      <CatalogDialog
        open
        busy={false}
        title="Saving"
        description="Wait for confirmation"
        onOpenChange={onOpenChange}
      >
        <p>Unsaved form</p>
      </CatalogDialog>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
