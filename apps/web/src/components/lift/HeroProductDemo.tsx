import { useState, useEffect, useRef } from 'preact/hooks';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Icon from '../ui/Icon';
import MagneticButton from '../motion/MagneticButton';
import ScoreRing from './ScoreRing';
import LimitMeter from './LimitMeter';

type ChannelKey = 'flipkart' | 'amazon' | 'meesho' | 'etsy';

interface ChannelDemoSpec {
  id: ChannelKey;
  label: string;
  portalName: string;
  title: string;
  titleCap: number;
  score: number;
  sku: string;
  price: string;
  extraLabel: string;
  extraMeta: string;
  extraContent: string[];
  tags?: string[];
  filledFields: number;
}

const CHANNEL_DEMOS: readonly ChannelDemoSpec[] = [
  {
    id: 'flipkart',
    label: 'Flipkart',
    portalName: 'Flipkart Seller Hub',
    title: 'KalaVastra Men Handloom Pure Cotton Straight Kurta — Indigo Block Print, Full Sleeve',
    titleCap: 200,
    score: 95,
    sku: 'KV-IND-KRT-M',
    price: '₹899',
    extraLabel: 'Key Highlights',
    extraMeta: 'Claim-safe · 0 banned words',
    extraContent: [
      '100% breathable handloom cotton woven in Jaipur; gentle hand wash',
      'Mandarin collar with coconut-shell buttons and two side pockets',
      'Pre-shrunk regular fit; pair with churidar, pyjama, or denim',
    ],
    filledFields: 6,
  },
  {
    id: 'amazon',
    label: 'Amazon',
    portalName: 'Amazon Seller Central',
    title: 'KalaVastra Pure Handloom Cotton Kurta for Men, Indigo Hand Block Print, Mandarin Collar, Breathable Everyday & Festive Wear (Medium)',
    titleCap: 200,
    score: 94,
    sku: 'KV-AMZ-KRT-M',
    price: '₹899',
    extraLabel: 'Backend Search Terms',
    extraMeta: '234 / 250 UTF-8 bytes · Rufus check passed',
    extraContent: [
      'jaipur cotton kurta men ethnic wear diwali holi festive kurta indigo block print natural dye summer kurta shirt regular fit kurta pajama top',
    ],
    filledFields: 7,
  },
  {
    id: 'meesho',
    label: 'Meesho',
    portalName: 'Meesho Supplier Panel',
    title: 'Men Pure Cotton Indigo Hand Block Printed Straight Kurta — Festive & Daily Wear',
    titleCap: 150,
    score: 96,
    sku: 'KV-MSH-KRT-M',
    price: '₹799',
    extraLabel: 'Catalog Specs & Tax',
    extraMeta: 'HSN 6205 · 5% GST slab',
    extraContent: [
      'Fabric: 100% Cotton · Pattern: Hand Block Print · Sleeve: Long Sleeves · Net Qty: 1',
      'Soft breathable summer weave designed for all-day comfort and easy home wash.',
    ],
    filledFields: 5,
  },
  {
    id: 'etsy',
    label: 'Etsy',
    portalName: 'Etsy Shop Manager',
    title: 'Handloom Indigo Cotton Kurta Shirt, Jaipur Hand Block Print Men Tunic, Breathable Natural Dye Bohemian Top',
    titleCap: 140,
    score: 95,
    sku: 'KV-ETS-KRT-M',
    price: '$28',
    extraLabel: '13 Long-Tail Tags',
    extraMeta: '13 / 13 tags · all ≤ 20 chars',
    extraContent: [],
    tags: [
      'handloom kurta', 'indigo cotton', 'jaipur block print', 'mens cotton tunic',
      'natural dye shirt', 'indian linen kurta', 'boho beach tunic', 'festival mens top',
      'ethical slow wear', 'mandarin collar', 'breathable kurta', 'handmade in india',
      'gift for him',
    ],
    filledFields: 6,
  },
];

