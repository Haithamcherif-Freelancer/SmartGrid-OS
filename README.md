# SmartGrid OS (`smart-grid-unified` v2.0)

A full-stack **Solar Microgrid Operating System & 3D Digital Twin** combining real-time physics simulation, modular battery bank management, hysteresis-protected load shedding, an interactive 2D CAD floorplan editor, an autonomous P2P energy marketplace, and Tunisian **STEG** progressive electricity billing.

---

## Key Features

- **Interactive 3D Smart Home Digital Twin**: Built with React Three Fiber & Three.js (`Cutaway`, `3D Home`, and `Top` camera presets), animated energy conduits (Solar → Battery → Zones, Grid Import, and P2P Peer Export), weather/time-of-day simulation, and +2.5 kW appliance surge testing.
- **Modular Dual-Role Battery Bank & 48V BMS**: Supports `primary` (B1) and `buffer` (B2) LFP/NMC/Sodium-Ion packs with automatic B2 → B1 balancing, 48V pack telemetry (voltage, current, temperature, SoH, cycles), and Reserve Guard protection.
- **Priority Zones & Hysteresis Load Shedding**: 4-tier priority system where Priority 1 (Vital Systems) is never cut, and non-vital zones use separate `cutOffPercent` and `restorePercent` thresholds (`ON` / `WARNING` / `CUT`) to prevent relay chattering.
- **2D CAD Floorplan Editor**: Drag-and-resize architectural zone layout with live operational state indicators and per-appliance power breakdowns.
- **Autonomous P2P Energy Marketplace**: Calculates tradable surplus above Reserve Guard, provides an Arbitrage Advisor (`SELL SURPLUS`, `PARTIAL SELL`, `KEEP FOR RESILIENCE`), generates live neighbor buyer bids, and settles trades into the property wallet.
- **STEG Progressive Billing & Printable Invoices**: Official 6-tranche Tunisian STEG residential tariff calculator (`62` to `419` millimes/kWh) comparing gross household consumption against net grid import after solar self-consumption and P2P revenue, with live mode, monthly statements, and calendar date-range selection.

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite 6, Zustand, React Three Fiber (`@react-three/fiber`, `@react-three/drei`, `three`), Recharts, Lucide React
- **Backend**: Node.js, TypeScript (`tsx`), Express, WebSocket (`ws`), CORS, `dotenv`, atomic JSON persistence
- **Testing**: Node.js native test runner (`tsx --test` on backend, `node --test` on frontend)

---

## Project Structure

```text
├── backend/
│   ├── data/                   # JSON store persistence (smart_grid_store.json)
│   └── src/
│       ├── data/               # StoreRepository (atomic save + normalization)
│       ├── routes/             # Express REST API (/api/v1/*) & route tests
│       ├── services/           # STEG billing, hysteresis load shedding, P2P trading
│       ├── simulator/          # Physics & microgrid EnergySimulator
│       └── websocket/          # WebSocket server attached at /ws
├── frontend/
│   └── src/
│       ├── components/         # 3D Twin, VillaScene, BatteryBank, Zones, CAD, P2P, Invoices
│       ├── hooks/              # WebSocket client & Escape-key hook
│       ├── store/              # Zustand gridStore
│       └── utils/              # Calculations, calendar date-range helpers & tests
└── package.json                # Root orchestration scripts
```

---

## Getting Started

### 1. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure Environment
Copy `backend/.env.example` to `backend/.env` and adjust values if needed:
```bash
cp backend/.env.example backend/.env
```

### 3. Run in Development
Start the backend (REST API + WebSocket `/ws` on port `4000`) and frontend (Vite dev server on port `5173`):
```bash
npm run dev:backend
npm run dev:frontend
```
Open `http://localhost:5173` in your browser.

### 4. Run Tests & Production Build
```bash
npm test    # Runs 15 backend tests + 4 frontend tests
npm run build
```

---

## API & WebSocket Overview

- **REST Base**: `/api/v1`
  - `GET /health`, `GET /store`
  - `POST /homes`, `PUT /homes/:id`, `DELETE /homes/:id`, `POST /homes/active`
  - `POST/PUT/DELETE /homes/:id/batteries...`
  - `POST/PUT/DELETE /homes/:id/zones...` and `.../devices...`
  - `POST /billing/simulate`
  - `POST /p2p/sell`, `POST /p2p/requests/simulate`, `POST /p2p/requests/:id/respond`
  - `POST /sim/control`
- **WebSocket**: `ws://localhost:4000/ws` (proxied via `/ws` in Vite dev server) pushes `telemetry`, `store_sync`, and `notification` events every 2 seconds.
