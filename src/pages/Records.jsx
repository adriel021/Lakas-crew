import React, { useState } from 'react';
import Sidebar from '../components/layout/Sidebar';
import { 
  ChevronRight, 
  TrendingUp,
  Award,
  BarChart3
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const performanceData = [
  { day: 'Mon', intensity: 65, recovery: 45 },
  { day: 'Tue', intensity: 72, recovery: 52 },
  { day: 'Wed', intensity: 58, recovery: 48 },
  { day: 'Thu', intensity: 78, recovery: 61 },
  { day: 'Fri', intensity: 85, recovery: 55 },
  { day: 'Sat', intensity: 42, recovery: 72 },
  { day: 'Sun', intensity: 35, recovery: 68 },
];

const ProgressMetric = ({ label, percentage, current, target }) => (
  <div className="space-y-2">
    <div className="flex justify-between items-end">
      <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">{label}</span>
      <span className="text-cyan-400 font-black italic text-xs">{percentage}%</span>
    </div>
    <div className="h-2 w-full bg-slate-800/50 rounded-full overflow-hidden border border-slate-700/30">
      <div 
        className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 rounded-full transition-all duration-1000 shadow-lg shadow-cyan-500/50" 
        style={{ width: `${percentage}%` }}
      ></div>
    </div>
    <p className="text-slate-500 text-[9px] font-bold">{current} • Target: {target}</p>
  </div>
);

const WorkoutCard = ({ emoji, title, newPR, date, time, duration, exercises, weight, volume, intensity }) => (
  <div className="flex items-center justify-between p-5 bg-slate-900/30 border border-slate-800/50 rounded-2xl mb-3 hover:border-indigo-500/50 transition-all group cursor-pointer backdrop-blur-sm">
    <div className="flex items-center gap-4 flex-1">
      <div className="w-14 h-14 bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl flex items-center justify-center text-3xl group-hover:scale-110 transition-transform border border-slate-700/50">
        {emoji}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <h4 className="text-white font-black italic uppercase tracking-tight text-sm leading-none">{title}</h4>
          {newPR && <span className="text-[8px] font-black text-indigo-400 bg-indigo-500/10 px-2 py-1 rounded border border-indigo-400/20 uppercase tracking-widest">⭐ NEW PR</span>}
        </div>
        <p className="text-slate-500 text-[9px] font-bold uppercase tracking-widest">
          {date} • {time} • {duration} min • {exercises} Exercises • <span className="text-indigo-400">{weight}</span>
        </p>
      </div>
    </div>
    <div className="text-right flex items-center gap-6">
      <div>
        <h4 className="text-white font-black italic text-lg leading-none">{volume}</h4>
        <p className="text-slate-500 text-[9px] mt-1">Total Load</p>
      </div>
      <div className="flex gap-1">
        {[...Array(5)].map((_, i) => (
          <div key={i} className={`w-1.5 h-1.5 rounded-full ${i < intensity ? 'bg-indigo-500' : 'bg-slate-800/50'}`}></div>
        ))}
      </div>
    </div>
  </div>
);

const BodyMetricCard = ({ label, value, percentage, target, icon }) => (
  <div className="bg-slate-900/30 border border-slate-800/50 rounded-2xl p-5 backdrop-blur-sm">
    <div className="flex items-start justify-between mb-4">
      <div>
        <p className="text-slate-500 text-[9px] font-bold uppercase tracking-wider mb-1">{label}</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-black italic text-white">{value}</h3>
          <p className="text-slate-400 text-sm">{target}</p>
        </div>
      </div>
      <div className="text-2xl">{icon}</div>
    </div>
    <div className="h-1.5 w-full bg-slate-800/50 rounded-full overflow-hidden border border-slate-700/30">
      <div 
        className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 rounded-full transition-all duration-1000 shadow-lg shadow-cyan-500/50" 
        style={{ width: `${percentage}%` }}
      ></div>
    </div>
  </div>
);

function Records() {
  const [timeframe, setTimeframe] = useState('week');

  return (
    <div className="min-h-screen bg-[#0f1419] text-white flex font-sans w-full max-w-full overflow-x-hidden">
      <Sidebar />
      
      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 pt-20 lg:pt-0 pb-24 lg:pb-12">
        {/* Header */}
        <div className="border-b border-slate-800/30 px-4 sm:px-6 md:px-12 py-6 sm:py-8 md:py-12">
          <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mb-2 sm:mb-4">Performance Metrics</p>
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-black italic uppercase tracking-tighter leading-none">Workout</h1>
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-black italic uppercase tracking-tighter leading-none text-slate-400">History</h1>
        </div>

        {/* Main content */}
        <div className="px-4 sm:px-6 md:px-12 py-6 sm:py-8 md:py-12">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-8 sm:mb-12">
            <div className="bg-slate-900/30 border border-slate-800/50 p-6 rounded-2xl backdrop-blur-sm">
              <p className="text-slate-500 text-[9px] font-black uppercase tracking-wider mb-2">Total Sessions</p>
              <h3 className="text-4xl font-black italic text-white">247</h3>
              <p className="text-emerald-400 text-[10px] font-bold mt-2">+5 This Month</p>
            </div>
            <div className="bg-slate-900/30 border border-slate-800/50 p-6 rounded-2xl backdrop-blur-sm">
              <p className="text-slate-500 text-[9px] font-black uppercase tracking-wider mb-2">Personal Records</p>
              <h3 className="text-4xl font-black italic text-white">31</h3>
              <p className="text-emerald-400 text-[10px] font-bold mt-2">+1 This Month</p>
            </div>
            <div className="bg-slate-900/30 border border-slate-800/50 p-6 rounded-2xl backdrop-blur-sm">
              <p className="text-slate-500 text-[9px] font-black uppercase tracking-wider mb-2">Average Volume</p>
              <h3 className="text-4xl font-black italic text-white">24.5K</h3>
              <p className="text-emerald-400 text-[10px] font-bold mt-2">Per Session</p>
            </div>
            <div className="bg-slate-900/30 border border-slate-800/50 p-6 rounded-2xl backdrop-blur-sm">
              <p className="text-slate-500 text-[9px] font-black uppercase tracking-wider mb-2">Current Streak</p>
              <h3 className="text-4xl font-black italic text-white">18</h3>
              <p className="text-orange-400 text-[10px] font-bold mt-2">Days Running 🔥</p>
            </div>
          </div>

          {/* Performance Trends */}
          <div className="bg-slate-900/30 border border-slate-800/50 rounded-3xl p-8 backdrop-blur-sm mb-12">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-black italic uppercase tracking-tighter mb-1">Performance Trends</h2>
                <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">Intensity & Recovery Index</p>
              </div>
              <div className="flex gap-2">
                {['WEEK', 'MONTH', 'YEAR'].map((period) => (
                  <button
                    key={period}
                    onClick={() => setTimeframe(period.toLowerCase())}
                    className={`text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full transition-all ${
                      timeframe === period.toLowerCase()
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800/50 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    {period}
                  </button>
                ))}
              </div>
            </div>
            
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={performanceData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="day" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569', borderRadius: '8px' }}
                  labelStyle={{ color: '#e2e8f0' }}
                />
                <Line type="monotone" dataKey="intensity" stroke="#6366f1" strokeWidth={3} dot={{ fill: '#6366f1', r: 5 }} />
                <Line type="monotone" dataKey="recovery" stroke="#06b6d4" strokeWidth={3} dot={{ fill: '#06b6d4', r: 5 }} />
              </LineChart>
            </ResponsiveContainer>

            <div className="flex gap-8 mt-6 justify-center">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-indigo-500"></div>
                <span className="text-slate-400 text-sm font-bold">Intensity</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-cyan-500"></div>
                <span className="text-slate-400 text-sm font-bold">Recovery</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 mb-12">
            {/* Body Composition */}
            <div className="bg-slate-900/30 border border-slate-800/50 rounded-3xl p-8 backdrop-blur-sm">
              <h2 className="text-2xl font-black italic uppercase tracking-tighter mb-1">Body Composition</h2>
              <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mb-6">Current Status</p>
              
              <div className="space-y-5">
                <BodyMetricCard
                  label="Body Fat %"
                  value="15.2"
                  percentage={71}
                  target="Target: 12%"
                  icon="🎯"
                />
                <BodyMetricCard
                  label="Muscle Mass"
                  value="168"
                  percentage={82}
                  target="Target: 185 lbs"
                  icon="💪"
                />
                <BodyMetricCard
                  label="VO₂ Max"
                  value="38"
                  percentage={65}
                  target="ml/kg"
                  icon="❤️"
                />
              </div>
            </div>

            {/* Goal Progress */}
            <div className="xl:col-span-2 bg-slate-900/30 border border-slate-800/50 rounded-3xl p-8 backdrop-blur-sm">
              <h2 className="text-2xl font-black italic uppercase tracking-tighter mb-1">Goal Progress</h2>
              <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mb-6">Q2 2025 Targets</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <ProgressMetric 
                  label="Bench Press IRM"
                  percentage={82}
                  current="225 lbs"
                  target="275 lbs"
                />
                <ProgressMetric 
                  label="Squat 1RM"
                  percentage={75}
                  current="385 lbs"
                  target="495 lbs"
                />
                <ProgressMetric 
                  label="Deadlift 1RM"
                  percentage={88}
                  current="495 lbs"
                  target="565 lbs"
                />
                <ProgressMetric 
                  label="Body Weight"
                  percentage={79}
                  current="185 lbs"
                  target="190 lbs"
                />
              </div>
            </div>
          </div>

          {/* Workout History */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-black italic uppercase tracking-tighter mb-1">Recent Sessions</h2>
                <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">Last 30 Days</p>
              </div>
            </div>

            <div className="space-y-2">
              <WorkoutCard
                emoji="💪"
                title="Upper Power Block"
                newPR={true}
                date="Today"
                time="6:42 AM"
                duration="58"
                exercises="7"
                weight="Incline Press"
                volume="24,680 lbs"
                intensity={5}
              />
              <WorkoutCard
                emoji="💪"
                title="Lower Hypertrophy"
                newPR={false}
                date="Yesterday"
                time="5:30 AM"
                duration="52"
                exercises="9"
                weight="Leg Press"
                volume="31,200 lbs"
                intensity={4}
              />
              <WorkoutCard
                emoji="💪"
                title="Full Day — Back & Bis"
                newPR={true}
                date="May 20"
                time="5:40 AM"
                duration="64"
                exercises="8"
                weight="Weighted Pull-up"
                volume="19,800 lbs"
                intensity={4}
              />
              <WorkoutCard
                emoji="⚡"
                title="Conditioning Circuit"
                newPR={false}
                date="May 19"
                time="5:35 AM"
                duration="35"
                exercises="6"
                weight="Assault Bike"
                volume="12,100 lbs"
                intensity={5}
              />
              <WorkoutCard
                emoji="🏋️"
                title="Push Day — Chest & Tris"
                newPR={false}
                date="May 18"
                time="6:15 AM"
                duration="61"
                exercises="8"
                weight="Bench Press"
                volume="22,400 lbs"
                intensity={3}
              />
              <WorkoutCard
                emoji="🔥"
                title="Full Body Strength"
                newPR={true}
                date="May 16"
                time="6:30 AM"
                duration="80"
                exercises="10"
                weight="Deadlift"
                volume="38,500 lbs"
                intensity={5}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default Records;
