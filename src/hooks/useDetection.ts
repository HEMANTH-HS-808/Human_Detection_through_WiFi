/**
 * useDetection — shared WebSocket hook
 * Connects to the same-origin WebSocket server (server.ts) and keeps
 * a live DetectionState in sync for all consumers.
 */
import { useState, useEffect, useRef } from "react";

export interface DetectionState {
  status: string;          // "Calibrating" | "No Human" | "Human Present" | "Human Movement"
  confidence: number;      // 0–100
  activity: string;        // "Idle" | "Still" | "Walking"
  csi_data: number[];      // last N amplitude bars  (0–24 range)
  rssi: number;            // dBm
  distance: number;        // Euclidean distance score
  packet_count: number;
  people_count: number;
  timestamp: number;
}

const DEFAULT: DetectionState = {
  status: "Connecting…",
  confidence: 0,
  activity: "Idle",
  csi_data: [],
  rssi: -99,
  distance: 0,
  packet_count: 0,
  people_count: 0,
  timestamp: Date.now(),
};

export function useDetection(): DetectionState {
  const [state, setState] = useState<DetectionState>(DEFAULT);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    function connect() {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const isDev = import.meta.env?.DEV ?? window.location.port === "5173";
      const host = isDev ? `${window.location.hostname}:3000` : window.location.host;
      const ws = new WebSocket(`${protocol}//${host}`);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("[WS] Connected to detection server");
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as DetectionState;
          setState(data);
        } catch (e) {
          console.error("[WS] Parse error", e);
        }
      };

      ws.onclose = () => {
        console.log("[WS] Disconnected — reconnecting in 2s…");
        setTimeout(connect, 2000);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();
    return () => wsRef.current?.close();
  }, []);

  return state;
}
