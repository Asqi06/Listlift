import { useEffect, useState } from 'preact/hooks';

interface Props {
  photoDataUrl?: string | null;
  marketplaceNames: string[];
}

const STAGES = [
  {
    label: 'Inspecting product photo',
    sub: 'Reading product form, finish, color tone, and visible specs directly from the image',
    tag: 'Visual inspection',
  },
  {
    label: 'Running claim-safety policy check',
    sub: 'Verifying factual grounding so unverified claims or restricted phrases do not trigger suppression',
    tag: 'Claim audit',
  },
  {
    label: 'Drafting titles and portal fields',
    sub: 'Fitting exact character limits, UTF-8 byte caps, and buyer search terms per marketplace',
    tag: 'Rule engine',
  },
  {
    label: 'Preparing Auto-Fill payload and score',
    sub: 'Scoring every field against marketplace rules and packaging for 1-click portal Auto-Fill',
    tag: 'Packaging',
  },
];

const POP_TAGS = ['Product type', 'Color and finish', 'Material and form'];

export default function PhotoScanSequence({ photoDataUrl, marketplaceNames }: Props) {
  const [stageIdx, setStageIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const t1 = setInterval(() => {
      setStageIdx((prev) => (prev < STAGES.length - 1 ? prev + 1 : prev));
    }, 2200);
    const t2 = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
    return () => {
      clearInterval(t1);
      clearInterval(t2);
    };
  }, []);

  const stage = STAGES[stageIdx] ?? STAGES[0]!;
  const pct = Math.min(95, 20 + stageIdx * 22 + Math.min(elapsed * 2, 12));

  return (
    <div
      role="status"
      aria-live="polite"
      class="card-elevated"
      style={{
        padding: '20px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '20px',
        alignItems: 'center',
      }}
    >
      {/* Left: Photo Proofing Frame */}
      <div
        style={{
          position: 'relative',
          aspectRatio: '4 / 3',
          maxHeight: '220px',
          width: '100%',
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid var(--border)',
          background: 'var(--surface)',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        {photoDataUrl ? (
          <img
            src={photoDataUrl}
            alt="Product photo being inspected"
            style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'var(--subtle)' }}
          />
        ) : (
          <div style={{ textAlign: 'center', padding: '16px', color: 'var(--text-secondary)' }}>
            <div class="mono meta" style={{ marginBottom: '4px' }}>Inspecting product specs</div>
            <div style={{ fontSize: '14px' }}>Mapping buyer keywords and field limits</div>
          </div>
        )}
      </div>

      {/* Right: Stage Timeline */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <span class="badge badge-pass mono">
            Step {stageIdx + 1} of {STAGES.length} · {stage.tag}
          </span>
          <span class="mono meta">{elapsed}s</span>
        </div>

        <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 500, color: 'var(--text)' }}>{stage.label}</h3>
        <p class="muted" style={{ margin: 0, fontSize: '14px', lineHeight: '20px' }}>{stage.sub}</p>

        <div class="meter-track">
          <div
            class="meter-fill"
            style={{
              transform: `scaleX(${pct / 100})`,
              background: 'var(--primary)',
            }}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {POP_TAGS.slice(0, Math.min(POP_TAGS.length, stageIdx + 1)).map((t) => (
            <span key={t} class="badge badge-neutral mono">
              {t}
            </span>
          ))}
          {marketplaceNames.map((m) => (
            <span key={m} class="badge badge-neutral mono">
              {m}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
