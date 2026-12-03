import { useEffect, useRef, useState } from 'preact/hooks';
import { gsap } from 'gsap';

interface ChannelSlide {
  id: string;
  name: string;
  titleLimit: string;
  title: string;
  bullets: string[];
  metaLeft: string;
  metaRight: string;
  fieldsFilled: string;
}

const SLIDES: readonly ChannelSlide[] = [
  {
    id: 'flipkart',
    name: 'Flipkart',
    titleLimit: '182 / 200 chars',
    title: 'Handloom Pure Cotton Straight Kurta for Men — Indigo Block Print, Full Sleeve',
    bullets: [
      '100% breathable cotton woven in Jaipur, gentle hand wash',
      'Mandarin collar with coconut-shell buttons and two side pockets',
      'Pre-shrunk regular fit for daily and festive wear',
    ],
    metaLeft: 'HSN 6205 · 5% GST',
    metaRight: '0 banned claims',
    fieldsFilled: 'Title, SKU, Highlights, Keywords',
  },
  {
    id: 'amazon',
    name: 'Amazon',
    titleLimit: '194 / 200 chars · 242/250B',
    title: 'Pure Handloom Cotton Kurta for Men, Indigo Block Print, Mandarin Collar, Breathable Festive & Everyday Wear',
    bullets: [
      'Structured material, fit, and care facts written for buyer filters and Rufus search',
      '250-byte UTF-8 backend search terms deduplicated automatically',
      'Policy-safe wording checked before upload',
    ],
    metaLeft: '242 / 250 UTF-8 bytes',
    metaRight: 'Claim-safe',
    fieldsFilled: 'Title, SKU, 5 Bullets, Search Terms',
  },
  {
    id: 'meesho',
    name: 'Meesho',
    titleLimit: '134 / 150 chars',
    title: 'Men Pure Cotton Indigo Hand Block Printed Straight Kurta — Festive & Daily Wear',
    bullets: [
      'Short mobile-first catalog name under the 150-character cap',
      'Fabric, sleeve, pattern, and net quantity formatted for single-catalog upload',
      'Clear GST slab and margin preview included',
    ],
    metaLeft: '134 / 150 chars',
    metaRight: 'GST ready',
    fieldsFilled: 'Product Name, SKU, Description',
  },
  {
    id: 'shopify',
    name: 'Shopify',
    titleLimit: '64 / 70 SEO chars',
    title: 'Indigo Handloom Cotton Kurta — Breathable Block Print',
    bullets: [
      'Clean storefront title paired with scannable HTML product body',
      'Search engine meta title and meta description under 160 chars',
      'Collection tags formatted for storefront filters',
    ],
    metaLeft: 'SEO meta ready',
    metaRight: 'Clean HTML',
    fieldsFilled: 'Title, Body HTML, SKU, Tags, SEO',
  },
  {
    id: 'etsy',
    name: 'Etsy',
    titleLimit: '128 / 140 chars · 13 tags',
    title: 'Handloom Indigo Cotton Kurta Shirt, Hand Block Print Men Tunic, Breathable Natural Dye Top',
    bullets: [
      '13 buyer-search tags generated, each strictly ≤ 20 characters',
      'Craft story, material origin, and care instructions formatted cleanly',
      'Ready for direct listing fill or CSV export',
    ],
    metaLeft: '13 / 13 tags ≤ 20c',
    metaRight: 'Global English',
    fieldsFilled: 'Title, SKU, Description, 13 Tags',
  },
];

// Apple WWDC rubber-banding & momentum projection helpers
function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

