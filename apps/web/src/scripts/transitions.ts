/**
 * Astro View Transitions helper
 */

import { killAllScrollTriggers } from './gsap-init';
import { destroyLenis, initLenis } from './lenis';
import { initPageMotion } from './motion';

let isTransitioning = false;

export function registerTransitionElements(): void {
  const elements = document.querySelectorAll<HTMLElement>('[data-transition-name]');
  elements.forEach((el) => {
    const name = el.dataset.transitionName;
    if (name) {
      el.style.viewTransitionName = name;
    }
  });
}

export function onTransitionStart(): void {
  isTransitioning = true;
  killAllScrollTriggers();
  destroyLenis();
}

export function onTransitionFinish(): void {
  isTransitioning = false;
  initLenis();
  initPageMotion();
  registerTransitionElements();
}

export { isTransitioning };
