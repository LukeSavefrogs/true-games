const COLORS = ['#f29dc3', '#c3a1f2', '#8fdcd2', '#f2c14e', '#7b55c2'];
const SHOW_MS = 2600;
const EVERY_MS = 220;

/** Where the cup is on the screen, as fractions of it; the upper middle if it's out of sight. */
function cupOrigin(): { x: number; y: number } {
  for (const cup of document.querySelectorAll('.bracket-cup')) {
    const box = cup.getBoundingClientRect();
    const x = (box.left + box.width / 2) / innerWidth;
    const y = (box.top + box.height / 2) / innerHeight;
    if (box.width && x > 0 && x < 1 && y > 0 && y < 1) return { x, y };
  }
  return { x: 0.5, y: 0.4 };
}

/**
 * Confetti for the end of a tournament: a burst from the cup, then two cannons
 * from the sides. Nothing for those who ask for less motion. Returns how to stop it.
 */
export function celebrate(): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let clear: (() => void) | undefined;

  // Downloaded only now: most games never need it.
  import('canvas-confetti')
    .then(({ default: confetti }) => {
      if (stopped) return;
      clear = () => confetti.reset();
      const common = { colors: COLORS, disableForReducedMotion: true };
      confetti({ ...common, particleCount: 130, spread: 110, startVelocity: 38, origin: cupOrigin() });
      const end = Date.now() + SHOW_MS;
      const cannons = () => {
        for (const [x, angle] of [
          [0, 60],
          [1, 120],
        ]) {
          confetti({ ...common, particleCount: 14, angle, spread: 60, startVelocity: 55, origin: { x, y: 0.75 } });
        }
        if (Date.now() < end) timer = setTimeout(cannons, EVERY_MS);
      };
      timer = setTimeout(cannons, EVERY_MS);
    })
    // Offline before it was ever downloaded: no party, no harm.
    .catch(() => {});

  return () => {
    stopped = true;
    clearTimeout(timer);
    clear?.();
  };
}
