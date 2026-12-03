import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface Props {
  children?: ComponentChildren;
  type?: 'chars' | 'words' | 'lines';
  start?: string;
  end?: string;
  scrub?: boolean | number;
  stagger?: number;
  from?: 'start' | 'center' | 'end' | 'random';
  opacity?: number;
  y?: number;
  rotationX?: number;
  delay?: number;
  class?: string;
  className?: string;
  style?: JSX.CSSProperties;
  tag?: 'div' | 'p' | 'span' | 'h1' | 'h2' | 'h3' | 'h4';
}

export default function ScrollReveal({
  children,
  start = 'top 86%',
  opacity = 0,
  y = 20,
  delay = 0,
  class: classProp = '',
  className = '',
  style,
  tag = 'div',
}: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      gsap.set(el, { opacity: 1, y: 0 });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.from(el, {
        opacity,
        y,
        duration: 0.62,
        delay,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: el,
          start,
          once: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, [start, opacity, y, delay]);

  const Tag = tag as any;
  const mergedClass = `${classProp} ${className}`.trim();

  return (
    <Tag ref={ref} class={mergedClass} style={style}>
      {children}
    </Tag>
  );
}
