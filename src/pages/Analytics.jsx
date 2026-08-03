import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/config';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import Sidebar from '../components/layout/Sidebar';
import { 
  BarChart3, 
  TrendingUp, 
  Trophy, 
  Users, 
  Target, 
  Calendar, 
  Dumbbell, 
  Activity, 
  Printer, 
  Download, 
  Filter, 
  Zap, 
  Award, 
  Flame, 
  CheckCircle2, 
  Clock, 
  ChevronRight,
  Sparkles,
  RefreshCw,
  ArrowUpRight
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  PieChart, 
  Pie, 
  Cell, 
  Legend 
} from 'recharts';

const CHART_COLORS = ['#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#6366f1'];

export default function Analytics() {
  const { currentUser } = useAuth();

  // State listeners
  const [clients, setClients] = useState([]);
  const [records, setRecords] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedAthlete, setSelectedAthlete] = useState('all');
  const [timeRange, setTimeRange] = useState('90d'); // '30d' | '90d' | 'year' | 'all'
  const [selectedExercise, setSelectedExercise] = useState('Squat');

  // Custom Toast
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Listen to Firestore Clients
  useEffect(() => {
    if (!currentUser) return;
    const q = query(collection(db, 'clients'), where('coachId', '==', currentUser.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setClients(list);
    }, (err) => console.warn('Clients listener error:', err));
    return () => unsub();
  }, [currentUser]);

  // Listen to Firestore Records
  useEffect(() => {
    if (!currentUser) return;
    const q = query(collection(db, 'records'), where('coachId', '==', currentUser.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setRecords(list);
    }, (err) => {
      console.warn('Records listener fallback:', err);
      try {
        const saved = localStorage.getItem(`lakas_records_${currentUser.uid}`);
        if (saved) setRecords(JSON.parse(saved));
      } catch (e) {}
    });
    return () => unsub();
  }, [currentUser]);

  // Listen to Firestore Goals
  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    const q = query(collection(db, 'goals'), where('coachId', '==', currentUser.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setGoals(list);
      setLoading(false);
    }, (err) => {
      console.warn('Goals listener fallback:', err);
      try {
        const saved = localStorage.getItem(`lakas_goals_${currentUser.uid}`);
        if (saved) setGoals(JSON.parse(saved));
      } catch (e) {}
      setLoading(false);
    });
    return () => unsub();
  }, [currentUser]);

  // COMBINED FILTERED DATA BASED ON ATHLETE SELECTOR
  const filteredRecords = useMemo(() => {
    if (selectedAthlete === 'all') return records;
    return records.filter(r => r.clientId === selectedAthlete || r.clientName?.toLowerCase().includes(selectedAthlete.toLowerCase()));
  }, [records, selectedAthlete]);

  const filteredGoals = useMemo(() => {
    if (selectedAthlete === 'all') return goals;
    return goals.filter(g => g.athleteId === selectedAthlete);
  }, [goals, selectedAthlete]);

  // TOP SUMMARY STATS COMPUTATIONS
  const stats = useMemo(() => {
    const totalPRs = filteredRecords.length;
    const totalGoals = filteredGoals.length;
    const completedGoals = filteredGoals.filter(g => g.status === 'completed').length;
    const goalCompletionRate = totalGoals > 0 ? Math.round((completedGoals / totalGoals) * 100) : 0;

    // Estimate total volume moved in kg
    const estimatedVolume = filteredRecords.reduce((acc, r) => {
      const w = parseFloat(r.weight) || 0;
      const reps = parseFloat(r.reps) || 1;
      return acc + (w * reps * 3); // Approx 3 sets per logged record
    }, 0);

    const activeAthletesCount = selectedAthlete === 'all' ? clients.length : 1;

    return {
      totalPRs,
      totalGoals,
      completedGoals,
      goalCompletionRate,
      estimatedVolume: Math.round(estimatedVolume),
      activeAthletesCount
    };
  }, [filteredRecords, filteredGoals, clients, selectedAthlete]);

  // 1. MONTHLY / WEEKLY VOLUME & PR TREND CHART DATA
  const volumeTrendData = useMemo(() => {
    // Generate monthly aggregation over the last 6 months
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentMonthIdx = new Date().getMonth();
    
    // Create baseline 6 months slots
    const result = [];
    for (let i = 5; i >= 0; i--) {
      const idx = (currentMonthIdx - i + 12) % 12;
      result.push({
        month: months[idx],
        volume: 0,
        prs: 0,
        avgRpe: 0
      });
    }

    filteredRecords.forEach(r => {
      const dateObj = r.createdAt?.seconds ? new Date(r.createdAt.seconds * 1000) : new Date(r.date || Date.now());
      const mName = months[dateObj.getMonth()];
      const found = result.find(res => res.month === mName);
      if (found) {
        found.prs += 1;
        found.volume += (parseFloat(r.weight) || 0) * (parseFloat(r.reps) || 1) * 3;
      }
    });

    return result;
  }, [filteredRecords]);

  // 2. EXERCISE PR PROGRESSION OVER TIME (LINE CHART)
  const exerciseProgressionData = useMemo(() => {
    const matched = filteredRecords.filter(r => {
      const ex = (r.exercise || '').toLowerCase();
      const target = selectedExercise.toLowerCase();
      return ex.includes(target);
    });

    if (matched.length === 0) {
      return [];
    }

    return matched
      .sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0))
      .map(r => ({
        date: r.date || 'Recent',
        weight: parseFloat(r.weight) || 0,
        reps: parseFloat(r.reps) || 1
      }));
  }, [filteredRecords, selectedExercise]);

  // 3. CATEGORY DISTRIBUTION DATA (PIE CHART)
  const categoryDistributionData = useMemo(() => {
    const counts = { Squat: 0, Bench: 0, Deadlift: 0, Olympic: 0, Accessory: 0 };
    filteredRecords.forEach(r => {
      const ex = (r.exercise || '').toLowerCase();
      if (ex.includes('squat')) counts.Squat += 1;
      else if (ex.includes('bench')) counts.Bench += 1;
      else if (ex.includes('deadlift')) counts.Deadlift += 1;
      else if (ex.includes('clean') || ex.includes('snatch') || ex.includes('jerk')) counts.Olympic += 1;
      else counts.Accessory += 1;
    });

    const hasData = Object.values(counts).some(v => v > 0);
    if (!hasData) {
      return [];
    }

    return [
      { name: 'Squat', value: counts.Squat },
      { name: 'Bench Press', value: counts.Bench },
      { name: 'Deadlift', value: counts.Deadlift },
      { name: 'Olympic Lifts', value: counts.Olympic },
      { name: 'Accessory', value: counts.Accessory }
    ].filter(item => item.value > 0);
  }, [filteredRecords]);

  // 4. ATHLETE LEADERBOARD MATRIX
  const leaderboardData = useMemo(() => {
    if (clients.length === 0) {
      return [];
    }

    return clients.map(client => {
      const clientPRs = records.filter(r => r.clientId === client.id || r.clientName?.toLowerCase() === client.name?.toLowerCase());
      const clientGoals = goals.filter(g => g.athleteId === client.id);
      
      const compGoals = clientGoals.filter(g => g.status === 'completed').length;
      const goalPct = clientGoals.length > 0 ? Math.round((compGoals / clientGoals.length) * 100) : 0;

      const topPR = clientPRs.sort((a, b) => (parseFloat(b.weight) || 0) - (parseFloat(a.weight) || 0))[0];

      return {
        id: client.id,
        name: client.name,
        category: client.tags?.[0] || 'Athlete',
        prs: clientPRs.length,
        goalPct: goalPct,
        topLift: topPR ? `${topPR.exercise} ${topPR.weight}${topPR.unit || 'kg'}` : 'N/A'
      };
    }).sort((a, b) => b.prs - a.prs);
  }, [clients, records, goals]);

  // Handle Print / PDF Export
  const handleExportPDF = () => {
    window.print();
    showToast('Preparing Report for Print / PDF export...');
  };

  return (
    <div className="min-h-screen bg-slate-950 flex font-sans text-white w-full max-w-full overflow-x-hidden">
      <Sidebar />

      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 p-4 sm:p-6 md:p-10 lg:p-12 pt-20 lg:pt-10 pb-24 lg:pb-14 print:p-0 print:ml-0">
        
        {/* TOAST NOTIFICATION */}
        {toastMessage && (
          <div className="fixed top-6 right-6 z-[220] bg-purple-600 text-white px-5 py-3 rounded-2xl shadow-xl border border-purple-400/40 flex items-center gap-3 animate-bounce print:hidden">
            <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
            <span className="font-bold text-xs sm:text-sm">{toastMessage}</span>
          </div>
        )}

        {/* PAGE HEADER & FILTERS */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 print:mb-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-black uppercase tracking-[0.25em] px-3 py-1 rounded-full flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5" /> Performance Intelligence
              </span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">
              Roster <span className="text-indigo-500">Analytics</span>
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm mt-2 font-medium">
              Real-time strength trends, volume distribution, and athlete milestone intelligence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 print:hidden">
            {/* Athlete Filter */}
            <select
              value={selectedAthlete}
              onChange={(e) => setSelectedAthlete(e.target.value)}
              className="bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 px-4 py-3 rounded-2xl focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="all">🌐 Entire Roster ({clients.length})</option>
              {clients.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            {/* Timeframe Filter */}
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 px-4 py-3 rounded-2xl focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="year">This Year</option>
              <option value="all">All-Time</option>
            </select>

            {/* Export PDF */}
            <button
              onClick={handleExportPDF}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase px-5 py-3.5 rounded-2xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Print / PDF
            </button>
          </div>
        </div>

        {/* TOP KPI CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-2xl relative overflow-hidden">
            <div className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-1">Est. Training Volume</div>
            <div className="text-3xl sm:text-4xl font-black text-white italic">{stats.estimatedVolume.toLocaleString()} <span className="text-xs text-indigo-400 font-bold">kg</span></div>
            <div className="text-[10px] font-bold text-slate-500 mt-2">Total tonnage moved</div>
            <Dumbbell className="absolute top-4 right-4 w-8 h-8 text-indigo-950/60" />
          </div>

          <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-2xl relative overflow-hidden">
            <div className="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-1">PRs Broken 🏆</div>
            <div className="text-3xl sm:text-4xl font-black text-amber-400 italic">{stats.totalPRs}</div>
            <div className="text-[10px] font-bold text-slate-500 mt-2">Personal records logged</div>
            <Trophy className="absolute top-4 right-4 w-8 h-8 text-amber-950/60" />
          </div>

          <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-2xl relative overflow-hidden">
            <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400 mb-1">Goal Success Rate</div>
            <div className="text-3xl sm:text-4xl font-black text-emerald-400 italic">{stats.goalCompletionRate}%</div>
            <div className="text-[10px] font-bold text-slate-500 mt-2">{stats.completedGoals} of {stats.totalGoals} goals achieved</div>
            <Target className="absolute top-4 right-4 w-8 h-8 text-emerald-950/60" />
          </div>

          <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-2xl relative overflow-hidden">
            <div className="text-[10px] font-black uppercase tracking-widest text-purple-400 mb-1">Active Athletes</div>
            <div className="text-3xl sm:text-4xl font-black text-purple-400 italic">{stats.activeAthletesCount}</div>
            <div className="text-[10px] font-bold text-slate-500 mt-2">Under active supervision</div>
            <Users className="absolute top-4 right-4 w-8 h-8 text-purple-950/60" />
          </div>
        </div>

        {/* MAIN CHARTS SECTION */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          
          {/* VOLUME & PR TREND (AREA CHART - SPANS 2 COLS) */}
          <div className="lg:col-span-2 bg-slate-900/90 border border-slate-800 p-6 rounded-3xl flex flex-col justify-between">
            <div className="flex items-center justify-between mb-6">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block mb-1">Tonnage & Milestone Trend</span>
                <h3 className="text-xl font-black italic uppercase text-white">Monthly Training Volume</h3>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span> Volume (kg)
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={volumeTrendData}>
                  <defs>
                    <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="month" stroke="#64748b" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                  />
                  <Area type="monotone" dataKey="volume" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorVolume)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* LIFT CATEGORY DISTRIBUTION (PIE CHART) */}
          <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-3xl flex flex-col justify-between">
            <div className="mb-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-purple-400 block mb-1">Movement Balance</span>
              <h3 className="text-xl font-black italic uppercase text-white">Lift Split</h3>
            </div>

            {categoryDistributionData.length === 0 ? (
              <div className="h-64 w-full flex flex-col items-center justify-center text-center p-4">
                <Dumbbell className="w-8 h-8 text-slate-700 mb-2" />
                <p className="text-xs text-slate-500 font-medium">No movement data logged yet.</p>
                <p className="text-[10px] text-slate-600 mt-1">Log PRs in Records to see movement breakdown.</p>
              </div>
            ) : (
              <>
                <div className="h-64 w-full flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryDistributionData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {categoryDistributionData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-2 gap-2 mt-2">
                  {categoryDistributionData.map((item, idx) => (
                    <div key={item.name} className="flex items-center gap-2 text-xs font-bold text-slate-300">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}></span>
                      <span className="truncate">{item.name}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

        </div>

        {/* SPECIFIC EXERCISE PROGRESSION LINE CHART */}
        <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-3xl mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 block mb-1">Exercise Deep Dive</span>
              <h3 className="text-xl font-black italic uppercase text-white">1RM Progression Timeline</h3>
            </div>

            {/* Exercise Selector */}
            <div className="flex items-center gap-2">
              {['Squat', 'Bench Press', 'Deadlift', 'Clean & Jerk', 'Snatch'].map(ex => (
                <button
                  key={ex}
                  onClick={() => setSelectedExercise(ex)}
                  className={`text-xs font-black uppercase px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                    selectedExercise === ex
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full">
            {exerciseProgressionData.length === 0 ? (
              <div className="h-full w-full flex flex-col items-center justify-center text-center p-4 bg-slate-950/40 border border-slate-800/40 rounded-2xl">
                <TrendingUp className="w-8 h-8 text-slate-700 mb-2" />
                <p className="text-xs text-slate-400 font-bold">No 1RM history for {selectedExercise} yet.</p>
                <p className="text-[10px] text-slate-500 mt-1">Log a Personal Record under Records tab to start plotting performance over time.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={exerciseProgressionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                  />
                  <Line type="monotone" dataKey="weight" stroke="#10b981" strokeWidth={3} dot={{ r: 6, fill: '#10b981' }} activeDot={{ r: 8 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* ATHLETE PERFORMANCE LEADERBOARD MATRIX */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block mb-1">Roster Standings</span>
              <h3 className="text-xl font-black italic uppercase text-white">Athlete Performance Leaderboard</h3>
            </div>
            <Award className="w-6 h-6 text-amber-400" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-500">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Athlete Name</th>
                  <th className="py-3 px-4">Discipline</th>
                  <th className="py-3 px-4 text-center">PRs Broken</th>
                  <th className="py-3 px-4 text-center">Goal Success</th>
                  <th className="py-3 px-4 text-right">Top Logged Lift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs font-bold">
                {leaderboardData.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-500">
                      <Users className="w-8 h-8 text-slate-700 mx-auto mb-2" />
                      <p className="text-xs font-bold text-slate-400">No athletes registered in roster yet.</p>
                      <p className="text-[10px] text-slate-500 mt-1">Add athletes in the Athletes tab to start tracking roster standings.</p>
                    </td>
                  </tr>
                ) : (
                  leaderboardData.map((athlete, idx) => (
                    <tr key={idx} className="hover:bg-slate-950/40 transition-colors">
                      <td className="py-3.5 px-4 font-black italic text-indigo-400">#{idx + 1}</td>
                      <td className="py-3.5 px-4 text-white font-bold">{athlete.name}</td>
                      <td className="py-3.5 px-4 text-slate-400">{athlete.category}</td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[10px] px-2.5 py-1 rounded-full">
                          🏆 {athlete.prs} PRs
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-16 bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
                            <div className="bg-emerald-500 h-full" style={{ width: `${athlete.goalPct}%` }} />
                          </div>
                          <span className="text-emerald-400 text-[10px]">{athlete.goalPct}%</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-300 font-mono">{athlete.topLift}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </main>
    </div>
  );
}
