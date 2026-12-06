import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../useDocumentTitle';
import type { LandingCategory } from './categories';
import { landingCategories } from './categories';
import { LandingNav } from './LandingNav';

export function ComingSoonPage({ category }: { category: LandingCategory }) {
  useDocumentTitle(`${category.title} | AlgoVisualizer`);

  const liveTopics = landingCategories.filter((candidate) => candidate.registryCategory !== null);

  return (
    <div className="landing">
      <LandingNav />
      <main className="simple">
        <p className="eyebrow">Coming soon</p>
        <h1>{category.title} is on the way.</h1>
        <p className="sub">
          {category.title} lives outside the first phase of the project, so there is nothing to step
          through here yet. Sorting, searching, graphs and recursion are ready now.
        </p>
        <div className="cta">
          <Link className="btn p" to="/">
            Back to the landing page
          </Link>
        </div>
        <h2 className="simple-subhead">Live right now</h2>
        <div className="chips">
          {liveTopics.map((topic) => (
            <Link key={topic.id} className="chip-link" to={`/visualizer/${topic.id}`}>
              {topic.title}
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
