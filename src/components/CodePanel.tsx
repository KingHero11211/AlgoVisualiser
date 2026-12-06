interface CodePanelProps {
  pseudocode: string[];
  activeLine: number;
  message?: string;
  stepLabel?: string;
}

export function CodePanel({ pseudocode, activeLine, message, stepLabel }: CodePanelProps) {
  return (
    <section className="code-panel">
      <h2>Code</h2>
      <ol className="code-lines">
        {pseudocode.map((line, index) => (
          <li key={index} className={index === activeLine ? 'is-active' : undefined}>
            <span className="line-number">{index + 1}</span>
            <code>{line}</code>
          </li>
        ))}
      </ol>
      <h2>What is happening</h2>
      <div className="explanation">
        <p>{message ?? 'Press play to step through the algorithm.'}</p>
        {stepLabel && <span className="step-label">{stepLabel}</span>}
      </div>
    </section>
  );
}
