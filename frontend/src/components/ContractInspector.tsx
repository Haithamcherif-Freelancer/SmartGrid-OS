import { useState, type ReactNode } from 'react';
import {
  Share2,
  CheckCircle2,
  Zap,
  TrendingUp,
  X,
  Check,
  Wallet,
  Users,
  Activity,
  BarChart3,
  Repeat2,
  ShieldCheck,
  Send,
} from 'lucide-react';
import { useGridStore } from '../store/gridStore';
import type { P2PRequest } from '../types';

export default function ContractInspector() {
  const {
    storeData,
    activeHomeId,
    respondTradeRequest,
    simulateBuyerRequest,
    sellDirectToGrid,
    switchHome,
  } = useGridStore();

  const [sellVolume, setSellVolume] = useState(2.0);
  const [sellMsg, setSellMsg] = useState<string | null>(null);
  const [isSelling, setIsSelling] = useState(false);

  const homes = storeData?.homes || [];
  const offers = storeData?.offers || [];
  const requests = storeData?.requests || [];
  const trades = storeData?.trades || [];
  const activeHome = homes.find(h => h.id === activeHomeId) || homes[0];
  const currency = activeHome?.currency || 'TND';

  const totalTraded = trades.reduce((s, t) => s + t.kwh, 0);
  const totalRevenue = trades.reduce((s, t) => s + t.amount, 0);
  const openRequests = requests.filter(r => r.status === 'open');
  const surplus = activeHome
    ? Math.max(0, ((activeHome.level - activeHome.reserve) / 100) * (activeHome.capacity || 0))
    : 0;

  const handleDirectSell = async () => {
    if (!activeHome || isSelling) return;
    setSellMsg(null);
    setIsSelling(true);
    try {
      const res = await sellDirectToGrid(activeHome.id, sellVolume);
      if (!res.ok) setSellMsg(res.error || 'Error');
      else setSellMsg(`Injected ${sellVolume} kWh to grid!`);
    } finally {
      setIsSelling(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 9, marginBottom: 4 }}>
            <Share2 size={22} color="var(--accent-cyan)" />
            P2P ENERGY MARKETPLACE
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Sell surplus solar energy to neighbours · accept buyer bids · track your trade ledger
          </p>
        </div>
        <button onClick={() => void simulateBuyerRequest()} className="btn btn-primary btn-sm">
          <Zap size={14} /> Simulate Incoming Buyer
        </button>
      </div>

      {/* Summary Stats Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
        <StatCard
          icon={<Zap size={18} color="var(--solar-gold)" />}
          label="Available to Sell"
          value={`${surplus.toFixed(2)} kWh`}
          sub={`Above ${activeHome?.reserve || 30}% reserve`}
          color="var(--solar-gold)"
          bg="var(--solar-gold-bg)"
        />
        <StatCard
          icon={<Activity size={18} color="var(--status-warning)" />}
          label="Open Buyer Bids"
          value={String(openRequests.length)}
          sub="Waiting for action"
          color="var(--status-warning)"
          bg="var(--status-warning-bg)"
        />
        <StatCard
          icon={<Repeat2 size={18} color="var(--accent-cyan)" />}
          label="Total Trades"
          value={String(trades.length)}
          sub="All time settled"
          color="var(--accent-cyan)"
          bg="var(--accent-cyan-subtle)"
        />
        <StatCard
          icon={<Wallet size={18} color="var(--status-on)" />}
          label="Trading Revenue"
          value={`${totalRevenue.toFixed(2)} ${currency}`}
          sub={`${totalTraded.toFixed(1)} kWh sold`}
          color="var(--status-on)"
          bg="var(--status-on-bg)"
        />
      </div>

      {/* Instant Grid Injection Panel (from Bida) */}
      <div className="card" style={{ padding: 18 }}>
        <div className="card-cad-header" style={{ marginBottom: 12 }}>
          <div>
            <h3 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Send size={16} color="var(--accent-cyan)" />
              DIRECT GRID INJECTION (BUFFER B2 EXPORT)
            </h3>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Sell stored surplus directly at {activeHome?.sellPrice.toFixed(2)} {currency}/kWh without waiting for a peer bid
            </span>
          </div>
          <span className="card-cad-tag">INSTANT SELL</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <input
              type="range"
              min={0.5}
              max={Math.max(0.5, Math.floor(surplus * 2) / 2)}
              step={0.5}
              value={Math.min(sellVolume, Math.max(0.5, surplus))}
              onChange={e => setSellVolume(Number(e.target.value))}
              className="slider-input"
              disabled={surplus < 0.5}
            />
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.86rem', fontWeight: 700, minWidth: 150 }}>
            {sellVolume.toFixed(1)} kWh →{' '}
            <span style={{ color: 'var(--status-on)' }}>
              +{(sellVolume * (activeHome?.sellPrice || 0.45)).toFixed(2)} {currency}
            </span>
          </div>
          <button
            onClick={() => void handleDirectSell()}
            disabled={surplus < 0.5 || isSelling}
            className="btn btn-success btn-sm"
          >
            <Zap size={14} /> {isSelling ? 'Injecting...' : 'Inject & Earn'}
          </button>
        </div>
        {sellMsg && (
          <div style={{ marginTop: 8, fontSize: '0.78rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
            {sellMsg}
          </div>
        )}
      </div>

      {/* Active Buyer Requests */}
      <div className="card" style={{ padding: 22 }}>
        <div className="card-cad-header">
          <div>
            <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={18} color="var(--status-warning)" />
              INCOMING BUYER BIDS
            </h3>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              Anonymous neighbours requesting surplus energy from your battery
            </span>
          </div>
          <span className="card-cad-tag">{openRequests.length} OPEN</span>
        </div>

        {openRequests.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '28px 20px',
              color: 'var(--text-dim)',
              background: 'var(--bg-tertiary)',
              borderRadius: 'var(--radius-md)',
              border: '1px dashed var(--border-color)',
            }}
          >
            <Share2 size={28} style={{ opacity: 0.3, marginBottom: 10 }} />
            <div style={{ fontWeight: 600, marginBottom: 4 }}>No open bids right now</div>
            <div style={{ fontSize: '0.78rem' }}>
              Buyer requests appear automatically when you have surplus energy above your reserve.
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {openRequests.map(req => (
              <BuyerRequestCard
                key={req.id}
                req={req}
                currency={currency}
                surplus={surplus}
                onAccept={() => void respondTradeRequest(req.id, 'accept')}
                onDecline={() => void respondTradeRequest(req.id, 'decline')}
              />
            ))}
          </div>
        )}
      </div>

      {/* My Active Offers */}
      {offers.length > 0 && (
        <div className="card" style={{ padding: 22 }}>
          <div className="card-cad-header">
            <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <TrendingUp size={18} color="var(--accent-cyan)" />
              MY ACTIVE OFFERS
            </h3>
            <span className="card-cad-tag">{offers.length} LISTED</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {offers.map(offer => {
              const sellerHome = homes.find(h => h.id === offer.homeId);
              return (
                <div
                  key={offer.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                    padding: '12px 16px',
                    background: 'var(--bg-tertiary)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--accent-cyan-glow)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 8,
                        background: 'var(--accent-cyan-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Zap size={16} color="var(--accent-cyan)" />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                        {offer.availableKwh.toFixed(2)} kWh available
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>
                        From: {sellerHome?.name || offer.homeId}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '1.1rem', color: 'var(--status-on)' }}>
                      {offer.pricePerKwh.toFixed(3)} {currency}/kWh
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                      Total: {(offer.availableKwh * offer.pricePerKwh).toFixed(2)} {currency}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Trade Ledger */}
      <div className="card" style={{ padding: 22 }}>
        <div className="card-cad-header">
          <div>
            <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <BarChart3 size={18} color="var(--status-on)" />
              TRADE LEDGER
            </h3>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              All settled P2P energy transactions
            </span>
          </div>
          {trades.length > 0 && (
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', fontWeight: 700, color: 'var(--status-on)' }}>
              Total: +{totalRevenue.toFixed(2)} {currency}
            </div>
          )}
        </div>

        {trades.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-dim)', fontSize: '0.84rem' }}>
            No trades recorded yet. Accept a buyer bid to create the first trade.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {trades.map((trade, i) => (
              <div
                key={trade.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: i === 0 ? 'var(--status-on-bg)' : 'var(--bg-tertiary)',
                  border: `1px solid ${i === 0 ? 'var(--status-on-border)' : 'var(--border-subtle)'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 8,
                      background: 'var(--status-on-bg)',
                      border: '1px solid var(--status-on-border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <CheckCircle2 size={16} color="var(--status-on)" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{trade.buyerAlias || 'Anonymous Buyer'}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                      {new Date(trade.timestamp).toLocaleString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Sold
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                      {trade.kwh} kWh
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Revenue
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '1rem', color: 'var(--status-on)' }}>
                      +{trade.amount.toFixed(2)} {currency}
                    </div>
                  </div>
                  {i === 0 && (
                    <span className="badge badge-on" style={{ fontSize: '0.65rem' }}>
                      Latest
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Microgrid Network */}
      <div className="card" style={{ padding: 22 }}>
        <div className="card-cad-header">
          <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} color="var(--accent-cyan)" />
            MICROGRID NETWORK
          </h3>
          <span className="card-cad-tag">{homes.length} Nodes</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          {homes.map(h => {
            const isActive = h.id === activeHome?.id;
            const sellable = Math.max(0, ((h.level - h.reserve) / 100) * h.capacity);
            return (
              <div
                key={h.id}
                onClick={() => !isActive && void switchHome(h.id)}
                style={{
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-md)',
                  background: isActive ? 'var(--accent-cyan-subtle)' : 'var(--bg-tertiary)',
                  border: `1.5px solid ${isActive ? 'var(--accent-cyan)' : 'var(--border-color)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  cursor: isActive ? 'default' : 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    {isActive && '⭐ '}
                    {h.name}
                  </div>
                  {isActive && <span className="badge badge-on" style={{ fontSize: '0.62rem' }}>YOU</span>}
                </div>
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.72rem',
                      color: 'var(--text-dim)',
                      marginBottom: 4,
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    <span>Battery</span>
                    <span>
                      {h.level.toFixed(0)}% · {h.capacity} kWh
                    </span>
                  </div>
                  <div style={{ height: 6, borderRadius: 99, background: 'var(--border-subtle)', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.min(100, h.level)}%`,
                        background: h.level < 30 ? 'var(--status-cut)' : h.level < 50 ? 'var(--status-warning)' : 'var(--status-on)',
                        borderRadius: 99,
                        transition: 'width 0.4s ease',
                      }}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                  <span style={{ color: 'var(--text-dim)' }}>
                    Sell rate: <strong style={{ color: 'var(--text-main)' }}>{h.sellPrice} {h.currency}/kWh</strong>
                  </span>
                  <span style={{ color: sellable > 0 ? 'var(--status-on)' : 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                    {sellable.toFixed(1)} kWh free
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
  color,
  bg,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  sub?: string;
  color: string;
  bg: string;
}) {
  return (
    <div
      style={{
        background: bg,
        border: `1px solid ${color}30`,
        borderRadius: 'var(--radius-md)',
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 8,
          background: 'var(--bg-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        {icon}
      </div>
      <div>
        <div style={{ fontSize: '0.66rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
          {label}
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '1.1rem', color, lineHeight: 1.2 }}>
          {value}
        </div>
        {sub && <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  );
}

function BuyerRequestCard({
  req,
  currency,
  surplus,
  onAccept,
  onDecline,
}: {
  req: P2PRequest;
  currency: string;
  surplus: number;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const canSell = surplus >= req.kwh;
  const createdAtLabel = req.createdAt
    ? new Date(req.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'recently';

  return (
    <div
      style={{
        borderRadius: 'var(--radius-md)',
        border: `1.5px solid ${canSell ? 'var(--status-warning-border)' : 'var(--border-color)'}`,
        background: canSell ? 'var(--status-warning-bg)' : 'var(--bg-tertiary)',
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: 8,
            background: 'var(--bg-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px solid var(--border-color)',
            flexShrink: 0,
          }}
        >
          <Users size={18} color="var(--status-warning)" />
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{req.buyerAlias || 'Anonymous Buyer'}</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
            <span>
              Wants: <strong style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>{req.kwh} kWh</strong>
            </span>
            <span>
              Pays: <strong style={{ color: 'var(--status-on)', fontFamily: 'var(--font-mono)' }}>{req.price?.toFixed(2)} {currency}</strong>
            </span>
            <span style={{ color: 'var(--text-dim)' }}>At {createdAtLabel}</span>
          </div>
          {!canSell && (
            <div style={{ fontSize: '0.72rem', color: 'var(--status-cut)', marginTop: 4 }}>
              ⚠ Insufficient surplus ({surplus.toFixed(1)} kWh available)
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
        <button onClick={onDecline} className="btn btn-secondary btn-sm" style={{ gap: 5 }}>
          <X size={13} /> Decline
        </button>
        <button
          onClick={onAccept}
          disabled={!canSell}
          className="btn btn-sm"
          style={{
            background: canSell ? 'linear-gradient(135deg, var(--status-on), #059669)' : 'var(--bg-tertiary)',
            color: canSell ? '#fff' : 'var(--text-dim)',
            boxShadow: canSell ? '0 2px 8px var(--status-on-glow)' : 'none',
            gap: 5,
            cursor: canSell ? 'pointer' : 'not-allowed',
          }}
        >
          <Check size={13} /> Accept & Sell
        </button>
      </div>
    </div>
  );
}
