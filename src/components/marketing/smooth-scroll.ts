// Smooth scrolling for the public pages (Lenis). MotionProvider starts it; other components scroll through
// the helpers below so a programmatic scroll goes through the same smoothing instead of fighting it.
import Lenis from 'lenis';

let lenis: Lenis | null = null;

// A limit on how far one swipe can scroll (px), or null for normal scrolling; see limitSwipe(). A swipe
// is a run of wheel or touch movements with no pause longer than SWIPE_GAP_MS, momentum included.
let swipeBudget: number | null = null;
const SWIPE_GAP_MS = 200;
let swipeUsed = 0;
let lastMove = 0;

// Starts smooth scrolling and returns a function that stops it. In-page links (#how-it-works) scroll
// smoothly too, leaving room for the 56 px sticky header.
export function startSmoothScroll(): () => void {
  lenis = new Lenis({
    autoRaf: true,
    anchors: { offset: -64 },
    lerp: 0.1,
    // Every wheel or touch movement passes through here before Lenis applies it.
    virtualScroll: (data) => {
      data.deltaX = shrink(data.deltaX);
      data.deltaY = shrink(data.deltaY);
      return true;
    },
  });
  return () => {
    lenis?.destroy();
    lenis = null;
  };
}

// What's left of the current swipe's budget, applied to one movement.
function shrink(delta: number) {
  const now = Date.now();
  if (now - lastMove > SWIPE_GAP_MS) swipeUsed = 0; // a new swipe starts with a full budget
  lastMove = now;
  if (swipeBudget === null) return delta;
  const allowed = Math.max(0, Math.min(Math.abs(delta), swipeBudget - swipeUsed));
  swipeUsed += allowed;
  return Math.sign(delta) * allowed;
}

// Caps how far one swipe can scroll at `budget` px, or restores normal scrolling with null. Keyboard and
// scrollbar scrolling are unaffected.
export function limitSwipe(budget: number | null) {
  swipeBudget = budget;
}

// Scrolls so `el` sits in the middle of the window.
export function scrollToCenter(el: HTMLElement) {
  const offset = -(window.innerHeight / 2 - el.getBoundingClientRect().height / 2);
  if (lenis) lenis.scrollTo(el, { offset, duration: 0.7 });
  else el.scrollIntoView({ block: 'center' });
}
