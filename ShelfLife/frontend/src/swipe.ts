import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

/** The pages in nav order: swiping left goes to the next one, right to the previous one. */
export const PAGES = ["/", "/scan", "/recipes", "/shopping-list"];

const MIN_DISTANCE = 70;   // px sideways before it counts as a swipe
const MAX_TIME = 700;      // ms: slower drags are reading or scrolling, not swiping
const EDGE = 24;           // px: iPhone's own back/forward gesture starts at the screen edge

let locks = 0;
/** While `on`, swiping doesn't change page (e.g. an unsaved scan review would be lost). */
export function useSwipeLock(on: boolean) {
  useEffect(() => {
    if (!on) return;
    locks++;
    return () => { locks--; };
  }, [on]);
}

/** Whether something under the finger scrolls sideways itself or takes typing / dragging. */
function ownsHorizontalDrag(target: EventTarget | null): boolean {
  for (let el = target as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
    if (el.matches("input, select, textarea, [contenteditable], [data-no-swipe]")) return true;
    if (el.scrollWidth > el.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

/** Swipe left/right anywhere on the page to move between pages (touch screens only).
 *  Returns "left" / "right": which side the new page should slide in from. */
export function useSwipeNavigation(): "left" | "right" | null {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const index = PAGES.indexOf(pathname);
  const prev = useRef(index);
  const [from, setFrom] = useState<"left" | "right" | null>(null);

  // which way the page changed (by swipe or by tapping the nav), for the slide-in
  useEffect(() => {
    if (index >= 0 && prev.current >= 0 && index !== prev.current) setFrom(index > prev.current ? "right" : "left");
    prev.current = index;
  }, [index]);

  useEffect(() => {
    let start: { x: number; y: number; t: number } | null = null;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      start = e.touches.length === 1 && locks === 0 && index >= 0
        && t.clientX > EDGE && t.clientX < window.innerWidth - EDGE && !ownsHorizontalDrag(e.target)
        ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
    };
    const onEnd = (e: TouchEvent) => {
      if (!start || locks > 0) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x, dy = t.clientY - start.y;
      const quick = Date.now() - start.t < MAX_TIME;
      start = null;
      if (!quick || Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) return;
      if (window.getSelection()?.toString()) return;   // selecting text, not swiping
      const next = index + (dx < 0 ? 1 : -1);
      if (next >= 0 && next < PAGES.length) navigate(PAGES[next]);
    };
    const cancel = () => { start = null; };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", cancel, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", cancel);
    };
  }, [index, navigate]);

  return from;
}
