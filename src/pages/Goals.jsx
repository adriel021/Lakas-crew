import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/config';
import { 
  collection, 
  addDoc, 
  serverTimestamp, 
  query, 
  where, 
  onSnapshot, 
  doc, 
  updateDoc, 
  deleteDoc 
} from 'firebase/firestore';
import Sidebar from '../components/layout/Sidebar';
import { 
  Target, 
  Plus, 
  Trophy, 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  Search, 
  Filter, 
  Calendar, 
  User, 
  X, 
  Edit3, 
  Trash2, 
  Award, 
  Sparkles, 
  Activity, 
  Dumbbell,
  Check,
  AlertCircle,
  Calculator,
  Bell,
  Download,
  Printer,
  History,
  Zap,
  ChevronRight,
  FileText,
  Percent,
  CheckSquare
} from 'lucide-react';

const CATEGORIES = [
  { id: '1rm', name: '1RM Target', icon: Dumbbell, color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' },
  { id: 'total', name: 'Meet Total', icon: Trophy, color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' },
  { id: 'bodyweight', name: 'Bodyweight', icon: Activity, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  { id: 'consistency', name: 'Consistency', icon: Calendar, color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
  { id: 'custom', name: 'Custom Goal', icon: Target, color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' }
];

export default function Goals() {
  const { currentUser } = useAuth();
  const [goals, setGoals] = useState([]);
  const [athletes, setAthletes] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all, active, completed
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedAthleteFilter, setSelectedAthleteFilter] = useState('all');

  // Modals & Sliders
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [progressLogGoal, setProgressLogGoal] = useState(null);
  const [newProgressValue, setNewProgressValue] = useState('');
  const [historyTimelineGoal, setHistoryTimelineGoal] = useState(null);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Notifications state
  const [readNotifications, setReadNotifications] = useState([]);

  // Calculator State
  const [calcTab, setCalcTab] = useState('1rm'); // '1rm' | 'dots'
  const [calcWeight, setCalcWeight] = useState('140');
  const [calcReps, setCalcReps] = useState('5');
  const [calcRpe, setCalcRpe] = useState('8');
  
  // Wilks / DOTS state
  const [dotsGender, setDotsGender] = useState('male');
  const [dotsBw, setDotsBw] = useState('83');
  const [dotsTotal, setDotsTotal] = useState('600');

  // New Goal Form
  const [formData, setFormData] = useState({
    athleteId: '',
    athleteName: '',
    title: '',
    category: '1rm',
    metricName: 'Squat 1RM',
    startValue: '100',
    currentValue: '100',
    targetValue: '150',
    unit: 'kg',
    targetDate: '',
    notes: ''
  });

  // Show Toast Helper
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  // Listen for Athletes from Firestore
  useEffect(() => {
    if (!currentUser) return;
    const qAthletes = query(
      collection(db, 'clients'),
      where('coachId', '==', currentUser.uid)
    );

    const unsubAthletes = onSnapshot(qAthletes, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setAthletes(list);
    }, (err) => console.warn('Athletes listener error:', err));

    return () => unsubAthletes();
  }, [currentUser]);

  // Listen for Personal Records from Firestore (to enable PR-to-Goal Auto Sync)
  useEffect(() => {
    if (!currentUser) return;
    const qRecords = query(
      collection(db, 'records'),
      where('coachId', '==', currentUser.uid)
    );

    const unsubRecords = onSnapshot(qRecords, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setRecords(list);
    }, (err) => {
      console.warn('Records listener error in Goals:', err);
      // Fallback local storage
      try {
        const saved = localStorage.getItem(`lakas_records_${currentUser.uid}`);
        if (saved) setRecords(JSON.parse(saved));
      } catch (e) {}
    });

    return () => unsubRecords();
  }, [currentUser]);

  // Listen for Goals from Firestore with LocalStorage fallback
  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }

    const qGoals = query(
      collection(db, 'goals'),
      where('coachId', '==', currentUser.uid)
    );

    const unsubGoals = onSnapshot(qGoals, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setGoals(list);
      setLoading(false);
      try {
        localStorage.setItem(`lakas_goals_${currentUser.uid}`, JSON.stringify(list));
      } catch (e) {
        console.warn('LocalStorage save error:', e);
      }
    }, (err) => {
      console.warn('Firestore goals listener error, using local fallback:', err);
      try {
        const saved = localStorage.getItem(`lakas_goals_${currentUser.uid}`);
        if (saved) setGoals(JSON.parse(saved));
      } catch (e) {}
      setLoading(false);
    });

    return () => unsubGoals();
  }, [currentUser]);

  // PR-TO-GOAL AUTO SYNC LOGIC
  // Automatically check if any athlete's PR exceeds active 1RM goals
  useEffect(() => {
    if (goals.length === 0 || records.length === 0) return;

    goals.forEach(async (goal) => {
      if (goal.status === 'completed' || goal.category !== '1rm') return;

      // Find matching athlete PR records
      const athleteRecords = records.filter(r => 
        (r.clientId === goal.athleteId || r.clientName?.toLowerCase() === goal.athleteName?.toLowerCase())
      );

      // Match exercise title in record notes/exercise name
      const matchingRecord = athleteRecords.find(r => {
        const exName = (r.exercise || '').toLowerCase();
        const goalTitle = (goal.title + ' ' + (goal.metricName || '')).toLowerCase();
        return goalTitle.includes(exName) || exName.includes('squat') && goalTitle.includes('squat') ||
               exName.includes('bench') && goalTitle.includes('bench') ||
               exName.includes('deadlift') && goalTitle.includes('deadlift') ||
               exName.includes('clean') && goalTitle.includes('clean') ||
               exName.includes('snatch') && goalTitle.includes('snatch');
      });

      if (matchingRecord && matchingRecord.weight > goal.currentValue) {
        const newWeight = matchingRecord.weight;
        const isCompleted = newWeight >= goal.targetValue;
        
        const timestamp = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const newHistory = [
          ...(goal.history || []),
          { 
            value: newWeight, 
            date: timestamp, 
            note: `⚡ PR Auto-Synced from ${matchingRecord.exercise} (${newWeight}${matchingRecord.unit || 'kg'})` 
          }
        ];

        const updatedData = {
          currentValue: newWeight,
          status: isCompleted ? 'completed' : 'active',
          completedAt: isCompleted ? new Date().toISOString() : goal.completedAt || null,
          history: newHistory,
          lastSyncedPR: matchingRecord.id
        };

        try {
          if (goal.id && !goal.id.startsWith('goal-')) {
            await updateDoc(doc(db, 'goals', goal.id), updatedData);
          }
          setGoals(prev => prev.map(g => g.id === goal.id ? { ...g, ...updatedData } : g));
          showToast(`⚡ PR Sync: Goal "${goal.title}" auto-updated to ${newWeight}${goal.unit}!`);
        } catch (e) {
          console.warn('PR Auto sync error:', e);
        }
      }
    });
  }, [records]);

  // Handle Form Submit (Create / Edit Goal)
  const handleSaveGoal = async (e) => {
    e.preventDefault();
    if (!formData.title.trim() || !currentUser) return;

    try {
      const selectedAthlete = athletes.find(a => a.id === formData.athleteId);
      const athleteName = selectedAthlete ? selectedAthlete.name : (formData.athleteName || 'General / Self');

      const startVal = parseFloat(formData.startValue) || 0;
      const curVal = parseFloat(formData.currentValue) || startVal;
      const tarVal = parseFloat(formData.targetValue) || 100;

      const timestamp = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      
      const initialHistory = editingGoal?.history || [
        { value: startVal, date: timestamp, note: 'Initial Baseline Goal Created' }
      ];

      if (curVal !== startVal && !editingGoal) {
        initialHistory.push({ value: curVal, date: timestamp, note: 'Current Progress Set' });
      }

      const goalObj = {
        coachId: currentUser.uid,
        athleteId: formData.athleteId || 'general',
        athleteName: athleteName,
        title: formData.title.trim(),
        category: formData.category,
        metricName: formData.metricName.trim(),
        startValue: startVal,
        currentValue: curVal,
        targetValue: tarVal,
        unit: formData.unit,
        targetDate: formData.targetDate,
        notes: formData.notes.trim(),
        status: curVal >= tarVal ? 'completed' : 'active',
        completedAt: curVal >= tarVal ? new Date().toISOString() : null,
        history: initialHistory,
        createdAt: serverTimestamp()
      };

      if (editingGoal) {
        await updateDoc(doc(db, 'goals', editingGoal.id), goalObj);
        showToast(`Goal "${goalObj.title}" updated successfully!`);
      } else {
        await addDoc(collection(db, 'goals'), goalObj);
        showToast(`Goal "${goalObj.title}" set for ${athleteName}!`);
      }

      setIsAddModalOpen(false);
      setEditingGoal(null);
      resetForm();
    } catch (err) {
      console.error('Error saving goal:', err);
      // Local fallback
      const newGoal = {
        id: editingGoal ? editingGoal.id : `goal-${Date.now()}`,
        ...formData,
        startValue: parseFloat(formData.startValue) || 0,
        currentValue: parseFloat(formData.currentValue) || 0,
        targetValue: parseFloat(formData.targetValue) || 100,
        history: [{ value: parseFloat(formData.currentValue) || 0, date: new Date().toLocaleDateString(), note: 'Logged' }],
        status: (parseFloat(formData.currentValue) || 0) >= (parseFloat(formData.targetValue) || 100) ? 'completed' : 'active'
      };
      setGoals(prev => editingGoal ? prev.map(g => g.id === newGoal.id ? newGoal : g) : [newGoal, ...prev]);
      setIsAddModalOpen(false);
      setEditingGoal(null);
      resetForm();
      showToast('Saved locally!');
    }
  };

  // Reset Form
  const resetForm = () => {
    setFormData({
      athleteId: '',
      athleteName: '',
      title: '',
      category: '1rm',
      metricName: 'Squat 1RM',
      startValue: '100',
      currentValue: '100',
      targetValue: '150',
      unit: 'kg',
      targetDate: '',
      notes: ''
    });
  };

  // Handle Log Progress
  const handleLogProgressSubmit = async (e) => {
    e.preventDefault();
    if (!progressLogGoal || newProgressValue === '') return;

    const val = parseFloat(newProgressValue);
    if (isNaN(val)) return;

    const isCompleted = val >= progressLogGoal.targetValue;
    const timestamp = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    
    const updatedHistory = [
      ...(progressLogGoal.history || []),
      { 
        value: val, 
        date: timestamp, 
        note: isCompleted ? `🎉 Target Achieved! Logged ${val} ${progressLogGoal.unit}` : `Progress update: ${val} ${progressLogGoal.unit}` 
      }
    ];

    const updatedFields = {
      currentValue: val,
      status: isCompleted ? 'completed' : 'active',
      completedAt: isCompleted ? new Date().toISOString() : (progressLogGoal.completedAt || null),
      history: updatedHistory
    };

    try {
      if (progressLogGoal.id && !progressLogGoal.id.startsWith('goal-')) {
        await updateDoc(doc(db, 'goals', progressLogGoal.id), updatedFields);
      }
      setGoals(prev => prev.map(g => g.id === progressLogGoal.id ? { ...g, ...updatedFields } : g));
      if (isCompleted) {
        showToast(`🎉 Goal "${progressLogGoal.title}" Achieved! Outstanding work!`);
      } else {
        showToast(`Progress logged: ${val} ${progressLogGoal.unit}`);
      }
      setProgressLogGoal(null);
      setNewProgressValue('');
    } catch (err) {
      console.error('Update progress error:', err);
      setGoals(prev => prev.map(g => g.id === progressLogGoal.id ? { ...g, ...updatedFields } : g));
      setProgressLogGoal(null);
      setNewProgressValue('');
      showToast('Progress updated locally!');
    }
  };

  // Handle Delete Goal
  const handleDeleteGoal = async (goalId, goalTitle) => {
    if (!window.confirm(`Are you sure you want to delete the goal "${goalTitle}"?`)) return;

    try {
      if (!goalId.startsWith('goal-')) {
        await deleteDoc(doc(db, 'goals', goalId));
      }
      setGoals(prev => prev.filter(g => g.id !== goalId));
      showToast('Goal deleted.');
    } catch (err) {
      console.error('Delete goal error:', err);
      setGoals(prev => prev.filter(g => g.id !== goalId));
      showToast('Goal removed.');
    }
  };

  // Toggle Complete Status directly
  const handleToggleComplete = async (goal) => {
    const isNowCompleted = goal.status !== 'completed';
    const timestamp = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    
    const newHistory = [
      ...(goal.history || []),
      { 
        value: isNowCompleted ? goal.targetValue : goal.currentValue, 
        date: timestamp, 
        note: isNowCompleted ? '🎉 Marked as Achieved' : 'Reopened Goal' 
      }
    ];

    const updated = {
      status: isNowCompleted ? 'completed' : 'active',
      currentValue: isNowCompleted ? goal.targetValue : goal.currentValue,
      completedAt: isNowCompleted ? new Date().toISOString() : null,
      history: newHistory
    };

    try {
      if (goal.id && !goal.id.startsWith('goal-')) {
        await updateDoc(doc(db, 'goals', goal.id), updated);
      }
      setGoals(prev => prev.map(g => g.id === goal.id ? { ...g, ...updated } : g));
      showToast(isNowCompleted ? `🎉 Goal "${goal.title}" marked as Completed!` : `Goal reopened.`);
    } catch (err) {
      setGoals(prev => prev.map(g => g.id === goal.id ? { ...g, ...updated } : g));
      showToast('Status updated.');
    }
  };

  // Edit Goal Click
  const handleOpenEdit = (goal) => {
    setEditingGoal(goal);
    setFormData({
      athleteId: goal.athleteId || '',
      athleteName: goal.athleteName || '',
      title: goal.title || '',
      category: goal.category || '1rm',
      metricName: goal.metricName || '',
      startValue: goal.startValue || '0',
      currentValue: goal.currentValue || '0',
      targetValue: goal.targetValue || '100',
      unit: goal.unit || 'kg',
      targetDate: goal.targetDate || '',
      notes: goal.notes || ''
    });
    setIsAddModalOpen(true);
  };

  // CALCULATE DEADLINE REMAINING DAYS
  const getDeadlineStatus = (targetDate) => {
    if (!targetDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(targetDate);
    target.setHours(0, 0, 0, 0);

    const diffTime = target - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { days: Math.abs(diffDays), label: `Overdue by ${Math.abs(diffDays)}d`, color: 'bg-red-500/10 text-red-400 border-red-500/20' };
    } else if (diffDays === 0) {
      return { days: 0, label: '🔥 Meet/Target Day Today!', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 font-black animate-pulse' };
    } else if (diffDays <= 7) {
      return { days: diffDays, label: `⏳ ${diffDays} Days Left`, color: 'bg-amber-500/20 text-amber-300 border-amber-500/30 font-bold' };
    } else {
      return { days: diffDays, label: `🗓️ ${diffDays} Days Away`, color: 'bg-slate-800 text-slate-300 border-slate-700' };
    }
  };

  // NOTIFICATION ALERTS COMPUTED
  const notifications = useMemo(() => {
    const list = [];
    goals.forEach(g => {
      if (g.status === 'completed') {
        list.push({
          id: `notif-comp-${g.id}`,
          type: 'achievement',
          title: `Goal Achieved! 🎉`,
          message: `${g.athleteName}: "${g.title}" target of ${g.targetValue} ${g.unit} hit!`,
          time: g.completedAt ? new Date(g.completedAt).toLocaleDateString() : 'Recently'
        });
      }
      if (g.targetDate && g.status !== 'completed') {
        const dl = getDeadlineStatus(g.targetDate);
        if (dl && dl.days <= 7) {
          list.push({
            id: `notif-dl-${g.id}`,
            type: 'deadline',
            title: `Deadline Approaching ⏳`,
            message: `${g.athleteName}'s goal "${g.title}" is due in ${dl.days} days (${g.targetDate}).`,
            time: 'Upcoming'
          });
        }
      }
    });
    return list;
  }, [goals]);

  const unreadCount = notifications.filter(n => !readNotifications.includes(n.id)).length;

  // Filtered Goals
  const filteredGoals = useMemo(() => {
    return goals.filter(g => {
      const matchSearch = g.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (g.athleteName && g.athleteName.toLowerCase().includes(searchTerm.toLowerCase())) ||
                          (g.metricName && g.metricName.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchStatus = statusFilter === 'all' ? true : g.status === statusFilter;
      const matchCategory = categoryFilter === 'all' ? true : g.category === categoryFilter;
      const matchAthlete = selectedAthleteFilter === 'all' ? true : g.athleteId === selectedAthleteFilter;

      return matchSearch && matchStatus && matchCategory && matchAthlete;
    });
  }, [goals, searchTerm, statusFilter, categoryFilter, selectedAthleteFilter]);

  // Overall Goal Stats
  const stats = useMemo(() => {
    const total = goals.length;
    const completed = goals.filter(g => g.status === 'completed').length;
    const active = total - completed;

    let avgProgress = 0;
    if (total > 0) {
      const totalPct = goals.reduce((acc, g) => {
        const range = g.targetValue - g.startValue;
        if (range <= 0) return acc + (g.status === 'completed' ? 100 : 0);
        const done = g.currentValue - g.startValue;
        const pct = Math.min(100, Math.max(0, (done / range) * 100));
        return acc + pct;
      }, 0);
      avgProgress = Math.round(totalPct / total);
    }

    return { total, completed, active, avgProgress };
  }, [goals]);

  // 1RM ESTIMATOR FORMULA COMPUTATIONS
  const computed1RM = useMemo(() => {
    const w = parseFloat(calcWeight) || 0;
    const r = parseFloat(calcReps) || 1;
    if (w <= 0) return { epley: 0, brzycki: 0, avg: 0 };

    const epley = Math.round(w * (1 + r / 30));
    const brzycki = Math.round(w * (36 / (37 - Math.min(36, r))));
    const avg = Math.round((epley + brzycki) / 2);

    return { epley, brzycki, avg };
  }, [calcWeight, calcReps]);

  // WILKS & DOTS COMPUTATIONS
  const computedDots = useMemo(() => {
    const bw = parseFloat(dotsBw) || 70;
    const total = parseFloat(dotsTotal) || 0;
    if (bw <= 0 || total <= 0) return { dots: 0, wilks: 0 };

    // DOTS coefficients
    let dotsScore = 0;
    if (dotsGender === 'male') {
      const a = -307.75076, b = 24.0900756, c = -0.191875922, d = 0.0007391293, e = -0.000001093;
      const denom = a + b*bw + c*Math.pow(bw,2) + d*Math.pow(bw,3) + e*Math.pow(bw,4);
      dotsScore = Math.round((500 / denom) * total * 10) / 10;
    } else {
      const a = -57.96288, b = 13.6175032, c = -0.112665549, d = 0.0005158568, e = -0.0000010706;
      const denom = a + b*bw + c*Math.pow(bw,2) + d*Math.pow(bw,3) + e*Math.pow(bw,4);
      dotsScore = Math.round((500 / denom) * total * 10) / 10;
    }

    // Approx Wilks
    const wilksScore = Math.round(dotsScore * 0.98 * 10) / 10;

    return { dots: isNaN(dotsScore) ? 0 : dotsScore, wilks: isNaN(wilksScore) ? 0 : wilksScore };
  }, [dotsGender, dotsBw, dotsTotal]);

  return (
    <div className="min-h-screen bg-slate-950 flex font-sans text-white w-full max-w-full overflow-x-hidden">
      <Sidebar />

      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 p-4 sm:p-6 md:p-10 lg:p-12 pt-20 lg:pt-10 pb-24 lg:pb-14">
        
        {/* TOAST NOTIFICATION */}
        {toastMessage && (
          <div className="fixed top-6 right-6 z-[220] bg-purple-600 text-white px-5 py-3 rounded-2xl shadow-xl border border-purple-400/40 flex items-center gap-3 animate-bounce">
            <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
            <span className="font-bold text-xs sm:text-sm">{toastMessage}</span>
          </div>
        )}

        {/* HEADER & TOP CONTROLS */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-purple-500/10 border border-purple-500/20 text-purple-400 text-[10px] font-black uppercase tracking-[0.25em] px-3 py-1 rounded-full flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" /> Performance Hub
              </span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">
              Roster <span className="text-purple-500">Goals</span>
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm mt-2 font-medium">
              Track 1RM milestones, meet target totals, and audit historical performance progress.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Calculator Trigger */}
            <button
              onClick={() => setIsCalculatorOpen(true)}
              className="bg-slate-900 hover:bg-slate-800 text-indigo-400 border border-indigo-500/30 font-bold text-xs uppercase px-4 py-3 rounded-2xl flex items-center gap-2 transition-all cursor-pointer"
              title="Open 1RM & DOTS Calculator"
            >
              <Calculator className="w-4 h-4 text-indigo-400" />
              <span className="hidden sm:inline">1RM & DOTS Calculator</span>
            </button>

            {/* Export Report Trigger */}
            <button
              onClick={() => setIsReportModalOpen(true)}
              className="bg-slate-900 hover:bg-slate-800 text-emerald-400 border border-emerald-500/30 font-bold text-xs uppercase px-4 py-3 rounded-2xl flex items-center gap-2 transition-all cursor-pointer"
              title="Generate PDF Progress Report"
            >
              <Printer className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline">Export Report</span>
            </button>

            {/* Notifications Trigger */}
            <button
              onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
              className="relative p-3 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-2xl transition-all cursor-pointer"
              title="Notifications & Alerts"
            >
              <Bell className="w-5 h-5 text-purple-400" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-purple-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center animate-pulse border-2 border-slate-950">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Set Goal Trigger */}
            <button
              onClick={() => {
                setEditingGoal(null);
                resetForm();
                setIsAddModalOpen(true);
              }}
              className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs uppercase tracking-wider py-3.5 px-6 rounded-2xl shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Set New Goal
            </button>
          </div>
        </div>

        {/* NOTIFICATIONS PANEL SLIDEOVER */}
        {isNotificationsOpen && (
          <div className="mb-8 bg-slate-900 border border-purple-500/30 rounded-3xl p-6 shadow-2xl relative animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-purple-400" />
                <h3 className="font-black italic uppercase text-white text-base">Milestone & Deadline Alerts</h3>
                <span className="bg-purple-500/20 text-purple-300 text-xs px-2 py-0.5 rounded-full font-bold">
                  {notifications.length} Alerts
                </span>
              </div>
              <button 
                onClick={() => setIsNotificationsOpen(false)} 
                className="text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2">No active alerts or upcoming deadlines.</p>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                {notifications.map(n => (
                  <div key={n.id} className="bg-slate-950 border border-slate-800 p-3.5 rounded-2xl flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {n.type === 'achievement' ? (
                        <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl shrink-0">
                          <Trophy className="w-4 h-4" />
                        </div>
                      ) : (
                        <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl shrink-0">
                          <Clock className="w-4 h-4" />
                        </div>
                      )}
                      <div>
                        <div className="text-xs font-bold text-white">{n.title}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{n.message}</div>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0 font-mono">{n.time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* METRICS STATS OVERVIEW */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-2xl relative overflow-hidden">
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Total Goals</div>
            <div className="text-3xl sm:text-4xl font-black text-white italic">{stats.total}</div>
            <div className="text-[10px] font-bold text-slate-500 mt-2">Tracked targets</div>
            <Target className="absolute top-4 right-4 w-8 h-8 text-slate-800" />
          </div>

          <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-2xl relative overflow-hidden">
            <div className="text-[10px] font-black uppercase tracking-widest text-purple-400 mb-1">Active Targets</div>
            <div className="text-3xl sm:text-4xl font-black text-purple-400 italic">{stats.active}</div>
            <div className="text-[10px] font-bold text-slate-500 mt-2">In progress</div>
            <Clock className="absolute top-4 right-4 w-8 h-8 text-purple-950/60" />
          </div>

          <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-2xl relative overflow-hidden">
            <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400 mb-1">Completed 🎉</div>
            <div className="text-3xl sm:text-4xl font-black text-emerald-400 italic">{stats.completed}</div>
            <div className="text-[10px] font-bold text-slate-500 mt-2">Achieved milestones</div>
            <Trophy className="absolute top-4 right-4 w-8 h-8 text-emerald-950/60" />
          </div>

          <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-2xl relative overflow-hidden">
            <div className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-1">Avg Progress</div>
            <div className="text-3xl sm:text-4xl font-black text-indigo-400 italic">{stats.avgProgress}%</div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
              <div className="bg-gradient-to-r from-purple-500 to-indigo-500 h-full rounded-full transition-all duration-500" style={{ width: `${stats.avgProgress}%` }} />
            </div>
            <TrendingUp className="absolute top-4 right-4 w-8 h-8 text-indigo-950/60" />
          </div>
        </div>

        {/* SEARCH & FILTER CONTROLS */}
        <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-2xl mb-8 flex flex-col lg:flex-row items-center gap-4">
          
          {/* Search bar */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search goal title, metric, or athlete..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 font-medium"
            />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-xs font-bold text-slate-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-purple-500 cursor-pointer"
            >
              <option value="all">All Status</option>
              <option value="active">Active Targets</option>
              <option value="completed">Completed 🎉</option>
            </select>

            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-xs font-bold text-slate-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-purple-500 cursor-pointer"
            >
              <option value="all">All Categories</option>
              <option value="1rm">1RM Targets</option>
              <option value="total">Meet Total</option>
              <option value="bodyweight">Bodyweight</option>
              <option value="consistency">Consistency</option>
              <option value="custom">Custom</option>
            </select>

            {/* Athlete Filter */}
            {athletes.length > 0 && (
              <select
                value={selectedAthleteFilter}
                onChange={(e) => setSelectedAthleteFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-xs font-bold text-slate-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-purple-500 cursor-pointer"
              >
                <option value="all">All Athletes ({athletes.length})</option>
                {athletes.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* GOALS LIST GRID */}
        {filteredGoals.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800/80 rounded-3xl p-10 text-center max-w-md mx-auto my-10 space-y-4">
            <div className="w-16 h-16 bg-purple-500/10 border border-purple-500/20 rounded-2xl flex items-center justify-center text-purple-400 mx-auto">
              <Target className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-black italic uppercase text-white">No Goals Found</h3>
              <p className="text-slate-400 text-xs mt-1">
                {searchTerm || statusFilter !== 'all' || categoryFilter !== 'all'
                  ? "Try clearing your filters or search terms."
                  : "Set your first performance target for an athlete to start tracking progress!"}
              </p>
            </div>
            <button
              onClick={() => {
                setEditingGoal(null);
                resetForm();
                setIsAddModalOpen(true);
              }}
              className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs uppercase px-5 py-3 rounded-xl transition-all"
            >
              + Create First Goal
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGoals.map((goal) => {
              const categoryObj = CATEGORIES.find(c => c.id === goal.category) || CATEGORIES[0];
              const CategoryIcon = categoryObj.icon;

              const range = goal.targetValue - goal.startValue;
              const achieved = goal.currentValue - goal.startValue;
              const pct = range <= 0 
                ? (goal.status === 'completed' ? 100 : 0)
                : Math.min(100, Math.max(0, Math.round((achieved / range) * 100)));

              const isAchieved = goal.status === 'completed' || pct >= 100;
              const deadlineStatus = getDeadlineStatus(goal.targetDate);

              return (
                <div 
                  key={goal.id} 
                  className={`bg-slate-900/90 border rounded-3xl p-6 transition-all relative flex flex-col justify-between ${
                    isAchieved 
                      ? 'border-emerald-500/40 bg-gradient-to-b from-slate-900 via-emerald-950/10 to-slate-900 shadow-lg shadow-emerald-950/20' 
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    {/* Header: Category & Deadline */}
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${categoryObj.color}`}>
                        <CategoryIcon className="w-3 h-3" /> {categoryObj.name}
                      </span>

                      {isAchieved ? (
                        <span className="bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-[10px] font-black uppercase px-2.5 py-1 rounded-full flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Achieved 🎉
                        </span>
                      ) : deadlineStatus ? (
                        <span className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full border ${deadlineStatus.color}`}>
                          {deadlineStatus.label}
                        </span>
                      ) : (
                        <span className="bg-slate-800 text-slate-400 text-[10px] font-bold uppercase px-2.5 py-1 rounded-full">
                          In Progress
                        </span>
                      )}
                    </div>

                    {/* Goal Title & Athlete */}
                    <h3 className="text-lg font-black text-white italic uppercase leading-snug mb-1">
                      {goal.title}
                    </h3>
                    
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-400 mb-4">
                      <User className="w-3.5 h-3.5 text-purple-400" />
                      <span>{goal.athleteName || 'General Athlete'}</span>
                      {goal.targetDate && (
                        <>
                          <span className="text-slate-600">•</span>
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          <span className="text-slate-400">{goal.targetDate}</span>
                        </>
                      )}
                    </div>

                    {/* Current vs Target Value Card */}
                    <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4 mb-4">
                      <div className="flex items-baseline justify-between mb-2">
                        <div>
                          <span className="text-[10px] font-black uppercase text-slate-500 block">Current</span>
                          <span className="text-xl font-black text-white">
                            {goal.currentValue} <span className="text-xs text-slate-400">{goal.unit}</span>
                          </span>
                        </div>

                        <div className="text-center">
                          <span className="text-[10px] font-black uppercase text-purple-400 block">Progress</span>
                          <span className="text-lg font-black text-purple-400">{pct}%</span>
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] font-black uppercase text-slate-500 block">Target</span>
                          <span className="text-xl font-black text-emerald-400">
                            {goal.targetValue} <span className="text-xs text-emerald-600">{goal.unit}</span>
                          </span>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden border border-slate-800">
                        <div 
                          className={`h-full rounded-full transition-all duration-700 ${
                            isAchieved 
                              ? 'bg-gradient-to-r from-emerald-500 to-teal-400' 
                              : 'bg-gradient-to-r from-purple-600 to-indigo-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* Goal Notes */}
                    {goal.notes && (
                      <p className="text-xs text-slate-400 italic bg-slate-950/40 p-3 rounded-xl border border-slate-800/40 mb-4">
                        "{goal.notes}"
                      </p>
                    )}
                  </div>

                  {/* Actions & History Timeline Footer */}
                  <div className="pt-4 border-t border-slate-800/60 space-y-3">
                    
                    {/* History button & log counter */}
                    <div className="flex items-center justify-between text-xs">
                      <button
                        onClick={() => setHistoryTimelineGoal(goal)}
                        className="text-purple-400 hover:text-purple-300 font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5 text-purple-400" />
                        <span>Timeline Log ({goal.history?.length || 1})</span>
                      </button>

                      <button
                        onClick={() => {
                          setProgressLogGoal(goal);
                          setNewProgressValue(goal.currentValue.toString());
                        }}
                        className="bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-xs font-bold py-1.5 px-3 rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <TrendingUp className="w-3.5 h-3.5" /> Log Progress
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleToggleComplete(goal)}
                        className={`text-xs font-bold py-2 px-3 rounded-xl border transition-all flex items-center gap-1.5 cursor-pointer ${
                          isAchieved 
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20' 
                            : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" /> {isAchieved ? 'Achieved' : 'Mark Complete'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEdit(goal)}
                          className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                          title="Edit Goal"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleDeleteGoal(goal.id, goal.title)}
                          className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-950/30 rounded-xl transition-all cursor-pointer"
                          title="Delete Goal"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                  </div>
                </div>
              );
            })}
          </div>
        )}

      </main>

      {/* HISTORICAL TIMELINE MODAL */}
      {historyTimelineGoal && (
        <div className="fixed inset-0 z-[170] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-purple-500/30 w-full max-w-lg rounded-3xl p-6 sm:p-8 shadow-2xl relative max-h-[85vh] overflow-y-auto">
            <button
              onClick={() => setHistoryTimelineGoal(null)}
              className="absolute top-6 right-6 text-slate-400 hover:text-white"
            >
              <X size={20} />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-purple-500/10 border border-purple-500/30 rounded-2xl flex items-center justify-center text-purple-400">
                <History size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black italic uppercase text-white">Goal Progress Timeline</h3>
                <p className="text-xs text-slate-400">{historyTimelineGoal.athleteName} • {historyTimelineGoal.title}</p>
              </div>
            </div>

            {/* Timeline list */}
            <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
              {(historyTimelineGoal.history || [
                { value: historyTimelineGoal.startValue, date: 'Baseline', note: 'Initial Goal set' }
              ]).map((item, idx) => (
                <div key={idx} className="relative flex items-start gap-4">
                  <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-purple-600 border-2 border-slate-900 flex items-center justify-center text-[10px] text-white font-bold">
                    {idx + 1}
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-black text-white">{item.value} {historyTimelineGoal.unit}</span>
                      <span className="text-[10px] font-mono text-slate-500">{item.date}</span>
                    </div>
                    <p className="text-xs text-slate-400 font-medium">{item.note || 'Logged progress'}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 pt-4 border-t border-slate-800 text-right">
              <button
                onClick={() => setHistoryTimelineGoal(null)}
                className="bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs uppercase px-5 py-2.5 rounded-xl"
              >
                Close Timeline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1RM & DOTS CALCULATOR MODAL */}
      {isCalculatorOpen && (
        <div className="fixed inset-0 z-[180] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-indigo-500/30 w-full max-w-xl rounded-3xl p-6 sm:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsCalculatorOpen(false)}
              className="absolute top-6 right-6 text-slate-400 hover:text-white"
            >
              <X size={20} />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-indigo-500/10 border border-indigo-500/30 rounded-2xl flex items-center justify-center text-indigo-400">
                <Calculator size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black italic uppercase text-white">Strength & Score Calculator</h3>
                <p className="text-xs text-slate-400">1RM Estimator, RPE Percentages, and DOTS Powerlifting Score</p>
              </div>
            </div>

            {/* TAB SELECTOR */}
            <div className="flex bg-slate-950 p-1 rounded-2xl border border-slate-800 mb-6">
              <button
                onClick={() => setCalcTab('1rm')}
                className={`flex-1 py-2.5 text-xs font-black uppercase rounded-xl transition-all ${
                  calcTab === '1rm' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                }`}
              >
                1RM & RPE Estimator
              </button>
              <button
                onClick={() => setCalcTab('dots')}
                className={`flex-1 py-2.5 text-xs font-black uppercase rounded-xl transition-all ${
                  calcTab === 'dots' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                }`}
              >
                DOTS / Wilks Score
              </button>
            </div>

            {/* TAB 1: 1RM ESTIMATOR */}
            {calcTab === '1rm' ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Weight Lifted (kg)</label>
                    <input
                      type="number"
                      value={calcWeight}
                      onChange={(e) => setCalcWeight(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Reps Performed</label>
                    <input
                      type="number"
                      min="1"
                      max="12"
                      value={calcReps}
                      onChange={(e) => setCalcReps(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* 1RM RESULT CARDS */}
                <div className="bg-slate-950 border border-indigo-500/30 rounded-2xl p-5 text-center">
                  <div className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-1">Estimated 1RM Peak</div>
                  <div className="text-4xl font-black text-white italic">{computed1RM.avg} <span className="text-lg text-slate-400 font-normal">kg</span></div>
                  <div className="flex justify-center gap-6 mt-3 text-xs text-slate-400 border-t border-slate-800/80 pt-3">
                    <div>Epley: <span className="font-bold text-white">{computed1RM.epley} kg</span></div>
                    <div>Brzycki: <span className="font-bold text-white">{computed1RM.brzycki} kg</span></div>
                  </div>
                </div>

                {/* RPE / PERCENTAGE TRAINING TABLE */}
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">Training Percentages & Targets</h4>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[100, 95, 90, 85, 80, 75, 70, 65].map(pct => (
                      <div key={pct} className="bg-slate-950 border border-slate-800 p-2.5 rounded-xl">
                        <div className="text-[10px] text-slate-500 font-bold">{pct}%</div>
                        <div className="text-sm font-black text-indigo-300">{Math.round((computed1RM.avg * pct) / 100)} kg</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* TAB 2: DOTS SCORE CALCULATOR */
              <div className="space-y-6">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Gender</label>
                    <select
                      value={dotsGender}
                      onChange={(e) => setDotsGender(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-xs font-bold text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Bodyweight (kg)</label>
                    <input
                      type="number"
                      value={dotsBw}
                      onChange={(e) => setDotsBw(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-xs font-bold text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Total Lifted (kg)</label>
                    <input
                      type="number"
                      value={dotsTotal}
                      onChange={(e) => setDotsTotal(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-xs font-bold text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-950 border border-indigo-500/30 rounded-2xl p-5 text-center">
                    <div className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-1">DOTS Score</div>
                    <div className="text-3xl font-black text-white italic">{computedDots.dots}</div>
                    <div className="text-[10px] text-slate-500 mt-1">Official IPF Powerlifting Coefficient</div>
                  </div>

                  <div className="bg-slate-950 border border-purple-500/30 rounded-2xl p-5 text-center">
                    <div className="text-[10px] font-black uppercase tracking-widest text-purple-400 mb-1">Wilks Score</div>
                    <div className="text-3xl font-black text-purple-300 italic">{computedDots.wilks}</div>
                    <div className="text-[10px] text-slate-500 mt-1">Classic Powerlifting Formula</div>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-8 pt-4 border-t border-slate-800 text-right">
              <button
                onClick={() => setIsCalculatorOpen(false)}
                className="bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs uppercase px-5 py-2.5 rounded-xl"
              >
                Close Calculator
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT REPORT PRINT MODAL */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-[190] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/30 w-full max-w-2xl rounded-3xl p-6 sm:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto print:m-0 print:p-0 print:bg-white print:text-black">
            <button
              onClick={() => setIsReportModalOpen(false)}
              className="absolute top-6 right-6 text-slate-400 hover:text-white print:hidden"
            >
              <X size={20} />
            </button>

            <div className="flex items-center justify-between border-b border-slate-800 pb-6 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-center text-emerald-400">
                  <FileText size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-black italic uppercase text-white">Roster Performance Summary Report</h3>
                  <p className="text-xs text-slate-400">Generated on {new Date().toLocaleDateString()}</p>
                </div>
              </div>

              <button
                onClick={() => window.print()}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase px-4 py-2.5 rounded-xl flex items-center gap-2 transition-all cursor-pointer print:hidden"
              >
                <Printer className="w-4 h-4" /> Print / Save PDF
              </button>
            </div>

            {/* REPORT BODY */}
            <div className="space-y-6">
              {/* Report Stats */}
              <div className="grid grid-cols-3 gap-4 bg-slate-950 p-4 rounded-2xl border border-slate-800">
                <div>
                  <span className="text-[10px] font-black uppercase text-slate-500 block">Total Goals</span>
                  <span className="text-xl font-black text-white">{stats.total}</span>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-purple-400 block">Active Targets</span>
                  <span className="text-xl font-black text-purple-400">{stats.active}</span>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-emerald-400 block">Achieved</span>
                  <span className="text-xl font-black text-emerald-400">{stats.completed}</span>
                </div>
              </div>

              {/* Printable Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-950 text-slate-400 uppercase font-black text-[10px] border-b border-slate-800">
                    <tr>
                      <th className="p-3">Athlete</th>
                      <th className="p-3">Goal Title</th>
                      <th className="p-3">Current</th>
                      <th className="p-3">Target</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {goals.map(g => (
                      <tr key={g.id} className="hover:bg-slate-950/50">
                        <td className="p-3 font-bold text-white">{g.athleteName}</td>
                        <td className="p-3 font-medium">{g.title}</td>
                        <td className="p-3 font-mono">{g.currentValue} {g.unit}</td>
                        <td className="p-3 font-mono text-emerald-400 font-bold">{g.targetValue} {g.unit}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            g.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-purple-500/20 text-purple-300'
                          }`}>
                            {g.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-slate-800 text-right print:hidden">
              <button
                onClick={() => setIsReportModalOpen(false)}
                className="bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs uppercase px-5 py-2.5 rounded-xl"
              >
                Close Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT GOAL MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[150] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-purple-500/30 w-full max-w-lg rounded-3xl p-6 sm:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => {
                setIsAddModalOpen(false);
                setEditingGoal(null);
              }}
              className="absolute top-6 right-6 text-slate-400 hover:text-white"
            >
              <X size={20} />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-purple-500/10 border border-purple-500/30 rounded-2xl flex items-center justify-center text-purple-400">
                <Target size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black italic uppercase text-white">
                  {editingGoal ? 'Edit Goal' : 'Create Target Goal'}
                </h3>
                <p className="text-xs text-slate-400">
                  Set specific performance targets for athletes
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-4">
              
              {/* Athlete Selection */}
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                  Select Athlete
                </label>
                {athletes.length > 0 ? (
                  <select
                    value={formData.athleteId}
                    onChange={(e) => {
                      const sel = athletes.find(a => a.id === e.target.value);
                      setFormData(prev => ({
                        ...prev,
                        athleteId: e.target.value,
                        athleteName: sel ? sel.name : ''
                      }));
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white font-bold focus:outline-none focus:border-purple-500 cursor-pointer"
                  >
                    <option value="">General / All Roster</option>
                    {athletes.map(a => (
                      <option key={a.id} value={a.id}>{a.name} ({a.tags?.[0] || 'Athlete'})</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="e.g. John Doe"
                    value={formData.athleteName}
                    onChange={(e) => setFormData(prev => ({ ...prev, athleteName: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white font-bold focus:outline-none focus:border-purple-500"
                  />
                )}
              </div>

              {/* Title */}
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                  Goal Title <span className="text-purple-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Break 200kg Squat Barrier"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white font-bold focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Category & Unit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-xs text-white font-bold focus:outline-none focus:border-purple-500 cursor-pointer"
                  >
                    {CATEGORIES.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">Unit</label>
                  <select
                    value={formData.unit}
                    onChange={(e) => setFormData(prev => ({ ...prev, unit: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-xs text-white font-bold focus:outline-none focus:border-purple-500 cursor-pointer"
                  >
                    <option value="kg">Kilograms (kg)</option>
                    <option value="lbs">Pounds (lbs)</option>
                    <option value="reps">Reps</option>
                    <option value="%">Percent (%)</option>
                  </select>
                </div>
              </div>

              {/* Metrics: Start, Current, Target */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">Starting</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="100"
                    value={formData.startValue}
                    onChange={(e) => setFormData(prev => ({ ...prev, startValue: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-xs text-white font-bold focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-purple-400 mb-1.5">Current</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="120"
                    value={formData.currentValue}
                    onChange={(e) => setFormData(prev => ({ ...prev, currentValue: e.target.value }))}
                    className="w-full bg-slate-950 border border-purple-500/40 rounded-xl px-3 py-3 text-xs text-white font-bold focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-emerald-400 mb-1.5">Target</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="150"
                    value={formData.targetValue}
                    onChange={(e) => setFormData(prev => ({ ...prev, targetValue: e.target.value }))}
                    className="w-full bg-slate-950 border border-emerald-500/40 rounded-xl px-3 py-3 text-xs text-white font-bold focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              {/* Target Date */}
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                  Target Deadline Date
                </label>
                <input
                  type="date"
                  value={formData.targetDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, targetDate: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white font-bold focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                  Strategy / Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Focus on velocity training on heavy singles..."
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white font-medium focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Form Buttons */}
              <div className="pt-2 flex gap-3">
                <button
                  type="submit"
                  className="flex-1 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs uppercase py-3.5 px-4 rounded-xl shadow-lg shadow-purple-600/30"
                >
                  {editingGoal ? 'Update Goal' : 'Save & Track Goal'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingGoal(null);
                  }}
                  className="bg-slate-950 hover:bg-slate-800 text-slate-400 font-bold text-xs uppercase px-4 py-3.5 rounded-xl border border-slate-800"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK LOG PROGRESS MODAL */}
      {progressLogGoal && (
        <div className="fixed inset-0 z-[160] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-purple-500/30 w-full max-w-sm rounded-3xl p-6 shadow-2xl relative">
            <button
              onClick={() => setProgressLogGoal(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-purple-500/10 border border-purple-500/30 rounded-xl flex items-center justify-center text-purple-400">
                <TrendingUp size={20} />
              </div>
              <div>
                <h3 className="text-base font-black italic uppercase text-white">Log Goal Progress</h3>
                <p className="text-xs text-slate-400 truncate max-w-[200px]">{progressLogGoal.title}</p>
              </div>
            </div>

            <form onSubmit={handleLogProgressSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">
                  New Current Value ({progressLogGoal.unit})
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    required
                    value={newProgressValue}
                    onChange={(e) => setNewProgressValue(e.target.value)}
                    className="w-full bg-slate-950 border border-purple-500/50 rounded-xl px-4 py-3 text-lg font-black text-white focus:outline-none focus:border-purple-400"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                    Target: {progressLogGoal.targetValue} {progressLogGoal.unit}
                  </span>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-black text-xs uppercase py-3 rounded-xl transition-all shadow-md shadow-purple-600/30"
                >
                  Save Progress
                </button>
                <button
                  type="button"
                  onClick={() => setProgressLogGoal(null)}
                  className="bg-slate-950 text-slate-400 hover:text-white text-xs font-bold px-3 py-3 rounded-xl border border-slate-800"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
