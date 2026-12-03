interface RiskMatch {
  phrase: string;
  reason: string;
  safeReplacement: string;
}

const CLAIM_RULES: Array<{ rx: RegExp; reason: string; replacement: string }> = [
  {
    rx: /\b(100%\s*guaranteed|guaranteed\s*#?1|money\s*back\s*guarantee)\b/gi,
    reason: 'Unverified guarantee claim can trigger marketplace suppression.',
    replacement: 'inspected before dispatch',
  },
  {
    rx: /\b(best\s*seller|no\.?\s*1|number\s*one|world'?s\s*best|best\s*in\s*the\s*world)\b/gi,
    reason: 'Unsubstantiated rank superlatives are prohibited on Amazon and Flipkart.',
    replacement: 'popular everyday style',
  },
  {
    rx: /\b(miracle\s*cure|cures?|heals?|clinically\s*proven|fda\s*approved)\b/gi,
    reason: 'Restricted medical or certification claim requires documentation.',
    replacement: 'designed for everyday comfort',
  },
  {
    rx: /\b(free\s*shipping|lowest\s*price|cheapest|100%\s*free|limited\s*time\s*offer)\b/gi,
    reason: 'Promotional pricing phrases are blocked in catalog copy.',
    replacement: 'ready to ship',
  },
];

export function detectRiskyClaims(text: string): RiskMatch[] {
  const found: RiskMatch[] = [];
  const seen = new Set<string>();
  for (const rule of CLAIM_RULES) {
    const matches = text.match(rule.rx);
    if (!matches) continue;
    for (const m of matches) {
      const key = m.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({
        phrase: m,
        reason: rule.reason,
        safeReplacement: rule.replacement,
      });
    }
  }
  return found;
}

interface Props {
  text: string;
  onSafeRewrite?: (updatedText: string, fixedPhrase: string) => void;
  surface?: 'dark' | 'light';
}

export default function ClaimSafetyHighlighter({ text, onSafeRewrite }: Props) {
  const risks = detectRiskyClaims(text);

  if (risks.length === 0) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '12px',
          borderRadius: '8px',
          background: 'var(--primary-soft)',
          border: '1px solid var(--border)',
          fontSize: '13px',
          lineHeight: '18px',
          color: 'var(--primary-text)',
          fontWeight: 500,
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
        <span>Claim audit passed — 0 suppression-risk phrases remaining</span>
      </div>
    );
  }

  const applyRewrite = (risk: RiskMatch) => {
    const escaped = risk.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const next = text.replace(new RegExp(escaped, 'gi'), risk.safeReplacement);
    onSafeRewrite?.(next, risk.phrase);
  };

  return (
    <div
      style={{
        padding: '12px',
        borderRadius: '12px',
        background: 'var(--surface)',
        border: '1px solid var(--border-strong)',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 500, color: 'var(--danger)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
          {risks.length} policy risk{risks.length > 1 ? 's' : ''} detected in draft
        </span>
        <span class="meta">Click to rewrite safely</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {risks.map((risk) => (
          <div
            key={risk.phrase}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              padding: '8px 12px',
              borderRadius: '8px',
              background: 'var(--elevated)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: '1 1 200px' }}>
              <span
                style={{
                  fontSize: '13px',
                  fontWeight: 500,
                  color: 'var(--danger)',
                  textDecoration: 'underline',
                  textDecorationStyle: 'wavy',
                  textDecorationColor: 'var(--danger)',
                  textUnderlineOffset: '3px',
                }}
              >
                “{risk.phrase}”
              </span>
              <span class="meta">{risk.reason}</span>
            </div>

            {onSafeRewrite && (
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                onClick={() => applyRewrite(risk)}
                style={{ minHeight: '32px', padding: '0 12px', fontSize: '12px' }}
              >
                Replace with “{risk.safeReplacement}”
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
