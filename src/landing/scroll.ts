/** Scrolls to the topic cards, matching the design's smooth anchor jump. */
export function scrollToCards(event?: { preventDefault: () => void }) {
  event?.preventDefault();
  const target = document.getElementById('algorithms');
  if (!target) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}
