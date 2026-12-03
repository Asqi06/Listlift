import { useEffect, useRef, useState } from 'preact/hooks';
import gsap from 'gsap';

interface Props {
  score: number;
  from?: number;
  size?: number;
  surface?: 'dark' | 'light';
  label?: string;
  showBurst?: boolean;
}

function getScoreColor(val: number): string {
  if (val >= 85) return 'var(--primary)';
  if (val >= 60) return 'var(--warning)';
  return 'var(--danger)';
}

export default function ScoreRing({
  score,
  from,
  size = 76,
  label = 'Score',
}: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const startVal = from !== undefined ? Math.max(0, Math.min(100, Math.round(from))) : clamped;

  const [displayScore, setDisplayScore] = useState(clamped);
  const prevRef = useRef(startVal);
  const ringRef = useRef<SVGCircleElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const strokeWidth = Math.max(4, Math.round(size * 0.075));
  const r = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * r;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const initial = prevRef.current;
    prevRef.current = clamped;

    if (prefersReduced || initial === clamped) {
      setDisplayScore(clamped);
      if (ringRef.current) {
        ringRef.current.style.strokeDashoffset = String(
          circumference - (clamped / 100) * circumference,
        );
      }
      return;
    }

    const ctx = gsap.context(() => {
      const proxy = { val: initial };
      gsap.to(proxy, {
        val: clamped,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: () => {
          const v = Math.round(proxy.val);
          setDisplayScore(v);
          if (ringRef.current) {
            ringRef.current.style.strokeDashoffset = String(
              circumference - (proxy.val / 100) * circumference,
            );
            ringRef.current.style.stroke = getScoreColor(v);
          }
        },
      });
    }, wrapRef);

    return () => ctx.revert();
  }, [clamped, circumference]);

  const activeColor = getScoreColor(displayScore);
  const dashOffset = circumference - (displayScore / 100) * circumference;

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'relative',
        width: `${size}px`,
        height: `${size}px`,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
      }}
      aria-label={`Listing score ${clamped} out of 100`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ transform: 'rotate(-90deg)' }}
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--subtle)"
          stroke-width={strokeWidth}
        />
        <circle
          ref={ringRef}
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={activeColor}
          stroke-width={strokeWidth}
          stroke-linecap="round"
          stroke-dasharray={circumference}
          stroke-dashoffset={dashOffset}
        />
      </svg>

      <div style={{ position: 'absolute', textAlign: 'center', lineHeight: 1 }}>
        <span
          class="mono"
          style={{
            display: 'block',
            fontWeight: 500,
            fontSize: `${Math.round(size * 0.28)}px`,
            color: 'var(--text)',
          }}
        >
          {displayScore}
        </span>
        {label && (
          <span
            style={{
              display: 'block',
              marginTop: '4px',
              fontSize: '11px',
              fontWeight: 400,
              color: 'var(--muted)',
            }}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
