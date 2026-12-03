import { useEffect, useRef, useState } from 'preact/hooks';
import { gsap } from 'gsap';

interface Props {
  children: React.ReactNode;
  speed?: number;           // pixels per second
  direction?: 'left' | 'right';
  pauseOnHover?: boolean;
  className?: string;
  style?: React.CSSProperties;
  gsap?: boolean;           // Use GSAP (true) or CSS animation (false)
}

export default function Marquee({
  children,
  speed = 50,
  direction = 'left',
  pauseOnHover = true,
  className = '',
  style,
  gsap: useGsap = true,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    const content = contentRef.current;
    if (!el || !content) return;

    // Measure content width
    const measure = () => {
      const w = content.offsetWidth;
      if (w > 0) setWidth(w);
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(content);

    if (useGsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // GSAP animation
      const clone = content.cloneNode(true) as HTMLElement;
      clone.classList.add('marquee-clone');
      clone.setAttribute('aria-hidden', 'true');
      el.appendChild(clone);

      const duration = width / speed;

      const tl = gsap.timeline({ repeat: -1, ease: 'none' });

      if (direction === 'left') {
        tl.fromTo(
          [content, clone],
          { x: 0 },
          { x: -width, duration, ease: 'none' },
          0
        );
      } else {
        gsap.set([content, clone], { x: -width });
        tl.fromTo(
          [content, clone],
          { x: -width },
          { x: 0, duration, ease: 'none' },
          0
        );
      }

      if (pauseOnHover) {
        el.addEventListener('mouseenter', () => tl.pause());
        el.addEventListener('mouseleave', () => tl.resume());
      }

      return () => {
        tl.kill();
        el.removeEventListener('mouseenter', () => tl.pause());
        el.removeEventListener('mouseleave', () => tl.resume());
        clone.remove();
        ro.disconnect();
      };
    } else {
      // CSS animation fallback
      const clone = content.cloneNode(true) as HTMLElement;
      clone.classList.add('marquee-clone');
      clone.setAttribute('aria-hidden', 'true');
      el.appendChild(clone);

      el.style.setProperty('--marquee-width', `${width}px`);
      el.style.setProperty('--marquee-duration', `${width / speed}s`);
      el.style.setProperty('--marquee-direction', direction === 'left' ? 'normal' : 'reverse');

      return () => {
        clone.remove();
        ro.disconnect();
      };
    }
  }, [speed, direction, pauseOnHover, useGsap, width]);

  return (
    <div
      ref={ref}
      class={`marquee ${className}`}
      style={{
        display: 'flex',
        overflow: 'hidden',
        ...style,
      }}
      aria-hidden="true"
    >
      <div ref={contentRef} class="marquee-content" style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 'var(--space-8)' }}>
        {children}
      </div>
    </div>
  );
}