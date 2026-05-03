/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Sidebar } from './components/Sidebar';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { LiveFeed } from './components/LiveFeed';

export default function App() {
  return (
    <div className="flex h-screen bg-black overflow-hidden font-sans select-none">
      {/* Sidebar - Left */}
      <Sidebar />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#0a0a0a]">
        {/* Top Navigation / Status Header */}
        <header className="h-14 border-b border-[#1a1a1a] bg-[#050505] flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#00f3ff] animate-pulse" />
              <span className="text-[11px] font-mono font-bold text-white tracking-[0.2em] uppercase">System_Active: Node_01_A</span>
            </div>
            <div className="hidden md:flex gap-4">
              <div className="flex flex-col">
                <span className="text-[8px] font-mono text-white/30 uppercase tracking-widest">Operation</span>
                <span className="text-[10px] font-mono text-white/80">RECON_GHOST</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[8px] font-mono text-white/30 uppercase tracking-widest">Protocol</span>
                <span className="text-[10px] font-mono text-white/80">DH-SECURE-V8</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-mono text-[#00f3ff]">00:43:12:08</span>
              <span className="text-[8px] font-mono text-white/40 uppercase tracking-tighter">Mission_Elapsed_Time</span>
            </div>
            <button className="px-4 py-1.5 bg-[#00f3ff] text-black text-[10px] font-bold font-mono tracking-widest uppercase hover:bg-white transition-colors">
              Deploy_Node
            </button>
          </div>
        </header>

        {/* Viewport Content */}
        <div className="flex-1 p-6 overflow-hidden">
          <LiveFeed />
        </div>
      </main>

      {/* Analytics Panel - Right */}
      <AnalyticsPanel />
    </div>
  );
}
