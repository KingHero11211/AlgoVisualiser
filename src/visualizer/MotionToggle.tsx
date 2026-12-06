import { useAnimations } from '../motion';

/** Turns the trace's non-essential motion on or off; defaults to the OS setting. */
export function MotionToggle() {
  const { enabled, toggle } = useAnimations();

  return (
    <button
      type="button"
      className="motion-toggle"
      onClick={toggle}
      aria-pressed={enabled}
      title={enabled ? 'Turn animations off' : 'Turn animations on'}
    >
      <span className="motion-dot" aria-hidden="true" />
      Animations {enabled ? 'on' : 'off'}
    </button>
  );
}
