/**
 * ListLift Lightweight Native-Scroll Motion Orchestrator
 * Uses native 60/120Hz browser scrolling (no Lenis wheel hijacking, no blur scrubs)
 * with compositor-only once-on-enter transitions and reduced-motion compliance.
 */

import { gsap, ScrollTrigger, refreshScrollTriggers } from './gsap-init';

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
      const scrolled = y > 16;
      if (scrolled !== lastScrolled) {
        header.classList.toggle('is-scrolled', scrolled);
        lastScrolled = scrolled;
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
    const top = target.getBoundingClientRect().top + window.scrollY - 80;
    window.scrollTo({ top, behavior: 'smooth' });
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

  activeMM = gsap.matchMedia();

  activeMM.add('(prefers-reduced-motion: no-preference)', () => {
    // 1. Hero calm entrance (compositor-only, plays once on load)
    const heroLines = document.querySelectorAll<HTMLElement>('[data-hero-mask]');
    const heroItems = document.querySelectorAll<HTMLElement>('[data-hero-in]');
    if (heroLines.length || heroItems.length) {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      if (heroLines.length) {
        tl.from(
          heroLines,
          { yPercent: 100, opacity: 0, duration: 0.62, stagger: 0.07, clearProps: 'transform,opacity' },
          0.03,
        );
      }
      if (heroItems.length) {
        tl.from(
          heroItems,
          { y: 14, opacity: 0, duration: 0.48, stagger: 0.06, clearProps: 'transform,opacity' },
          0.16,
        );
      }
    }

    // 2. Editorial hairline rule draw (once on enter)
    document.querySelectorAll<HTMLElement>('[data-draw-rule]').forEach((rule) => {
      gsap.fromTo(
        rule,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.65,
          ease: 'power3.out',
          scrollTrigger: { trigger: rule, start: 'top 92%', once: true },
        },
      );
    });

    // 3. Step progress track fill (once on enter, zero scroll scrub jank)
    document.querySelectorAll<HTMLElement>('[data-step-progress]').forEach((track) => {
      gsap.fromTo(
        track,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.85,
          ease: 'power2.out',
          scrollTrigger: { trigger: track, start: 'top 88%', once: true },
        },
      );
    });

    // 4. Narrative statement & section headings (compositor-only, once on enter — no blur scrub!)
    document.querySelectorAll<HTMLElement>('[data-reveal], [data-scrub-text]').forEach((el) => {
      gsap.from(el, {
        y: 16,
        opacity: 0,
        duration: 0.52,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      });
    });

    // 5. Staggered card groups (once on enter)
    document.querySelectorAll<HTMLElement>('[data-stagger]').forEach((group) => {
      const items = group.querySelectorAll<HTMLElement>(':scope > *');
      if (!items.length) return;
      gsap.from(items, {
        y: 14,
        opacity: 0,
        duration: 0.45,
        stagger: 0.045,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: group, start: 'top 90%', once: true },
      });
    });
  });

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => setTimeout(refreshScrollTriggers, 80));
  } else {
    setTimeout(refreshScrollTriggers, 140);
  }
}

function refresh(): void {
  ScrollTrigger.refresh();
}

if (typeof document !== 'undefined') {
  document.addEventListener('astro:before-swap', teardown);
  document.addEventListener('astro:page-load', initPageMotion);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPageMotion, { once: true });
  } else {
    initPageMotion();
  }
}

export { initPageMotion, teardown, refresh };
