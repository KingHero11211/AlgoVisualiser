import { Link } from 'react-router-dom';
import { HeroBars } from './HeroBars';
import { scrollToCards } from './scroll';

export function Hero() {
  return (
    <section className="hero">
      <div>
        <h1>
          Don’t just read algorithms. <span className="a">Watch</span> them{' '}
          <span className="b">run.</span>
        </h1>
        <p className="sub">
          Pick a sorting, searching or graph algorithm, give it your own input, and step through every
          comparison with the code line and a plain-English explanation beside it.
        </p>
        <div className="cta">
          <a className="btn p" href="#algorithms" onClick={scrollToCards}>
            Explore algorithms
          </a>
          <Link className="btn s" to="/visualizer/sorting">
            Try Bubble Sort
          </Link>
          <Link className="btn s" to="/code">
            Write your own code
          </Link>
        </div>
      </div>
      <HeroBars />
    </section>
  );
}
