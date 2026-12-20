// Smooth scrolling for the public pages (Lenis). MotionProvider starts it; components scroll through
// scrollToCenter so a programmatic scroll goes through the same smoothing instead of fighting it.
import Lenis from 'lenis';

let lenis: Lenis | null = null;

// A slow zone: while `el` spans the middle of the window (its top above the middle, its bottom below),
// each wheel or trackpad movement counts for `factor` of its size. Nothing is held or capped, so scrolling
// stays smooth, just slower there. See slowScrollWhileCentred().
let slowZone: { el: HTMLElement; factor: number } | null = null;

// Starts smooth scrolling and returns a function that stops it. In-page links (#how-it-works) scroll
// smoothly too. Lenis already honours each section's scroll-margin-top (scroll-mt-16, room for the 56 px
// sticky header), so no extra offset: links land where they do with reduced motion.
// lerp: how quickly the page catches up with a swipe (lower = smoother). wheelMultiplier: how far one
// wheel or trackpad swipe travels (below 1 = a little less than the browser would).
export function startSmoothScroll(): () => void {
  lenis = new Lenis({
    autoRaf: true,
    anchors: true,
    lerp: 0.07,
    wheelMultiplier: 0.8,
    // Lenis reads every wheel or touch movement here before adding it to the scroll target.
    virtualScroll: (data) => {
      const factor = slowZoneFactor();
      if (factor !== 1) {
        data.deltaX *= factor;
        data.deltaY *= factor;
      }
      return true;
    },
  });
  return () => {
    lenis?.destroy();
    lenis = null;
  };
}

function slowZoneFactor() {
  if (!slowZone) return 1;
  const { top, bottom } = slowZone.el.getBoundingClientRect();
  const middle = window.innerHeight / 2;
  return top <= middle && bottom >= middle ? slowZone.factor : 1;
}

// Slows scrolling to `factor` while `el` spans the middle of the window; returns a function that undoes it.
export function slowScrollWhileCentred(el: HTMLElement, factor: number): () => void {
  slowZone = { el, factor };
  return () => {
    if (slowZone?.el === el) slowZone = null;
  };
}

// Scrolls so `el` sits in the middle of the window.
export function scrollToCenter(el: HTMLElement) {
  const offset = -(window.innerHeight / 2 - el.getBoundingClientRect().height / 2);
  if (lenis) lenis.scrollTo(el, { offset, duration: 0.7 });
  else el.scrollIntoView({ block: 'center' });
}
