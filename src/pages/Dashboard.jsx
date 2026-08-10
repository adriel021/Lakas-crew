import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/config';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import { subscribeToCoachClients, toJsDate } from '../utils/clientUtils';
import { 
  Trophy, 
  Users, 
  AlertCircle, 
  Star,
  Clock,
  Calendar,
  ChevronRight,
  Zap
} from 'lucide-react';

const StatCard = ({ icon, value, title, trend, trendColor, onClick, isActive }) => (
  <div 
    onClick={onClick}
    className={`bg-slate-900 p-6 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group ${isActive ? 'border-indigo-500 ring-1 ring-indigo-500/50 shadow-[0_0_20px_rgba(79,70,229,0.2)]' : 'border-slate-800 hover:border-slate-700'}`}
  >
    <div className="flex flex-col h-full justify-between">
      <div className="mb-4 bg-slate-950 w-12 h-12 rounded-xl flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <div>
        <h3 className="text-5xl font-black italic text-white tracking-tighter mb-1 leading-none">{value}</h3>
        <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mb-1">{title}</p>
        <p className={`text-[11px] font-black uppercase tracking-wider ${trendColor}`}>{trend}</p>
      </div>
    </div>
  </div>
);

const MilestoneItem = ({ emoji, name, label, date, onClick }) => (
  <div 
    onClick={onClick}
    className="flex items-center gap-4 p-4 bg-slate-950/40 rounded-2xl border border-slate-800/50 group hover:border-indigo-500/30 transition-all cursor-pointer"
  >
    <div className="w-12 h-12 rounded-xl bg-slate-900 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform shadow-inner">
      {emoji}
    </div>
    <div className="flex-1 min-w-0">
      <h4 className="text-white font-bold text-sm truncate leading-tight">{name}</h4>
      <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mt-0.5">{label}</p>
    </div>
    <div className="text-right shrink-0">
      <p className="text-indigo-400 font-black italic text-[10px] uppercase tracking-widest">{date}</p>
    </div>
  </div>
);

const WorkoutItem = ({ emoji, title, meta, volume, intensity, hasPR, onClick }) => (
  <div 
    onClick={onClick}
    className="flex items-start justify-between gap-3 p-3.5 sm:p-4 bg-slate-950/40 rounded-2xl mb-3 border border-slate-800/50 hover:border-indigo-600/50 transition-all cursor-pointer group w-full min-w-0">
    <div className="flex items-start gap-3 min-w-0 flex-1">
      <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-xl group-hover:scale-110 transition-transform shrink-0 border border-slate-800">
        <span>{emoji}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <h4 className="text-white font-bold uppercase tracking-tight text-sm leading-none truncate">{title}</h4>
          {hasPR && <span className="text-[9px] font-black text-indigo-400 bg-indigo-400/10 px-1.5 py-0.5 rounded border border-indigo-400/20 uppercase tracking-widest shrink-0">New PR 🏆</span>}
        </div>
        <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
          <span>{meta.date}</span>
          <span className="text-slate-700">•</span>
          <span>{meta.time}</span>
          <span className="text-slate-700">•</span>
          <span>{meta.duration}</span>
          <span className="text-slate-700">•</span>
          <span>{meta.count} Ex</span>
          <span className="text-slate-700">•</span>
          <span className="text-indigo-400">{meta.lift}</span>
        </p>
      </div>
    </div>
    <div className="text-right shrink-0">
      <h4 className="text-white font-black italic text-sm leading-none mb-1.5">{volume}</h4>
      <div className="flex gap-1 justify-end">
        {[...Array(5)].map((_, i) => (
          <div key={i} className={`w-1 h-1 rounded-full ${i < intensity ? 'bg-indigo-500' : 'bg-slate-800'}`}></div>
        ))}
      </div>
    </div>
  </div>
);

