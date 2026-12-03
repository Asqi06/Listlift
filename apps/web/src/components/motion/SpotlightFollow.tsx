import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';

interface Props {
  children?: ComponentChildren;
  radius?: number;
  intensity?: number;
  color?: string;
  class?: string;
  className?: string;
  style?: JSX.CSSProperties;
}

export default function SpotlightFollow({
  children,
  radius = 280,
  intensity = 0.55,
  color,
  class: classProp = '',
  className = '',
  style,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 50, y: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const handleMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setMousePos({ x, y });
    };

    const handleLeave = () => {
      setMousePos({ x: 50, y: 0 });
    };

    el.addEventListener('mousemove', handleMove);
    el.addEventListener('mouseleave', handleLeave);

    return () => {
      el.removeEventListener('mousemove', handleMove);
      el.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  const spotlightColor = color || 'var(--primary)';

  return (
    <div
      ref={ref}
      class={`ll-spotlight ${classProp} ${className}`.trim()}
      style={{
        position: 'relative',
        ['--mx' as any]: `${mousePos.x}%`,
        ['--my' as any]: `${mousePos.y}%`,
        ...(style && typeof style === 'object' ? style : {}),
      }}
    >
      <style>{`
        .ll-spotlight::before {
          content: '';
          position: absolute;
          inset: -1px;
          border-radius: inherit;
          padding: 1px;
          background: radial-gradient(${radius}px circle at var(--mx) var(--my), ${spotlightColor} 0%, transparent 70%);
          -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          -webkit-mask-composite: xor;
          mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          mask-composite: exclude;
          opacity: 0;
          pointer-events: none;
          transition: opacity 220ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        @media (hover: hover) and (pointer: fine) {
          .ll-spotlight:hover::before { opacity: ${intensity}; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ll-spotlight::before { display: none; }
        }
      `}</style>
      {children}
    </div>
  );
}
