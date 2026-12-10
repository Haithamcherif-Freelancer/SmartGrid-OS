import { useState } from 'react';
import { UserCheck, Check, X } from 'lucide-react';
import { useGridStore } from '../store/gridStore';
import type { Home, P2PRequest } from '../types';

interface Props {
  requests: P2PRequest[];
  activeHome: Home | undefined;
}

export default function LiveBuyerToast({ requests, activeHome }: Props) {
  const respondTradeRequest = useGridStore(s => s.respondTradeRequest);
  const [isResponding, setIsResponding] = useState(false);
  const latestOpen = requests?.find(r => r.status === 'open');

  if (!latestOpen) return null;

  const handleRespond = async (action: 'accept' | 'decline') => {
    if (isResponding) return;
    setIsResponding(true);
    try {
      await respondTradeRequest(latestOpen.id, action);
    } finally {
      setIsResponding(false);
    }
  };

  const capacity = activeHome?.capacity ?? 0;
  const percent = capacity > 0 ? Math.round((latestOpen.kwh / capacity) * 100) : 0;

  return (
    <div className="floating-buyer-pill no-print">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'var(--accent-cyan-subtle)',
              border: '1px solid var(--accent-cyan)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent-cyan)',
            }}
          >
            <UserCheck size={18} />
          </div>
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>INCOMING P2P ENERGY BID</span>
              <span className="card-cad-tag" style={{ fontSize: '0.62rem', padding: '1px 5px' }}>LIVE</span>
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Buyer: {latestOpen.buyerAlias || 'Anonymous Peer (Smart Grid)'}
            </div>
          </div>
        </div>

        <button
          onClick={() => void handleRespond('decline')}
          disabled={isResponding}
          className="btn-icon"
          style={{ padding: 4 }}
          aria-label="Decline incoming P2P bid"
        >
          <X size={16} />
        </button>
      </div>

      <div
        style={{
          marginTop: 10,
          padding: '8px 12px',
          background: 'var(--bg-secondary)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.84rem',
          border: '1px solid var(--border-subtle)',
          lineHeight: 1.4,
        }}
      >
        "Needs <strong>{percent}% ({latestOpen.kwh} kWh)</strong> for{' '}
        <strong style={{ color: 'var(--status-on)' }}>
          {latestOpen.price.toFixed(2)} {activeHome?.currency || 'TND'}
        </strong>
        . Sell?"
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button
          onClick={() => void handleRespond('accept')}
          disabled={isResponding}
          className="btn btn-success btn-sm"
          style={{ flex: 1, padding: '7px 12px' }}
        >
          <Check size={15} />
          <span>
            {isResponding ? 'Settling...' : `Accept (+${latestOpen.price.toFixed(2)} ${activeHome?.currency || 'TND'})`}
          </span>
        </button>

        <button
          onClick={() => void handleRespond('decline')}
          disabled={isResponding}
          className="btn btn-secondary btn-sm"
          style={{ padding: '7px 12px' }}
        >
          <span>Decline</span>
        </button>
      </div>
    </div>
  );
}
