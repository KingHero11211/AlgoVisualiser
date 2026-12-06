import type { Counters as CounterValues } from '../core/types';

interface CountersProps {
  counters?: CounterValues;
  stepNumber: number;
  total: number;
}

export function Counters({ counters, stepNumber, total }: CountersProps) {
  const items: { label: string; value: number }[] = [
    { label: 'Step', value: total === 0 ? 0 : stepNumber },
    { label: 'Comparisons', value: counters?.comparisons ?? 0 },
    { label: 'Swaps', value: counters?.swaps ?? 0 },
    { label: 'Writes', value: counters?.writes ?? 0 },
    { label: 'Nodes visited', value: counters?.visited ?? 0 },
  ];

  return (
    <div className="counters">
      {items.map((item) => (
        <div className="counter" key={item.label}>
          <span className="counter-value">{item.value}</span>
          <span className="counter-label">{item.label}</span>
        </div>
      ))}
      <div className="counter">
        <span className="counter-value">{total}</span>
        <span className="counter-label">Total steps</span>
      </div>
    </div>
  );
}
