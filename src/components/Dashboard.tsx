/**
 * Dashboard.tsx — Right-side HUD panel
 * Live CSI telemetry from the WebSocket (useDetection hook).
 *
 * Panels:
 *  1. Detection status   — colored badge + confidence ring + connection indicator
 *  2. CSI waveform       — live amplitude bars from subcarriers
 *  3. Signal metrics     — RSSI bar, Euclidean distance, packet counter
 *  4. System info        — mode, algorithm, last-update timestamp
 */

import { motion, AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import {
  Activity, Signal, User, Wifi, Radio,
  Zap, Package, Clock, CheckCircle2, XCircle,
} from "lucide-react";
import { useDetection } from "../hooks/useDetection";

// ── Colour helper ─────────────────────────────────────────────────────────────
function sc(status: string) {
  if (status === "Human Movement")
    return { bg:"bg-red-500/20",   border:"border-red-500/40",   text:"text-red-400",   dot:"bg-red-500",   shadow:"shadow-red-500/30" };
  if (status === "Human Present")
    return { bg:"bg-amber-500/20", border:"border-amber-500/40", text:"text-amber-400", dot:"bg-amber-500", shadow:"shadow-amber-500/30" };
  if (status === "Calibrating" || status === "Connecting…")
    return { bg:"bg-blue-500/20",  border:"border-blue-500/30",  text:"text-blue-400",  dot:"bg-blue-400",  shadow:"shadow-blue-500/20" };
  return   { bg:"bg-white/5",     border:"border-white/10",     text:"text-green-400", dot:"bg-green-500", shadow:"shadow-green-500/20" };
}

// ── CSI Waveform ──────────────────────────────────────────────────────────────
function Waveform({ data, status }: { data: number[]; status: string }) {
  const bars = data.length > 0 ? data : Array.from({ length: 20 }, () => 0);
  const barColor = status === "Human Movement" ? "bg-red-400"
                 : status === "Human Present"  ? "bg-amber-400" : "bg-blue-400";
  return (
    <div className="flex items-end gap-[2px] h-12 w-full">
      {bars.map((val, i) => (
        <motion.div
          key={i}
          className={`flex-1 rounded-t-[1px] ${barColor} min-w-0`}
          animate={{ height: Math.max(2, Math.min(48, val * 2)) }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          style={{ minHeight: 2 }}
        />
      ))}
    </div>
  );
}

// ── RSSI bar ──────────────────────────────────────────────────────────────────
function RssiBar({ rssi }: { rssi: number }) {
  const pct = Math.max(0, Math.min(100, ((rssi + 90) / 60) * 100));
  const col = pct > 66 ? "bg-green-500" : pct > 33 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between">
        <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest">RSSI</span>
        <span className="text-[10px] font-mono text-white/50">{rssi} dBm</span>
      </div>
      <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
        <motion.div className={`h-full rounded-full ${col}`} animate={{ width:`${pct}%` }} transition={{ duration:0.4 }} />
      </div>
    </div>
  );
}

// ── Confidence ring ───────────────────────────────────────────────────────────
function ConfidenceRing({ pct, status }: { pct: number; status: string }) {
  const r = 26;
  const circ = 2 * Math.PI * r;
  const { text } = sc(status);
  return (
    <div className="relative w-16 h-16 flex items-center justify-center">
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="5" />
        <motion.circle
          cx="32" cy="32" r={r}
          fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round"
          strokeDasharray={circ}
          animate={{ strokeDashoffset: circ * (1 - pct / 100) }}
          transition={{ duration: 0.4 }}
          className={text}
        />
      </svg>
      <span className={`text-[11px] font-bold font-mono ${text}`}>{pct}%</span>
    </div>
  );
}

// ── Signal quality composite ──────────────────────────────────────────────────
function SignalQuality({ rssi, distance }: { rssi: number; distance: number }) {
  // Composite 0–100: 60% from RSSI, 40% from low distance score
  const rssiScore = Math.max(0, Math.min(100, ((rssi + 90) / 60) * 100));
  const distScore = Math.max(0, 100 - Math.min(100, (distance / 60) * 100));
  const quality   = Math.round(rssiScore * 0.6 + distScore * 0.4);
  const label     = quality > 66 ? "Good" : quality > 33 ? "Fair" : "Weak";
  const col       = quality > 66 ? "text-green-400" : quality > 33 ? "text-amber-400" : "text-red-400";
  const barCol    = quality > 66 ? "bg-green-500" : quality > 33 ? "bg-amber-500" : "bg-red-500";

  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between">
        <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest flex items-center gap-1">
          <Signal className="w-3 h-3" /> Signal Quality
        </span>
        <span className={`text-[10px] font-mono font-bold ${col}`}>{label} ({quality}%)</span>
      </div>
      <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
        <motion.div className={`h-full rounded-full ${barCol}`} animate={{ width:`${quality}%` }} transition={{ duration:0.5 }} />
      </div>
    </div>
  );
}

