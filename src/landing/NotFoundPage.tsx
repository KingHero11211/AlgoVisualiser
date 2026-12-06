import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../useDocumentTitle';
import { LandingNav } from './LandingNav';

export function NotFoundPage() {
  useDocumentTitle('Page not found | AlgoVisualizer');

  return (
    <div className="landing">
      <LandingNav />
      <main className="simple">
        <p className="eyebrow">404</p>
        <h1>This page isn’t here.</h1>
        <p className="sub">The link may be out of date, or the topic may not exist yet.</p>
        <div className="cta">
          <Link className="btn p" to="/">
            Back to the landing page
          </Link>
        </div>
      </main>
    </div>
  );
}
