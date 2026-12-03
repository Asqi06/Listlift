import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import { gsap } from 'gsap';

interface Props {
  children?: ComponentChildren;
  href?: string;
  strength?: number;
  bounds?: number;
  duration?: number;
  class?: string;
  className?: string;
  style?: JSX.CSSProperties;
  type?: 'button' | 'submit' | 'reset';
  onClick?: JSX.MouseEventHandler<HTMLElement>;
  [key: string]: unknown;
}

export default function MagneticButton({
  children,
  href,
  strength = 0.22,
  bounds = 24,
  duration = 0.35,
  class: classProp = '',
  className = '',
  style,
  type = 'button',
  ...props
}: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer =
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (prefersReduced || !finePointer) return;

    const xTo = gsap.quickTo(el, 'x', { duration, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration, ease: 'power3.out' });

    const handleMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const deltaX = Math.max(-bounds, Math.min(bounds, (e.clientX - centerX) * strength));
      const deltaY = Math.max(-bounds, Math.min(bounds, (e.clientY - centerY) * strength));
      xTo(deltaX);
      yTo(deltaY);
    };

    const handleLeave = () => {
      xTo(0);
      yTo(0);
    };

    el.addEventListener('mousemove', handleMove);
    el.addEventListener('mouseleave', handleLeave);

    return () => {
      el.removeEventListener('mousemove', handleMove);
      el.removeEventListener('mouseleave', handleLeave);
      xTo(0);
      yTo(0);
    };
  }, [strength, bounds, duration]);

  const mergedClass = `btn magnetic ${classProp} ${className}`.trim();
  const mergedStyle: JSX.CSSProperties = {
    willChange: 'transform',
    ...(style && typeof style === 'object' ? style : {}),
  };

  if (href) {
    return (
      <a ref={ref as any} href={href} class={mergedClass} style={mergedStyle} {...(props as any)}>
        {children}
      </a>
    );
  }

  return (
    <button ref={ref as any} type={type} class={mergedClass} style={mergedStyle} {...(props as any)}>
      {children}
    </button>
  );
}
