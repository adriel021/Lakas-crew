import React, { useState, useEffect } from 'react';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';
import { 
  Trophy, 
  Award, 
  Calendar, 
  Dumbbell, 
  Video, 
  Sparkles, 
  ChevronRight, 
  Flame, 
  Download, 
  CheckCircle2, 
  Clock, 
  User, 
  ArrowUpRight, 
  Share2, 
  Star,
  Activity,
  Play,
  X
} from 'lucide-react';

// Sample Client Profiles
const CLIENT_PROFILES = [
  {
    id: 'client-1',
    name: 'Marcus Vance',
    category: 'Powerlifting (83kg)',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
    joinedDate: 'Jan 2025',
    streak: 14,
    unit: 'kg'
  },
  {
    id: 'client-2',
    name: 'Sarah Jenkins',
    category: 'Olympic Weightlifting (64kg)',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&q=80&w=200',
    joinedDate: 'Mar 2025',
    streak: 21,
    unit: 'kg'
  },
  {
    id: 'client-3',
    name: 'Elena Rostova',
    category: 'Powerlifting (63kg)',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=200',
    joinedDate: 'Feb 2025',
    streak: 9,
    unit: 'kg'
  },
  {
    id: 'client-4',
    name: 'David Chen',
    category: 'Strength & Conditioning',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
    joinedDate: 'Apr 2025',
    streak: 7,
    unit: 'kg'
  }
];

// Sample Workout History
const WORKOUT_HISTORY = {
  'client-1': [
    { id: 'w1', title: 'Heavy Lower Body & Deadlift Lockouts', date: '2026-07-28', duration: '68 min', volume: '18,450 kg', exercises: 5, status: 'Completed' },
    { id: 'w2', title: 'Bench Press Volume & Triceps', date: '2026-07-25', duration: '55 min', volume: '14,200 kg', exercises: 6, status: 'Completed' },
    { id: 'w3', title: 'Squat Intensity Block (RPE 9)', date: '2026-07-22', duration: '72 min', volume: '19,800 kg', exercises: 4, status: 'Completed' }
  ],
  'client-2': [
    { id: 'w4', title: 'Snatch Technique & Overhead Stability', date: '2026-07-26', duration: '60 min', volume: '8,900 kg', exercises: 6, status: 'Completed' },
    { id: 'w5', title: 'Clean & Jerk Heavy Singles', date: '2026-07-20', duration: '75 min', volume: '11,200 kg', exercises: 5, status: 'Completed' }
  ],
  'client-3': [
    { id: 'w6', title: 'Bench Press Peak & Pause Reps', date: '2026-07-25', duration: '50 min', volume: '9,800 kg', exercises: 5, status: 'Completed' }
  ],
  'client-4': [
    { id: 'w7', title: 'Overhead Strict Press & Accessories', date: '2026-07-18', duration: '45 min', volume: '10,500 kg', exercises: 6, status: 'Completed' }
  ]
};

// Sample Schedule
const UPCOMING_SCHEDULE = [
  { day: 'Tomorrow', title: 'Comp Bench Press & Upper Power', time: '08:00 AM', status: 'Scheduled' },
  { day: 'Friday', title: 'Heavy Squats & Leg Hypertrophy', time: '07:30 AM', status: 'Scheduled' },
  { day: 'Sunday', title: 'Deadlift Technique & Delts', time: '09:00 AM', status: 'Scheduled' }
];

