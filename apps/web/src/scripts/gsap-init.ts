/**
 * GSAP Core & Plugin Registration
 * Uses official GSAP built-in eases and matchMedia() for responsive + reduced motion.
 */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

gsap.config({
  force3D: true,
  nullTargetWarn: false,
});

gsap.defaults({
  ease: 'power3.out',
  duration: 0.6,
});

export function refreshScrollTriggers(): void {
  if (typeof window === 'undefined') return;
  ScrollTrigger.refresh();
}

export function killAllScrollTriggers(): void {
  if (typeof window === 'undefined') return;
  ScrollTrigger.getAll().forEach((st) => st.kill());
}

export { gsap, ScrollTrigger, ScrollToPlugin };
