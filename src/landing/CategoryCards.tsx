import { Link } from 'react-router-dom';
import { landingCategories } from './categories';

export function CategoryCards() {
  return (
    <section className="cards" id="algorithms">
      <h2>What do you want to see today?</h2>
      <p className="lead">
        Choose a topic. Each one opens a visualizer with play, pause, step back and your own input.
      </p>
      <div className="grid">
        {landingCategories.map((category) => (
          <Link
            key={category.id}
            className="card"
            to={`/visualizer/${category.id}`}
            style={{ background: category.color }}
          >
            <span className={category.registryCategory ? 'tag live' : 'tag'}>
              {category.registryCategory ? 'Live' : 'Coming soon'}
            </span>
            <svg viewBox="0 0 64 64" fill="#1B1340" aria-hidden="true">
              {category.icon}
            </svg>
            <h3>{category.title}</h3>
            <p>{category.description}</p>
            <div className="chips">
              {category.chips.map((chip) => (
                <span key={chip}>{chip}</span>
              ))}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
