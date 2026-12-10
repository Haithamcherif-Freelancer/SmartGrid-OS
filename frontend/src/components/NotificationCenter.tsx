import { useState } from 'react';
import {
  Bell,
  X,
  AlertTriangle,
  Power,
  CheckCircle,
  Zap,
  Trash2,
  Check,
  UserCheck,
} from 'lucide-react';
import { useGridStore } from '../store/gridStore';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function NotificationCenter({ isOpen, onClose }: Props) {
  const [filter, setFilter] = useState<'all' | 'alerts' | 'trades'>('all');
  const {
    notifications,
    storeData,
    activeHomeId,
    respondTradeRequest,
    simulateBuyerRequest,
    markAllNotificationsRead,
    clearNotifications,
  } = useGridStore();

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const requests = storeData?.requests || [];
  const activeHome = storeData?.homes.find(h => h.id === activeHomeId) || storeData?.homes[0];

  const filteredNotifications = notifications.filter(n => {
    if (filter === 'alerts') return n.type.startsWith('zone_');
    if (filter === 'trades') return n.type.startsWith('trade_');
    return true;
  });

  const openRequests = requests.filter(r => r.status === 'open');

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Notification Center"
      onClick={onClose}
      style={{ zIndex: 1200, justifyContent: 'flex-end', padding: 0 }}
    >
      <div
        className="drawer"
        onClick={e => e.stopPropagation()}
        style={{
          width: 480,
          maxWidth: '100vw',
          background: 'var(--bg-secondary)',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h3 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={20} color="var(--accent-cyan)" />
              NOTIFICATION & P2P HUB
            </h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Zone cut warnings, hysteresis alerts & anonymous buyer requests
            </span>
          </div>

          <button onClick={onClose} className="btn-icon">
            <X size={20} />
          </button>
        </div>

        {/* Action Controls */}
        <div
          style={{
            padding: '12px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <button onClick={() => void simulateBuyerRequest()} className="btn btn-primary btn-sm">
            <Zap size={14} />
            <span>Simulate Incoming Buyer</span>
          </button>

          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => void markAllNotificationsRead()} className="btn btn-secondary btn-sm">
              Mark Read
            </button>
            <button
              onClick={() => void clearNotifications()}
              className="btn-icon"
              title="Clear Notifications"
              style={{ color: 'var(--status-cut)' }}
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div style={{ display: 'flex', gap: 6, padding: '10px 24px', background: 'var(--bg-primary)' }}>
          {(
            [
              { id: 'all', label: `All (${notifications.length})` },
              { id: 'alerts', label: 'Zone Alerts' },
              { id: 'trades', label: 'P2P Trades' },
            ] as const
          ).map(f => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className="btn btn-sm"
              style={{
                background: filter === f.id ? 'var(--accent-cyan)' : 'var(--bg-secondary)',
                color: filter === f.id ? '#041224' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: '0.75rem',
                padding: '4px 10px',
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {openRequests.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: '0.74rem', color: 'var(--accent-cyan)', fontWeight: 700, textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>
                ⚡ Pending Anonymous Buyer Requests ({openRequests.length})
              </div>

              {openRequests.map(req => {
                const capacity = activeHome?.capacity || 0;
                const percentOfCapacity = capacity > 0 ? Math.round((req.kwh / capacity) * 100) : 0;

                return (
                  <div
                    key={req.id}
                    className="card"
                    style={{
                      border: '2px solid var(--accent-cyan)',
                      background: 'rgba(0, 212, 255, 0.06)',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: '50%',
                            background: 'var(--accent-cyan-glow)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--accent-cyan)',
                          }}
                        >
                          <UserCheck size={18} />
                        </div>
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
                            {req.buyerAlias || 'Anonymous Buyer Offer'}
                          </div>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                            Identity: Hidden (P2P Smart Grid)
                          </span>
                        </div>
                      </div>
                      <span className="card-cad-tag" style={{ fontSize: '0.68rem' }}>LIVE REQUEST</span>
                    </div>

                    <div
                      style={{
                        background: 'var(--bg-secondary)',
                        padding: '10px 14px',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.9rem',
                        lineHeight: 1.5,
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      "Someone needs <strong>{percentOfCapacity}% ({req.kwh} kWh)</strong> for{' '}
                      <strong style={{ color: 'var(--status-on)' }}>
                        {req.price.toFixed(2)} {activeHome?.currency || 'TND'}
                      </strong>
                      . Sell?"
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', marginTop: 4, fontFamily: 'var(--font-mono)' }}>
                        Effective rate: {(req.pricePerKwh || req.price / req.kwh).toFixed(2)} {activeHome?.currency || 'TND'}/kWh
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 10 }}>
                      <button
                        onClick={() => void respondTradeRequest(req.id, 'accept')}
                        className="btn btn-success"
                        style={{ flex: 1, padding: '8px 12px' }}
                      >
                        <Check size={16} />
                        <span>Accept & Sell</span>
                      </button>

                      <button
                        onClick={() => void respondTradeRequest(req.id, 'decline')}
                        className="btn btn-secondary"
                        style={{ padding: '8px 14px' }}
                      >
                        <X size={16} />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Historical Notifications Feed */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>
              Activity History
            </div>

            {filteredNotifications.length > 0 ? (
              filteredNotifications.map(notif => {
                let IconComponent = Bell;
                let iconColor = 'var(--accent-cyan)';
                let bgBadge = 'transparent';

                if (notif.type === 'zone_warning') {
                  IconComponent = AlertTriangle;
                  iconColor = 'var(--status-warning)';
                  bgBadge = 'rgba(245, 158, 11, 0.1)';
                } else if (notif.type === 'zone_cut') {
                  IconComponent = Power;
                  iconColor = 'var(--status-cut)';
                  bgBadge = 'rgba(239, 68, 68, 0.1)';
                } else if (notif.type === 'zone_restored' || notif.type === 'trade_accepted') {
                  IconComponent = CheckCircle;
                  iconColor = 'var(--status-on)';
                  bgBadge = 'rgba(16, 185, 129, 0.1)';
                }

                return (
                  <div
                    key={notif.id}
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-md)',
                      padding: '12px 14px',
                      display: 'flex',
                      gap: 12,
                      alignItems: 'flex-start',
                    }}
                  >
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 'var(--radius-sm)',
                        background: bgBadge,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <IconComponent size={16} color={iconColor} />
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)' }}>
                          {notif.title}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                          {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.4 }}>
                        {notif.message}
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--text-dim)', fontSize: '0.85rem' }}>
                No events in this category yet.
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid var(--border-color)',
            background: 'var(--bg-primary)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.85rem',
          }}
        >
          <span style={{ color: 'var(--text-muted)' }}>Wallet Energy Balance:</span>
          <strong style={{ color: 'var(--status-on)', fontSize: '1rem' }}>
            {activeHome?.walletBalance?.toFixed(2) || '0.00'} {activeHome?.currency || 'TND'}
          </strong>
        </div>
      </div>
    </div>
  );
}
