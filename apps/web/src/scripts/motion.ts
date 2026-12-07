/**
 * ListLift Editorial Motion & Lenis Smooth-Scroll Orchestrator
 * Silky 60/120fps compositor-only animations (zero blur-scrubs, zero layout shifts)
 * with Astro View Transition cleanup and strict prefers-reduced-motion compliance.
 */

import { gsap, ScrollTrigger, refreshScrollTriggers } from './gsap-init';
import { initLenis, destroyLenis, scrollTo, refresh } from './lenis';

let activeMM: gsap.MatchMedia | null = null;
let cleanupFns: Array<() => void> = [];

function teardown(): void {
  for (const fn of cleanupFns) {
    try {
      fn();
    } catch (_) {}
  }
  cleanupFns = [];

  if (activeMM) {
    activeMM.revert();
    activeMM = null;
  }

  destroyLenis();
}

function bindStickyHeaderAndProgress(): void {
  const header = document.querySelector<HTMLElement>('.site-header');
  const progressBar = document.querySelector<HTMLElement>('.ll-scroll-progress');
  if (!header && !progressBar) return;

  let rafId = 0;
  let lastScrolled: boolean | null = null;

  const update = () => {
    rafId = 0;
    const y = window.scrollY;
    if (header) {
      // Hysteresis (enter at > 36px, exit at < 16px) prevents any boundary flicker
      const nextScrolled = lastScrolled ? y > 16 : y > 36;
      if (nextScrolled !== lastScrolled) {
        header.classList.toggle('is-scrolled', nextScrolled);
        lastScrolled = nextScrolled;
      }
    }
    if (progressBar) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, y / maxScroll));
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
  };

  const onScroll = () => {
    if (!rafId) rafId = window.requestAnimationFrame(update);
  };

  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  cleanupFns.push(() => {
    window.removeEventListener('scroll', onScroll);
    if (rafId) window.cancelAnimationFrame(rafId);
  });
}

function bindPointerGlowCards(): void {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let rafId = 0;
  let pendingEvent: PointerEvent | null = null;

  const flush = () => {
    rafId = 0;
    const e = pendingEvent;
    pendingEvent = null;
    if (!e) return;
    const card = (e.target as HTMLElement | null)?.closest<HTMLElement>('.ll-glow-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${Math.round(e.clientX - rect.left)}px`);
    card.style.setProperty('--my', `${Math.round(e.clientY - rect.top)}px`);
  };

  const onMove = (e: PointerEvent) => {
    pendingEvent = e;
    if (!rafId) rafId = window.requestAnimationFrame(flush);
  };

  document.addEventListener('pointermove', onMove, { passive: true });
  cleanupFns.push(() => {
    document.removeEventListener('pointermove', onMove);
    if (rafId) window.cancelAnimationFrame(rafId);
  });
}

function bindSmoothAnchorLinks(): void {
  const onClick = (e: MouseEvent) => {
    const anchor = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!anchor) return;
    const hash = anchor.getAttribute('href');
    if (!hash || hash === '#') return;
    const target = document.querySelector<HTMLElement>(hash);
    if (!target) return;

    e.preventDefault();
    if (anchor.classList.contains('skip-link') || hash === '#main-content') {
      target.focus({ preventScroll: true });
    }
    scrollTo(target, { offset: -84, duration: 0.95 });
    history.replaceState(null, '', hash);
  };

  document.addEventListener('click', onClick);
  cleanupFns.push(() => document.removeEventListener('click', onClick));
}

function initPageMotion(): void {
  if (typeof window === 'undefined') return;
  teardown();

  bindStickyHeaderAndProgress();
  bindSmoothAnchorLinks();
  bindPointerGlowCards();
  initLenis();

  activeMM = gsap.matchMedia();

  activeMM.add('(prefers-reduced-motion: no-preference)', () => {
    // 1. Hero choreographed entrance (masked serif lines + calm staggered fade)
    const heroLines = document.querySelectorAll<HTMLElement>('[data-hero-mask]');
    const heroItems = document.querySelectorAll<HTMLElement>('[data-hero-in]');
    if (heroLines.length || heroItems.length) {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      if (heroLines.length) {
        tl.from(
          heroLines,
          { yPercent: 108, opacity: 0, duration: 0.72, stagger: 0.08, clearProps: 'transform,opacity' },
          0.04,
        );
      }
      if (heroItems.length) {
        tl.from(
          heroItems,
          { y: 18, opacity: 0, duration: 0.56, stagger: 0.07, clearProps: 'transform,opacity' },
          0.2,
        );
      }
    }

    // 2. Editorial hairline rule draw
    document.querySelectorAll<HTMLElement>('[data-draw-rule]').forEach((rule) => {
      gsap.fromTo(
        rule,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: { trigger: rule, start: 'top 90%', once: true },
        },
      );
    });

    // 3. Masked section headings
    document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
      gsap.from(el, {
        y: 22,
        opacity: 0,
        duration: 0.62,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      });
    });

    // 4. Staggered card & row groups
    document.querySelectorAll<HTMLElement>('[data-stagger]').forEach((group) => {
      const items = group.querySelectorAll<HTMLElement>(':scope > *');
      if (!items.length) return;
      gsap.from(items, {
        y: 18,
        opacity: 0,
        duration: 0.52,
        stagger: 0.055,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: group, start: 'top 87%', once: true },
      });
    });

    // 5. 3-step workflow horizontal progress connector scrubbed smoothly on scroll (GPU scaleX only)
    const stepTrack = document.querySelector<HTMLElement>('[data-step-progress]');
    const stepSection = stepTrack?.closest<HTMLElement>('section');
    if (stepTrack && stepSection) {
      gsap.fromTo(
        stepTrack,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: stepSection,
            start: 'top 76%',
            end: 'center 50%',
            scrub: 0.4,
          },
        },
      );
    }

    // 6. Compositor-only word-by-word scroll-lit narrative highlight (NO blur filter -> locked 60/120fps!)
    document.querySelectorAll<HTMLElement>('[data-scrub-text]').forEach((block) => {
      if (block.dataset.splitDone !== '1') {
        const text = (block.textContent || '').trim();
        const words = text.split(/\s+/).filter(Boolean);
        block.innerHTML = words
          .map((word) => {
            const safe = word
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;');
            return `<span class="ll-tw-word">${safe}</span>`;
          })
          .join(' ');
        block.dataset.splitDone = '1';
      }
      const wordEls = block.querySelectorAll<HTMLElement>('.ll-tw-word');
      if (!wordEls.length) return;
      gsap.fromTo(
        wordEls,
        { opacity: 0.16 },
        {
          opacity: 1,
          duration: 0.4,
          stagger: 0.04,
          ease: 'none',
          scrollTrigger: {
            trigger: block,
            start: 'top 84%',
            end: 'bottom 46%',
            scrub: 0.35,
          },
        },
      );
    });
  });

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => setTimeout(refreshScrollTriggers, 90));
  } else {
    setTimeout(refreshScrollTriggers, 160);
  }
}

let pageMotionLoadedOnce = false;

if (typeof document !== 'undefined') {
  document.addEventListener('astro:before-swap', teardown);
  document.addEventListener('astro:page-load', () => {
    pageMotionLoadedOnce = true;
    initPageMotion();
  });

  // Fallback only if ClientRouter isn't present on a standalone page
  window.setTimeout(() => {
    if (!pageMotionLoadedOnce) {
      pageMotionLoadedOnce = true;
      initPageMotion();
    }
  }, 50);
}

export { initPageMotion, teardown, refresh };
