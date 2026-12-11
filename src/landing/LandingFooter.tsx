import { useState } from 'react';
import { Link } from 'react-router-dom';

const REPO = 'https://github.com/KingHero11211/AlgoVisualiser';
const NEW_ISSUE = `${REPO}/issues/new`;

type FeedbackKind = 'Feature idea' | 'Review';

const TITLE_LENGTH = 48;

/** Short title so each issue is easy to tell apart in the GitHub list. */
function makeTitle(kind: FeedbackKind, text: string, name: string) {
  const label = kind === 'Review' ? 'Review' : 'Idea';
  const words = text.trim().replace(/\s+/g, ' ');
  const cut = words.slice(0, TITLE_LENGTH).replace(/\s+\S*$/, '');
  const snippet = words.length > TITLE_LENGTH ? `${cut || words.slice(0, TITLE_LENGTH)}…` : words;
  const who = name.trim();
  if (!snippet) return `${label} from the site`;
  return who ? `${label}: ${snippet} (${who})` : `${label}: ${snippet}`;
}

/**
 * Site footer. The feedback form has no server behind it, so it builds a
 * GitHub issue and opens it. The reader checks the text there and sends it.
 */
export function LandingFooter() {
  const [kind, setKind] = useState<FeedbackKind>('Feature idea');
  const [name, setName] = useState('');
  const [text, setText] = useState('');

  const ready = text.trim().length > 0;
  const title = makeTitle(kind, text, name);
  const body = `Type: ${kind}\nFrom: ${name.trim() || 'Anonymous'}\n\n${text.trim()}`;
  const href = ready
    ? `${NEW_ISSUE}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`
    : NEW_ISSUE;

  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <span className="logo">
            <i aria-hidden="true">
              <b style={{ height: 10, background: 'var(--pink)' }} />
              <b style={{ height: 24, background: 'var(--sun)' }} />
              <b style={{ height: 16, background: 'var(--mint)' }} />
              <b style={{ height: 20, background: 'var(--sky)' }} />
            </i>
            AlgoVisualizer
          </span>
          <p>
            Step through algorithms and your own Python or C++ code, one change at a time. Everything
            runs in your browser.
          </p>
        </div>

        <nav className="footer-col" aria-label="Topics">
          <h3>Topics</h3>
          <Link to="/visualizer/sorting">Sorting</Link>
          <Link to="/visualizer/searching">Searching</Link>
          <Link to="/visualizer/graphs">Graphs</Link>
          <Link to="/visualizer/trees">Trees</Link>
        </nav>

        <nav className="footer-col" aria-label="More">
          <h3>More</h3>
          <a href="#algorithms">All algorithms</a>
          <Link to="/code">Your code</Link>
          <a href={REPO} target="_blank" rel="noreferrer">
            Source on GitHub
          </a>
        </nav>
      </div>

      <section className="footer-feedback" id="feedback" aria-labelledby="feedback-title">
        <div className="feedback-intro">
          <h3 id="feedback-title">Tell us what to build next</h3>
          <p>
            Send a feature idea or an honest review. GitHub opens with your text ready; press
            &ldquo;Submit new issue&rdquo; there to send it.
          </p>
        </div>

        <form className="feedback-form" onSubmit={(event) => event.preventDefault()}>
          <label className="feedback-field">
            <span>Type</span>
            <select value={kind} onChange={(event) => setKind(event.target.value as FeedbackKind)}>
              <option value="Feature idea">Feature idea</option>
              <option value="Review">Review</option>
            </select>
          </label>

          <label className="feedback-field">
            <span>Name (optional)</span>
            <input
              type="text"
              value={name}
              maxLength={60}
              placeholder="How should we credit you?"
              onChange={(event) => setName(event.target.value)}
            />
          </label>

          <label className="feedback-field feedback-wide">
            <span>{kind === 'Review' ? 'Your review' : 'Your idea'}</span>
            <textarea
              value={text}
              rows={4}
              maxLength={1200}
              placeholder={
                kind === 'Review'
                  ? 'What worked, and what confused you?'
                  : 'Which topic or feature would help you most?'
              }
              onChange={(event) => setText(event.target.value)}
            />
          </label>

          <div className="feedback-actions">
            <a className="btn p" href={href} target="_blank" rel="noreferrer">
              {kind === 'Review' ? 'Send review' : 'Send idea'}
            </a>
            <span className="feedback-note">Opens GitHub in a new tab.</span>
          </div>
        </form>
      </section>

      <div className="footer-bottom">
        <span>© 2026 AlgoVisualizer. Free for learning.</span>
        <a href="#top">Back to top</a>
      </div>
    </footer>
  );
}
