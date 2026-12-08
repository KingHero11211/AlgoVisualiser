import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { AlgorithmCategory, AlgorithmInput, Step } from '../core/types';
import { enginesByCategory, getEngine } from '../core/registry';
import { getGraphPreset } from '../data/graphPresets';
import { usePlayer } from '../player/usePlayer';
import { AlgorithmPicker } from '../components/AlgorithmPicker';
import { InputPanel } from '../components/InputPanel';
import { ArrayView } from '../components/ArrayView';
import { GraphView } from '../components/GraphView';
import { TreeView } from '../components/TreeView';
import { CallStackView } from '../components/CallStackView';
import { TableView } from '../components/TableView';
import { ListView } from '../components/ListView';
import { SequenceView } from '../components/SequenceView';
import { CodePanel } from '../components/CodePanel';
import { Counters } from '../components/Counters';
import { Controls } from '../components/Controls';
import { routeIdForRegistry } from '../landing/categories';
import { useDocumentTitle } from '../useDocumentTitle';
import { ThemeToggle } from '../ThemeToggle';
import { MotionToggle } from './MotionToggle';

const DEFAULT_VALUES = '34, 7, 23, 32, 5, 62, 15, 2';

function parseArray(text: string): number[] {
  return text
    .split(/[\s,]+/)
    .filter((token) => token !== '')
    .map(Number);
}

function randomValues(): number[] {
  // Eight values fits inside the tightest limit (ten linked-list nodes, twelve stack items).
  return Array.from({ length: 8 }, () => 1 + Math.floor(Math.random() * 99));
}

interface VisualizerPageProps {
  category: AlgorithmCategory;
}

