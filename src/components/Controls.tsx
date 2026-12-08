import type { PlaybackStep, Player } from '../player/usePlayer';

interface ControlsProps<T extends PlaybackStep> {
  player: Player<T>;
  disabled: boolean;
}

const SPEEDS = [1, 2, 4, 8];

export function Controls<T extends PlaybackStep>({ player, disabled }: ControlsProps<T>) {
  const { index, total, playing, speed } = player;
  const lastIndex = Math.max(total - 1, 0);

  return (
    <div className="controls">
      <div className="control-buttons">
        <button type="button" onClick={player.restart} disabled={disabled} title="Restart (R)">
          ⏮ Restart
        </button>
        <button type="button" onClick={player.prev} disabled={disabled || index === 0} title="Previous step (←)">
          ◀ Prev
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={player.toggle}
          disabled={disabled}
          title="Play / pause (Space)"
        >
          {playing ? '❚❚ Pause' : '▶ Play'}
        </button>
        <button type="button" onClick={player.next} disabled={disabled || index >= lastIndex} title="Next step (→)">
          Next ▶
        </button>
      </div>
      <div className="control-track">
        <input
          type="range"
          min={0}
          max={lastIndex}
          value={Math.min(index, lastIndex)}
          onChange={(event) => player.jumpTo(Number(event.target.value))}
          disabled={disabled || total === 0}
          aria-label="Step position"
        />
        <span className="track-label">
          {total === 0 ? 'No steps' : `Step ${index + 1} / ${total}`}
        </span>
      </div>
      <label className="field narrow speed">
        <span>Speed</span>
        <select value={speed} onChange={(event) => player.setSpeed(Number(event.target.value))}>
          {SPEEDS.map((option) => (
            <option key={option} value={option}>
              {option} steps/s
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
