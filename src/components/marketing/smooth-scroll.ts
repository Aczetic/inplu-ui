// Smooth scrolling for the public pages (Lenis). MotionProvider starts it; components scroll through
// scrollToY so a programmatic scroll goes through the same smoothing instead of fighting it.
import Lenis from 'lenis';

let lenis: Lenis | null = null;

// A slow zone: while `el` spans the middle of the window (its top above the middle, its bottom below),
// each wheel or trackpad movement counts for `factor` of its size. Nothing is held or capped, so scrolling
// stays smooth, just slower there. See slowScrollWhileCentred().
let slowZone: { el: HTMLElement; factor: number } | null = null;

// Starts smooth scrolling and returns a function that stops it. In-page links (#how-it-works) scroll
// smoothly too (onAnchorClick). Lenis honours each section's scroll-margin-top (scroll-mt-16, room for the
// 56 px sticky header), so no extra offset: links land where they do with reduced motion.
// lerp: how quickly the page catches up with a swipe (lower = smoother). wheelMultiplier: how far one
// wheel or trackpad swipe travels (below 1 = a little less than the browser would).
export function startSmoothScroll(): () => void {
  lenis = new Lenis({
    autoRaf: true,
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
  window.addEventListener('click', onAnchorClick);
  return () => {
    window.removeEventListener('click', onAnchorClick);
    lenis?.destroy();
    lenis = null;
  };
}

// A click on a link to a section of this page (/#faq from the menu, #how-it-works in the hero) scrolls there
// smoothly. The phone menu holds the page still while it closes, so the scroll waits until it lets go. Lenis
// aims at where the section is when the scroll starts; if the page above it changes height on the way (a scene
// growing as it comes into view), it lands off by that much, so once it arrives it checks and finishes the last
// stretch (twice at most).
function onAnchorClick(event: MouseEvent) {
  // Clicks meant for the browser stay with it: a new tab or window, a download, or one a handler already took.
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.composedPath().find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement && !!node.href);
  if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
  const url = new URL(link.href);
  if (url.host !== location.host || url.pathname !== location.pathname || !url.hash) return;
  const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
  if (el) whenUnlocked(() => scrollToSection(el, 2));
}

// Runs `run` once the page can scroll again: the menu (a Radix dialog) marks <body> with data-scroll-locked while
// it is open. Gives up waiting after about a second.
function whenUnlocked(run: () => void, frames = 60) {
  if (!document.body.hasAttribute('data-scroll-locked') || frames === 0) run();
  else requestAnimationFrame(() => whenUnlocked(run, frames - 1));
}

function scrollToSection(el: HTMLElement, retries: number) {
  lenis?.scrollTo(el, {
    onComplete: () => {
      const off = el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).scrollMarginTop || '0');
      const atBottom = window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 1;
      if (retries > 0 && Math.abs(off) > 2 && !(off > 0 && atBottom)) scrollToSection(el, retries - 1);
    },
  });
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

// Scrolls the page to `y`, smoothly unless the visitor asks for less motion.
export function scrollToY(y: number) {
  if (lenis) lenis.scrollTo(y, { duration: 0.7 });
  else window.scrollTo({ top: y });
}
