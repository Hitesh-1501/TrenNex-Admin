import { ArrowLeft, ArrowRight, LockKeyhole, Search } from 'lucide-react';
import { Link } from 'react-router';
import { Brand } from '@/components/navigation/Brand';

export function FeaturePreview({
  title,
  milestone,
  description,
}: {
  title: string;
  milestone: string;
  description: string;
}) {
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{milestone} / FEATURE PREVIEW</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <span className="page-edition">{milestone}</span>
      </div>
      <section className="surface feature-preview">
        <div className="feature-icon">
          <LockKeyhole size={25} strokeWidth={1.6} />
        </div>
        <span className="eyebrow">PLANNED FOR {milestone}</span>
        <h2>Ready for the next chapter.</h2>
        <p>
          This page is part of the C1 navigation foundation. Authorized data and
          management actions will be added in {milestone}. Nothing here reads or
          changes Firebase.
        </p>
        <div className="feature-actions">
          <Link className="button button-primary" to="/">
            Return to overview <ArrowRight size={16} />
          </Link>
          <Link className="text-link" to="/components">
            View component library
          </Link>
        </div>
      </section>
    </div>
  );
}

export function LoginPreview() {
  return (
    <div className="login-page">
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
        <div className="login-form-preview">
          <span className="eyebrow">C1 / DESIGN PREVIEW</span>
          <h2>Welcome to the studio.</h2>
          <p>
            Administrator authentication and access checks arrive in C2. This
            screen is a visual preview and does not accept credentials.
          </p>
          <div className="mock-form">
            <label htmlFor="preview-email">Email address</label>
            <input
              id="preview-email"
              className="field"
              placeholder="Available in C2"
              disabled
            />
            <label htmlFor="preview-password">Password</label>
            <input
              id="preview-password"
              className="field"
              type="password"
              placeholder="Available in C2"
              disabled
            />
            <button className="button button-primary" disabled>
              Sign in unavailable in C1
            </button>
          </div>
          <Link to="/">
            Continue to local preview <ArrowRight size={16} />
          </Link>
        </div>
        <span className="login-footnote">
          No live service connection in this milestone.
        </span>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="state large-state">
      <Search size={30} />
      <span className="eyebrow">404 / PAGE NOT FOUND</span>
      <h1>This route is not in the studio.</h1>
      <p>Choose a preview area from the sidebar or return to the overview.</p>
      <Link className="button button-secondary" to="/">
        <ArrowLeft size={16} /> Return to overview
      </Link>
    </div>
  );
}
