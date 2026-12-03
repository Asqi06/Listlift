import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';

interface SpotlightSurfaceProps {
  children: ComponentChildren;
  className?: string;
}

/**
 * Magic UI MagicCard hairline spotlight adapted to ListLift's warm editorial palette.
 * Tracks pointer coordinates into --mx / --my for a crisp 1px border highlight only.
 */
export default function SpotlightSurface({
  children,
  className = '',
}: SpotlightSurfaceProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  const handleMove = (e: PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse') return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${Math.round(e.clientX - rect.left)}px`);
    el.style.setProperty('--my', `${Math.round(e.clientY - rect.top)}px`);
  };

  return (
    <div ref={ref} class={`ll-spotlight ${className}`.trim()} onPointerMove={handleMove}>
      {children}
    </div>
  );
}
