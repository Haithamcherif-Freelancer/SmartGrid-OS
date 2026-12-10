import { useEffect, useRef } from 'react';
import { useGridStore } from '../store/gridStore';
import type { GridNotification, GridTelemetry, StoreData } from '../types';

const WS_URL =
  (import.meta.env.VITE_WS_URL as string | undefined) ||
  `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;
const RECONNECT_DELAY_MS = 3000;

interface RawWsMessage {
  type: 'telemetry' | 'store_sync' | 'notification' | 'error';
  data?: unknown;
  payload?: unknown;
}

export function useWebSocket() {
  const { setConnected, setTelemetry, setStoreData, pushNotification } = useGridStore();
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let destroyed = false;

    function connect() {
      if (destroyed) return;

      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
      };

      ws.onmessage = (event: MessageEvent<string>) => {
        try {
          const msg = JSON.parse(event.data) as RawWsMessage;
          const payload = msg.data ?? msg.payload;
          if (!payload) return;

          switch (msg.type) {
            case 'telemetry':
              setTelemetry(payload as GridTelemetry);
              break;
            case 'store_sync':
              setStoreData(payload as StoreData);
              break;
            case 'notification':
              pushNotification(payload as GridNotification);
              break;
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
        if (!destroyed) {
          reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY_MS);
        }
      };
    }

    connect();

    return () => {
      destroyed = true;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [setConnected, setTelemetry, setStoreData, pushNotification]);

  function sendCommand(type: string, value?: unknown, role?: 'primary' | 'buffer' | 'all') {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, value, role }));
    } else {
      void useGridStore.getState().sendSimControl(type, value, role);
    }
  }

  return { sendCommand };
}
