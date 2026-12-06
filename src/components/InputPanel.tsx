import type { InputKind } from '../core/types';
import { getGraphPreset, graphPresets } from '../data/graphPresets';

interface InputPanelProps {
  inputKind: InputKind;
  arrayText: string;
  onArrayChange: (value: string) => void;
  targetText: string;
  onTargetChange: (value: string) => void;
  numberText: string;
  onNumberChange: (value: string) => void;
  textText: string;
  onTextChange: (value: string) => void;
  /** Overrides the free-text field label, e.g. "Two words, comma separated". */
  textLabel?: string;
  presetId: string;
  onPresetChange: (id: string) => void;
  start: string;
  onStartChange: (value: string) => void;
  onRandomize: () => void;
  /** Overrides the values field label, e.g. "Values to insert" for trees. */
  valuesLabel?: string;
  error: string | null;
}

export function InputPanel(props: InputPanelProps) {
  const { inputKind } = props;
  const preset = getGraphPreset(props.presetId);

  return (
    <section className="input-panel">
      {inputKind === 'graph' ? (
        <>
          <label className="field">
            <span>Graph</span>
            <select value={props.presetId} onChange={(event) => props.onPresetChange(event.target.value)}>
              {graphPresets.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field narrow">
            <span>Start node</span>
            <select value={props.start} onChange={(event) => props.onStartChange(event.target.value)}>
              {preset.nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.id}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : inputKind === 'number' ? (
        <label className="field narrow">
          <span>n</span>
          <input
            type="number"
            min={0}
            value={props.numberText}
            onChange={(event) => props.onNumberChange(event.target.value)}
          />
        </label>
      ) : inputKind === 'text' ? (
        <label className="field grow">
          <span>{props.textLabel ?? 'Text'}</span>
          <input
            type="text"
            value={props.textText}
            onChange={(event) => props.onTextChange(event.target.value)}
            spellCheck={false}
          />
        </label>
      ) : (
        <>
          <label className="field grow">
            <span>{props.valuesLabel ?? 'Values (comma or space separated)'}</span>
            <input
              type="text"
              value={props.arrayText}
              onChange={(event) => props.onArrayChange(event.target.value)}
              spellCheck={false}
            />
          </label>
          {inputKind === 'arrayWithTarget' && (
            <label className="field narrow">
              <span>Target</span>
              <input
                type="number"
                value={props.targetText}
                onChange={(event) => props.onTargetChange(event.target.value)}
              />
            </label>
          )}
          <button type="button" className="ghost-button" onClick={props.onRandomize}>
            Random
          </button>
        </>
      )}
      {props.error && (
        <p className="notice" role="alert">
          {props.error}
        </p>
      )}
    </section>
  );
}