// ── "Ago" helper ──────────────────────────────────────────────────────────────
function useAgo(timestamp: number) {
  const [label, setLabel] = useState("just now");
  useEffect(() => {
    function update() {
      const diff = (Date.now() - timestamp) / 1000;
      if (diff < 5)  setLabel("just now");
      else if (diff < 60) setLabel(`${Math.floor(diff)}s ago`);
      else setLabel(`${Math.floor(diff/60)}m ago`);
    }
    update();
    const id = setInterval(update, 2000);
    return () => clearInterval(id);
  }, [timestamp]);
  return label;
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function Dashboard() {
  const d  = useDetection();
  const colors = sc(d.status);
  const ago    = useAgo(d.timestamp);

  // Connection: if last update < 5 s old AND status is not "Connecting…" → connected
  const isConnected = d.status !== "Connecting…" && (Date.now() - d.timestamp) < 5000;

  return (
    <div className="absolute top-0 right-0 p-5 flex flex-col gap-3 pointer-events-none w-[300px] z-10">

      {/* ── 1. Detection Status ─── */}
      <motion.div
        initial={{ x: 100, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        className={`${colors.bg} backdrop-blur-xl border ${colors.border} rounded-2xl p-4 shadow-2xl ${colors.shadow}`}
      >
        {/* header row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <motion.div
              className={`w-2 h-2 rounded-full ${colors.dot}`}
              animate={{ opacity:[1,0.3,1], scale:[1,1.3,1] }}
              transition={{ repeat:Infinity, duration: d.status === "Human Movement" ? 0.6 : 1.8 }}
            />
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">Detection Link</span>
          </div>

          {/* connection badge */}
          <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider border
            ${isConnected ? "border-green-500/30 text-green-400 bg-green-500/10" : "border-red-500/30 text-red-400 bg-red-500/10"}`}>
            {isConnected
              ? <><CheckCircle2 className="w-3 h-3" /> Live</>
              : <><XCircle     className="w-3 h-3" /> Offline</>}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-1 flex-1 min-w-0">
            <span className="text-[10px] font-mono uppercase text-white/30">Status</span>
            <AnimatePresence mode="wait">
              <motion.span
                key={d.status}
                initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-4 }}
                transition={{ duration:0.2 }}
                className={`text-lg font-bold truncate ${colors.text}`}
              >
                {d.status.toUpperCase()}
              </motion.span>
            </AnimatePresence>
            <div className="flex items-center gap-2 mt-0.5">
              <User className="w-3 h-3 text-white/30" />
              <span className="text-[10px] font-mono text-white/40">{d.activity}</span>
            </div>
          </div>
          <ConfidenceRing pct={d.confidence} status={d.status} />
        </div>
      </motion.div>

      {/* ── 2. CSI Waveform ─── */}
      <motion.div
        initial={{ x:100, opacity:0 }} animate={{ x:0, opacity:1 }} transition={{ delay:0.1 }}
        className="bg-black/50 backdrop-blur-xl border border-white/10 rounded-2xl p-4 shadow-xl"
      >
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10px] font-mono uppercase tracking-widest text-white/40">CSI Subcarrier Stream</span>
          <Activity className="w-4 h-4 text-white/20" />
        </div>
        <Waveform data={d.csi_data} status={d.status} />
        <div className="mt-2 flex justify-between text-[9px] font-mono text-white/20">
          <span>SC 0</span>
          <span>Live amplitude</span>
          <span>SC {d.csi_data.length > 0 ? d.csi_data.length - 1 : "—"}</span>
        </div>
      </motion.div>

      {/* ── 3. Signal Metrics ─── */}
      <motion.div
        initial={{ x:100, opacity:0 }} animate={{ x:0, opacity:1 }} transition={{ delay:0.2 }}
        className="bg-black/50 backdrop-blur-xl border border-white/10 rounded-2xl p-4 shadow-xl space-y-3"
      >
        <span className="text-[10px] font-mono uppercase tracking-widest text-white/40 block">Signal Metrics</span>

        <RssiBar rssi={d.rssi} />

        {/* Euclidean distance */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest flex items-center gap-1">
              <Zap className="w-3 h-3" /> Euclidean Dist
            </span>
            <motion.span
              key={Math.round(d.distance)}
              animate={{ color: d.distance > 20 ? "#ef4444" : d.distance > 10 ? "#f59e0b" : "#86efac" }}
              className="text-[11px] font-mono font-bold"
            >
              {d.distance.toFixed(1)}
            </motion.span>
          </div>
          <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-green-500 via-amber-500 to-red-500"
              animate={{ width:`${Math.min(100, (d.distance / 50) * 100)}%` }}
              transition={{ duration:0.3 }}
            />
          </div>
        </div>

        <SignalQuality rssi={d.rssi} distance={d.distance} />

        {/* Packet counter */}
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest flex items-center gap-1">
            <Package className="w-3 h-3" /> Packets
          </span>
          <motion.span
            key={d.packet_count}
            initial={{ opacity:0, scale:0.8 }} animate={{ opacity:1, scale:1 }}
            className="text-[11px] font-mono text-blue-300 font-bold"
          >
            {d.packet_count.toLocaleString()}
          </motion.span>
        </div>

        {/* People counter */}
        <div className="flex items-center justify-between mt-1 pt-3 border-t border-white/5">
          <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest flex items-center gap-1">
            <User className="w-3 h-3" /> People Est.
          </span>
          <motion.span
            key={d.people_count}
            initial={{ opacity:0, scale:0.8 }} animate={{ opacity:1, scale:1 }}
            className="text-[12px] font-mono text-amber-400 font-bold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20"
          >
            {d.people_count > 0 ? `~${d.people_count}` : "0"}
          </motion.span>
        </div>
      </motion.div>

      {/* ── 4. System Info ─── */}
      <motion.div
        initial={{ x:100, opacity:0 }} animate={{ x:0, opacity:1 }} transition={{ delay:0.3 }}
        className="bg-black/40 backdrop-blur-xl border border-white/[0.07] rounded-2xl p-4 shadow-xl"
      >
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1 bg-white/5 rounded-xl p-2.5">
            <span className="text-[9px] font-mono text-white/25 uppercase tracking-widest">Mode</span>
            <div className="flex items-center gap-1.5">
              <Radio className="w-3 h-3 text-blue-400" />
              <span className="text-[10px] font-semibold text-white/70">ESP32 CSI</span>
            </div>
          </div>
          <div className="flex flex-col gap-1 bg-white/5 rounded-xl p-2.5">
            <span className="text-[9px] font-mono text-white/25 uppercase tracking-widest">Frequency</span>
            <div className="flex items-center gap-1.5">
              <Wifi className="w-3 h-3 text-cyan-400" />
              <span className="text-[10px] font-semibold text-white/70">2.4 GHz 802.11</span>
            </div>
          </div>
          <div className="flex flex-col gap-1 bg-white/5 rounded-xl p-2.5">
            <span className="text-[9px] font-mono text-white/25 uppercase tracking-widest">Last Update</span>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-white/30" />
              <motion.span
                key={ago}
                initial={{ opacity:0 }} animate={{ opacity:1 }}
                className="text-[10px] font-semibold text-white/70"
              >
                {ago}
              </motion.span>
            </div>
          </div>
          <div className="col-span-2 flex flex-col gap-1 bg-white/5 rounded-xl p-2.5">
            <span className="text-[9px] font-mono text-white/25 uppercase tracking-widest">Through-Wall Detection</span>
            <span className="text-[10px] font-semibold text-white/70">
              802.11 CSI · No Camera · No Wearable
            </span>
          </div>
        </div>
      </motion.div>

    </div>
  );
}
