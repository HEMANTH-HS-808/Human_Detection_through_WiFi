import { useState } from "react";
import Scene from "./components/Scene";
import Dashboard from "./components/Dashboard";
import { motion } from "motion/react";
import { Shield, Radio, Activity, Wifi } from "lucide-react";
import { useDetection } from "./hooks/useDetection";

export default function App() {
  const detection = useDetection();

  const isMoving  = detection.status === "Human Movement";
  const isPresent = detection.status === "Human Present";

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0a0a0f] text-white selection:bg-blue-500/30">

      {/* ── 3D Viewport ── */}
      <div className="absolute inset-0">
        <Scene />
      </div>

      {/* ── Top Nav ── */}
      <nav className="absolute top-0 left-0 p-6 z-10 w-full flex justify-between items-start pointer-events-none">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="pointer-events-auto flex flex-col gap-1"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/10 rounded-xl border border-blue-500/20">
              <Shield className="w-5 h-5 text-blue-400" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              WiFi<span className="text-blue-400">Sense</span> AI
            </h1>
          </div>
          <p className="text-[9px] font-mono uppercase tracking-[0.25em] text-white/30 ml-12">
            Through-Wall Human Detection · CSI Engine
          </p>
        </motion.div>

        {/* Live indicator top-right */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="pointer-events-auto flex items-center gap-3 bg-black/40 backdrop-blur-xl px-3 py-2 rounded-xl border border-white/10"
        >
          <div className="flex items-center gap-2">
            <motion.div
              className={`w-2 h-2 rounded-full ${isMoving ? "bg-red-500" : isPresent ? "bg-amber-500" : "bg-green-500"}`}
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ repeat: Infinity, duration: isMoving ? 0.5 : 2 }}
            />
            <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">
              {detection.status}
            </span>
          </div>
        </motion.div>
      </nav>

      {/* ── Bottom status bar ── */}
      <div className="absolute bottom-0 left-0 w-full p-5 flex justify-between items-end pointer-events-none z-10">
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="flex gap-3"
        >
          <div className="flex flex-col gap-0.5 backdrop-blur-xl bg-black/40 px-4 py-2.5 rounded-xl border border-white/10">
            <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest">Detection Method</span>
            <div className="flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-[11px] font-semibold">ESP32 Wi-Fi CSI</span>
            </div>
          </div>

          <div className="flex flex-col gap-0.5 backdrop-blur-xl bg-black/40 px-4 py-2.5 rounded-xl border border-white/10">
            <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest">Signal Penetration</span>
            <div className="flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-[11px] font-semibold">Through-Wall 2.4 GHz</span>
            </div>
          </div>

          <div className="flex flex-col gap-0.5 backdrop-blur-xl bg-black/40 px-4 py-2.5 rounded-xl border border-white/10">
            <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest">Packets Processed</span>
            <div className="flex items-center gap-2">
              <Wifi className="w-3.5 h-3.5 text-green-400" />
              <motion.span
                key={detection.packet_count}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-[11px] font-mono font-semibold text-green-300"
              >
                {detection.packet_count.toLocaleString()}
              </motion.span>
            </div>
          </div>
        </motion.div>

        <div className="text-[9px] font-mono text-white/20 uppercase tracking-[0.3em] flex flex-col items-end gap-0.5">
          <span>WiFiSense AI · CSI Engine v2.0</span>
          <span>Euclidean Distance Classifier</span>
        </div>
      </div>

      {/* ── Dashboard panel (right sidebar) ── */}
      <Dashboard />

      {/* ── Outer decorative frame ── */}
      <div className="absolute inset-0 pointer-events-none border border-white/[0.04] m-4 rounded-[28px]" />
    </div>
  );
}
