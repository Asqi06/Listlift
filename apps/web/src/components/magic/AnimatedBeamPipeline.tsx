interface AnimatedBeamPipelineProps {
  activeChannel: string;
  filled: boolean;
}

/**
 * Magic UI AnimatedBeam adapted specifically to ListLift's conversion story:
 * 1 Product Photo -> Rule Engine (Score 85+) -> Selected Marketplace -> Live Portal Auto-Fill.
 */
export default function AnimatedBeamPipeline({
  activeChannel,
  filled,
}: AnimatedBeamPipelineProps) {
  return (
    <div class="abp-wrap" aria-hidden="true">
      <div class="abp-node is-done">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="2" />
          <path d="m21 15-4-4-6 6" />
        </svg>
        <span>1 Photo</span>
      </div>

      <svg class="abp-track" viewBox="0 0 72 16" preserveAspectRatio="none">
        <path d="M0 8 H72" stroke="var(--border-strong)" stroke-width="1.5" fill="none" />
        <path
          d="M0 8 H72"
          stroke="var(--primary)"
          stroke-width="2"
          stroke-linecap="round"
          fill="none"
          class="ll-beam-pulse"
        />
      </svg>

      <div class="abp-node is-engine">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 3 4 7v6c0 5 3.5 7.5 8 9 4.5-1.5 8-4 8-9V7l-8-4Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
        <span>{activeChannel} rules</span>
      </div>

      <svg class="abp-track" viewBox="0 0 72 16" preserveAspectRatio="none">
        <path d="M0 8 H72" stroke="var(--border-strong)" stroke-width="1.5" fill="none" />
        <path
          d="M0 8 H72"
          stroke={filled ? 'var(--primary)' : 'var(--muted)'}
          stroke-width="2"
          stroke-linecap="round"
          fill="none"
          class="ll-beam-pulse"
        />
      </svg>

      <div class={`abp-node ${filled ? 'is-live' : ''}`}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z" />
        </svg>
        <span>{filled ? 'Portal filled' : '1-click fill'}</span>
      </div>

      <style>{`
        .abp-wrap {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 10px 16px;
          border-bottom: 1px solid var(--border);
          background: var(--surface);
        }
        .abp-node {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border-radius: 6px;
          border: 1px solid var(--border);
          background: var(--elevated);
          color: var(--text-secondary);
          font-size: 12px;
          font-weight: 500;
          white-space: nowrap;
          flex-shrink: 0;
          transition: background-color 180ms var(--ease-out), border-color 180ms var(--ease-out), color 180ms var(--ease-out);
        }
        .abp-node.is-done {
          color: var(--text);
        }
        .abp-node.is-engine {
          border-color: var(--border-strong);
          color: var(--text);
        }
        .abp-node.is-live {
          background: var(--volt);
          border-color: rgba(20, 20, 19, 0.16);
          color: var(--volt-ink);
          font-weight: 600;
        }
        .abp-track {
          flex: 1 1 20px;
          min-width: 14px;
          height: 16px;
          overflow: visible;
        }
        @media (max-width: 520px) {
          .abp-wrap {
            padding: 8px 12px;
            gap: 4px;
          }
          .abp-node {
            padding: 4px 7px;
            font-size: 11px;
            gap: 4px;
          }
          .abp-node svg {
            display: none;
          }
        }
      `}</style>
    </div>
  );
}
