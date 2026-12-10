import { useState, useEffect, lazy, Suspense } from 'react';
import { Sliders, Grid, AlertTriangle, X } from 'lucide-react';
import TeslaStatusBar from './components/TeslaStatusBar';
import TeslaDock from './components/TeslaDock';
import BatteryGauge from './components/BatteryGauge';
import BatteryInputs, { type PeriodOption } from './components/BatteryInputs';
import LiveBuyerToast from './components/LiveBuyerToast';
import BatteryBankManager from './components/BatteryBankManager';
import LivePowerChart from './components/LivePowerChart';
import ErrorBoundary from './components/ErrorBoundary';
import { useGridStore } from './store/gridStore';
import { useWebSocket } from './hooks/useWebSocket';
import { computeCalculations } from './utils/calculations';

const SmartHome3D = lazy(() => import('./components/SmartHome3D'));
const ZonesManager = lazy(() => import('./components/ZonesManager'));
const BlueprintView = lazy(() => import('./components/BlueprintView'));
const PrintableInvoice = lazy(() => import('./components/PrintableInvoice'));
const NotificationCenter = lazy(() => import('./components/NotificationCenter'));
const ContractInspector = lazy(() => import('./components/ContractInspector'));
const NewHomeModal = lazy(() => import('./components/NewHomeModal'));

