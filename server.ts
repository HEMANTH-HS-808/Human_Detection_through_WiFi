/**
 * server.ts — Express + WebSocket backend
 * Runs on port 3000 (API + WS only).
 * The Vite dev server runs separately on port 5173 and proxies /api + /ws here.
 *
 * Start both with:  npm run dev
 */
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import http from "http";
import path from "path";

const PORT = 3000;

const app    = express();
const server = http.createServer(app);
const wss    = new WebSocketServer({ server });

app.use(express.json());

// ── Shared state ──────────────────────────────────────────────────────────────
let latest = {
  status:       "Calibrating" as string,
  confidence:   0             as number,
  activity:     "Idle"        as string,
  csi_data:     []            as number[],
  rssi:         -99           as number,
  distance:     0             as number,
  packet_count: 0             as number,
  people_count: 0             as number,
  timestamp:    Date.now(),
};

// ── Broadcast to all WS clients ───────────────────────────────────────────────
function broadcast(payload: object) {
  const msg = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) client.send(msg);
  });
}

// ── POST /api/update-detection  (from Python csi_processor.py) ────────────────
app.post("/api/update-detection", (req, res) => {
  const { status, confidence, activity, csi_data, rssi, distance, packet_count, people_count } = req.body;
  latest = {
    status:       status        ?? "No Human",
    confidence:   confidence    ?? 0,
    activity:     activity      ?? "Idle",
    csi_data:     csi_data      ?? [],
    rssi:         rssi          ?? -99,
    distance:     distance      ?? 0,
    packet_count: packet_count  ?? 0,
    people_count: people_count  ?? 0,
    timestamp:    Date.now(),
  };
  broadcast(latest);
  res.json({ success: true });
});

// ── GET /api/detection-status  (REST polling fallback) ────────────────────────
app.get("/api/detection-status", (_req, res) => {
  res.json(latest);
});

// ── WebSocket: push current state on connect ──────────────────────────────────
wss.on("connection", (ws) => {
  console.log("[WS] Client connected");
  ws.send(JSON.stringify(latest));
});

// ── Production: serve built frontend ─────────────────────────────────────────
if (process.env.NODE_ENV === "production") {
  const dist = path.join(process.cwd(), "dist");
  app.use(express.static(dist));
  app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`\n  ✅  API server  →  http://localhost:${PORT}`);
  console.log(`  📡  WebSocket   →  ws://localhost:${PORT}`);
  console.log(`  🐍  Python POST →  http://localhost:${PORT}/api/update-detection\n`);
});
