// Smooth scrolling for the public pages (Lenis). MotionProvider starts it; other components scroll through
// scrollToCenter so a programmatic scroll goes through the same smoothing instead of fighting it.
import Lenis from 'lenis';

let lenis: Lenis | null = null;

// Starts smooth scrolling and returns a function that stops it. In-page links (#how-it-works) scroll
// smoothly too, leaving room for the 56 px sticky header.
export function startSmoothScroll(): () => void {
  lenis = new Lenis({ autoRaf: true, anchors: { offset: -64 }, lerp: 0.1 });
  return () => {
    lenis?.destroy();
    lenis = null;
  };
}

// Scrolls so `el` sits in the middle of the window.
export function scrollToCenter(el: HTMLElement) {
  const offset = -(window.innerHeight / 2 - el.getBoundingClientRect().height / 2);
  if (lenis) lenis.scrollTo(el, { offset });
  else el.scrollIntoView({ block: 'center' });
}