export default function ClientPortal() {
  const [selectedClientId, setSelectedClientId] = useState('client-1');
  const [records, setRecords] = useState([]);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'prs' | 'history' | 'schedule'
  const [selectedCertPR, setSelectedCertPR] = useState(null);
  const [videoModalUrl, setVideoModalUrl] = useState(null);

  // Load records from LocalStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('lakas_records');
      if (saved) {
        setRecords(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load records:', e);
    }
  }, []);

  const activeClient = CLIENT_PROFILES.find(c => c.id === selectedClientId) || CLIENT_PROFILES[0];
  
  // Filter PR records for active client
  const clientPRs = records.filter(r => r.clientId === selectedClientId || r.clientName.toLowerCase().includes(activeClient.name.toLowerCase()));
  const clientWorkouts = WORKOUT_HISTORY[selectedClientId] || [];

  // Parse embeddable video URL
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

  return (
    <div className="min-h-screen bg-[#0f1419] text-white flex font-sans w-full max-w-full overflow-x-hidden">
      <Sidebar />

      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 pt-20 lg:pt-0 pb-24 lg:pb-12">
        {/* Header Bar */}
        <div className="border-b border-slate-800/60 px-4 sm:px-6 md:px-12 py-6 sm:py-8 bg-slate-950/40 backdrop-blur-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-[0.25em] px-3 py-1 rounded-full flex items-center gap-1.5">
                  <User className="w-3 h-3" /> Athlete Self-Service Portal
                </span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">
                Client <span className="text-slate-400">Hub</span>
              </h1>
            </div>

            {/* Client Profile Switcher */}
            <div className="bg-slate-900/90 border border-slate-800 p-2 rounded-2xl flex items-center gap-3">
              <span className="text-[10px] text-slate-500 font-black uppercase tracking-wider px-2">Viewing As:</span>
              <div className="flex items-center gap-2">
                <img 
                  src={activeClient.avatar} 
                  alt={activeClient.name} 
                  className="w-9 h-9 rounded-xl object-cover border border-purple-500/40"
                />
                <select
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="bg-slate-950 border border-slate-800 text-xs font-black text-white px-3 py-1.5 rounded-xl focus:outline-none focus:border-purple-500 cursor-pointer"
                >
                  {CLIENT_PROFILES.map(c => (
                    <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                      {c.name} ({c.category})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 mt-6 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: 'overview', label: 'Overview', icon: <Activity className="w-4 h-4" /> },
              { id: 'prs', label: `Personal Bests (${clientPRs.length})`, icon: <Trophy className="w-4 h-4" /> },
              { id: 'history', label: `Workout History (${clientWorkouts.length})`, icon: <Clock className="w-4 h-4" /> },
              { id: 'schedule', label: 'Upcoming Schedule', icon: <Calendar className="w-4 h-4" /> }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                    : 'bg-slate-900/80 text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="px-4 sm:px-6 md:px-12 py-8">

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* Athlete Banner */}
              <div className="bg-gradient-to-r from-slate-900 via-purple-950/40 to-slate-900 border border-slate-800 p-6 sm:p-8 rounded-3xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-5 z-10">
                  <div className="relative">
                    <img 
                      src={activeClient.avatar} 
                      alt={activeClient.name}
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-purple-500 shadow-xl"
                    />
                    <span className="absolute -bottom-2 -right-2 bg-amber-500 text-black text-[10px] font-black px-2 py-0.5 rounded-full shadow-lg flex items-center gap-1">
                      <Flame className="w-3 h-3 fill-black" /> {activeClient.streak} Day Streak
                    </span>
                  </div>
                  <div>
                    <span className="bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full">
                      {activeClient.category}
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-black italic uppercase tracking-tight text-white mt-2">
                      {activeClient.name}
                    </h2>
                    <p className="text-slate-400 text-xs mt-1">
                      Training with Coach Alex since <span className="text-slate-200 font-bold">{activeClient.joinedDate}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 z-10 w-full md:w-auto">
                  <div className="bg-slate-950/80 border border-slate-800/80 p-4 rounded-2xl text-center flex-1 md:flex-none min-w-[110px]">
                    <p className="text-slate-500 text-[9px] font-black uppercase tracking-wider">All-Time PRs</p>
                    <p className="text-2xl font-black italic text-amber-400 mt-1">{clientPRs.length}</p>
                  </div>
                  <div className="bg-slate-950/80 border border-slate-800/80 p-4 rounded-2xl text-center flex-1 md:flex-none min-w-[110px]">
                    <p className="text-slate-500 text-[9px] font-black uppercase tracking-wider">Completed</p>
                    <p className="text-2xl font-black italic text-emerald-400 mt-1">{clientWorkouts.length} Sessions</p>
                  </div>
                </div>
              </div>

              {/* Top Milestones & Recent Activity Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* PR Badges Showcase */}
                <div className="lg:col-span-2 bg-slate-900/40 border border-slate-800/80 p-6 sm:p-8 rounded-3xl backdrop-blur-sm">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="text-xl font-black italic uppercase tracking-tight flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-amber-400" /> Trophy Room & Peak Lifts
                      </h3>
                      <p className="text-slate-400 text-xs mt-0.5">Your official verified personal records</p>
                    </div>
                    <button 
                      onClick={() => setActiveTab('prs')}
                      className="text-xs font-bold text-purple-400 hover:underline flex items-center gap-1"
                    >
                      View All <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {clientPRs.length === 0 ? (
                    <div className="text-center py-10 border border-dashed border-slate-800 rounded-2xl">
                      <Award className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                      <p className="text-slate-400 text-xs font-bold">No personal records logged yet for {activeClient.name}</p>
                      <p className="text-slate-500 text-[10px] mt-1">PRs logged during live sessions will automatically appear here!</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {clientPRs.slice(0, 4).map(pr => (
                        <div key={pr.id} className="bg-slate-950/80 border border-slate-800 p-4 rounded-2xl relative group hover:border-purple-500/50 transition-all">
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-[10px] font-black uppercase text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded">
                              {pr.category || 'Lift'}
                            </span>
                            <span className="text-[10px] text-slate-500 font-bold">{pr.date}</span>
                          </div>
                          <h4 className="text-base font-black italic text-white uppercase">{pr.exercise}</h4>
                          <div className="flex items-baseline gap-2 mt-2">
                            <span className="text-2xl font-black italic text-amber-300">{pr.weight}{pr.unit || 'kg'}</span>
                            <span className="text-xs text-slate-400 font-bold">× {pr.reps} {pr.reps === 1 ? 'rep' : 'reps'}</span>
                          </div>

                          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                            <button
                              onClick={() => setSelectedCertPR(pr)}
                              className="text-[10px] font-bold text-slate-300 hover:text-purple-400 flex items-center gap-1"
                            >
                              <Share2 className="w-3 h-3" /> PR Certificate
                            </button>
                            {pr.videoUrl && (
                              <button
                                onClick={() => setVideoModalUrl(pr.videoUrl)}
                                className="text-[10px] font-bold text-indigo-400 hover:text-white flex items-center gap-1"
                              >
                                <Play className="w-3 h-3" /> Proof Video
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Upcoming Schedule Card */}
                <div className="bg-slate-900/40 border border-slate-800/80 p-6 sm:p-8 rounded-3xl backdrop-blur-sm">
                  <h3 className="text-xl font-black italic uppercase tracking-tight flex items-center gap-2 mb-1">
                    <Calendar className="w-5 h-5 text-indigo-400" /> Upcoming Workouts
                  </h3>
                  <p className="text-slate-400 text-xs mb-6">Assigned by Coach Alex</p>

                  <div className="space-y-3">
                    {UPCOMING_SCHEDULE.map((sch, i) => (
                      <div key={i} className="bg-slate-950/80 border border-slate-800/80 p-4 rounded-2xl flex items-center justify-between">
                        <div>
                          <span className="text-[10px] font-black uppercase text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">
                            {sch.day} • {sch.time}
                          </span>
                          <h5 className="text-xs font-bold text-white mt-1.5">{sch.title}</h5>
                        </div>
                        <CheckCircle2 className="w-5 h-5 text-slate-600 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PRs TAB */}
          {activeTab === 'prs' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-black italic uppercase tracking-tight">Personal Best Hall of Fame</h2>
                  <p className="text-slate-400 text-xs mt-1">Tracked milestones for {activeClient.name}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {clientPRs.map(pr => (
                  <div key={pr.id} className="bg-slate-900/40 border border-slate-800 p-5 rounded-2xl hover:border-purple-500/50 transition-all flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] font-black text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full uppercase">
                          ⭐ ALL-TIME PR
                        </span>
                        <span className="text-[10px] text-slate-500">{pr.date}</span>
                      </div>
                      <h3 className="text-lg font-black italic uppercase text-white">{pr.exercise}</h3>
                      <div className="flex items-baseline gap-2 mt-2">
                        <span className="text-3xl font-black italic text-white">{pr.weight}{pr.unit || 'kg'}</span>
                        <span className="text-sm font-bold text-slate-400">× {pr.reps} reps</span>
                      </div>
                      {pr.notes && (
                        <p className="text-xs text-slate-400 italic mt-3 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                          "{pr.notes}"
                        </p>
                      )}
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between">
                      <button
                        onClick={() => setSelectedCertPR(pr)}
                        className="bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5"
                      >
                        <Share2 className="w-3.5 h-3.5" /> Certificate
                      </button>
                      {pr.videoUrl && (
                        <button
                          onClick={() => setVideoModalUrl(pr.videoUrl)}
                          className="bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5"
                        >
                          <Video className="w-3.5 h-3.5" /> Watch Proof
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HISTORY TAB */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              <h2 className="text-2xl font-black italic uppercase tracking-tight mb-2">Completed Session Logs</h2>
              <div className="space-y-3">
                {clientWorkouts.map(w => (
                  <div key={w.id} className="bg-slate-900/40 border border-slate-800 p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-black px-2 py-0.5 rounded uppercase">
                          {w.status}
                        </span>
                        <span className="text-xs text-slate-400 font-bold">{w.date}</span>
                      </div>
                      <h4 className="text-base font-black italic text-white uppercase">{w.title}</h4>
                      <p className="text-xs text-slate-400 mt-1">
                        {w.exercises} Exercises Completed • Total Volume: <span className="text-purple-400 font-bold">{w.volume}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="bg-slate-950/80 border border-slate-800 px-3 py-2 rounded-xl text-center">
                        <span className="text-[9px] text-slate-500 font-black uppercase block">Duration</span>
                        <span className="text-xs font-bold text-white">{w.duration}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SCHEDULE TAB */}
          {activeTab === 'schedule' && (
            <div className="space-y-4">
              <h2 className="text-2xl font-black italic uppercase tracking-tight mb-2">Upcoming Training Calendar</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {UPCOMING_SCHEDULE.map((sch, idx) => (
                  <div key={idx} className="bg-slate-900/40 border border-slate-800 p-5 rounded-2xl">
                    <span className="text-[10px] font-black text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-full uppercase">
                      {sch.day}
                    </span>
                    <h3 className="text-base font-black italic text-white uppercase mt-3">{sch.title}</h3>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-500" /> {sch.time}
                    </p>
                    <button className="mt-4 w-full bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-2 rounded-xl transition-all">
                      View Session Plan
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </main>

      {/* PR CERTIFICATE MODAL */}
      {selectedCertPR && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-br from-slate-950 via-purple-950/60 to-slate-950 border-2 border-amber-500/50 rounded-3xl w-full max-w-lg p-8 shadow-2xl relative text-center">
            <button 
              onClick={() => setSelectedCertPR(null)}
              className="absolute right-6 top-6 text-slate-500 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="w-16 h-16 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Trophy className="w-8 h-8 text-amber-400" />
            </div>

            <p className="text-amber-400 text-[10px] font-black uppercase tracking-[0.3em]">Official Verified Record</p>
            <h2 className="text-3xl font-black italic uppercase tracking-tight text-white mt-1">
              Certificate of Achievement
            </h2>

            <div className="my-6 py-6 border-y border-amber-500/30 bg-slate-950/80 rounded-2xl">
              <p className="text-slate-400 text-xs">This certifies that athlete</p>
              <h3 className="text-2xl font-black text-white italic uppercase my-1">{selectedCertPR.clientName}</h3>
              <p className="text-slate-400 text-xs">has officially achieved a Personal Record in</p>
              <h4 className="text-xl font-black text-amber-300 uppercase italic mt-2">{selectedCertPR.exercise}</h4>
              <div className="text-4xl font-black italic text-white my-3">
                {selectedCertPR.weight}{selectedCertPR.unit || 'kg'} <span className="text-xl font-normal text-slate-400">× {selectedCertPR.reps} reps</span>
              </div>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest">Logged on {selectedCertPR.date} • LAKAS Crew</p>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => {
                  alert('PR Certificate exported to clipboard!');
                  setSelectedCertPR(null);
                }}
                className="w-full bg-gradient-to-r from-amber-500 to-purple-600 text-black font-black text-xs uppercase tracking-wider py-3 rounded-xl shadow-lg flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" /> Export / Save Certificate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EMBEDDED VIDEO PROOF MODAL */}
      {videoModalUrl && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl p-6 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-black italic uppercase text-white flex items-center gap-2">
                <Video className="w-5 h-5 text-indigo-400" /> Video Proof Lightbox
              </h3>
              <button 
                onClick={() => setVideoModalUrl(null)}
                className="text-slate-500 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="aspect-video w-full bg-black rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center">
              {videoModalUrl.includes('youtube.com') || videoModalUrl.includes('youtu.be') ? (
                <iframe 
                  src={getEmbedUrl(videoModalUrl)} 
                  title="Video Proof"
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : videoModalUrl.endsWith('.mp4') || videoModalUrl.endsWith('.webm') ? (
                <video src={videoModalUrl} controls autoPlay className="w-full h-full object-contain" />
              ) : (
                <div className="text-center p-6">
                  <Video className="w-12 h-12 text-indigo-400 mx-auto mb-3" />
                  <p className="text-sm font-bold text-white mb-2">External Video Link</p>
                  <a 
                    href={videoModalUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-lg"
                  >
                    Open Video Proof in New Tab <ArrowUpRight className="w-4 h-4" />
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
