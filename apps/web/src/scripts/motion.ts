/**
 * ListLift Custom Editorial Motion & Lenis Smooth-Scroll Orchestrator
 * Purposeful, compositor-only animations with Astro View Transition cleanup
 * and strict prefers-reduced-motion compliance.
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

function bindStickyHeader(): void {
  const header = document.querySelector<HTMLElement>('.site-header');
  if (!header) return;

  const onScroll = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  cleanupFns.push(() => window.removeEventListener('scroll', onScroll));
}

function bindPointerGlowCards(): void {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const onMove = (e: PointerEvent) => {
    const card = (e.target as HTMLElement | null)?.closest<HTMLElement>('.ll-glow-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${Math.round(e.clientX - rect.left)}px`);
    card.style.setProperty('--my', `${Math.round(e.clientY - rect.top)}px`);
  };
  document.addEventListener('pointermove', onMove, { passive: true });
  cleanupFns.push(() => document.removeEventListener('pointermove', onMove));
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
    scrollTo(target, { offset: -84, duration: 1.0 });
    history.replaceState(null, '', hash);
  };

  document.addEventListener('click', onClick);
  cleanupFns.push(() => document.removeEventListener('click', onClick));
}

function initPageMotion(): void {
  if (typeof window === 'undefined') return;
  teardown();

  bindStickyHeader();
  bindSmoothAnchorLinks();
  bindPointerGlowCards();
  initLenis();

  activeMM = gsap.matchMedia();

  activeMM.add('(prefers-reduced-motion: no-preference)', () => {
    // 1. Top reading progress hairline scrubbed 1:1 with document scroll
      const progressBar = document.querySelector<HTMLElement>('.ll-scroll-progress');
      if (progressBar) {
        gsap.fromTo(
          progressBar,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: document.documentElement,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.15,
            },
          }
        );
      }

      // 2. Hero choreographed entrance (masked serif lines + calm fade)
      const heroLines = document.querySelectorAll<HTMLElement>('[data-hero-mask]');
      const heroItems = document.querySelectorAll<HTMLElement>('[data-hero-in]');
      if (heroLines.length || heroItems.length) {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        if (heroLines.length) {
          tl.from(
            heroLines,
            { yPercent: 108, opacity: 0, duration: 0.72, stagger: 0.08, clearProps: 'transform,opacity' },
            0.04
          );
        }
        if (heroItems.length) {
          tl.from(
            heroItems,
            { y: 18, opacity: 0, duration: 0.56, stagger: 0.07, clearProps: 'transform,opacity' },
            0.2
          );
        }
      }

      // 3. Editorial hairline rule draw
      const rules = document.querySelectorAll<HTMLElement>('[data-draw-rule]');
      rules.forEach((rule) => {
        gsap.fromTo(
          rule,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 0.75,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: rule,
              start: 'top 90%',
              once: true,
            },
          }
        );
      });

      // 4. Masked section headings
      const revealBlocks = document.querySelectorAll<HTMLElement>('[data-reveal]');
      revealBlocks.forEach((el) => {
        gsap.from(el, {
          y: 22,
          opacity: 0,
          duration: 0.62,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        });
      });

      // 5. Staggered card & row groups
      const staggerGroups = document.querySelectorAll<HTMLElement>('[data-stagger]');
      staggerGroups.forEach((group) => {
        const items = group.querySelectorAll<HTMLElement>(':scope > *');
        if (!items.length) return;
        gsap.from(items, {
          y: 18,
          opacity: 0,
          duration: 0.52,
          stagger: 0.055,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: group,
            start: 'top 87%',
            once: true,
          },
        });
      });

      // 6. 3-step workflow horizontal progress connector scrubbed on scroll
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
              start: 'top 74%',
              end: 'center 52%',
              scrub: 0.5,
            },
          }
        );
      }

      // 7. Smooth Character-by-Character Typewriter Fading Text on Scroll
      const scrubBlocks = document.querySelectorAll<HTMLElement>('[data-scrub-text]');
      scrubBlocks.forEach((block) => {
        if (block.dataset.splitDone !== '1') {
          const text = (block.textContent || '').trim();
          const words = text.split(/\s+/).filter(Boolean);
          block.innerHTML = words
            .map((word) => {
              const chars = Array.from(word)
                .map((ch) => {
                  const safe = ch
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                  return `<span class="ll-tw-char">${safe}</span>`;
                })
                .join('');
              return `<span class="ll-tw-word">${chars}</span>`;
            })
            .join(' ');
          block.dataset.splitDone = '1';
        }
        const charEls = block.querySelectorAll<HTMLElement>('.ll-tw-char');
        if (!charEls.length) return;
        gsap.fromTo(
          charEls,
          { opacity: 0.08, y: 4, filter: 'blur(3px)' },
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 0.65,
            stagger: 0.022,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: block,
              start: 'top 86%',
              end: 'bottom 44%',
              scrub: 0.45,
            },
          }
        );
      });

      // 9. Bento glowing spline chart stroke draw on enter
      const splines = document.querySelectorAll<SVGPathElement>('.lb-spline-line');
      splines.forEach((spline) => {
        const len = Math.ceil(spline.getTotalLength() || 420);
        gsap.set(spline, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(spline, {
          strokeDashoffset: 0,
          duration: 1.2,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: spline.closest('.lb-card') || spline,
            start: 'top 84%',
            once: true,
          },
        });
      });
  });

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => setTimeout(refreshScrollTriggers, 90));
  } else {
    setTimeout(refreshScrollTriggers, 160);
  }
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