export default function App() {
  const { sendCommand } = useWebSocket();
  const storeData = useGridStore(s => s.storeData);
  const telemetry = useGridStore(s => s.telemetry);
  const theme = useGridStore(s => s.theme);
  const toggleTheme = useGridStore(s => s.toggleTheme);
  const activeTab = useGridStore(s => s.activeTab);
  const setActiveTab = useGridStore(s => s.setActiveTab);
  const activeHomeId = useGridStore(s => s.activeHomeId);
  const isConnected = useGridStore(s => s.isConnected);
  const lastError = useGridStore(s => s.lastError);
  const clearError = useGridStore(s => s.clearError);
  const refreshStoreData = useGridStore(s => s.refreshStoreData);
  const setBatteryLevel = useGridStore(s => s.setBatteryLevel);

  const [period, setPeriod] = useState<PeriodOption>('day');
  const [customDays, setCustomDays] = useState(14);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isNewHomeModalOpen, setIsNewHomeModalOpen] = useState(false);
  const [is3DExpanded, setIs3DExpanded] = useState(false);
  const [zonesSubView, setZonesSubView] = useState<'controller' | 'cad'>('controller');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    void refreshStoreData();
  }, [refreshStoreData]);

  const homes = storeData?.homes || [];
  const activeHome = homes.find(h => h.id === activeHomeId) || homes[0];
  const openBidsCount = (storeData?.requests || []).filter(r => r.status === 'open').length;

  const periodDays =
    period === 'day' ? 1 : period === 'week' ? 7 : period === 'month' ? 30 : customDays;
  const periodLabel =
    period === 'day' ? 'Daily' : period === 'week' ? 'Weekly' : period === 'month' ? 'Monthly' : `${customDays}d`;

  const calculations = computeCalculations(activeHome, telemetry, periodDays, false);

  const batterySectionStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
    gap: 16,
  };

  return (
    <div className="tesla-shell">
      {/* Slim Tesla Top Status Bar */}
      <TeslaStatusBar
        theme={theme}
        toggleTheme={toggleTheme}
        telemetry={telemetry}
        calculations={calculations}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenNewHomeModal={() => setIsNewHomeModalOpen(true)}
      />

      {/* Split-Screen Cockpit Body */}
      <div className={`tesla-cockpit-body ${is3DExpanded ? 'expanded-3d' : ''}`}>
        {/* LEFT PANE: Always-On 3D Smart Home Microgrid Twin + Live HUD */}
        <section className="tesla-left-pane no-print" aria-label="3D Smart Home Twin">
          <ErrorBoundary fallbackTitle="3D Smart Home Twin failed to load">
            <Suspense
              fallback={
                <div
                  style={{
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-muted)',
                    fontSize: '0.85rem',
                  }}
                >
                  Loading 3D Microgrid Twin...
                </div>
              }
            >
              <SmartHome3D
                home={activeHome}
                calculations={calculations}
                telemetry={telemetry}
                theme={theme}
                isExpanded={is3DExpanded}
                onToggleExpand={() => setIs3DExpanded(v => !v)}
                onInspectZone={() => {
                  setIs3DExpanded(false);
                  setActiveTab('zones');
                  setZonesSubView('controller');
                }}
                sendCommand={sendCommand}
              />
            </Suspense>
          </ErrorBoundary>
        </section>

        {/* RIGHT PANE: Switchable Tesla App Viewport */}
        {!is3DExpanded && (
          <main className="tesla-right-pane">
            {/* Tab 1: Energy & Telemetry Overview */}
            {activeTab === 'blueprint' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <LivePowerChart />

                <div style={batterySectionStyle}>
                  <BatteryGauge
                    capacity={activeHome?.capacity ?? 24}
                    level={calculations.currentLevel}
                    maxCharge={activeHome?.maxCharge || 95}
                    reserve={activeHome?.reserve || 30}
                    liveNetKw={(telemetry?.netPowerW ?? 0) / 1000}
                    batteryBank={telemetry?.batteryBank}
                    onLevelChange={newLevel => void setBatteryLevel(newLevel, 'all')}
                  />
                  <BatteryInputs
                    home={activeHome}
                    period={period}
                    setPeriod={setPeriod}
                    customDays={customDays}
                    setCustomDays={setCustomDays}
                  />
                </div>

                <BatteryBankManager home={activeHome} telemetry={telemetry} />
              </div>
            )}

            {/* Tab 2: Zones & Interactive 2D CAD Blueprint */}
            {activeTab === 'zones' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Tesla Segmented Switcher */}
                <div
                  style={{
                    display: 'inline-flex',
                    alignSelf: 'flex-start',
                    background: 'var(--bg-tertiary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 999,
                    padding: 4,
                    gap: 4,
                  }}
                >
                  <button
                    onClick={() => setZonesSubView('controller')}
                    className="btn btn-sm"
                    style={{
                      borderRadius: 999,
                      padding: '6px 14px',
                      fontSize: '0.78rem',
                      background: zonesSubView === 'controller' ? 'var(--accent-cyan)' : 'transparent',
                      color:
                        zonesSubView === 'controller'
                          ? theme === 'dark'
                            ? '#07080b'
                            : '#fff'
                          : 'var(--text-muted)',
                    }}
                  >
                    <Sliders size={13} />
                    <span>Zones & Devices</span>
                  </button>
                  <button
                    onClick={() => setZonesSubView('cad')}
                    className="btn btn-sm"
                    style={{
                      borderRadius: 999,
                      padding: '6px 14px',
                      fontSize: '0.78rem',
                      background: zonesSubView === 'cad' ? 'var(--accent-cyan)' : 'transparent',
                      color:
                        zonesSubView === 'cad'
                          ? theme === 'dark'
                            ? '#07080b'
                            : '#fff'
                          : 'var(--text-muted)',
                    }}
                  >
                    <Grid size={13} />
                    <span>2D Floorplan Editor</span>
                  </button>
                </div>

                <ErrorBoundary fallbackTitle="Failed to load Zones view">
                  <Suspense fallback={<div className="card" style={{ padding: 24, color: 'var(--text-muted)' }}>Loading view...</div>}>
                    {zonesSubView === 'controller' && activeHome && (
                      <ZonesManager
                        homeId={activeHome.id}
                        calculations={calculations}
                        periodLabel={periodLabel}
                      />
                    )}

                    {zonesSubView === 'cad' && activeHome && (
                      <BlueprintView
                        homeId={activeHome.id}
                        calculations={calculations}
                        b1Pct={telemetry?.batteryBank?.primaryPct}
                        b2Pct={telemetry?.batteryBank?.bufferPct}
                      />
                    )}
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {/* Tab 3: P2P Energy Marketplace */}
            {activeTab === 'marketplace' && (
              <ErrorBoundary fallbackTitle="Failed to load P2P Marketplace">
                <Suspense fallback={<div className="card" style={{ padding: 24, color: 'var(--text-muted)' }}>Loading marketplace...</div>}>
                  <ContractInspector />
                </Suspense>
              </ErrorBoundary>
            )}

            {/* Tab 4: Printable STEG & Energy Invoices */}
            {activeTab === 'invoice' && (
              <ErrorBoundary fallbackTitle="Failed to load Invoice view">
                <Suspense fallback={<div className="card" style={{ padding: 24, color: 'var(--text-muted)' }}>Loading invoice...</div>}>
                  <PrintableInvoice
                    home={activeHome}
                    telemetry={telemetry}
                    onNavigateMarketplace={() => setActiveTab('marketplace')}
                  />
                </Suspense>
              </ErrorBoundary>
            )}
          </main>
        )}
      </div>

      {/* Persistent Tesla Bottom App Dock */}
      <TeslaDock
        currentTab={activeTab}
        setCurrentTab={setActiveTab}
        activeHome={activeHome}
        openBidsCount={openBidsCount}
        is3DExpanded={is3DExpanded}
        onToggle3DExpand={() => setIs3DExpanded(v => !v)}
      />

      {/* Overlays & Modals */}
      <Suspense fallback={null}>
        <NotificationCenter
          isOpen={isNotificationsOpen}
          onClose={() => setIsNotificationsOpen(false)}
        />

        <NewHomeModal
          isOpen={isNewHomeModalOpen}
          onClose={() => setIsNewHomeModalOpen(false)}
        />
      </Suspense>

      {!isConnected && storeData && (
        <div
          role="status"
          className="no-print"
          style={{
            position: 'fixed',
            top: 66,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 490,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--status-warning)',
            color: 'var(--status-warning)',
            borderRadius: 999,
            padding: '6px 14px',
            fontSize: '0.76rem',
            fontWeight: 700,
            boxShadow: '0 6px 20px rgba(0,0,0,0.28)',
          }}
        >
          Reconnecting to simulator...
        </div>
      )}

      {lastError && (
        <div
          role="alert"
          className="no-print"
          style={{
            position: 'fixed',
            top: 66,
            right: 16,
            zIndex: 500,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--status-cut)',
            color: 'var(--text-primary)',
            borderRadius: 10,
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
            maxWidth: 420,
            fontSize: '0.82rem',
          }}
        >
          <AlertTriangle size={16} color="var(--status-cut)" />
          <span style={{ flex: 1 }}>{lastError}</span>
          <button
            onClick={clearError}
            className="btn-icon"
            aria-label="Dismiss error"
            style={{ padding: 2 }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      <LiveBuyerToast
        requests={storeData?.requests || []}
        activeHome={activeHome}
      />
    </div>
  );
}