export default function HeroProductDemo() {
  const [activeId, setActiveId] = useState<ChannelKey>('flipkart');
  const [filledChannel, setFilledChannel] = useState<ChannelKey | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const autoPlayTimerRef = useRef<number | null>(null);

  const spec = CHANNEL_DEMOS.find((c) => c.id === activeId) ?? CHANNEL_DEMOS[0]!;
  const titleLen = spec.title.length;
  const pct = Math.min(100, Math.round((titleLen / spec.titleCap) * 100));
  const isFilled = filledChannel === spec.id;

  // Auto-play carousel when in viewport
  useEffect(() => {
    const tabs = tabsRef.current;
    if (!tabs) return;

    const prefersReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setAutoPlay(true);
        } else {
          setAutoPlay(false);
        }
      });
    }, { threshold: 0.5 });

    observer.observe(tabs);
    return () => observer.disconnect();
  }, []);

  // Auto-advance tabs
  useEffect(() => {
    if (!autoPlay) {
      if (autoPlayTimerRef.current) {
        clearInterval(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
      return;
    }

    autoPlayTimerRef.current = window.setInterval(() => {
      const currentIndex = CHANNEL_DEMOS.findIndex((c) => c.id === activeId);
      const nextIndex = (currentIndex + 1) % CHANNEL_DEMOS.length;
      const nextItem = CHANNEL_DEMOS[nextIndex];
      if (nextItem) setActiveId(nextItem.id);
    }, 3000);

    return () => {
      if (autoPlayTimerRef.current) {
        clearInterval(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
    };
  }, [autoPlay, activeId]);

  // Pause on hover
  const handleMouseEnter = () => setAutoPlay(false);
  const handleMouseLeave = () => {
    const prefersReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) setAutoPlay(true);
  };

  return (
    <div class="hpd-shell card-magnetic" aria-label="Interactive product photo to marketplace listing preview" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      {/* Compact input source strip */}
      <div class="hpd-source">
        <div class="hpd-swatch" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="52" height="52" fill="none">
            <rect width="64" height="64" rx="8" fill="var(--surface)" />
            {/* Stylized folded handloom indigo kurta silhouette */}
            <path d="M21 15l7-3h8l7 3 9 7-5 8-5-3v25H22V27l-5 3-5-8 9-7Z" fill="var(--primary)" />
            <path d="M28 12l4 5 4-5" stroke="var(--primary-ink)" stroke-width="1.5" stroke-linecap="round" />
            <path d="M32 17v12" stroke="var(--primary-ink)" stroke-width="1.5" stroke-linecap="round" />
            {/* Subtle block-print textile motif dots */}
            <circle cx="27" cy="34" r="1.3" fill="var(--lime)" opacity="0.85" />
            <circle cx="37" cy="34" r="1.3" fill="var(--lime)" opacity="0.85" />
            <circle cx="32" cy="40" r="1.3" fill="var(--primary-ink)" opacity="0.7" />
            <circle cx="27" cy="46" r="1.3" fill="var(--primary-ink)" opacity="0.7" />
            <circle cx="37" cy="46" r="1.3" fill="var(--primary-ink)" opacity="0.7" />
          </svg>
        </div>
        <div class="hpd-source-meta">
          <div class="hpd-source-top">
            <strong class="hpd-source-name">kurta-indigo-front.jpg</strong>
            <span class="hpd-source-tag mono">1 photo</span>
          </div>
          <p class="hpd-source-facts">Handloom Cotton Kurta · KalaVastra · <span class="mono">{spec.price}</span> · HSN 6205</p>
        </div>
      </div>

      {/* Marketplace channel tabs — magnetic hover */}
      <div ref={tabsRef} class="hpd-tabs" role="tablist" aria-label="Select marketplace preview" data-magnetic="true" data-magnetic-strength="0.15" data-magnetic-bounds="20">
        {CHANNEL_DEMOS.map((ch, index) => {
          const selected = ch.id === activeId;
          return (
            <button
              key={ch.id}
              type="button"
              role="tab"
              aria-selected={selected}
              class={`hpd-tab ${selected ? 'is-active' : ''}`}
              onClick={() => {
                setActiveId(ch.id);
                // Restart auto-play after manual selection
                setAutoPlay(false);
                setTimeout(() => {
                  const prefersReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  if (!prefersReduced) setAutoPlay(true);
                }, 5000);
              }}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              style={{
                '--tab-index': index,
                transitionDelay: `${index * 80}ms`,
              }}
            >
              <span>{ch.label}</span>
              <span class="hpd-tab-cap mono">{ch.titleCap}c</span>
              {selected && <span class="hpd-tab-indicator" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {/* Live rule-checked output body */}
      <div class="hpd-body" role="tabpanel">
        <div class="hpd-row-head">
          <span class="hpd-field-label">Title · {spec.portalName}</span>
          <span class="hpd-counter mono">{titleLen} / {spec.titleCap} chars</span>
        </div>

        <p class={`hpd-title-out ${isFilled ? 'is-filled' : ''}`}>{spec.title}</p>

        <div class="hpd-meter-row">
          <div class="meter-track" aria-hidden="true">
            <div class="meter-fill" style={{ transform: `scaleX(${pct / 100})`, background: 'var(--primary)' }} />
          </div>
          <ScoreRing score={spec.score} size={56} label="Score" />
        </div>

        <div class="hpd-divider" />

        <div class="hpd-row-head">
          <span class="hpd-field-label">{spec.extraLabel}</span>
          <span class="hpd-extra-meta mono">{spec.extraMeta}</span>
        </div>

        {spec.tags ? (
          <div class="hpd-tags" aria-label="Generated Etsy tags">
            {spec.tags.slice(0, 8).map((tag) => (
              <span key={tag} class="hpd-tag-pill">{tag}</span>
            ))}
            <span class="hpd-tag-more mono">+{spec.tags.length - 8} more</span>
          </div>
        ) : (
          <ul class="hpd-bullets">
            {spec.extraContent.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Last-mile 1-click Auto-Fill footer bar */}
      <div class="hpd-foot">
        <div class="hpd-foot-left">
          <span class="mono hpd-sku">{spec.sku}</span>
          {isFilled && (
            <span class="hpd-filled-note">Filled {spec.filledFields} fields in {spec.label}</span>
          )}
        </div>
        <div class="hpd-foot-actions">
          {isFilled ? (
            <button type="button" class="btn btn-outline btn-sm" onClick={() => setFilledChannel(null)} data-magnetic="true">
              <Icon name="arrow-left" size={14} /> Undo fill
            </button>
          ) : (
            <MagneticButton type="button" class="btn btn-primary btn-sm" onClick={() => setFilledChannel(spec.id)} strength={0.2} bounds={25}>
              <Icon name="magic" size={14} /> 1-click Auto-Fill preview
            </MagneticButton>
          )}
        </div>
      </div>

      <style>{`
        .hpd-shell {
          background: var(--elevated);
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-container);
          box-shadow: var(--shadow-lg);
          overflow: hidden;
          transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-mid) var(--ease-out);
        }
        .hpd-source {
          display: flex;
          align-items: center;
          gap: var(--space-4);
          padding: var(--space-4) var(--space-5);
          background: var(--surface);
          border-bottom: 1px solid var(--border);
        }
        .hpd-swatch {
          flex-shrink: 0;
          width: 56px;
          height: 56px;
          border-radius: var(--radius-control);
          overflow: hidden;
          border: 1px solid var(--border);
          display: grid;
          place-items: center;
        }
        .hpd-source-meta { min-width: 0; flex: 1; }
        .hpd-source-top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
        .hpd-source-name { font-size: var(--text-sm); font-weight: 600; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .hpd-source-tag { font-size: var(--text-xs); color: var(--muted); background: var(--elevated); border: 1px solid var(--border); padding: var(--space-1) var(--space-2); border-radius: var(--radius-pill); flex-shrink: 0; }
        .hpd-source-facts { margin: var(--space-1) 0 0; font-size: var(--text-sm); color: var(--text-secondary); line-height: 1.4; }

        .hpd-tabs {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          border-bottom: 1px solid var(--border);
          background: var(--bg);
          position: relative;
        }
        .hpd-tabs::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, var(--primary), transparent);
          opacity: 0.3;
        }
        .hpd-tab {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: var(--space-1);
          padding: var(--space-3) var(--space-4);
          border: none;
          border-right: 1px solid var(--border);
          border-bottom: 3px solid transparent;
          background: transparent;
          color: var(--muted);
          font-family: var(--font-ui);
          font-size: var(--text-sm);
          font-weight: 500;
          cursor: pointer;
          text-align: left;
          position: relative;
          transition: color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out);
          will-change: transform;
        }
        .hpd-tab:last-child { border-right: none; }
        @media (hover: hover) and (pointer: fine) {
          .hpd-tab:hover { color: var(--text); background: var(--surface); transform: translateY(-1px); }
        }
        .hpd-tab.is-active {
          color: var(--primary);
          background: var(--elevated);
          border-bottom-color: var(--primary);
          font-weight: 600;
        }
        .hpd-tab-indicator {
          position: absolute;
          bottom: -3px;
          left: 50%;
          transform: translateX(-50%);
          width: 24px;
          height: 3px;
          background: var(--primary);
          border-radius: 2px 2px 0 0;
          animation: tabIndicatorIn 0.3s cubic-bezier(0.22, 1, 0.36, 1);
        }
        @keyframes tabIndicatorIn {
          from { width: 0; opacity: 0; }
          to { width: 24px; opacity: 1; }
        }
        .hpd-tab-cap { font-size: var(--text-xs); color: var(--muted); font-weight: 400; }
        @media (min-width: 520px) {
          .hpd-tab { flex-direction: row; align-items: center; justify-content: space-between; padding: var(--space-4); font-size: var(--text-base); }
        }

        .hpd-body { padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-4); }
        .hpd-row-head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
        .hpd-field-label { font-size: var(--text-xs); font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
        .hpd-counter, .hpd-extra-meta { font-size: var(--text-xs); color: var(--muted); font-variant-numeric: tabular-nums; }
        .hpd-title-out {
          margin: 0; padding: var(--space-3) var(--space-4);
          border-radius: var(--radius-control);
          background: var(--surface);
          border: 1px solid var(--border);
          font-size: var(--text-base);
          line-height: 1.5;
          font-weight: 500;
          color: var(--text);
          transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out);
        }
        .hpd-title-out.is-filled { border-color: var(--primary); background: var(--primary-soft); }
        .hpd-meter-row { display: flex; align-items: center; gap: var(--space-4); flex-wrap: wrap; }
        .hpd-score { font-size: var(--text-sm); font-weight: 600; color: var(--primary); flex-shrink: 0; }
        .hpd-divider { height: 1px; background: var(--border); margin: var(--space-1) 0; }
        .hpd-bullets { margin: 0; padding-left: var(--space-5); display: flex; flex-direction: column; gap: var(--space-2); font-size: var(--text-sm); line-height: 1.5; color: var(--text-secondary); }
        .hpd-tags { display: flex; flex-wrap: wrap; gap: var(--space-2); }
        .hpd-tag-pill { font-size: var(--text-xs); padding: var(--space-1) var(--space-2); border-radius: var(--radius-pill); background: var(--surface); border: 1px solid var(--border); color: var(--text-secondary); }
        .hpd-tag-more { font-size: var(--text-xs); padding: var(--space-1) var(--space-2); color: var(--muted); }
        .hpd-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); padding: var(--space-3) var(--space-5); background: var(--surface); border-top: 1px solid var(--border); }
        .hpd-foot-left { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
        .hpd-sku { font-size: var(--text-xs); color: var(--muted); }
        .hpd-filled-note { font-size: var(--text-sm); font-weight: 500; color: var(--primary); }
      `}</style>
    </div>
  );
}