import { Link } from 'react-router-dom';
import { ThemeToggle } from '../ThemeToggle';
import { scrollToCards } from './scroll';

/** Shared header for every `.landing` page, so the theme switch is always reachable. */
export function LandingNav({ withBrowse = false }: { withBrowse?: boolean }) {
  return (
    <header className="nav">
      <Link className="logo" to="/" aria-label="AlgoVisualizer home">
        <i aria-hidden="true">
          <b style={{ height: 10, background: 'var(--pink)' }} />
          <b style={{ height: 24, background: 'var(--sun)' }} />
          <b style={{ height: 16, background: 'var(--mint)' }} />
          <b style={{ height: 20, background: 'var(--sky)' }} />
        </i>
        AlgoVisualizer
      </Link>
      <div className="nav-actions">
        {withBrowse && (
          <a className="link" href="#algorithms" onClick={scrollToCards}>
            Browse algorithms
          </a>
        )}
        <Link className="link" to="/code">
          Your code
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}
