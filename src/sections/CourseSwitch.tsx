// The course-language switch on /learn: a segmented row of languages with a sliding underline, and a triangular prism
// (one face per language) that rolls to the picked one.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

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
 * The faces of a triangular prism turning about its horizontal axis, one per language: a change of `index` rolls it
 * the short way round (past the last face back to the first). The faces share one grid cell, so the prism is as tall as
 * the tallest face; the ones turned away are hidden (backface) and inert.
 */
export function Prism({ index, className = '', children }: { index: number; className?: string; children: ReactNode[] }) {
  const n = children.length;
  const body = useRef<HTMLDivElement>(null);
  // Turns so far (in faces), kept unbounded so the prism keeps rolling the same way instead of unwinding.
  const [turn, setTurn] = useState(index);
  const [depth, setDepth] = useState(0);
  if (((turn % n) + n) % n !== index) {
    const ahead = (((index - turn) % n) + n) % n;
    setTurn(turn + (ahead <= n / 2 ? ahead : ahead - n));
  }
  // The apothem: how far each face stands from the axis, from the face height.
  useIsoLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const measure = () => setDepth(el.offsetHeight / (2 * Math.tan(Math.PI / n)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n]);
  const step = 360 / n;
  return (
    <div className={`prism ${className}`}>
      <div className="prism__body" ref={body} style={{ '--d': `${depth}px`, transform: `translateZ(calc(-1 * var(--d))) rotateX(${turn * step}deg)` } as CSSProperties}>
        {children.map((child, i) => (
          <div
            key={i}
            className={`prism__face${i === index ? ' is-current' : ''}`}
            style={{ transform: `rotateX(${-i * step}deg) translateZ(var(--d))` }}
            {...(i === index ? {} : { inert: '', 'aria-hidden': true })}
          >
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
