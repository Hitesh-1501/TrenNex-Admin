import type { ReactNode } from 'react';
import { Brand } from '@/components/navigation/Brand';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-shell">
      <div className="auth-panel">
        <div className="login-art">
          <div className="login-art-inner">
            <span className="eyebrow">TRENNEX / ADMIN STUDIO</span>
            <div>
              <span className="login-art-line" />
              <h1>
                Precision.
                <br />
                Control.
                <br />
                <em>Commerce.</em>
              </h1>
              <p>A quieter place to see the whole picture.</p>
            </div>
            <span>OBSIDIAN & COPPER · V1.0</span>
          </div>
        </div>
        <div className="login-side">
          <Brand />
          <div className="login-form-preview">{children}</div>
          <span className="login-footnote">
            {import.meta.env.DEV &&
            import.meta.env.VITE_PREVIEW_MODE === 'emulator'
              ? 'LOCAL EMULATOR · Synthetic accounts only'
              : import.meta.env.VITE_PREVIEW_MODE === 'c7-staging'
                ? 'C7 staging · Restricted access'
                : 'Staging environment · Restricted access'}
          </span>
        </div>
      </div>
    </main>
  );
}