function projectMomentum(velocityPxPerSec: number, decelerationRate = 0.996): number {
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

export default function LiquidSlidePinchDeck() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [zoomScale, setZoomScale] = useState(1);

  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const zoomStageRef = useRef<HTMLDivElement>(null);
  const activeIdxRef = useRef(0);
  const currentXRef = useRef(0);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef(1);

  const goToSlide = (idx: number, velocityPxPerSec = 0) => {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, idx));
    activeIdxRef.current = clamped;
    setActiveIdx(clamped);

    const vp = viewportRef.current;
    const track = trackRef.current;
    if (!vp || !track) return;

    const targetX = -clamped * vp.clientWidth;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    gsap.killTweensOf(track);
    if (prefersReduced) {
      currentXRef.current = targetX;
      track.style.transform = `translate3d(${targetX}px, 0, 0)`;
      return;
    }

    const hadFlick = Math.abs(velocityPxPerSec) > 260;
    const proxy = { x: currentXRef.current };
    gsap.to(proxy, {
      x: targetX,
      duration: hadFlick ? 0.48 : 0.42,
      ease: hadFlick ? 'back.out(1.15)' : 'power3.out',
      onUpdate: () => {
        currentXRef.current = proxy.x;
        track.style.transform = `translate3d(${proxy.x}px, 0, 0)`;
      },
    });
  };

  useEffect(() => {
    const vp = viewportRef.current;
    const track = trackRef.current;
    if (!vp || !track) return;

    const syncWidth = () => {
      const targetX = -activeIdxRef.current * vp.clientWidth;
      currentXRef.current = targetX;
      track.style.transform = `translate3d(${targetX}px, 0, 0)`;
    };
    syncWidth();
    window.addEventListener('resize', syncWidth, { passive: true });

    // 1:1 Pointer tracking (Track phase = direct transform writes, Release phase = momentum projection)
    let isDragging = false;
    let pointerId: number | null = null;
    let startX = 0;
    let startTrackX = 0;
    let samples: Array<{ x: number; t: number }> = [];

    const onPointerDown = (e: PointerEvent) => {
      // Let interactive controls inside the header/buttons work normally
      if ((e.target as HTMLElement)?.closest?.('button, a, input')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      gsap.killTweensOf(track);
      isDragging = true;
      pointerId = e.pointerId;
      startX = e.clientX;
      startTrackX = currentXRef.current;
      samples = [{ x: e.clientX, t: performance.now() }];
      try {
        vp.setPointerCapture(e.pointerId);
      } catch (_) {}
      vp.classList.add('is-dragging');
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || e.pointerId !== pointerId) return;

      const width = vp.clientWidth || 1;
      const dx = e.clientX - startX;
      const minX = -(SLIDES.length - 1) * width;
      const maxX = 0;
      let nextX = startTrackX + dx;

      // Apple progressive rubber-band at edges
      if (nextX > maxX) {
        nextX = maxX + rubberband(nextX - maxX, width, 0.55);
      } else if (nextX < minX) {
        nextX = minX - rubberband(minX - nextX, width, 0.55);
      }

      currentXRef.current = nextX;
      track.style.transform = `translate3d(${nextX}px, 0, 0)`;

      const now = performance.now();
      samples.push({ x: e.clientX, t: now });
      if (samples.length > 6) samples.shift();
    };

    const finishDrag = (e: PointerEvent) => {
      if (!isDragging || e.pointerId !== pointerId) return;
      isDragging = false;
      vp.classList.remove('is-dragging');
      try {
        vp.releasePointerCapture(e.pointerId);
      } catch (_) {}

      const width = vp.clientWidth || 1;
      let velocity = 0;
      if (samples.length >= 2) {
        const first = samples[0]!;
        const last = samples[samples.length - 1]!;
        const dt = Math.max(1, last.t - first.t);
        velocity = ((last.x - first.x) / dt) * 1000;
      }

      const projectedX = currentXRef.current + projectMomentum(velocity, 0.996);
      const nearestIndex = Math.round(-projectedX / width);
      goToSlide(nearestIndex, velocity);
    };

    // Real two-finger pinch-to-zoom on touch screens
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0]!.clientX - e.touches[1]!.clientX;
        const dy = e.touches[0]!.clientY - e.touches[1]!.clientY;
        pinchStartDistRef.current = Math.hypot(dx, dy);
        pinchStartScaleRef.current = zoomScale;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDistRef.current) {
        const dx = e.touches[0]!.clientX - e.touches[1]!.clientX;
        const dy = e.touches[0]!.clientY - e.touches[1]!.clientY;
        const dist = Math.hypot(dx, dy);
        const ratio = dist / pinchStartDistRef.current;
        const clamped = Math.max(0.94, Math.min(1.24, pinchStartScaleRef.current * ratio));
        if (zoomStageRef.current) {
          zoomStageRef.current.style.transform = `scale(${clamped.toFixed(3)})`;
        }
        setZoomScale(Number(clamped.toFixed(2)));
      }
    };

    const onTouchEnd = () => {
      pinchStartDistRef.current = null;
    };

    vp.addEventListener('pointerdown', onPointerDown);
    vp.addEventListener('pointermove', onPointerMove);
    vp.addEventListener('pointerup', finishDrag);
    vp.addEventListener('pointercancel', finishDrag);
    vp.addEventListener('touchstart', onTouchStart, { passive: true });
    vp.addEventListener('touchmove', onTouchMove, { passive: true });
    vp.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('resize', syncWidth);
      vp.removeEventListener('pointerdown', onPointerDown);
      vp.removeEventListener('pointermove', onPointerMove);
      vp.removeEventListener('pointerup', finishDrag);
      vp.removeEventListener('pointercancel', finishDrag);
      vp.removeEventListener('touchstart', onTouchStart);
      vp.removeEventListener('touchmove', onTouchMove);
      vp.removeEventListener('touchend', onTouchEnd);
    };
  }, [zoomScale]);

  const applyZoom = (next: number) => {
    const clamped = Math.max(0.95, Math.min(1.22, Number(next.toFixed(2))));
    setZoomScale(clamped);
    if (zoomStageRef.current) {
      gsap.to(zoomStageRef.current, {
        scale: clamped,
        duration: 0.34,
        ease: 'power3.out',
      });
    }
  };

  return (
    <div class="ll-pinch-deck">
      {/* iOS 26 Morphing Liquid Glass Segmented Control */}
      <div class="ll-deck-controls">
        <div class="ll-seg-rail" role="tablist" aria-label="Preview marketplace output">
          <span
            class="ll-seg-indicator"
            aria-hidden="true"
            style={{
              width: `calc((100% - 8px) / ${SLIDES.length})`,
              transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
            }}
          />
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={activeIdx === idx}
              class={`ll-seg-btn ${activeIdx === idx ? 'is-active' : ''}`}
              onPointerDown={() => goToSlide(idx)}
              onClick={() => goToSlide(idx)}
            >
              {s.name}
            </button>
          ))}
        </div>

        {/* Tactile Liquid Glass Pinch / Zoom Scrubber */}
        <div class="ll-zoom-pill" aria-label="Pinch or adjust preview zoom">
          <button
            type="button"
            class="ll-zoom-step"
            aria-label="Zoom out preview"
            onClick={() => applyZoom(zoomScale - 0.08)}
          >
            −
          </button>
          <span class="ll-zoom-val tnum">{Math.round(zoomScale * 100)}%</span>
          <button
            type="button"
            class="ll-zoom-step"
            aria-label="Zoom in preview"
            onClick={() => applyZoom(zoomScale + 0.08)}
          >
            +
          </button>
        </div>
      </div>

      {/* Swipeable & Pinchable Liquid Glass Stage */}
      <div class="ll-deck-stage-outer">
        <div ref={zoomStageRef} class="ll-deck-zoom-stage">
          <div ref={viewportRef} class="ll-deck-viewport" aria-label="Swipe left or right to switch marketplaces">
            <div ref={trackRef} class="ll-deck-track">
              {SLIDES.map((slide) => (
                <div key={slide.id} class="ll-deck-slide">
                  <div class="ll-slide-card ll-glass">
                    {/* Left: Real Product Photo Input */}
                    <div class="ll-slide-photo-col">
                      <div class="ll-slide-photo-frame">
                        <img
                          src="/images/card-studio.webp"
                          alt="Sample product photo uploaded into ListLift"
                          width="360"
                          height="270"
                          loading="eager"
                          draggable={false}
                        />
                        <span class="ll-photo-pill">1 product photo</span>
                      </div>
                      <div class="ll-slide-photo-meta">
                        <span>Auto-Fill fields</span>
                        <strong>{slide.fieldsFilled}</strong>
                      </div>
                    </div>

                    {/* Right: Clean Rule-Checked Marketplace Output */}
                    <div class="ll-slide-copy-col">
                      <div class="ll-slide-head">
                        <span class="ll-slide-mp">{slide.name}</span>
                        <span class="ll-slide-cap mono">{slide.titleLimit}</span>
                      </div>

                      <h3 class="ll-slide-title">{slide.title}</h3>

                      <ul class="ll-slide-bullets">
                        {slide.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>

                      <div class="ll-slide-foot">
                        <div class="ll-slide-tags">
                          <span class="chip">{slide.metaLeft}</span>
                          <span class="chip badge-emerald">{slide.metaRight}</span>
                        </div>
                        <a href="/studio" class="btn btn-primary btn-sm">
                          Try with your photo
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div class="ll-deck-hint">
        <span>Drag to slide across marketplaces · Pinch or tap + / − to zoom</span>
        <div class="ll-deck-dots" aria-hidden="true">
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              tabIndex={-1}
              class={`ll-deck-dot ${activeIdx === idx ? 'is-active' : ''}`}
              onClick={() => goToSlide(idx)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
