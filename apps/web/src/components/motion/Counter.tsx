import { useEffect, useRef } from 'preact/hooks';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

interface Props {
  end: number;
  start?: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  style?: React.CSSProperties;
  triggerOnce?: boolean;
}

export default function Counter({
  end,
  start = 0,
  duration = 1.5,
  decimals = 0,
  prefix = '',
  suffix = '',
  className = '',
  style,
  triggerOnce = true,
}: Props) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      el.textContent = `${prefix}${end.toFixed(decimals)}${suffix}`;
      return;
    }

    const obj = { val: start };

    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top 90%',
      once: triggerOnce,
      onEnter: () => {
        gsap.to(obj, {
          val: end,
          duration,
          ease: 'cubic-bezier(0.16, 1, 0.3, 1)',
          onUpdate: () => {
            const val = obj.val.toFixed(decimals);
            el.textContent = `${prefix}${val}${suffix}`;
          },
        });
      },
      onLeaveBack: triggerOnce ? undefined : () => {
        gsap.to(obj, {
          val: start,
          duration: 0.4,
          ease: 'cubic-bezier(0.16, 1, 0.3, 1)',
          onUpdate: () => {
            const val = obj.val.toFixed(decimals);
            el.textContent = `${prefix}${val}${suffix}`;
          },
        });
      },
    });

    return () => st.kill();
  }, [end, start, duration, decimals, prefix, suffix, triggerOnce]);

  return (
    <span
      ref={ref}
      class={`mono tnum ${className}`}
      style={{
        fontVariantNumeric: 'tabular-nums',
        ...style,
      }}
    >
      {prefix}{start.toFixed(decimals)}{suffix}
    </span>
  );
}