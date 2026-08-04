import React, { useState, useEffect, useMemo } from 'react';
import Sidebar from '../components/layout/Sidebar';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { 
  Plus, 
  Search, 
  Filter, 
  Trash2, 
  Edit3, 
  Video, 
  ExternalLink, 
  Download, 
  Calculator, 
  Award, 
  TrendingUp, 
  BarChart3, 
  Dumbbell, 
  Calendar, 
  User, 
  Check, 
  X, 
  Flame, 
  ChevronRight, 
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const categoriesList = ['All Disciplines', 'Powerlifting', 'Olympic Weightlifting', 'Strength', 'Bodybuilding', 'CrossFit'];

// 1RM Calculation Helpers
const calculateEpley = (w, r) => (r === 1 ? w : w * (1 + r / 30));
const calculateBrzycki = (w, r) => (r === 1 ? w : w * (36 / (37 - r)));

// Relative Strength Score Calculations (DOTS, Wilks, IPF GL, Sinclair)
const calculateDOTS = (bw, total, gender = 'male') => {
  if (!bw || !total || bw <= 0 || total <= 0) return 0;
  let A = -0.000001093, B = 0.00073961, C = -0.19187592, D = 24.0900756, E = -307.75376;
  if (gender === 'female') {
    A = -0.0000010706; B = 0.0005158568; C = -0.1126655495; D = 13.6175032; E = -57.96288;
  }
  const denom = (A * Math.pow(bw, 4)) + (B * Math.pow(bw, 3)) + (C * Math.pow(bw, 2)) + (D * bw) + E;
  if (denom <= 0) return 0;
  return Math.round((500 / denom) * total * 100) / 100;
};

const calculateWilks = (bw, total, gender = 'male') => {
  if (!bw || !total || bw <= 0 || total <= 0) return 0;
  let a = -216.0475144, b = 16.2606339, c = -0.002388645, d = -0.00113732, e = 7.01863e-6, f = -1.291e-8;
  if (gender === 'female') {
    a = 594.3174777552; b = -27.23842536447; c = 0.82112226871; d = -0.00930733913; e = 4.731582e-5; f = -9.054e-8;
  }
  const coeff = 500 / (a + b * bw + c * Math.pow(bw, 2) + d * Math.pow(bw, 3) + e * Math.pow(bw, 4) + f * Math.pow(bw, 5));
  return Math.round(coeff * total * 100) / 100;
};

const calculateIPFGL = (bw, total, gender = 'male') => {
  if (!bw || !total || bw <= 0 || total <= 0) return 0;
  let a = 310.67, b = 857.78, c = 53.216;
  if (gender === 'female') {
    a = 125.14; b = 138.85; c = 32.432;
  }
  const points = (100 * total) / (a - b * Math.exp(-c * bw));
  return Math.round(Math.max(0, points) * 100) / 100;
};

const calculateSinclair = (bw, total, gender = 'male') => {
  if (!bw || !total || bw <= 0 || total <= 0) return 0;
  let A = 0.751945030, b = 175.508;
  if (gender === 'female') {
    A = 0.783497476; b = 153.655;
  }
  if (bw >= b) return Math.round(total * 100) / 100;
  const K = Math.pow(10, A * Math.pow(Math.log10(bw / b), 2));
  return Math.round(total * K * 100) / 100;
};

const getEmbedUrl = (url) => {
  if (!url) return null;
  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    let regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    let match = url.match(regExp);
    if (match && match[2].length === 11) {
      return `https://www.youtube.com/embed/${match[2]}?autoplay=1`;
    }
  }
  return url;
};

