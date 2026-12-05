// Smooth scrolling for the public pages (Lenis). MotionProvider starts it; other components scroll through
// the helpers below so a programmatic scroll goes through the same smoothing instead of fighting it.
import Lenis from 'lenis';

let lenis: Lenis | null = null;
// Until this time (ms since epoch), wheel and touch scrolling is held: see holdScroll().
let heldUntil = 0;

// Starts smooth scrolling and returns a function that stops it. In-page links (#how-it-works) scroll
// smoothly too, leaving room for the 56 px sticky header.
export function startSmoothScroll(): () => void {
  lenis = new Lenis({
    autoRaf: true,
    anchors: { offset: -64 },
    lerp: 0.1,
    // Returning false ignores the wheel or touch input while a hold is on.
    virtualScroll: () => Date.now() >= heldUntil,
  });
  return () => {
    lenis?.destroy();
    lenis = null;
  };
}

// True when smooth scrolling is running (it isn't with reduced motion).
export const smoothScrollOn = () => lenis !== null;

// Ignores wheel and touch scrolling for `ms`, so something on screen can finish playing. Keyboard and
// scrollbar scrolling still work, so nobody gets stuck.
export function holdScroll(ms: number) {
  heldUntil = Date.now() + ms;
}

// Scrolls so `el` sits in the middle of the window.
export function scrollToCenter(el: HTMLElement) {
  const offset = -(window.innerHeight / 2 - el.getBoundingClientRect().height / 2);
  if (lenis) lenis.scrollTo(el, { offset, duration: 0.7, force: true });
  else el.scrollIntoView({ block: 'center' });
}
