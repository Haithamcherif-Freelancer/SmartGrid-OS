import type { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { StoreRepository } from '../data/storeRepository';
import { EnergySimulator } from '../simulator/energySimulator';
import { GridNotification, GridTelemetry, StoreData, WsServerMessage } from '../types';

export function createWsServer(
  simulator: EnergySimulator,
  repo: StoreRepository,
  server: HttpServer
): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });

  const broadcast = (msg: WsServerMessage): void => {
    const payload = JSON.stringify(msg);
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });
  };

  simulator.on('telemetry', (data: GridTelemetry) => {
    broadcast({ type: 'telemetry', data });
  });

  simulator.on('store_sync', (data: StoreData) => {
    broadcast({ type: 'store_sync', data });
  });

  simulator.on('notification', (data: GridNotification) => {
    broadcast({ type: 'notification', data });
  });

  wss.on('connection', ws => {
    // Immediately push current store & telemetry snapshot so UI loads instantaneously
    ws.send(JSON.stringify({ type: 'store_sync', data: repo.getStore() } satisfies WsServerMessage));
    ws.send(JSON.stringify({ type: 'telemetry', data: simulator.tick(false) } satisfies WsServerMessage));

    ws.on('message', raw => {
      try {
        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        switch (msg.type) {
          case 'set_battery':
            simulator.setBatteryCharge(
              Number(msg.value),
              (msg.role as 'primary' | 'buffer' | 'all') || 'all'
            );
            break;
          case 'set_weather':
            simulator.setWeather(Number(msg.value));
            break;
          case 'set_surge':
            simulator.setApplianceSurge(Number(msg.value));
            break;
          case 'set_hour':
            simulator.setSimHour(Number(msg.value));
            break;
          case 'set_speed':
            simulator.setSimSpeed(Number(msg.value));
            break;
          case 'set_running':
            simulator.setRunning(Boolean(msg.value));
            break;
          case 'reset_peak':
            simulator.resetPeak();
            break;
          case 'reset_daily':
            simulator.resetDailyKwh();
            break;
          case 'switch_home':
            simulator.switchActiveHome(String(msg.value));
            break;
        }
      } catch {
        // Ignore malformed control messages
      }
    });
  });

  console.log('🔌 WebSocket server attached at ws://<host>/ws');
  return wss;
}
