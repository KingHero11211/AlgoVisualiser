import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { CallStackView } from '../components/CallStackView';
import { CodePanel } from '../components/CodePanel';
import { Controls } from '../components/Controls';
import { VariablesView } from '../components/VariablesView';
import { usePlayer } from '../player/usePlayer';
import { normalizeTrace } from '../tracer/normalize';
import { runCppTrace } from '../tracer/cpp/interpreter';
import { prepareTrace, runTrace } from '../tracer/runTrace';
import type { TraceStep } from '../tracer/types';
import { useDocumentTitle } from '../useDocumentTitle';
import { ThemeToggle } from '../ThemeToggle';
import { MotionToggle } from '../visualizer/MotionToggle';
import { ErrorCard } from './ErrorCard';
import { VectorBars } from './VectorBars';
import './codeLab.css';

interface Example {
  id: string;
  label: string;
  blurb: string;
  code: string;
}

const PY_EXAMPLES: Example[] = [
  {
    id: 'loop',
    label: 'Loop sum',
    blurb: 'A for loop',
    code: 'total = 0\nfor i in range(1, 5):\n    total += i\nprint(total)\n',
  },
  {
    id: 'factorial',
    label: 'Factorial',
    blurb: 'Recursion',
    code: 'def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)\n\nprint(factorial(4))\n',
  },
  {
    id: 'bubble',
    label: 'Bubble sort',
    blurb: 'Swapping a list',
    code:
      'nums = [5, 2, 4, 1]\nfor i in range(len(nums)):\n    for j in range(len(nums) - i - 1):\n        if nums[j] > nums[j + 1]:\n            nums[j], nums[j + 1] = nums[j + 1], nums[j]\nprint(nums)\n',
  },
  {
    id: 'search',
    label: 'Binary search',
    blurb: 'A while loop',
    code:
      'nums = [1, 3, 5, 7, 9, 11]\ntarget = 7\nlow, high = 0, len(nums) - 1\nwhile low <= high:\n    mid = (low + high) // 2\n    if nums[mid] == target:\n        print("found at", mid)\n        break\n    if nums[mid] < target:\n        low = mid + 1\n    else:\n        high = mid - 1\n',
  },
  {
    id: 'stack',
    label: 'Stack',
    blurb: 'push and pop',
    code:
      'stack = []\nfor value in [1, 2, 3]:\n    stack.append(value)\nwhile stack:\n    print("pop", stack.pop())\n',
  },
];

const CPP_EXAMPLES: Example[] = [
  {
    id: 'loop',
    label: 'Loop sum',
    blurb: 'A for loop',
    code: `#include <iostream>
using namespace std;

int main() {
    int total = 0;
    for (int i = 1; i <= 5; i++) {
        total += i;
    }
    cout << total << endl;
    return 0;
}
`,
  },
  {
    id: 'factorial',
    label: 'Factorial',
    blurb: 'Recursion',
    code: `#include <iostream>
using namespace std;

int factorial(int n) {
    if (n <= 1) {
        return 1;
    }
    return n * factorial(n - 1);
}

int main() {
    cout << factorial(4) << endl;
    return 0;
}
`,
  },
  {
    id: 'bubble',
    label: 'Bubble sort',
    blurb: 'Swapping a vector',
    code: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> nums = {5, 2, 4, 1};
    for (int i = 0; i < (int)nums.size(); i++) {
        for (int j = 0; j < (int)nums.size() - i - 1; j++) {
            if (nums[j] > nums[j + 1]) {
                int temp = nums[j];
                nums[j] = nums[j + 1];
                nums[j + 1] = temp;
            }
        }
    }
    for (int value : nums) {
        cout << value << " ";
    }
    cout << endl;
    return 0;
}
`,
  },
  {
    id: 'sort',
    label: 'std::sort',
    blurb: 'sort and reverse',
    code: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    vector<int> nums = {5, 2, 4, 1};
    sort(nums.begin(), nums.end());
    for (int value : nums) {
        cout << value << " ";
    }
    cout << endl;
    reverse(nums.begin(), nums.end());
    for (int value : nums) {
        cout << value << " ";
    }
    cout << endl;
    return 0;
}
`,
  },
  {
    id: 'search',
    label: 'Binary search',
    blurb: 'A while loop',
    code: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> nums = {1, 3, 5, 7, 9, 11};
    int target = 7;
    int low = 0;
    int high = (int)nums.size() - 1;
    while (low <= high) {
        int mid = (low + high) / 2;
        if (nums[mid] == target) {
            cout << "found at " << mid << endl;
            break;
        }
        if (nums[mid] < target) {
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    return 0;
}
`,
  },
  {
    id: 'stack',
    label: 'Stack',
    blurb: 'push and pop',
    code: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> stack;
    for (int value : {1, 2, 3}) {
        stack.push_back(value);
    }
    while (!stack.empty()) {
        cout << "pop " << stack.back() << endl;
        stack.pop_back();
    }
    return 0;
}
`,
  },
];

type Language = 'python' | 'cpp';

