import { categories, enginesByCategory } from '../core/registry';

interface AlgorithmPickerProps {
  selectedId: string;
  onSelect: (id: string) => void;
}

export function AlgorithmPicker({ selectedId, onSelect }: AlgorithmPickerProps) {
  return (
    <nav className="picker" aria-label="Algorithms">
      {categories.map((category) => (
        <div className="picker-group" key={category}>
          <h2>{category}</h2>
          <ul>
            {enginesByCategory(category).map((engine) => (
              <li key={engine.meta.id}>
                <button
                  type="button"
                  className={engine.meta.id === selectedId ? 'picker-item is-selected' : 'picker-item'}
                  onClick={() => onSelect(engine.meta.id)}
                  aria-current={engine.meta.id === selectedId}
                >
                  <span>{engine.meta.name}</span>
                  <span className="picker-time">{engine.meta.time}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
