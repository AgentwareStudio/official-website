// The course-language switch on /learn: a segmented row of languages with a sliding underline, and panels (one per
// language) that slide sideways to the picked one and follow a horizontal swipe.
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

// Layout effects measure before paint in the browser; the build renders without them.
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** The languages as toggle buttons; the underline glides to the picked one once measured (CSS underline before that). */
export function LangSwitch({ langs, value, onPick }: { langs: readonly (readonly [string, string])[]; value: number; onPick: (i: number) => void }) {
  const row = useRef<HTMLSpanElement>(null);
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null);
  useIsoLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const measure = () => {
      const b = el.querySelectorAll('button')[value];
      if (b) setBar({ x: b.offsetLeft, w: b.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [value]);
  return (
    <span className={`lang-switch${bar ? ' is-measured' : ''}`} ref={row}>
      {langs.map(([l, t], i) => (
        <span key={l}>{i > 0 && <span className="lang-switch__sep" aria-hidden="true"> · </span>}
          <button type="button" lang={l} aria-pressed={i === value} onClick={() => onPick(i)}>{t}</button>
        </span>
      ))}
      {bar && <i className="lang-switch__bar" aria-hidden="true" style={{ transform: `translateX(${bar.x}px)`, width: bar.w }} />}
    </span>
  );
}

/**
 * One panel per language, side by side: only the current one takes up room, the others wait off to either side
 * (inert). A change of `index` slides them over and eases the height to the new panel's; a horizontal swipe drags
 * them and moves to the neighbour (`onSwipe(±1)`).
 */
export function Slides({ index, onSwipe, className = '', children }: { index: number; onSwipe: (dir: 1 | -1) => void; className?: string; children: ReactNode[] }) {
  const view = useRef<HTMLDivElement>(null);
  const prev = useRef(index);
  const [drag, setDrag] = useState(0);
  const start = useRef<{ x: number; y: number; id: number; on: boolean } | null>(null);
  const dragged = useRef(false);

  // Ease the height from the previous panel's to this one's (the panels themselves are out of flow but the current).
  useIsoLayoutEffect(() => {
    const el = view.current;
    if (!el) return;
    const old = el.children[prev.current] as HTMLElement | undefined;
    prev.current = index;
    const to = el.offsetHeight, from = old?.offsetHeight ?? to;
    if (from === to) return;
    el.style.height = `${from}px`;
    void el.offsetHeight;
    el.style.height = `${to}px`;
    const t = window.setTimeout(() => { el.style.height = ''; }, 700);
    return () => { window.clearTimeout(t); el.style.height = ''; };
  }, [index]);

  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false };
    dragged.current = false;
  };
  const move = (e: PointerEvent) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) { if (Math.abs(dy) > 8) start.current = null; return; }
      s.on = true;
      dragged.current = true;
      try { view.current?.setPointerCapture(e.pointerId); } catch { // the pointer is already gone
      }
    }
    // resist past the first and last panel
    const edge = (dx > 0 && index === 0) || (dx < 0 && index === children.length - 1);
    setDrag(edge ? dx / 3 : dx);
  };
  const up = (e: PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s || !s.on) return;
    const w = view.current?.offsetWidth ?? 1;
    const dx = e.clientX - s.x;
    setDrag(0);
    if (Math.abs(dx) > Math.min(80, w * 0.2)) {
      const dir = dx < 0 ? 1 : -1;
      if (index + dir >= 0 && index + dir < children.length) onSwipe(dir);
    }
  };

  return (
    <div
      className={`slides ${drag ? 'is-dragging' : ''} ${className}`}
      ref={view}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      // a swipe that started on a link does not open it
      onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } }}
    >
      {children.map((child, i) => (
        <div
          key={i}
          className={`slides__panel${i === index ? ' is-current' : ''}`}
          style={{ transform: `translateX(calc(${(i - index) * 100}% + ${(i - index) * 24}px + ${drag}px))` }}
          {...(i === index ? {} : { inert: '', 'aria-hidden': true })}
        >
          {child}
        </div>
      ))}
    </div>
  );
}