const EXAMPLES_BY_LANGUAGE: Record<Language, Example[]> = {
  python: PY_EXAMPLES,
  cpp: CPP_EXAMPLES,
};

const LANGUAGE_LABEL: Record<Language, string> = { python: 'Python', cpp: 'C++' };

type PyStatus = 'loading' | 'ready' | 'failed';

export default function CodeLabPage() {
  useDocumentTitle('Your code | AlgoVisualizer');

  const [language, setLanguage] = useState<Language>('python');
  const [exampleId, setExampleId] = useState(PY_EXAMPLES[0].id);
  const [code, setCode] = useState(PY_EXAMPLES[0].code);
  const [input, setInput] = useState('');
  const [steps, setSteps] = useState<TraceStep[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<string | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [running, setRunning] = useState(false);
  const [runMs, setRunMs] = useState<number | null>(null);
  const [pyStatus, setPyStatus] = useState<PyStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  // Pyodide loads once, on this page only, and stays warm for later runs.
  useEffect(() => {
    let alive = true;
    prepareTrace()
      .then(() => {
        if (alive) setPyStatus('ready');
      })
      .catch((cause: unknown) => {
        if (!alive) return;
        setPyStatus('failed');
        setLoadError(cause instanceof Error ? cause.message : String(cause));
      });
    return () => {
      alive = false;
    };
  }, []);

  const player = usePlayer(steps);
  const current = player.current;

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
      if (event.code === 'Space') {
        event.preventDefault();
        player.toggle();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        player.next();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        player.prev();
      } else if (event.key === 'r' || event.key === 'R') {
        player.restart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [player.toggle, player.next, player.prev, player.restart]);

  async function run() {
    if (running) return;
    if (language === 'python' && pyStatus === 'failed') return;
    setRunning(true);
    setError(null);
    setErrorType(null);
    setErrorLine(null);
    setLimitReached(false);
    setRunMs(null);
    setSteps([]);

    if (language === 'cpp') {
      try {
        const result = runCppTrace(code, input);
        setSteps(result.steps);
        setError(result.error ?? null);
        setErrorType(null);
        setErrorLine(result.errorLine);
        setLimitReached(result.limitReached);
        setRunMs(result.runMs);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
      setHasRun(true);
      setRunning(false);
      return;
    }

    const trace = await runTrace(code);
    const nextSteps = normalizeTrace(trace.events, code.split('\n'));
    setSteps(nextSteps);
    setError(trace.error ?? null);
    setErrorType(trace.errorType ?? null);
    setErrorLine(trace.errorLine ?? null);
    setLimitReached(trace.limitReached);
    setRunMs(trace.timings.runMs);
    setHasRun(true);
    setRunning(false);
  }

  function loadExample(example: Example) {
    setExampleId(example.id);
    setCode(example.code);
    setInput('');
    setSteps([]);
    setError(null);
    setErrorType(null);
    setErrorLine(null);
    setLimitReached(false);
    setRunMs(null);
    setHasRun(false);
  }

  function switchLanguage(next: Language) {
    if (next === language) return;
    const first = EXAMPLES_BY_LANGUAGE[next][0];
    setLanguage(next);
    loadExample(first);
  }

  const onEditorKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      const textarea = event.currentTarget;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      setCode(`${code.slice(0, start)}    ${code.slice(end)}`);
      requestAnimationFrame(() => {
        textarea.selectionStart = start + 4;
        textarea.selectionEnd = start + 4;
      });
      return;
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void run();
    }
  };

  const lines = code.split('\n');
  const examples = EXAMPLES_BY_LANGUAGE[language];
  const statusText = running
    ? 'tracing…'
    : language === 'cpp'
      ? 'C++ ready'
      : pyStatus === 'loading'
        ? 'loading Python…'
        : pyStatus === 'failed'
          ? 'Python failed to load'
          : 'Python ready';
  const canRun = !running && (language === 'cpp' || pyStatus !== 'failed');

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">AV</span>
          <div>
            <h1>AlgoVisualizer</h1>
            <p>See code execute</p>
          </div>
          <Link className="brand-home" to="/">
            Home
          </Link>
        </div>
        <nav className="picker" aria-label="Example programs">
          <div className="picker-group">
            <h2>Examples</h2>
            <ul>
              {examples.map((example) => (
                <li key={example.id}>
                  <button
                    type="button"
                    className={example.id === exampleId ? 'picker-item is-selected' : 'picker-item'}
                    onClick={() => loadExample(example)}
                    aria-current={example.id === exampleId}
                  >
                    <span>{example.label}</span>
                    <span className="picker-time">{example.blurb}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </nav>
        <Link className="lab-cta" to="/visualizer/sorting">
          <span>All algorithms</span>
          <span className="lab-cta-sub">Step through the built-in traces</span>
        </Link>
      </aside>

      <main className="workspace">
        <header className="workspace-head">
          <div>
            <h2>Your {LANGUAGE_LABEL[language]} code</h2>
            <p>
              Write a program, run it, and step through every line. Variables, the call stack and
              printed output update as execution moves.
            </p>
          </div>
          <div className="workspace-tools">
            <MotionToggle />
            <ThemeToggle />
            <div className="complexity">
              <span className="badge">{LANGUAGE_LABEL[language]}</span>
              <span className="complexity-item">Runs in your browser</span>
            </div>
          </div>
        </header>

        <section className="lab-editor">
          <div className="lab-editor-head">
            <span className="lab-editor-label">Editor</span>
            <div className="lang-switch" role="group" aria-label="Language">
              {(['python', 'cpp'] as Language[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={option === language ? 'lang-option is-selected' : 'lang-option'}
                  onClick={() => switchLanguage(option)}
                  aria-pressed={option === language}
                >
                  {LANGUAGE_LABEL[option]}
                </button>
              ))}
            </div>
            <span className="lab-status">{statusText}</span>
            <button
              type="button"
              className="run-button"
              onClick={() => void run()}
              disabled={!canRun}
            >
              {running ? 'Tracing…' : '▶ Run code'}
            </button>
          </div>
          <div className="lab-code-box">
            <div className="lab-gutter" aria-hidden="true">
              <div ref={gutterRef}>
                {Array.from({ length: lines.length }, (_, index) => index + 1).join('\n')}
              </div>
            </div>
            <textarea
              className="lab-code"
              aria-label={`${LANGUAGE_LABEL[language]} source code`}
              value={code}
              spellCheck={false}
              onChange={(event) => setCode(event.target.value)}
              onKeyDown={onEditorKeyDown}
              onScroll={(event) => {
                if (gutterRef.current) {
                  gutterRef.current.style.transform = `translateY(-${event.currentTarget.scrollTop}px)`;
                }
              }}
            />
          </div>
          {language === 'cpp' && (
            <label className="lab-input-row">
              <span className="lab-editor-label">Input</span>
              <textarea
                className="lab-input"
                aria-label="Input for cin"
                value={input}
                spellCheck={false}
                rows={2}
                placeholder="Values for cin >>, separated by spaces or new lines"
                onChange={(event) => setInput(event.target.value)}
              />
            </label>
          )}
          <p className="lab-status">
            {language === 'cpp'
              ? 'Ctrl+Enter runs the code. C++ runs in a small interpreter built into this page, so there is no compiler to download. It understands int, double, char, bool, string, arrays, vector, functions, if/else, for/while, cout, cin, printf, and sort/reverse with v.begin() and v.end().'
              : 'Ctrl+Enter runs the code. Python runs in a Web Worker, so the page stays responsive even while a program is busy.'}
          </p>
        </section>

        {loadError && (
          <p className="lab-error" role="alert">
            {loadError}
          </p>
        )}
        {error && (
          <ErrorCard language={language} name={errorType} message={error} line={errorLine} />
        )}
        {limitReached && (
          <p className="lab-notice">
            Step limit reached: the first 5000 events were recorded and tracing stopped.
          </p>
        )}

        <section className="stage" aria-live="polite">
          {steps.length === 0 ? (
            <p className="empty-state">
              {running
                ? 'Tracing your program…'
                : hasRun
                  ? 'This program produced no steps.'
                  : 'Run your code to see each line light up.'}
            </p>
          ) : (
            <div className="lab-stage">
              <VectorBars
                variables={current?.variables ?? {}}
                previous={player.index > 0 ? (steps[player.index - 1]?.variables ?? null) : null}
              />
              <section className="lab-section">
                <h3>Variables</h3>
                <VariablesView rows={current?.state.rows ?? []} />
              </section>
              <section className="lab-section">
                <h3>Call stack</h3>
                <CallStackView frames={current?.callStack ?? []} />
              </section>
            </div>
          )}
        </section>

        <div className="lab-stats">
          <div className="counter">
            <span className="counter-value">{player.total === 0 ? 0 : player.index + 1}</span>
            <span className="counter-label">Step</span>
          </div>
          <div className="counter">
            <span className="counter-value">{player.total}</span>
            <span className="counter-label">Total steps</span>
          </div>
          <div className="counter">
            <span className="counter-value">{current ? current.line : '—'}</span>
            <span className="counter-label">Line</span>
          </div>
          <div className="counter">
            <span className="counter-value">{runMs === null ? '—' : `${runMs.toFixed(0)} ms`}</span>
            <span className="counter-label">Trace time</span>
          </div>
        </div>

        <Controls player={player} disabled={player.total === 0} />
        <p className="shortcut-hint">Space play/pause · ← → step · R restart</p>
      </main>

      <aside className="inspector">
        <CodePanel
          pseudocode={lines}
          activeLine={current ? current.line - 1 : -1}
          message={current?.message}
          stepLabel={current ? `Step ${player.index + 1} · line ${current.line}` : undefined}
        />
        {current?.output ? (
          <section className="code-panel lab-output">
            <h2>Output</h2>
            <pre>{current.output}</pre>
          </section>
        ) : null}
      </aside>
    </div>
  );
}
