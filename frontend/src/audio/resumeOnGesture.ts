/**
 * Browsers start an AudioContext created without a user gesture (e.g. on page load) as
 * `suspended`, and a suspended context produces no data. Try to resume right away, and
 * again on the first click / tap / key press. Returns a function that removes the listeners.
 */
export function resumeOnGesture(ctx: AudioContext): () => void {
  const events = ['pointerdown', 'keydown', 'touchstart'] as const;
  const resume = () => {
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (ctx.state !== 'suspended') remove();
  };
  const remove = () => events.forEach((e) => window.removeEventListener(e, resume));
  events.forEach((e) => window.addEventListener(e, resume));
  resume();
  return remove;
}