function Dashboard() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);
  const [weeklySessions, setWeeklySessions] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [allSessions, setAllSessions] = useState([]);
  const [pulseTimeframe, setPulseTimeframe] = useState('WEEK');
  const [loading, setLoading] = useState(true);
  const [pulseMetric, setPulseMetric] = useState('ENGAGEMENT'); // 'ENGAGEMENT' or 'VOLUME'
  const [filterMode, setFilterMode] = useState('all');

  // Intelligence Listeners
  useEffect(() => {
    if (!currentUser) return;

    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);
    if (pulseTimeframe === 'WEEK') {
      const day = startDate.getDay();
      const diff = startDate.getDate() - day + (day === 0 ? -6 : 1);
      startDate.setDate(diff);
    }

    const weeklyQ = query(
      collection(db, 'sessions'),
      where('coachId', '==', currentUser.uid),
      where('date', '>=', startDate),
      orderBy('date', 'asc')
    );

    const unsubscribeWeekly = onSnapshot(weeklyQ, (snapshot) => {
      setWeeklySessions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => {
      console.warn("Weekly sessions snapshot error:", err);
    });

    const historyQ = query(
      collection(db, 'sessions'),
      where('coachId', '==', currentUser.uid),
      orderBy('date', 'desc'),
      limit(10)
    );

    const unsubscribeHistory = onSnapshot(historyQ, (snapshot) => {
      setRecentSessions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => {
      console.warn("History snapshot error:", err);
    });

    const isDemoCoach = currentUser.isDemo || currentUser.uid === 'demo-coach-123' || currentUser.email === 'coach@lakasfit.com';

    const unsubscribeClients = subscribeToCoachClients(currentUser, (list) => {
      setClients(list);
      setLoading(false);
    });

    const assignQ = query(collection(db, 'programAssignments'), where('coachId', '==', currentUser.uid));
    const unsubscribeAssign = onSnapshot(assignQ, (snapshot) => {
      const activeAssign = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(a => a.status === 'active');
      setAssignments(activeAssign);
    }, (err) => {
      console.warn("Assignments snapshot error:", err);
    });

    const allSessionsQ = query(collection(db, 'sessions'), where('coachId', '==', currentUser.uid));
    const unsubscribeAll = onSnapshot(allSessionsQ, (snapshot) => {
      setAllSessions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => {
      console.warn("All sessions snapshot error:", err);
    });

    return () => {
      unsubscribeWeekly();
      unsubscribeHistory();
      unsubscribeClients();
      unsubscribeAssign();
      unsubscribeAll();
    };
  }, [currentUser, pulseTimeframe]);

  // Derived Intelligence
  const clientsMap = useMemo(() => {
    return clients.reduce((map, client) => {
      map[client.id] = client;
      return map;
    }, {});
  }, [clients]);

  const validatedRecentSessions = useMemo(() => {
    return recentSessions.filter(session => clientsMap[session.clientId]);
  }, [recentSessions, clientsMap]);

  const coachingStats = useMemo(() => {
    const nowTime = new Date().getTime();
    const activeRoster = clients.filter(c => (c.status || 'active') === 'active');
    const activeCount = activeRoster.filter(c => {
      const lwDate = toJsDate(c.lastWorkout);
      return lwDate && (nowTime - lwDate.getTime()) <= 7 * 24 * 60 * 60 * 1000;
    }).length;
    const attention = activeRoster.filter(c => {
      const lwDate = toJsDate(c.lastWorkout);
      return !lwDate || (nowTime - lwDate.getTime()) > 4 * 24 * 60 * 60 * 1000;
    }).length;
    return { active: activeCount, attention };
  }, [clients]);

  const athleteBests = useMemo(() => {
    const pbs = {};
    allSessions.forEach(session => {
      const cId = session.clientId;
      if (!pbs[cId]) pbs[cId] = {};
      session.exercises?.forEach(ex => {
        const name = ex.name.trim().toLowerCase();
        ex.sets?.forEach(set => {
          const w = parseFloat(set.weight) || 0;
          const r = parseInt(set.reps) || 0;
          const e1rm = w * (1 + r / 30);
          if (e1rm > 0 && (!pbs[cId][name] || e1rm > pbs[cId][name])) pbs[cId][name] = e1rm;
        });
      });
    });
    return pbs;
  }, [allSessions]);

  const checkIfSessionHasPR = useCallback((session) => {
    const clientPBs = athleteBests[session.clientId];
    if (!clientPBs) return false;
    return session.exercises?.some(ex => {
      const name = ex.name.trim().toLowerCase();
      return ex.sets?.some(set => {
        const w = parseFloat(set.weight) || 0;
        const r = parseInt(set.reps) || 0;
        const e1rm = w * (1 + r / 30);
        return e1rm > 0 && e1rm >= (clientPBs[name] || 0);
      });
    });
  }, [athleteBests]);

  const dynamicMilestones = useMemo(() => {
    const list = [];
    const today = new Date();
    today.setHours(0,0,0,0);
    
    clients.forEach(c => {
      if (c.createdAt) {
        const cDate = toJsDate(c.createdAt);
        if (cDate) {
          const diff = today.getTime() - cDate.getTime();
          if (diff < (72 * 60 * 60 * 1000) && diff > 0) list.push({ id: `${c.id}-n`, emoji: '👋', name: c.name, label: 'New Athlete Joined', date: 'RECENT', clientId: c.id });
        }
      }
    });

    assignments.forEach(a => {
      const start = new Date(a.startDate + 'T00:00:00');
      const blockSessions = allSessions.filter(s => {
        const sDate = toJsDate(s.date);
        return s.clientId === a.clientId && sDate && sDate >= start;
      }).length;
      const totalExpected = (parseInt(a.durationWeeks) || 4) * (a.trainingDays?.length || 0);
      if (totalExpected > 0 && blockSessions >= totalExpected) {
        const client = clients.find(c => c.id === a.clientId);
        if (client) list.push({ id: `f-${a.id}`, emoji: '🏁', name: client.name, label: `Finished ${a.programName}`, date: 'DONE', clientId: a.clientId });
      }
    });

    return list.sort((a, b) => a.date === 'DONE' ? -1 : 1);
  }, [clients, assignments, allSessions]);

  // Phase 2: Actionable Insight Engine
  const actionableInsights = useMemo(() => {
    const insights = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const sevenDaysFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

    // 1. Program Blocks Ending Soon
    assignments.forEach(a => {
      const client = clientsMap[a.clientId];
      if (!client || client.status === 'archived') return;

      const start = new Date(a.startDate + 'T00:00:00');
      const weeks = parseInt(a.durationWeeks) || 4;
      const end = new Date(start);
      end.setDate(start.getDate() + (weeks * 7));

      if (end >= today && end <= sevenDaysFromNow) {
        const isToday = end.getTime() === today.getTime();
        insights.push({
          id: `end-${a.id}`,
          priority: isToday ? 'high' : 'medium',
          message: `${client.name}'s ${a.programName} block ends ${isToday ? 'today' : 'this week'}.`,
          action: () => navigate(`/client/${a.clientId}`),
          icon: <Clock size={16} />
        });
      }
    });

    // 2. Missing Weight Check-ins (Last 5 days)
    clients.filter(c => (c.status || 'active') === 'active').forEach(c => {
      const weightSessions = allSessions
        .filter(s => s.clientId === c.id && s.bodyWeight)
        .sort((a, b) => ((toJsDate(b.date)?.getTime() || 0) - (toJsDate(a.date)?.getTime() || 0)));
      
      const lastWeightDate = toJsDate(weightSessions[0]?.date);
      const fiveDaysAgo = new Date(today.getTime() - 5 * 24 * 60 * 60 * 1000);

      if (!lastWeightDate || lastWeightDate < fiveDaysAgo) {
        insights.push({
          id: `weight-${c.id}`,
          priority: 'low',
          message: `${c.name} hasn't logged a weight check-in in 5+ days.`,
          action: () => navigate(`/client/${c.id}`),
          icon: <AlertCircle size={16} />
        });
      }
    });

    return insights.sort((a, b) => {
      const order = { high: 0, medium: 1, low: 2 };
      return order[a.priority] - order[b.priority];
    });
  }, [assignments, clients, clientsMap, allSessions, navigate]);

  const rosterPulseData = useMemo(() => {
    const daysOrder = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const data = daysOrder.map(day => ({ day, activeCount: 0, prCount: 0, dailyVolume: 0 }));
    const dailyAthletes = {};
    weeklySessions.forEach(session => {
      const date = toJsDate(session.date);
      if (!date) return;
      let dIdx = date.getDay();
      dIdx = dIdx === 0 ? 6 : dIdx - 1;
      if (dIdx >= 0 && dIdx < 7) {
        if (!dailyAthletes[dIdx]) dailyAthletes[dIdx] = new Set();
        dailyAthletes[dIdx].add(session.clientId);

        // Calculate session volume for tonnage tracking
        const sessionVol = session.exercises?.reduce((acc, ex) => 
          acc + (ex.sets?.reduce((sAcc, s) => sAcc + ((parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0)), 0) || 0), 
          0) || 0;
        data[dIdx].dailyVolume += sessionVol;

        // Upgrade: Use real PR detection instead of just exercise count
        if (checkIfSessionHasPR(session)) data[dIdx].prCount += 1;
      }
    });
    Object.keys(dailyAthletes).forEach(idx => { data[idx].activeCount = dailyAthletes[idx].size; });
    return data;
  }, [weeklySessions, checkIfSessionHasPR]);

  const maxPulseValue = useMemo(() => {
    if (pulseMetric === 'VOLUME') {
      return Math.max(...rosterPulseData.map(d => d.dailyVolume), 1000);
    }
    return Math.max(coachingStats.active, 5);
  }, [rosterPulseData, pulseMetric, coachingStats.active]);

  return (
    <div className="min-h-screen bg-slate-950 flex font-sans text-white w-full max-w-full overflow-x-hidden">
      <Sidebar teamStats={useMemo(() => {
        const totalVolume = weeklySessions.reduce((acc, s) => acc + (s.exercises?.reduce((exAcc, ex) => exAcc + (ex.sets?.reduce((sAcc, set) => sAcc + ((parseFloat(set.weight) || 0) * (parseInt(set.reps) || 0)), 0) || 0), 0) || 0), 0);
        return { engagement: `${new Set(weeklySessions.map(s => s.clientId)).size}/${clients.length}`, volume: totalVolume > 1000 ? `${(totalVolume / 1000).toFixed(1)}K` : totalVolume };
      }, [weeklySessions, clients])} />
      
      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 p-4 sm:p-6 md:p-10 lg:p-14 pt-20 lg:pt-10 pb-24 lg:pb-14 overflow-y-auto">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-12">
          <div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black italic uppercase tracking-tighter">Command <span className="text-indigo-600">Center.</span></h1>
            <p className="text-slate-500 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.3em] mt-1">LAKAS Performance System</p>
          </div>
          <button onClick={() => navigate('/clients')} className="bg-slate-900 border border-slate-800 px-5 sm:px-6 py-3 rounded-full flex items-center justify-center gap-3 shadow-lg hover:border-indigo-500/50 transition-all font-black text-[11px] uppercase tracking-widest self-start sm:self-auto w-full sm:w-auto">
            <Users size={16} className="text-indigo-400" /> Manage Athletes
          </button>
        </header>

        {/* Intelligence Alerts Section */}
        {actionableInsights.length > 0 && (
          <div className="mb-8 sm:mb-10 animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="flex items-center gap-2 mb-3 px-1">
              <Zap size={14} className="text-amber-400 fill-amber-400" />
              <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Intelligence Alerts</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {actionableInsights.slice(0, 3).map(insight => (
                <div 
                  key={insight.id}
                  onClick={insight.action}
                  className={`bg-slate-900/40 border hover:border-indigo-500/50 rounded-2xl p-4 flex items-center justify-between group cursor-pointer transition-all ${insight.priority === 'high' ? 'border-rose-500/30 ring-1 ring-rose-500/20' : 'border-slate-800'}`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      insight.priority === 'high' ? 'bg-rose-500/10 text-rose-500' : 
                      insight.priority === 'medium' ? 'bg-amber-500/10 text-amber-500' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {insight.icon}
                    </div>
                    <p className="text-[11px] font-bold text-slate-300 leading-snug pr-2">{insight.message}</p>
                  </div>
                  <ChevronRight size={14} className="text-slate-700 group-hover:text-indigo-400 group-hover:translate-x-1 transition-all shrink-0" />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-8 sm:mb-10">
          <StatCard icon={<Users size={24} />} value={coachingStats.active} title="Active Athletes" trend="Logged in last 7 days" trendColor="text-indigo-400" isActive={filterMode === 'active'} onClick={() => setFilterMode('active')} />
          <StatCard icon={<Trophy size={24} />} value={validatedRecentSessions.length} title="Recent Activity" trend="Sessions logged recently" trendColor="text-emerald-400" isActive={filterMode === 'prs'} onClick={() => setFilterMode('prs')} />
          <StatCard icon={<AlertCircle size={24} />} value={coachingStats.attention} title="Needs Attention" trend="Inactive for 4+ days" trendColor="text-rose-500" isActive={filterMode === 'attention'} onClick={() => setFilterMode('attention')} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8 sm:mb-12">
          <div className="col-span-1 lg:col-span-2 bg-slate-900 p-5 sm:p-8 rounded-2xl border border-slate-800">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
              <div>
                <h2 className="text-2xl font-black italic uppercase text-white tracking-tighter leading-none">Roster Pulse</h2>
                <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em] mt-2">
                  {pulseMetric === 'ENGAGEMENT' ? 'Daily Engagement • Success Signals' : 'Team Tonnage • Output Frequency'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 sm:gap-4 w-full sm:w-auto">
                <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                  {['ENGAGEMENT', 'VOLUME'].map(m => (
                    <button key={m} onClick={() => setPulseMetric(m)} className={`px-3 sm:px-4 py-1.5 rounded-lg text-[9px] font-black tracking-widest transition-all ${m === pulseMetric ? 'bg-slate-800 text-indigo-400 shadow-lg' : 'text-slate-600 hover:text-slate-400'}`}>{m}</button>
                  ))}
                </div>
                <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                  {['WEEK', 'MONTH'].map(p => <button key={p} onClick={() => setPulseTimeframe(p)} className={`px-3 sm:px-4 py-1.5 rounded-lg text-[10px] font-black tracking-widest transition-all ${p === pulseTimeframe ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>{p}</button>)}
                </div>
              </div>
            </div>
            <div className="h-64 flex items-end justify-between gap-2 sm:gap-4 px-2 relative overflow-x-auto pb-2">
              {rosterPulseData.map((d, idx) => (
                <div key={idx} className="flex-1 min-w-[28px] flex flex-col items-center gap-3 group/bar">
                  <div className="w-full bg-slate-800/50 rounded-lg relative h-48 overflow-hidden">
                    <div 
                      className="absolute bottom-0 left-0 w-full bg-indigo-600/30 transition-all duration-1000 ease-out group-hover/bar:bg-indigo-600/50" 
                      style={{ height: `${((pulseMetric === 'ENGAGEMENT' ? d.activeCount : d.dailyVolume) / maxPulseValue) * 100}%` }}
                    ></div>
                    {d.prCount > 0 && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.5)]" style={{ height: `${Math.min(d.prCount * 20, 100)}%` }}></div>}
                  </div>
                  <div className="absolute -top-6 opacity-0 group-hover/bar:opacity-100 transition-opacity bg-slate-800 text-[9px] font-black px-2 py-1 rounded text-white whitespace-nowrap z-10 pointer-events-none">
                    {pulseMetric === 'ENGAGEMENT' ? `${d.activeCount} Athletes` : `${(d.dailyVolume / 1000).toFixed(1)}K Total`}
                  </div>
                  <span className={`text-[10px] font-black tracking-widest italic ${d.activeCount > 0 ? 'text-indigo-400' : 'text-slate-600'}`}>{d.day}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-800 flex flex-col h-full">
            <h2 className="text-2xl font-black italic uppercase text-white tracking-tighter leading-none mb-6">The Hot List</h2>
            <div className="space-y-3 flex-1 max-h-96 overflow-y-auto">
              {dynamicMilestones.length > 0 ? dynamicMilestones.map(m => <MilestoneItem key={m.id} emoji={m.emoji} name={m.name} label={m.label} date={m.date} onClick={() => navigate(`/client/${m.clientId}`)} />) : <div className="h-full flex items-center justify-center text-center opacity-50 py-8"><p className="text-slate-600 text-xs italic uppercase font-bold tracking-widest">No major events<br/>detected</p></div>}
            </div>
          </div>
        </div>

        <section className="bg-slate-900/50 border border-slate-800 rounded-2xl p-5 sm:p-8 shadow-2xl">
          <h2 className="text-2xl sm:text-3xl font-black italic uppercase text-white tracking-tight leading-none mb-6">Gym Ticker</h2>
          <div className="space-y-3">
            {validatedRecentSessions.length > 0 ? validatedRecentSessions.map((session) => (
              <WorkoutItem 
                key={session.id} 
                emoji="💪" 
                title={clientsMap[session.clientId]?.name || 'Unknown'} 
                hasPR={checkIfSessionHasPR(session)} 
                volume={`${(session.exercises?.reduce((acc, ex) => acc + (ex.sets?.reduce((sAcc, s) => sAcc + ((parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0)), 0) || 0), 0) / 1000).toFixed(1)}K`} 
                intensity={3} 
                meta={{ 
                  date: toJsDate(session.date)?.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) || 'Recent', 
                  time: toJsDate(session.date)?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '', 
                  duration: `${session.duration}m`, 
                  count: session.exercises?.length || 0, 
                  lift: session.exercises?.[0]?.name || 'Mixed' 
                }} 
                onClick={() => navigate(`/client/${session.clientId}`)}
              />
            )) : <p className="text-slate-600 italic text-[10px] uppercase font-black text-center py-10 tracking-widest">No Recent Activity Detected</p>}
          </div>
        </section>
      </main>
    </div>
  );
}

export default Dashboard;
