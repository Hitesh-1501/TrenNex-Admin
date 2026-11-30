import { useState } from 'react';
import * as Toast from '@radix-ui/react-toast';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CircleAlert,
  Info,
  WifiOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input, Select, Textarea } from '@/components/forms/fields';
import {
  EmptyState,
  ErrorState,
  OfflineState,
  Skeleton,
} from '@/components/feedback/states';

type StateView = 'empty' | 'error' | 'offline' | 'loading';

export default function ComponentShowcase() {
  const [state, setState] = useState<StateView>('empty');
  const [toastOpen, setToastOpen] = useState(false);
  const [page, setPage] = useState(1);
  return (
    <Toast.Provider swipeDirection="right">
      <div className="page-stack showcase">
        <div className="page-heading">
          <div>
            <span className="eyebrow">FOUNDATIONS / COMPONENT LIBRARY</span>
            <h1>Made for clear decisions.</h1>
            <p>
              Reusable controls and feedback patterns for future milestones. All
              interactions stay local.
            </p>
          </div>
          <span className="page-edition">C1 / UI</span>
        </div>
        <div className="showcase-intro">
          <div>
            <span className="eyebrow">DESIGN PRINCIPLE 01</span>
            <h2>
              Quiet surfaces.
              <br />
              <em>Confident actions.</em>
            </h2>
          </div>
          <p>
            Each component uses semantic tokens, keyboard focus, and concise
            language. These examples do not save or change commerce data.
          </p>
        </div>
        <div className="showcase-grid">
          <section
            className="surface showcase-card"
            aria-labelledby="buttons-title"
          >
            <div className="surface-heading">
              <div>
                <span className="eyebrow">01 / ACTIONS</span>
                <h2 id="buttons-title">Buttons & feedback</h2>
              </div>
            </div>
            <p>Primary actions use Deep Copper and a 40px minimum target.</p>
            <div className="button-row">
              <Button onClick={() => setToastOpen(true)}>
                Show local toast <ArrowRight size={16} />
              </Button>
              <Button variant="secondary" onClick={() => setToastOpen(true)}>
                Secondary
              </Button>
              <Button variant="destructive" onClick={() => setToastOpen(true)}>
                Destructive preview
              </Button>
              <Button disabled>Disabled</Button>
            </div>
            <div className="inline-note">
              <Info size={17} /> Buttons in this library demonstrate interaction
              only.
            </div>
          </section>
          <section
            className="surface showcase-card"
            aria-labelledby="form-title"
          >
            <div className="surface-heading">
              <div>
                <span className="eyebrow">02 / INPUT</span>
                <h2 id="form-title">Form controls</h2>
              </div>
            </div>
            <div className="form-grid">
              <div>
                <label htmlFor="sample-name">Display name</label>
                <Input id="sample-name" placeholder="Enter a name" />
              </div>
              <div>
                <label htmlFor="sample-code">Reference code</label>
                <Input
                  id="sample-code"
                  placeholder="TN-001"
                  aria-describedby="sample-code-help"
                />
                <small id="sample-code-help">
                  Example identifiers use IBM Plex Mono.
                </small>
              </div>
              <div>
                <label htmlFor="sample-invalid">Validation example</label>
                <Input
                  id="sample-invalid"
                  aria-invalid="true"
                  aria-describedby="sample-error"
                  defaultValue="Invalid value"
                />
                <small id="sample-error" className="error-text">
                  Enter a valid example value.
                </small>
              </div>
              <div>
                <label htmlFor="sample-notes">Notes</label>
                <Textarea
                  id="sample-notes"
                  placeholder="Describe this example"
                />
              </div>
              <div>
                <span className="field-label">Example selection</span>
                <Select
                  label="Example selection"
                  options={['Draft', 'Active', 'Archived']}
                />
              </div>
            </div>
          </section>
          <section
            className="surface showcase-card"
            aria-labelledby="status-title"
          >
            <div className="surface-heading">
              <div>
                <span className="eyebrow">03 / SIGNALS</span>
                <h2 id="status-title">Status & confirmation</h2>
              </div>
            </div>
            <div className="status-grid">
              <span className="status status-success">
                <Check size={14} /> Success
              </span>
              <span className="status status-warning">
                <AlertTriangle size={14} /> Warning
              </span>
              <span className="status status-danger">
                <CircleAlert size={14} /> Danger
              </span>
              <span className="status status-neutral">
                <Info size={14} /> Neutral
              </span>
            </div>
            <div className="dialog-actions">
              <Dialog
                trigger={<Button variant="secondary">Open dialog</Button>}
                title="A focused decision"
                description="Accessible dialog preview with keyboard focus and Escape support."
              >
                <p className="dialog-body">
                  This example shows a reusable decision surface. No data is
                  changed.
                </p>
              </Dialog>
              <Dialog
                trigger={
                  <Button variant="destructive">Open confirmation</Button>
                }
                title="Confirm a future action"
                description="A confirmation pattern for later privileged operations."
              >
                <p className="dialog-body">
                  Real confirmation actions require C2 authorization and a later
                  feature milestone.
                </p>
              </Dialog>
            </div>
          </section>
          <section
            className="surface showcase-card"
            aria-labelledby="table-title"
          >
            <div className="surface-heading">
              <div>
                <span className="eyebrow">04 / DATA DISPLAY</span>
                <h2 id="table-title">Table & pagination</h2>
              </div>
              <span className="section-aside">Illustrative rows</span>
            </div>
            <div className="table-scroll">
              <table>
                <caption className="sr-only">
                  Illustrative component states; no live products
                </caption>
                <thead>
                  <tr>
                    <th>Pattern</th>
                    <th>Status</th>
                    <th>Milestone</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Catalog listing</td>
                    <td>
                      <span className="status status-neutral">Preview</span>
                    </td>
                    <td>C4</td>
                  </tr>
                  <tr>
                    <td>Inventory state</td>
                    <td>
                      <span className="status status-warning">Planned</span>
                    </td>
                    <td>C5</td>
                  </tr>
                  <tr>
                    <td>Audit trail</td>
                    <td>
                      <span className="status status-neutral">Preview</span>
                    </td>
                    <td>C8</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <span>Page {page} of 2 · sample rows</span>
              <div>
                <Button
                  variant="secondary"
                  disabled={page === 1}
                  onClick={() => setPage(1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  disabled={page === 2}
                  onClick={() => setPage(2)}
                >
                  Next
                </Button>
              </div>
            </div>
          </section>
        </div>
        <section
          className="surface states-panel"
          aria-labelledby="states-title"
        >
          <div className="surface-heading">
            <div>
              <span className="eyebrow">05 / SHARED STATES</span>
              <h2 id="states-title">Every state has a purpose.</h2>
            </div>
            <div className="segmented" role="group" aria-label="Preview state">
              {(['empty', 'error', 'offline', 'loading'] as const).map(
                (name) => (
                  <button
                    key={name}
                    aria-pressed={state === name}
                    onClick={() => setState(name)}
                  >
                    {name}
                  </button>
                ),
              )}
            </div>
          </div>
          <div className="state-preview">
            {state === 'empty' && <EmptyState />}
            {state === 'error' && (
              <ErrorState onRetry={() => setState('loading')} />
            )}
            {state === 'offline' && <OfflineState />}
            {state === 'loading' && <Skeleton lines={4} />}
          </div>
          <div className="inline-note">
            <WifiOff size={17} /> State controls only change this local
            demonstration.
          </div>
        </section>
        <Toast.Root
          className="toast"
          open={toastOpen}
          onOpenChange={setToastOpen}
          duration={3000}
        >
          <Toast.Title>Local interaction preview</Toast.Title>
          <Toast.Description>No business data was changed.</Toast.Description>
          <Toast.Close
            className="toast-close"
            aria-label="Dismiss notification"
          >
            ×
          </Toast.Close>
        </Toast.Root>
        <Toast.Viewport className="toast-viewport" aria-label="Notifications" />
      </div>
    </Toast.Provider>
  );
}