function Records() {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('records'); // 'records' | 'calculator' | 'analytics'
  const [records, setRecords] = useState(() => {
    try {
      const saved = localStorage.getItem('lakas_records');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      // Clean out any legacy mock data starting with 'rec-'
      return Array.isArray(parsed) ? parsed.filter(r => !r.id?.startsWith('rec-')) : [];
    } catch (e) {
      return [];
    }
  });

  // Dynamic Firestore Clients
  const [firestoreClients, setFirestoreClients] = useState([]);

  useEffect(() => {
    if (!currentUser) return;
    const q = query(
      collection(db, 'clients'),
      where('coachId', '==', currentUser.uid)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({
        id: d.id,
        name: d.data().name || 'Unnamed Athlete'
      }));
      setFirestoreClients(list);
    }, (err) => console.error("Error fetching clients in Records:", err));

    return () => unsubscribe();
  }, [currentUser]);

  const clientOptions = useMemo(() => {
    const base = [
      { id: 'all', name: 'All Athletes' },
      { id: 'coach', name: 'Coach (Self)' }
    ];
    return [...base, ...firestoreClients];
  }, [firestoreClients]);

  // Dynamic Performance Trends Data computed from actual logged records
  const performanceData = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return days.map((day, idx) => {
      const dayRecords = records.filter(r => {
        if (!r.date) return false;
        const d = new Date(r.date);
        const dayIndex = (d.getDay() + 6) % 7; // Monday = 0
        return dayIndex === idx;
      });
      const totalWeight = dayRecords.reduce((sum, r) => sum + (parseFloat(r.weight) || 0), 0);
      const count = dayRecords.length;
      return {
        day,
        intensity: count > 0 ? Math.min(100, Math.round((totalWeight / count) / 2)) : 0,
        recovery: count > 0 ? Math.max(20, Math.min(100, 100 - (count * 10))) : 0
      };
    });
  }, [records]);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClientFilter, setSelectedClientFilter] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('All Disciplines');

  // Modals & Forms
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [deletingRecord, setDeletingRecord] = useState(null);
  const [viewingVideo, setViewingVideo] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  // 1RM Calculator State
  const [calcSubTab, setCalcSubTab] = useState('1rm'); // '1rm' | 'coefficients'
  const [calcWeight, setCalcWeight] = useState(100);
  const [calcReps, setCalcReps] = useState(5);
  const [calcUnit, setCalcUnit] = useState('kg');

  // Relative Strength Coefficient Calculator State
  const [coeffBodyWeight, setCoeffBodyWeight] = useState(83);
  const [coeffGender, setCoeffGender] = useState('male');
  const [coeffSquat, setCoeffSquat] = useState(0);
  const [coeffBench, setCoeffBench] = useState(0);
  const [coeffDeadlift, setCoeffDeadlift] = useState(0);
  const [coeffSnatch, setCoeffSnatch] = useState(0);
  const [coeffCleanJerk, setCoeffCleanJerk] = useState(0);

  // PR Progression Chart State
  const [progressionExercise, setProgressionExercise] = useState('Back Squat');
  const [progressionAthlete, setProgressionAthlete] = useState('all');

  // Timeframe for Analytics
  const [timeframe, setTimeframe] = useState('week');

  // New/Edit Record Form State
  const [formData, setFormData] = useState({
    clientId: 'coach',
    clientName: 'Coach (Self)',
    exercise: '',
    category: 'Powerlifting',
    weight: '',
    unit: 'kg',
    reps: 1,
    date: new Date().toISOString().split('T')[0],
    notes: '',
    videoUrl: '',
    isAllTimePR: true
  });

  // Save records to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem('lakas_records', JSON.stringify(records));
    } catch (e) {
      console.error('Failed to save records to localStorage:', e);
    }
  }, [records]);

  // Toast Helper
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // Filtered Records
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchesSearch = 
        (r.exercise || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.clientName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.notes && r.notes.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const matchesClient = selectedClientFilter === 'all' || r.clientId === selectedClientFilter;
      const matchesCategory = selectedCategory === 'All Disciplines' || r.category === selectedCategory;

      return matchesSearch && matchesClient && matchesCategory;
    });
  }, [records, searchQuery, selectedClientFilter, selectedCategory]);

  // PR Progression Chart Data
  const progressionData = useMemo(() => {
    const filtered = records.filter(r => {
      const matchExercise = (r.exercise || '').toLowerCase().includes(progressionExercise.toLowerCase());
      const matchAthlete = progressionAthlete === 'all' || r.clientId === progressionAthlete;
      return matchExercise && matchAthlete;
    });

    const sorted = [...filtered].sort((a, b) => new Date(a.date) - new Date(b.date));

    return sorted.map(r => {
      const e1rm = r.reps === 1 ? r.weight : Math.round(r.weight * (1 + r.reps / 30) * 10) / 10;
      return {
        date: r.date,
        exercise: r.exercise,
        clientName: r.clientName,
        weight: r.weight,
        reps: r.reps,
        e1rm: e1rm,
        notes: r.notes || ''
      };
    });
  }, [records, progressionExercise, progressionAthlete]);

  // Calculated Powerlifting & Olympic Totals & Relative Strength Coefficients
  const totalPowerlifting = (parseFloat(coeffSquat) || 0) + (parseFloat(coeffBench) || 0) + (parseFloat(coeffDeadlift) || 0);
  const totalOlympic = (parseFloat(coeffSnatch) || 0) + (parseFloat(coeffCleanJerk) || 0);

  const dotsScore = calculateDOTS(parseFloat(coeffBodyWeight), totalPowerlifting, coeffGender);
  const wilksScore = calculateWilks(parseFloat(coeffBodyWeight), totalPowerlifting, coeffGender);
  const ipfGlScore = calculateIPFGL(parseFloat(coeffBodyWeight), totalPowerlifting, coeffGender);
  const sinclairScore = calculateSinclair(parseFloat(coeffBodyWeight), totalOlympic, coeffGender);

  // Open modal to log new record
  const handleOpenLogModal = () => {
    setEditingRecord(null);
    setFormData({
      clientId: clientOptions[1]?.id || 'coach',
      clientName: clientOptions[1]?.name || 'Coach (Self)',
      exercise: '',
      category: 'Powerlifting',
      weight: '',
      unit: 'kg',
      reps: 1,
      date: new Date().toISOString().split('T')[0],
      notes: '',
      videoUrl: '',
      isAllTimePR: true
    });
    setIsLogModalOpen(true);
  };

  // Open modal to edit existing record
  const handleEditRecord = (record) => {
    setEditingRecord(record);
    setFormData({
      clientId: record.clientId,
      clientName: record.clientName,
      exercise: record.exercise,
      category: record.category || 'Powerlifting',
      weight: record.weight,
      unit: record.unit || 'kg',
      reps: record.reps,
      date: record.date,
      notes: record.notes || '',
      videoUrl: record.videoUrl || '',
      isAllTimePR: record.isAllTimePR ?? true
    });
    setIsLogModalOpen(true);
  };

  // Save Record handler
  const handleSaveRecord = (e) => {
    e.preventDefault();
    if (!formData.exercise.trim() || !formData.weight || !formData.reps) {
      showToast('⚠️ Please fill in Exercise Name, Weight, and Reps.');
      return;
    }

    const selectedClientObj = clientOptions.find(c => c.id === formData.clientId);
    const resolvedClientName = selectedClientObj ? selectedClientObj.name : formData.clientName;

    if (editingRecord) {
      // Update
      setRecords(prev => prev.map(r => r.id === editingRecord.id ? {
        ...r,
        ...formData,
        clientName: resolvedClientName,
        weight: Number(formData.weight),
        reps: Number(formData.reps)
      } : r));
      showToast(`Updated record for ${formData.exercise}!`);
    } else {
      // Create new
      const newRec = {
        id: `rec-${Date.now()}`,
        ...formData,
        clientName: resolvedClientName,
        weight: Number(formData.weight),
        reps: Number(formData.reps)
      };
      setRecords(prev => [newRec, ...prev]);
      showToast(`🏆 New PR Logged for ${resolvedClientName}!`);
    }

    setIsLogModalOpen(false);
  };

  // Delete Record Prompt
  const promptDeleteRecord = (record) => {
    setDeletingRecord(record);
  };

  // Confirm Delete Action
  const confirmDeleteRecord = () => {
    if (deletingRecord) {
      setRecords(prev => prev.filter(r => r.id !== deletingRecord.id));
      showToast(`Deleted ${deletingRecord.exercise} record.`);
      setDeletingRecord(null);
    }
  };

  // Pre-fill 1RM Calculator from a record
  const handleSendToCalc = (record) => {
    setCalcWeight(record.weight);
    setCalcReps(record.reps);
    setCalcUnit(record.unit || 'kg');
    setActiveTab('calculator');
    showToast(`Loaded ${record.weight}${record.unit || 'kg'} × ${record.reps} into 1RM Calculator!`);
  };

  // Export Records as CSV
  const handleExportCSV = () => {
    if (records.length === 0) {
      showToast('⚠️ No records available to export.');
      return;
    }

    const headers = ['Client Name', 'Exercise', 'Category', 'Weight', 'Unit', 'Reps', 'Estimated 1RM (kg)', 'Date', 'Notes', 'Video URL'];
    const rows = filteredRecords.map(r => {
      const e1rm = Math.round(calculateEpley(r.weight, r.reps));
      return [
        `"${r.clientName}"`,
        `"${r.exercise}"`,
        `"${r.category}"`,
        r.weight,
        r.unit,
        r.reps,
        e1rm,
        `"${r.date}"`,
        `"${(r.notes || '').replace(/"/g, '""')}"`,
        `"${r.videoUrl || ''}"`
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `LAKAS_Personal_Records_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Exported Personal Records to CSV!');
  };

  // Calculated 1RM values for Calculator tab
  const epleyVal = Math.round(calculateEpley(Number(calcWeight) || 0, Number(calcReps) || 1));
  const brzyckiVal = Math.round(calculateBrzycki(Number(calcWeight) || 0, Number(calcReps) || 1));
  const avg1RM = Math.round((epleyVal + brzyckiVal) / 2);

  // Percentage Matrix Data
  const percentages = [
    { pct: 100, label: '1RM Max', estReps: '1 Rep' },
    { pct: 95, label: 'Heavy Double', estReps: '2 Reps' },
    { pct: 90, label: 'Heavy Triple', estReps: '3 - 4 Reps' },
    { pct: 85, label: 'Strength Block', estReps: '5 - 6 Reps' },
    { pct: 80, label: 'Hypertrophy Top', estReps: '7 - 8 Reps' },
    { pct: 75, label: 'Hypertrophy Base', estReps: '9 - 10 Reps' },
    { pct: 70, label: 'Volume / Speed', estReps: '11 - 12 Reps' },
    { pct: 65, label: 'Endurance / Technique', estReps: '12 - 15 Reps' }
  ];

  return (
    <div className="min-h-screen bg-[#0f1419] text-white flex font-sans w-full max-w-full overflow-x-hidden">
      <Sidebar />
      
      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 pt-20 lg:pt-0 pb-24 lg:pb-12">
        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed top-20 right-6 z-50 bg-indigo-600 text-white px-5 py-3 rounded-2xl shadow-2xl border border-indigo-400/40 flex items-center gap-3 animate-bounce">
            <Sparkles className="w-5 h-5 text-amber-300" />
            <span className="text-xs font-black uppercase tracking-wider">{toastMessage}</span>
          </div>
        )}

        {/* Header */}
        <div className="border-b border-slate-800/60 px-4 sm:px-6 md:px-12 py-6 sm:py-8 md:py-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-purple-500/10 border border-purple-500/20 text-purple-400 text-[10px] font-black uppercase tracking-[0.25em] px-3 py-1 rounded-full">
                LAKAS Performance & PR Engine
              </span>
            </div>
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-black italic uppercase tracking-tighter leading-none">
              Personal <span className="text-slate-400">Records</span>
            </h1>
          </div>

          {/* Tab Navigation Controls */}
          <div className="flex flex-wrap items-center gap-2 bg-slate-900/80 p-1.5 rounded-2xl border border-slate-800/80 self-start md:self-auto">
            <button
              onClick={() => setActiveTab('records')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                activeTab === 'records'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <Award className="w-4 h-4" />
              PR Database ({records.length})
            </button>
            <button
              onClick={() => setActiveTab('calculator')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                activeTab === 'calculator'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <Calculator className="w-4 h-4" />
              1RM Estimator
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                activeTab === 'analytics'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Session Trends
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="px-4 sm:px-6 md:px-12 py-6 sm:py-8">

          {/* TAB 1: PR DATABASE & LOGGING */}
          {activeTab === 'records' && (
            <div className="space-y-6">
              {/* Quick Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900/40 border border-slate-800/60 p-5 rounded-2xl backdrop-blur-sm relative overflow-hidden">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-slate-500 text-[10px] font-black uppercase tracking-wider mb-1">Total PRs Recorded</p>
                      <h3 className="text-3xl font-black italic text-white">{records.length}</h3>
                    </div>
                    <div className="w-10 h-10 bg-purple-500/10 border border-purple-500/20 rounded-xl flex items-center justify-center text-purple-400">
                      <Award className="w-5 h-5" />
                    </div>
                  </div>
                  <p className="text-purple-400 text-[10px] font-bold mt-2 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Tracked across all athletes
                  </p>
                </div>

                <div className="bg-slate-900/40 border border-slate-800/60 p-5 rounded-2xl backdrop-blur-sm">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-slate-500 text-[10px] font-black uppercase tracking-wider mb-1">Top Heavy Lift</p>
                      <h3 className="text-3xl font-black italic text-white">
                        {Math.max(...records.map(r => r.weight), 0)} kg
                      </h3>
                    </div>
                    <div className="w-10 h-10 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-center text-amber-400">
                      <Flame className="w-5 h-5" />
                    </div>
                  </div>
                  <p className="text-slate-400 text-[10px] font-bold mt-2">All-Time Peak Load</p>
                </div>

                <div className="bg-slate-900/40 border border-slate-800/60 p-5 rounded-2xl backdrop-blur-sm">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-slate-500 text-[10px] font-black uppercase tracking-wider mb-1">Filtered Matches</p>
                      <h3 className="text-3xl font-black italic text-white">{filteredRecords.length}</h3>
                    </div>
                    <div className="w-10 h-10 bg-cyan-500/10 border border-cyan-500/20 rounded-xl flex items-center justify-center text-cyan-400">
                      <Filter className="w-5 h-5" />
                    </div>
                  </div>
                  <p className="text-cyan-400 text-[10px] font-bold mt-2">Current Selection</p>
                </div>

                <div className="bg-slate-900/40 border border-slate-800/60 p-5 rounded-2xl backdrop-blur-sm flex flex-col justify-between">
                  <div>
                    <p className="text-slate-500 text-[10px] font-black uppercase tracking-wider mb-1">Quick Action</p>
                    <p className="text-xs text-slate-300 font-medium">Log new athlete milestone</p>
                  </div>
                  <button
                    onClick={handleOpenLogModal}
                    className="mt-3 w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-wider py-2.5 px-4 rounded-xl shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all active:scale-95"
                  >
                    <Plus className="w-4 h-4" /> Log New Record
                  </button>
                </div>
              </div>

              {/* Filters & Search Toolbar */}
              <div className="bg-slate-900/60 border border-slate-800/80 p-4 rounded-2xl flex flex-col md:flex-row gap-4 items-center justify-between backdrop-blur-sm">
                {/* Search Bar */}
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search exercise, client, or notes..."
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 transition-colors"
                  />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery('')} className="absolute right-3 top-2.5 text-slate-500 hover:text-white">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Filter Dropdowns */}
                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                  {/* Client Select */}
                  <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300">
                    <User className="w-3.5 h-3.5 text-slate-500" />
                    <select
                      value={selectedClientFilter}
                      onChange={(e) => setSelectedClientFilter(e.target.value)}
                      className="bg-transparent text-xs text-white focus:outline-none cursor-pointer"
                    >
                      {clientOptions.map(c => (
                        <option key={c.id} value={c.id} className="bg-slate-900 text-white">{c.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Category Select */}
                  <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300">
                    <Dumbbell className="w-3.5 h-3.5 text-slate-500" />
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="bg-transparent text-xs text-white focus:outline-none cursor-pointer"
                    >
                      {categoriesList.map(cat => (
                        <option key={cat} value={cat} className="bg-slate-900 text-white">{cat}</option>
                      ))}
                    </select>
                  </div>

                  {/* CSV Export Button */}
                  <button
                    onClick={handleExportCSV}
                    title="Export Records to CSV"
                    className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl transition-colors border border-slate-700/50"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="hidden sm:inline">Export CSV</span>
                  </button>
                </div>
              </div>

              {/* Records List / Grid */}
              {records.length === 0 ? (
                <div className="bg-slate-900/30 border border-slate-800/50 rounded-3xl p-12 text-center space-y-3">
                  <Award className="w-12 h-12 text-slate-600 mx-auto" />
                  <h3 className="text-lg font-bold text-slate-300">No PR Records Logged Yet</h3>
                  <p className="text-slate-500 text-xs max-w-sm mx-auto">
                    Start building your performance database by manually logging benchmark lifts and athlete milestones.
                  </p>
                  <button
                    onClick={handleOpenLogModal}
                    className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-wider py-2.5 px-5 rounded-xl shadow-lg shadow-purple-600/30 transition-all active:scale-95 mt-2"
                  >
                    <Plus className="w-4 h-4" /> Log First PR Record
                  </button>
                </div>
              ) : filteredRecords.length === 0 ? (
                <div className="bg-slate-900/30 border border-slate-800/50 rounded-3xl p-12 text-center">
                  <Award className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                  <h3 className="text-lg font-bold text-slate-300">No records found</h3>
                  <p className="text-slate-500 text-xs mt-1">Try adjusting your filters or search query.</p>
                  <button
                    onClick={() => { setSearchQuery(''); setSelectedClientFilter('all'); setSelectedCategory('All Disciplines'); }}
                    className="mt-4 text-xs text-purple-400 hover:underline font-bold"
                  >
                    Reset all filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredRecords.map((rec) => {
                    const e1rm = Math.round(calculateEpley(rec.weight, rec.reps));

                    return (
                      <div 
                        key={rec.id} 
                        className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 backdrop-blur-sm hover:border-purple-500/50 transition-all flex flex-col justify-between group relative overflow-hidden"
                      >
                        {/* Top Badge */}
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div>
                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500 block mb-1">
                              {rec.clientName}
                            </span>
                            <h3 className="text-lg font-black italic uppercase text-white tracking-tight leading-snug">
                              {rec.exercise}
                            </h3>
                          </div>
                          {rec.isAllTimePR && (
                            <span className="bg-gradient-to-r from-amber-500/20 to-purple-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full flex items-center gap-1 shrink-0">
                              ⭐ ALL-TIME PR
                            </span>
                          )}
                        </div>

                        {/* Record Main Numbers */}
                        <div className="bg-slate-950/60 border border-slate-800/80 p-3 rounded-xl mb-4 flex items-center justify-between">
                          <div>
                            <p className="text-slate-500 text-[9px] font-bold uppercase tracking-wider">Lift Load & Reps</p>
                            <div className="flex items-baseline gap-1.5 mt-0.5">
                              <span className="text-2xl font-black italic text-white">{rec.weight}</span>
                              <span className="text-xs text-purple-400 font-black italic">{rec.unit || 'kg'}</span>
                              <span className="text-slate-400 text-sm font-black">× {rec.reps} {rec.reps === 1 ? 'rep' : 'reps'}</span>
                            </div>
                          </div>

                          <div className="text-right border-l border-slate-800 pl-3">
                            <p className="text-slate-500 text-[9px] font-bold uppercase tracking-wider">Est. 1RM</p>
                            <p className="text-lg font-black italic text-emerald-400">~{e1rm} {rec.unit || 'kg'}</p>
                          </div>
                        </div>

                        {/* Category & Date */}
                        <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold mb-3">
                          <span className="bg-slate-800/60 px-2.5 py-1 rounded-md text-slate-300 border border-slate-700/40">
                            {rec.category || 'General'}
                          </span>
                          <span className="flex items-center gap-1 text-slate-500">
                            <Calendar className="w-3 h-3" /> {rec.date}
                          </span>
                        </div>

                        {/* Notes preview */}
                        {rec.notes && (
                          <p className="text-slate-400 text-xs italic mb-4 line-clamp-2 bg-slate-950/30 p-2 rounded-lg border border-slate-800/40">
                            "{rec.notes}"
                          </p>
                        )}

                        {/* Footer Action Buttons */}
                        <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 mt-auto">
                          <div className="flex items-center gap-2">
                            {/* Send to 1RM Calc */}
                            <button
                              onClick={() => handleSendToCalc(rec)}
                              title="Calculate 1RM % Matrix"
                              className="p-1.5 bg-slate-800/80 hover:bg-purple-600 text-slate-300 hover:text-white rounded-lg transition-colors border border-slate-700/50 flex items-center gap-1 text-[10px] font-bold"
                            >
                              <Calculator className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">1RM</span>
                            </button>

                            {/* View Video Proof */}
                            {rec.videoUrl && (
                              <button
                                onClick={() => setViewingVideo(rec.videoUrl)}
                                title="Watch Video Proof"
                                className="p-1.5 bg-slate-800/80 hover:bg-indigo-600 text-indigo-400 hover:text-white rounded-lg transition-colors border border-slate-700/50 flex items-center gap-1 text-[10px] font-bold"
                              >
                                <Video className="w-3.5 h-3.5" />
                                <span>Proof</span>
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {/* Edit */}
                            <button
                              onClick={() => handleEditRecord(rec)}
                              title="Edit Record"
                              className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded-lg transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete */}
                            <button
                              onClick={() => promptDeleteRecord(rec)}
                              title="Delete Record"
                              className="p-1.5 hover:bg-rose-500/20 text-slate-500 hover:text-rose-400 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CALCULATORS & RELATIVE STRENGTH COEFFICIENTS */}
          {activeTab === 'calculator' && (
            <div className="space-y-8">
              <div className="bg-slate-900/40 border border-slate-800/80 p-6 sm:p-8 rounded-3xl backdrop-blur-sm">
                <div className="max-w-4xl mx-auto">
                  
                  {/* Calculator Sub-Tabs */}
                  <div className="flex justify-center gap-3 mb-8">
                    <button
                      onClick={() => setCalcSubTab('1rm')}
                      className={`px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
                        calcSubTab === '1rm'
                          ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                          : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      🏋️‍♂️ 1-Rep Max & Matrix
                    </button>
                    <button
                      onClick={() => setCalcSubTab('coefficients')}
                      className={`px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
                        calcSubTab === 'coefficients'
                          ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                          : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      🏆 Powerlifting & Olympic Scores (DOTS, Wilks, IPF GL)
                    </button>
                  </div>

                  {/* SUB-TAB 1: 1RM ESTIMATOR */}
                  {calcSubTab === '1rm' && (
                    <div>
                      <div className="text-center mb-8">
                        <span className="bg-purple-500/10 border border-purple-500/20 text-purple-400 text-[10px] font-black uppercase tracking-[0.2em] px-3 py-1 rounded-full inline-block mb-3">
                          Strength & Conditioning Estimator
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black italic uppercase tracking-tight">1-Rep Max Calculator</h2>
                        <p className="text-slate-400 text-xs mt-2 max-w-lg mx-auto">
                          Estimate your working max load and training percentages based on submaximal reps using standard Epley and Brzycki sports science formulas.
                        </p>
                      </div>

                      {/* Calculator Input Controls */}
                      <div className="bg-slate-950/80 border border-slate-800 p-6 rounded-2xl grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
                        {/* Weight */}
                        <div>
                          <label className="block text-slate-400 text-[10px] font-black uppercase tracking-wider mb-2">
                            Lifted Weight
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min="1"
                              max="1000"
                              value={calcWeight}
                              onChange={(e) => setCalcWeight(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-lg font-black italic text-white focus:outline-none focus:border-purple-500 transition-colors"
                            />
                            <div className="absolute right-2 top-2 flex items-center bg-slate-800 rounded-lg p-0.5">
                              <button
                                type="button"
                                onClick={() => setCalcUnit('kg')}
                                className={`px-2 py-1 text-[10px] font-black rounded-md ${calcUnit === 'kg' ? 'bg-purple-600 text-white' : 'text-slate-400'}`}
                              >
                                KG
                              </button>
                              <button
                                type="button"
                                onClick={() => setCalcUnit('lbs')}
                                className={`px-2 py-1 text-[10px] font-black rounded-md ${calcUnit === 'lbs' ? 'bg-purple-600 text-white' : 'text-slate-400'}`}
                              >
                                LBS
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Reps */}
                        <div>
                          <label className="block text-slate-400 text-[10px] font-black uppercase tracking-wider mb-2">
                            Reps Completed ({calcReps})
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="30"
                            value={calcReps}
                            onChange={(e) => setCalcReps(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-lg font-black italic text-white focus:outline-none focus:border-purple-500 transition-colors"
                          />
                        </div>

                        {/* Estimated 1RM Result */}
                        <div className="bg-gradient-to-br from-purple-900/40 to-indigo-900/40 border border-purple-500/30 rounded-xl p-4 flex flex-col justify-center text-center">
                          <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider">Calculated 1RM</p>
                          <h3 className="text-4xl font-black italic text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-amber-300">
                            {avg1RM} <span className="text-lg font-normal text-slate-300">{calcUnit}</span>
                          </h3>
                          <p className="text-slate-400 text-[9px] mt-1">Epley: {epleyVal} | Brzycki: {brzyckiVal}</p>
                        </div>
                      </div>

                      {/* Percentage Intensity Matrix Grid */}
                      <div>
                        <h3 className="text-xl font-black italic uppercase tracking-tight mb-4 flex items-center gap-2">
                          <BarChart3 className="w-5 h-5 text-purple-400" /> Training Intensity Matrix
                        </h3>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {percentages.map((p) => {
                            const targetWeight = Math.round((avg1RM * p.pct) / 100);

                            return (
                              <div 
                                key={p.pct}
                                className={`p-4 rounded-xl border transition-all ${
                                  p.pct === 100 
                                    ? 'bg-purple-900/30 border-purple-500/50 text-white' 
                                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                                }`}
                              >
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-xs font-black italic text-purple-400">{p.pct}%</span>
                                  <span className="text-[9px] text-slate-500 font-bold">{p.estReps}</span>
                                </div>
                                <h4 className="text-2xl font-black italic text-white leading-tight">
                                  {targetWeight} <span className="text-xs font-normal text-slate-400">{calcUnit}</span>
                                </h4>
                                <p className="text-slate-400 text-[9px] uppercase font-bold mt-1 tracking-wider">{p.label}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SUB-TAB 2: POWERLIFTING & OLYMPIC LIFTING COEFFICIENT CALCULATOR */}
                  {calcSubTab === 'coefficients' && (
                    <div className="space-y-6 animate-in fade-in duration-200">
                      <div className="text-center mb-6">
                        <span className="bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-black uppercase tracking-[0.2em] px-3 py-1 rounded-full inline-block mb-2">
                          Relative Strength Coefficients
                        </span>
                        <h2 className="text-3xl font-black italic uppercase tracking-tight">DOTS, Wilks, IPF GL & Sinclair</h2>
                        <p className="text-slate-400 text-xs mt-1 max-w-lg mx-auto">
                          Normalized strength scoring across bodyweight classes and genders for competitive powerlifting and Olympic weightlifting.
                        </p>
                      </div>

                      {/* Inputs Grid */}
                      <div className="bg-slate-950/80 border border-slate-800 p-6 rounded-2xl grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <h4 className="text-xs font-black uppercase text-purple-400 mb-4 tracking-wider flex items-center gap-2">
                            <User className="w-4 h-4" /> Athlete Profile
                          </h4>
                          <div className="space-y-4">
                            <div>
                              <label className="block text-slate-400 text-[10px] font-black uppercase mb-1">Body Weight (kg)</label>
                              <input 
                                type="number" 
                                value={coeffBodyWeight}
                                onChange={(e) => setCoeffBodyWeight(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-purple-500"
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 text-[10px] font-black uppercase mb-1">Gender Division</label>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setCoeffGender('male')}
                                  className={`flex-1 py-2 rounded-xl text-xs font-black uppercase transition-all ${
                                    coeffGender === 'male' ? 'bg-purple-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'
                                  }`}
                                >
                                  Male
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCoeffGender('female')}
                                  className={`flex-1 py-2 rounded-xl text-xs font-black uppercase transition-all ${
                                    coeffGender === 'female' ? 'bg-purple-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'
                                  }`}
                                >
                                  Female
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div>
                          <h4 className="text-xs font-black uppercase text-purple-400 mb-4 tracking-wider flex items-center gap-2">
                            <Dumbbell className="w-4 h-4" /> Powerlifting Lifts (kg)
                          </h4>
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="block text-slate-400 text-[9px] font-black uppercase mb-1">Squat</label>
                              <input 
                                type="number" 
                                value={coeffSquat}
                                onChange={(e) => setCoeffSquat(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-bold text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 text-[9px] font-black uppercase mb-1">Bench</label>
                              <input 
                                type="number" 
                                value={coeffBench}
                                onChange={(e) => setCoeffBench(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-bold text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 text-[9px] font-black uppercase mb-1">Deadlift</label>
                              <input 
                                type="number" 
                                value={coeffDeadlift}
                                onChange={(e) => setCoeffDeadlift(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-bold text-white"
                              />
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                            <span className="text-xs text-slate-400 font-bold">Powerlifting Total:</span>
                            <span className="text-lg font-black italic text-amber-300">{totalPowerlifting} kg</span>
                          </div>
                        </div>
                      </div>

                      {/* Calculated Score Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* DOTS */}
                        <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 p-5 rounded-2xl text-center">
                          <p className="text-purple-400 text-[10px] font-black uppercase tracking-widest">DOTS Score</p>
                          <h3 className="text-3xl font-black italic text-white my-2">{dotsScore}</h3>
                          <p className="text-[10px] text-slate-400">Current IPF Standard Coeff</p>
                        </div>

                        {/* Wilks */}
                        <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 p-5 rounded-2xl text-center">
                          <p className="text-indigo-400 text-[10px] font-black uppercase tracking-widest">Wilks Score</p>
                          <h3 className="text-3xl font-black italic text-white my-2">{wilksScore}</h3>
                          <p className="text-[10px] text-slate-400">Classic Powerlifting Score</p>
                        </div>

                        {/* IPF GL */}
                        <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 p-5 rounded-2xl text-center">
                          <p className="text-emerald-400 text-[10px] font-black uppercase tracking-widest">IPF GL Points</p>
                          <h3 className="text-3xl font-black italic text-white my-2">{ipfGlScore}</h3>
                          <p className="text-[10px] text-slate-400">Official IPF Goodlift Points</p>
                        </div>

                        {/* Sinclair */}
                        <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 p-5 rounded-2xl text-center">
                          <p className="text-amber-400 text-[10px] font-black uppercase tracking-widest">Sinclair Score</p>
                          <h3 className="text-3xl font-black italic text-white my-2">{sinclairScore}</h3>
                          <p className="text-[10px] text-slate-400">Olympic Weightlifting (Snatch + C&J)</p>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PERFORMANCE TRENDS, ANALYTICS & PR PROGRESSION CHARTS */}
          {activeTab === 'analytics' && (
            <div className="space-y-8">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-900/30 border border-slate-800/50 p-6 rounded-2xl backdrop-blur-sm">
                  <p className="text-slate-500 text-[9px] font-black uppercase tracking-wider mb-2">Total PR Entries</p>
                  <h3 className="text-4xl font-black italic text-white">{records.length}</h3>
                  <p className="text-purple-400 text-[10px] font-bold mt-2">Logged Benchmarks</p>
                </div>
                <div className="bg-slate-900/30 border border-slate-800/50 p-6 rounded-2xl backdrop-blur-sm">
                  <p className="text-slate-500 text-[9px] font-black uppercase tracking-wider mb-2">Total Lift Volume</p>
                  <h3 className="text-4xl font-black italic text-white">
                    {records.length > 0 ? (records.reduce((acc, r) => acc + (parseFloat(r.weight) || 0) * (parseFloat(r.reps) || 1), 0)).toLocaleString() : '0'} kg
                  </h3>
                  <p className="text-emerald-400 text-[10px] font-bold mt-2">Cumulative Volume</p>
                </div>
                <div className="bg-slate-900/30 border border-slate-800/50 p-6 rounded-2xl backdrop-blur-sm">
                  <p className="text-slate-500 text-[9px] font-black uppercase tracking-wider mb-2">Average Lift Load</p>
                  <h3 className="text-4xl font-black italic text-white">
                    {records.length > 0 ? Math.round(records.reduce((acc, r) => acc + (parseFloat(r.weight) || 0), 0) / records.length) : '0'} kg
                  </h3>
                  <p className="text-cyan-400 text-[10px] font-bold mt-2">Per Milestone</p>
                </div>
                <div className="bg-slate-900/30 border border-slate-800/50 p-6 rounded-2xl backdrop-blur-sm">
                  <p className="text-slate-500 text-[9px] font-black uppercase tracking-wider mb-2">Active PR Days</p>
                  <h3 className="text-4xl font-black italic text-white">
                    {new Set(records.map(r => r.date).filter(Boolean)).size}
                  </h3>
                  <p className="text-orange-400 text-[10px] font-bold mt-2">Unique Training Days 🔥</p>
                </div>
              </div>

              {/* PR PROGRESSION CHART */}
              <div className="bg-slate-900/40 border border-slate-800/80 rounded-3xl p-6 sm:p-8 backdrop-blur-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                  <div>
                    <span className="bg-purple-500/10 border border-purple-500/20 text-purple-400 text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full inline-block mb-1">
                      Visual 1RM Progression
                    </span>
                    <h2 className="text-2xl font-black italic uppercase tracking-tighter">Lift Progress Tracker</h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Select Lift */}
                    <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-xl">
                      <Dumbbell className="w-4 h-4 text-purple-400" />
                      <select
                        value={progressionExercise}
                        onChange={(e) => setProgressionExercise(e.target.value)}
                        className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                      >
                        <option value="Back Squat" className="bg-slate-900">Back Squat</option>
                        <option value="Bench Press" className="bg-slate-900">Bench Press</option>
                        <option value="Deadlift" className="bg-slate-900">Deadlift</option>
                        <option value="Clean & Jerk" className="bg-slate-900">Clean & Jerk</option>
                        <option value="Snatch" className="bg-slate-900">Snatch</option>
                        <option value="Overhead Press" className="bg-slate-900">Overhead Press</option>
                      </select>
                    </div>

                    {/* Select Athlete */}
                    <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-xl">
                      <User className="w-4 h-4 text-indigo-400" />
                      <select
                        value={progressionAthlete}
                        onChange={(e) => setProgressionAthlete(e.target.value)}
                        className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                      >
                        {clientOptions.map(opt => (
                          <option key={opt.id} value={opt.id} className="bg-slate-900">{opt.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {progressionData.length === 0 ? (
                  <div className="text-center py-12 border border-dashed border-slate-800 rounded-2xl">
                    <TrendingUp className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                    <p className="text-slate-400 text-xs font-bold">No historical data points for {progressionExercise}</p>
                    <p className="text-slate-500 text-[10px] mt-1">Log a PR record or finish a live session with {progressionExercise} to see progression charts.</p>
                  </div>
                ) : (
                  <div>
                    <ResponsiveContainer width="100%" height={320}>
                      <LineChart data={progressionData} margin={{ top: 10, right: 30, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 11 }} />
                        <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                          formatter={(value, name) => [
                            `${value} kg`, 
                            name === 'weight' ? 'Lifted Weight' : 'Est. 1RM'
                          ]}
                        />
                        <Line type="monotone" dataKey="weight" stroke="#a855f7" strokeWidth={3} name="weight" dot={{ fill: '#a855f7', r: 6 }} />
                        <Line type="monotone" dataKey="e1rm" stroke="#10b981" strokeWidth={2} strokeDasharray="5 5" name="e1rm" dot={{ fill: '#10b981', r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>

                    <div className="flex gap-6 mt-4 justify-center">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-purple-500"></div>
                        <span className="text-slate-400 text-xs font-bold">Lifted Weight (kg)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                        <span className="text-slate-400 text-xs font-bold">Estimated 1RM (kg)</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Performance Trends Chart */}
              <div className="bg-slate-900/30 border border-slate-800/50 rounded-3xl p-8 backdrop-blur-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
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
                            ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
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
                    <Line type="monotone" dataKey="intensity" stroke="#a855f7" strokeWidth={3} dot={{ fill: '#a855f7', r: 5 }} />
                    <Line type="monotone" dataKey="recovery" stroke="#06b6d4" strokeWidth={3} dot={{ fill: '#06b6d4', r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>

                <div className="flex gap-8 mt-6 justify-center">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-purple-500"></div>
                    <span className="text-slate-400 text-sm font-bold">Intensity Index</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-cyan-500"></div>
                    <span className="text-slate-400 text-sm font-bold">Recovery Score</span>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* DELETE CONFIRMATION MODAL */}
      {deletingRecord && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl relative animate-in fade-in zoom-in duration-200 text-center">
            <button
              onClick={() => setDeletingRecord(null)}
              className="absolute right-6 top-6 text-slate-500 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-7 h-7" />
            </div>

            <h3 className="text-xl font-black italic uppercase tracking-tight text-white mb-2">
              Delete Personal Record?
            </h3>
            <p className="text-slate-400 text-xs mb-6">
              Are you sure you want to delete <span className="text-white font-bold">{deletingRecord.exercise}</span> ({deletingRecord.weight}{deletingRecord.unit || 'kg'} × {deletingRecord.reps}) for <span className="text-purple-400 font-bold">{deletingRecord.clientName}</span>?
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setDeletingRecord(null)}
                className="w-1/2 py-2.5 rounded-xl border border-slate-700/80 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteRecord}
                className="w-1/2 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-rose-600/30 transition-all active:scale-95"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOG / EDIT RECORD MODAL */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <button
              onClick={() => setIsLogModalOpen(false)}
              className="absolute right-6 top-6 text-slate-500 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-2xl font-black italic uppercase tracking-tight text-white mb-1">
              {editingRecord ? 'Edit Personal Record' : 'Log New Personal Record'}
            </h2>
            <p className="text-slate-400 text-xs mb-6">
              Record a benchmark performance for yourself or an athlete.
            </p>

            <form onSubmit={handleSaveRecord} className="space-y-4">
              {/* Client Selection */}
              <div>
                <label className="block text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                  Athlete / Client
                </label>
                <select
                  value={formData.clientId}
                  onChange={(e) => {
                    const c = clientOptions.find(opt => opt.id === e.target.value);
                    setFormData(prev => ({
                      ...prev,
                      clientId: e.target.value,
                      clientName: c ? c.name : prev.clientName
                    }));
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                >
                  {clientOptions.filter(c => c.id !== 'all').map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Exercise Name & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                    Exercise Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.exercise}
                    onChange={(e) => setFormData(prev => ({ ...prev, exercise: e.target.value }))}
                    placeholder="e.g. Back Squat"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                  >
                    {categoriesList.filter(c => c !== 'All Disciplines').map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Weight & Reps */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                    Weight Lifted
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step="0.5"
                      required
                      value={formData.weight}
                      onChange={(e) => setFormData(prev => ({ ...prev, weight: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500 font-bold"
                    />
                    <select
                      value={formData.unit}
                      onChange={(e) => setFormData(prev => ({ ...prev, unit: e.target.value }))}
                      className="bg-slate-950 border border-slate-800 rounded-xl px-2 text-xs text-white focus:outline-none"
                    >
                      <option value="kg">kg</option>
                      <option value="lbs">lbs</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                    Reps
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.reps}
                    onChange={(e) => setFormData(prev => ({ ...prev, reps: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500 font-bold"
                  />
                </div>
              </div>

              {/* Date */}
              <div>
                <label className="block text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                  Date Achieved
                </label>
                <input
                  type="date"
                  required
                  value={formData.date}
                  onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                  Notes / Context (Optional)
                </label>
                <textarea
                  rows="2"
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Form cues, belt/sleeves used, competition context..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                ></textarea>
              </div>

              {/* Video URL */}
              <div>
                <label className="block text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                  Proof Video URL (YouTube, Instagram, Drive)
                </label>
                <input
                  type="url"
                  value={formData.videoUrl}
                  onChange={(e) => setFormData(prev => ({ ...prev, videoUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black uppercase tracking-wider px-6 py-2.5 rounded-xl shadow-lg shadow-purple-600/30 transition-all active:scale-95"
                >
                  {editingRecord ? 'Update Record' : 'Save PR Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EMBEDDED VIDEO PROOF LIGHTBOX MODAL */}
      {viewingVideo && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl p-6 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-black italic uppercase text-white flex items-center gap-2">
                <Video className="w-5 h-5 text-indigo-400" /> Embedded Video Proof
              </h3>
              <button 
                onClick={() => setViewingVideo(null)}
                className="text-slate-500 hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="aspect-video w-full bg-black rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center">
              {viewingVideo.includes('youtube.com') || viewingVideo.includes('youtu.be') ? (
                <iframe 
                  src={getEmbedUrl(viewingVideo)} 
                  title="PR Video Proof"
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : viewingVideo.endsWith('.mp4') || viewingVideo.endsWith('.webm') ? (
                <video src={viewingVideo} controls autoPlay className="w-full h-full object-contain" />
              ) : (
                <div className="text-center p-6">
                  <Video className="w-12 h-12 text-indigo-400 mx-auto mb-3" />
                  <p className="text-sm font-bold text-white mb-2">External Proof Video Link</p>
                  <p className="text-xs text-slate-400 mb-4 truncate max-w-md mx-auto">{viewingVideo}</p>
                  <a 
                    href={viewingVideo} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-lg transition-all"
                  >
                    Open Video Proof in New Window
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Records;

