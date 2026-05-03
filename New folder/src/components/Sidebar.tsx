import React from 'react';
import { Activity, Database, Cpu, HardDrive, LayoutGrid, Settings, Terminal } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export const Sidebar: React.FC = () => {
  const nodes = [
    { id: '1', name: 'ENTRY_GATE_01', status: 'online', load: '12%' },
    { id: '2', name: 'MAIN_WALL_FRONT', status: 'online', load: '45%' },
    { id: '3', name: 'HALLWAY_B_CAM', status: 'offline', load: '0%' },
    { id: '4', name: 'VIP_LOUNGE_01', status: 'online', load: '8%' },
  ];

  return (
    <div className="w-64 h-full bg-[#050505] border-r border-[#1a1a1a] flex flex-col p-4 gap-6">
      <div className="flex items-center gap-3 px-2">
        <div className="w-8 h-8 rounded-sm bg-[#00f3ff] flex items-center justify-center">
          <Terminal className="text-black w-5 h-5" />
        </div>
        <div>
          <h1 className="text-white text-xs font-mono font-bold tracking-widest">GHOST_WALL</h1>
          <p className="text-[#00f3ff] text-[8px] font-mono opacity-60">SYSTEM_RECON_V2.4</p>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[10px] font-mono text-white/30 uppercase tracking-widest px-2 mb-2">Navigation</label>
        {[
          { icon: LayoutGrid, label: 'Dashboard', active: true },
          { icon: Activity, label: 'Real-time Feed' },
          { icon: Database, label: 'Node Network' },
          { icon: Settings, label: 'Config' },
        ].map((item) => (
          <button 
            key={item.label}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-sm transition-all text-left",
              item.active 
                ? "bg-[#00f3ff]/10 text-[#00f3ff] border-l-2 border-[#00f3ff]" 
                : "text-white/40 hover:text-white hover:bg-white/5"
            )}
          >
            <item.icon className="w-4 h-4" />
            <span className="text-[10px] font-mono font-medium uppercase tracking-wider">{item.label}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <label className="text-[10px] font-mono text-white/30 uppercase tracking-widest px-2">Active Nodes</label>
        <div className="flex flex-col gap-2">
          {nodes.map(node => (
            <div key={node.id} className="p-3 bg-white/[0.02] border border-white/5 hover:border-white/10 transition-colors group">
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] font-mono text-white/80 group-hover:text-[#00f3ff] transition-colors">{node.name}</span>
                <div className={cn(
                  "w-1.5 h-1.5 rounded-full mt-1",
                  node.status === 'online' ? "bg-green-500 shadow-[0_0_5px_rgba(34,197,94,0.5)]" : "bg-red-500"
                )} />
              </div>
              <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-[#00f3ff]/40 transition-all duration-1000" 
                  style={{ width: node.load }} 
                />
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-[8px] font-mono text-white/20 uppercase">Core Load</span>
                <span className="text-[8px] font-mono text-white/40">{node.load}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-auto pt-6 border-t border-[#1a1a1a]">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
             <Cpu className="w-3 h-3 text-[#00f3ff] mb-1" />
             <span className="text-[10px] font-mono text-white uppercase">CPU_CORE</span>
             <span className="text-[10px] font-mono text-[#00f3ff]">24.8%</span>
          </div>
          <div className="flex flex-col gap-1">
             <HardDrive className="w-3 h-3 text-[#00f3ff] mb-1" />
             <span className="text-[10px] font-mono text-white uppercase">STORAGE</span>
             <span className="text-[10px] font-mono text-[#00f3ff]">82.1%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
