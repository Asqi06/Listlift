/**
 * Lenis Smooth Scroll synchronized with GSAP Ticker & ScrollTrigger
 * Silky editorial momentum on desktop; native touch scroll on mobile; disabled on reduced motion.
 */

import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap-init';

let lenisInstance: Lenis | null = null;
let tickerFn: ((time: number) => void) | null = null;
let mqListenerBound = false;

export function initLenis(): Lenis | null {
  if (typeof window === 'undefined') return null;
  if (!mqListenerBound) {
    mqListenerBound = true;
    window.matchMedia('(min-width: 900px)').addEventListener('change', (e) => {
      if (e.matches) initLenis();
      else destroyLenis();
    });
  }
  if (lenisInstance) return lenisInstance;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  if (window.innerWidth < 900) return null;

  lenisInstance = new Lenis({
    lerp: 0.12,
    wheelMultiplier: 1.0,
    smoothWheel: true,
    syncTouch: false,
    autoResize: true,
    prevent: (node) => {
      if (
        node instanceof HTMLInputElement ||
        node instanceof HTMLTextAreaElement ||
        node instanceof HTMLSelectElement
      ) {
        return true;
      }
      return Boolean(node.closest?.('[data-lenis-prevent]'));
    },
  });

  document.documentElement.classList.add('lenis', 'lenis-smooth');

  lenisInstance.on('scroll', ScrollTrigger.update);

  tickerFn = (time: number) => {
    lenisInstance?.raf(time * 1000);
  };
  gsap.ticker.add(tickerFn);
  gsap.ticker.lagSmoothing(0);

  return lenisInstance;
}

export function destroyLenis(): void {
  if (tickerFn) {
    gsap.ticker.remove(tickerFn);
    tickerFn = null;
  }
  if (lenisInstance) {
    lenisInstance.destroy();
    lenisInstance = null;
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.remove('lenis', 'lenis-smooth');
  }
}

export function scrollTo(
  target: string | HTMLElement | number,
  options: { offset?: number; duration?: number; immediate?: boolean } = {}
): void {
  if (typeof window === 'undefined') return;
  const { offset = -84, duration = 1.05, immediate = false } = options;

  if (lenisInstance && !immediate) {
    lenisInstance.scrollTo(target, { offset, duration });
    return;
  }

  if (typeof target === 'number') {
    window.scrollTo({ top: target, behavior: immediate ? 'auto' : 'smooth' });
    return;
  }

  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (el instanceof HTMLElement) {
    const top = el.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top, behavior: immediate ? 'auto' : 'smooth' });
  }
}

export function refresh(): void {
  lenisInstance?.resize();
  ScrollTrigger.refresh();
}
