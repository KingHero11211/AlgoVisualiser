import { useDocumentTitle } from '../useDocumentTitle';
import { CategoryCards } from './CategoryCards';
import { Hero } from './Hero';
import { LandingFooter } from './LandingFooter';
import { LandingNav } from './LandingNav';

export function LandingPage() {
  useDocumentTitle('AlgoVisualizer: watch algorithms run');

  return (
    <div className="landing">
      <LandingNav withBrowse />

      <main id="top">
        <Hero />
        <CategoryCards />
      </main>

      <LandingFooter />
    </div>
  );
}
