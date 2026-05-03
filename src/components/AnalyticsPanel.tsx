import React from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, Radar } from 'recharts';
import { Target, Users, Zap, TrendingUp } from 'lucide-react';

const data = Array.from({ length: 20 }).map((_, i) => ({
  name: i,
  value: 30 + Math.random() * 40,
  confidence: 80 + Math.random() * 20
}));

const radarData = [
  { subject: 'HEAD', A: 120, fullMark: 150 },
  { subject: 'TORSO', A: 98, fullMark: 150 },
  { subject: 'L_ARM', A: 86, fullMark: 150 },
  { subject: 'R_ARM', A: 99, fullMark: 150 },
  { subject: 'L_LEG', A: 85, fullMark: 150 },
  { subject: 'R_LEG', A: 65, fullMark: 150 },
];

export const AnalyticsPanel: React.FC = () => {
  return (
    <div className="w-80 h-full bg-[#050505] border-l border-[#1a1a1a] flex flex-col p-4 gap-6 overflow-y-auto custom-scrollbar">
      <div className="flex flex-col gap-1">
        <label className="text-[10px] font-mono text-white/30 uppercase tracking-widest mb-1">Session Data</label>
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-sm">
            <Target className="w-4 h-4 text-[#00f3ff] mb-2" />
            <div className="text-xl font-mono text-white font-bold">1,284</div>
            <div className="text-[8px] font-mono text-white/40 uppercase">Total_Passbys</div>
          </div>
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-sm">
            <Users className="w-4 h-4 text-purple-500 mb-2" />
            <div className="text-xl font-mono text-white font-bold">12</div>
            <div className="text-[8px] font-mono text-white/40 uppercase">Active_Targets</div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1 h-48">
        <div className="flex justify-between items-end mb-2">
          <label className="text-[10px] font-mono text-white/30 uppercase tracking-widest">Movement_Freq (Hz)</label>
          <span className="text-[10px] font-mono text-[#00f3ff]">Stable</span>
        </div>
        <div className="flex-1 bg-black/40 border border-white/5 rounded-sm p-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <XAxis dataKey="name" hide />
              <YAxis hide domain={['dataMin - 10', 'dataMax + 10']} />
              <Tooltip 
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-black/90 border border-[#00f3ff]/40 p-2 text-[10px] font-mono text-[#00f3ff]">
                        FREQ: {payload[0].value?.toLocaleString()}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Line 
                type="monotone" 
                dataKey="value" 
                stroke="#00f3ff" 
                strokeWidth={2} 
                dot={false}
                animationDuration={2000}
              />
              <Line 
                type="monotone" 
                dataKey="confidence" 
                stroke="rgba(168, 85, 247, 0.4)" 
                strokeWidth={1} 
                dot={false}
                strokeDasharray="3 3"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="flex flex-col gap-1 h-64">
        <label className="text-[10px] font-mono text-white/30 uppercase tracking-widest mb-2">Posture_Vector_Distribution</label>
        <div className="flex-1 flex items-center justify-center bg-black/40 border border-white/5 rounded-sm">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="60%" data={radarData}>
              <PolarGrid stroke="#1a1a1a" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace' }} />
              <Radar
                name="Symmetry"
                dataKey="A"
                stroke="#00f3ff"
                fill="#00f3ff"
                fillOpacity={0.2}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <label className="text-[10px] font-mono text-white/30 uppercase tracking-widest">Active_Alerts</label>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 p-2 bg-yellow-500/10 border border-yellow-500/20 rounded-sm">
            <Zap className="w-3 h-3 text-yellow-500" />
            <span className="text-[10px] font-mono text-yellow-500/80 uppercase">Node_01: Latency_Spike (+120ms)</span>
          </div>
          <div className="flex items-center gap-3 p-2 bg-blue-500/10 border border-blue-500/20 rounded-sm opacity-60">
             <TrendingUp className="w-3 h-3 text-blue-500" />
             <span className="text-[10px] font-mono text-blue-500/80 uppercase">Model_Update: V2.4.1 Implemented</span>
          </div>
        </div>
      </div>
    </div>
  );
};