export function VisualizerPage({ category }: VisualizerPageProps) {
  useDocumentTitle(`${category} | AlgoVisualizer`);

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const algorithms = useMemo(() => enginesByCategory(category), [category]);
  const requested = searchParams.get('algo');
  const engine = algorithms.find((candidate) => candidate.meta.id === requested) ?? algorithms[0];
  const meta = engine.meta;

  const [arrayText, setArrayText] = useState(DEFAULT_VALUES);
  const [targetText, setTargetText] = useState('23');
  const [numberText, setNumberText] = useState('4');
  const [textText, setTextText] = useState('ABCBDAB, BDCABA');
  const [presetId, setPresetId] = useState('lecture-graph');
  const [start, setStart] = useState(getGraphPreset('lecture-graph').start);

  const input = useMemo<AlgorithmInput>(() => {
    if (meta.inputKind === 'graph') {
      const preset = getGraphPreset(presetId);
      return { kind: 'graph', nodes: preset.nodes, edges: preset.edges, start };
    }
    if (meta.inputKind === 'number') {
      return { kind: 'number', n: Number(numberText) };
    }
    if (meta.inputKind === 'text') {
      return { kind: 'text', text: textText };
    }
    return {
      kind: 'array',
      values: parseArray(arrayText),
      target: meta.inputKind === 'arrayWithTarget' ? (targetText.trim() === '' ? undefined : Number(targetText)) : undefined,
    };
  }, [meta, presetId, start, numberText, textText, arrayText, targetText]);

  const error = engine.validate(input);

  const steps = useMemo<Step[]>(() => (error ? [] : engine.run(input)), [engine, input, error]);
  const player = usePlayer(steps);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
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

  const selectAlgorithm = (id: string) => {
    const next = getEngine(id);
    if (next.meta.category !== category) {
      navigate(`/visualizer/${routeIdForRegistry(next.meta.category)}?algo=${encodeURIComponent(id)}`);
      return;
    }
    setSearchParams({ algo: id });
    if (next.meta.inputKind === 'graph') {
      setStart(getGraphPreset(presetId).start);
    }
  };

  const selectPreset = (id: string) => {
    setPresetId(id);
    setStart(getGraphPreset(id).start);
  };

  const current = player.current;

  const renderStage = () => {
    const state = current?.state;
    if (state?.kind === 'tree') {
      return (
        <TreeView
          nodes={state.nodes}
          edges={state.edges}
          highlights={current?.highlights}
          jump={state.jump}
        />
      );
    }
    if (meta.inputKind === 'graph') {
      const state = current?.state.kind === 'graph' ? current.state : undefined;
      const preset = getGraphPreset(presetId);
      return (
        <GraphView
          nodes={state?.nodes ?? preset.nodes}
          edges={state?.edges ?? preset.edges}
          distances={state?.distances}
          highlights={current?.highlights}
          jump={state?.jump}
        />
      );
    }
    if (state?.kind === 'table') {
      return (
        <TableView
          rows={state.rows}
          columns={state.columns}
          cells={state.cells}
          caption={state.caption}
          highlights={current?.highlights}
        />
      );
    }
    if (state?.kind === 'list') {
      return (
        <ListView
          nodes={state.nodes}
          next={state.next}
          head={state.head}
          jump={state.jump}
          caption={state.caption}
          highlights={current?.highlights}
        />
      );
    }
    if (state?.kind === 'sequence') {
      return (
        <SequenceView
          mode={state.mode}
          items={state.items}
          caption={state.caption}
          highlights={current?.highlights}
        />
      );
    }
    if (meta.inputKind === 'number') {
      const state = current?.state.kind === 'callstack' ? current.state : undefined;
      return <CallStackView frames={state?.frames ?? []} result={state?.result} highlights={current?.highlights} />;
    }
    const values = current?.state.kind === 'array' ? current.state.values : parseArray(arrayText);
    return <ArrayView values={values} highlights={current?.highlights} />;
  };

  const stepLabel = current ? `${current.type} · line ${current.line + 1}` : undefined;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">AV</span>
          <div>
            <h1>AlgoVisualizer</h1>
            <p>See algorithms execute</p>
          </div>
          <Link className="brand-home" to="/">
            Home
          </Link>
        </div>
        <AlgorithmPicker selectedId={meta.id} onSelect={selectAlgorithm} />
        <Link className="lab-cta" to="/code">
          <span>Your own code</span>
          <span className="lab-cta-sub">Trace a Python program line by line</span>
        </Link>
      </aside>

      <main className="workspace">
        <header className="workspace-head">
          <div>
            <h2>{meta.name}</h2>
            <p>{meta.summary}</p>
          </div>
          <div className="workspace-tools">
            <MotionToggle />
            <ThemeToggle />
            <div className="complexity">
              <span className="badge">{meta.category}</span>
              <span className="complexity-item">Time {meta.time}</span>
              <span className="complexity-item">Space {meta.space}</span>
            </div>
          </div>
        </header>

        <InputPanel
          inputKind={meta.inputKind}
          arrayText={arrayText}
          onArrayChange={setArrayText}
          targetText={targetText}
          onTargetChange={setTargetText}
          numberText={numberText}
          onNumberChange={setNumberText}
          textText={textText}
          onTextChange={setTextText}
          textLabel={meta.id === 'lcs' ? 'Two words, comma separated' : undefined}
          presetId={presetId}
          onPresetChange={selectPreset}
          start={start}
          onStartChange={setStart}
          onRandomize={() => setArrayText(randomValues().join(', '))}
          valuesLabel={
            meta.id === 'bst-search'
              ? 'Tree values'
              : category === 'Trees'
                ? 'Values to insert'
                : category === 'Linked Lists'
                  ? 'Values (linked in this order)'
                  : undefined
          }
          error={error}
        />

        <section className="stage" aria-live="polite">
          {steps.length === 0 && !error ? (
            <p className="empty-state">This input produced no steps.</p>
          ) : (
            renderStage()
          )}
        </section>

        <Counters counters={current?.counters} stepNumber={player.index + 1} total={player.total} />

        <Controls player={player} disabled={player.total === 0} />
        <p className="shortcut-hint">Space play/pause · ← → step · R restart</p>
      </main>

      <aside className="inspector">
        <CodePanel
          pseudocode={meta.pseudocode}
          activeLine={current?.line ?? -1}
          message={current?.message}
          stepLabel={stepLabel}
        />
      </aside>
    </div>
  );
}
