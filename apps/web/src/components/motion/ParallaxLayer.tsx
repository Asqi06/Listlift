import { useEffect, useRef } from 'preact/hooks';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

interface Props {
  children: React.ReactNode;
  speed?: number;           // 0.05 - 0.15 (yPercent per scroll progress)
  start?: string;           // ScrollTrigger start
  end?: string;             // ScrollTrigger end
  className?: string;
  style?: React.CSSProperties;
}

export default function ParallaxLayer({
  children,
  speed = 0.1,
  start = 'top bottom',
  end = 'bottom top',
  className = '',
  style,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) return;

    const st = ScrollTrigger.create({
      trigger: el,
      start,
      end,
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress;
        const yPercent = (progress - 0.5) * speed * 200;
        gsap.set(el, { yPercent, overwrite: 'auto' });
      },
    });

    return () => st.kill();
  }, [speed, start, end]);

  return (
    <div
      ref={ref}
      class={`parallax-layer ${className}`}
      style={{
        willChange: 'transform',
        ...style,
      }}
    >
      {children}
    </div>
  );
}