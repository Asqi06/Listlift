import { useEffect, useRef, useState } from 'preact/hooks';

interface NumberTickerProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  durationMs?: number;
  className?: string;
}

/**
 * Magic UI NumberTicker adapted for Preact with SSR-safe initial value,
 * tabular-nums stability, and full prefers-reduced-motion compliance.
 */
export default function NumberTicker({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  durationMs = 260,
  className = '',
}: NumberTickerProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    prevRef.current = value;
    if (startVal === value) {
      setDisplay(value);
      return;
    }

    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const t0 = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startVal + (value - startVal) * eased;
      setDisplay(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString('en-IN');

  return (
    <span class={`mono tnum ${className}`.trim()}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
