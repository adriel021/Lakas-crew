import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/config';
import { collection, query, where, onSnapshot, doc, getDoc } from 'firebase/firestore';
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
  X,
  Trash2,
  ShieldCheck,
  Plus,
  Eye,
  Search
} from 'lucide-react';

// Client Profiles, Workout History and Schedule populated dynamically from Firestore
const CLIENT_PROFILES = [];
const WORKOUT_HISTORY = {};
const UPCOMING_SCHEDULE = [];

export default function ClientPortal() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlClientId = searchParams.get('client');

  const [firestoreClients, setFirestoreClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [records, setRecords] = useState([]);
  const [firestoreSessions, setFirestoreSessions] = useState([]);
  const [allAssignments, setAllAssignments] = useState([]);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [assignedProgram, setAssignedProgram] = useState(null);
  const [selectedSessionPlan, setSelectedSessionPlan] = useState(null);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'prs' | 'history' | 'schedule'
  const [selectedCertPR, setSelectedCertPR] = useState(null);
  const [videoModalUrl, setVideoModalUrl] = useState(null);
  const [exportToast, setExportToast] = useState(null);

  const isAthlete = currentUser?.role === 'client' || currentUser?.role === 'athlete';

  // Dynamic Coach Name
  const coachName = useMemo(() => {
    if (isAthlete && currentUser?.coachName) {
      return currentUser.coachName;
    }
    if (currentUser?.displayName && !currentUser.displayName.includes('Demo')) {
      return currentUser.displayName;
    }
    if (currentUser?.displayName) {
      return currentUser.displayName.replace(' (Demo)', '');
    }
    if (currentUser?.email) {
      return currentUser.email.split('@')[0];
    }
    return 'Coach';
  }, [currentUser, isAthlete]);

  // Firestore Live Listener for Athletes created by coach or athlete self record
  useEffect(() => {
    if (!currentUser) return;

    if (isAthlete) {
      const q = query(
        collection(db, 'clients'),
        where('email', '==', currentUser.email || '')
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        let list = snapshot.docs.map(d => {
          const data = d.data();
          return {
            id: d.id,
            name: data.name || currentUser.displayName || 'Athlete',
            coachName: data.coachName || currentUser.coachName || 'Assigned Coach',
            category: data.tags?.[0] || 'Strength & Conditioning',
            avatar: data.avatar || data.photoUrl || null,
            joinedDate: data.joinedDate || 'Active',
            streak: data.streak || 1,
            unit: data.unitPreference || 'kg'
          };
        });

        if (list.length === 0) {
          list = [{
            id: currentUser.uid,
            name: currentUser.displayName || 'Athlete',
            coachName: currentUser.coachName || 'Demo Coach',
            category: 'Strength & Conditioning',
            avatar: null,
            joinedDate: 'Active',
            streak: 1,
            unit: 'kg'
          }];
        }

        setFirestoreClients(list);
        setSelectedClientId(list[0].id || currentUser.uid);
      }, (err) => {
        console.warn('Athlete client fetch notice:', err);
        setSelectedClientId(currentUser.uid);
      });
      return () => unsubscribe();
    } else {
      const q = query(
        collection(db, 'clients'),
        where('coachId', '==', currentUser.uid)
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const list = snapshot.docs.map(d => {
          const data = d.data();
          let formattedDate = 'Active';
          if (data.joinedDate) {
            formattedDate = data.joinedDate;
          } else if (data.createdAt?.seconds) {
            formattedDate = new Date(data.createdAt.seconds * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
          }
          return {
            id: d.id,
            name: data.name || 'Unnamed Athlete',
            category: data.tags?.[0] || 'Strength & Conditioning',
            avatar: data.avatar || data.photoUrl || null,
            joinedDate: formattedDate,
            streak: data.streak || 1,
            unit: data.unitPreference || 'kg'
          };
        });
        setFirestoreClients(list);
        
        // Auto select requested athlete or keep 'all'
        if (list.length > 0) {
          setSelectedClientId(prev => {
            if (prev === 'all') return 'all';
            if (urlClientId && list.some(item => item.id === urlClientId)) {
              return urlClientId;
            }
            if (!prev || (prev !== 'all' && !list.some(item => item.id === prev))) {
              return 'all';
            }
            return prev;
          });
        } else {
          setSelectedClientId('all');
        }
      }, (err) => {
        console.warn('Firestore clients error in ClientPortal:', err);
      });
      return () => unsubscribe();
    }
  }, [currentUser, urlClientId, isAthlete]);

  // Firestore Live Listener for Sessions for active client (or all clients)
  useEffect(() => {
    if (!currentUser || !selectedClientId) {
      setFirestoreSessions([]);
      return;
    }
    let q;
    if (isAthlete) {
      q = query(
        collection(db, 'sessions'),
        where('clientId', '==', selectedClientId)
      );
    } else if (selectedClientId === 'all') {
      q = query(
        collection(db, 'sessions'),
        where('coachId', '==', currentUser.uid)
      );
    } else {
      q = query(
        collection(db, 'sessions'),
        where('clientId', '==', selectedClientId),
        where('coachId', '==', currentUser.uid)
      );
    }
    const unsub = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      docs.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
      setFirestoreSessions(docs);
    }, (err) => console.warn('Sessions snapshot error in portal:', err));
    return () => unsub();
  }, [currentUser, selectedClientId, isAthlete]);

  // Firestore Live Listener for Active Program Assignments
  useEffect(() => {
    if (!currentUser || !selectedClientId) {
      setActiveAssignment(null);
      setAllAssignments([]);
      return;
    }
    let q;
    if (isAthlete) {
      q = query(
        collection(db, 'programAssignments'),
        where('clientId', '==', selectedClientId)
      );
    } else if (selectedClientId === 'all') {
      q = query(
        collection(db, 'programAssignments'),
        where('coachId', '==', currentUser.uid)
      );
    } else {
      q = query(
        collection(db, 'programAssignments'),
        where('clientId', '==', selectedClientId),
        where('coachId', '==', currentUser.uid)
      );
    }
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const activeList = list.filter(a => a.status === 'active');
      setAllAssignments(activeList);
      setActiveAssignment(activeList[0] || null);
    }, (err) => console.warn('Assignments snapshot error in portal:', err));
    return () => unsub();
  }, [currentUser, selectedClientId, isAthlete]);

  // Fetch program details for active assignment
  useEffect(() => {
    const fetchProgramDetails = async () => {
      if (!activeAssignment?.programId) {
        setAssignedProgram(null);
        return;
      }
      try {
        const progDoc = await getDoc(doc(db, 'programs', activeAssignment.programId));
        if (progDoc.exists()) {
          setAssignedProgram({ id: progDoc.id, ...progDoc.data() });
        } else {
          setAssignedProgram(null);
        }
      } catch (err) {
        console.warn('Error fetching assigned program in portal:', err);
      }
    };
    fetchProgramDetails();
  }, [activeAssignment?.programId]);

  // Clients connected directly to live Firestore
  const allClients = useMemo(() => {
    return firestoreClients;
  }, [firestoreClients]);

  // Handle Clean Database / Reset Local Storage
  const handleCleanDatabase = () => {
    try {
      localStorage.removeItem('lakas_records');
      setRecords([]);
      setExportToast('PR Database cleaned!');
      setTimeout(() => setExportToast(null), 4000);
    } catch (e) {
      console.error('Failed to clean local storage:', e);
    }
  };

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

  // Client Map for looking up athlete names
  const clientMap = useMemo(() => {
    const map = {};
    allClients.forEach(c => {
      map[c.id] = c;
    });
    return map;
  }, [allClients]);

  const isAllClients = selectedClientId === 'all';

  const activeClient = useMemo(() => {
    if (isAllClients) {
      return {
        id: 'all',
        name: 'All Athletes',
        category: `${allClients.length} Total Athletes`,
        avatar: null,
        joinedDate: 'Full Roster Overview',
        streak: allClients.reduce((acc, c) => acc + (c.streak || 0), 0),
        unit: 'kg'
      };
    }
    return allClients.find(c => c.id === selectedClientId) || allClients[0] || null;
  }, [isAllClients, selectedClientId, allClients]);

  const handleDownloadCertificate = (cert) => {
    if (!cert) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        alert('Canvas not supported');
        return;
      }

      // Background Linear Gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 1200, 800);
      bgGrad.addColorStop(0, '#020617'); // slate-950
      bgGrad.addColorStop(0.5, '#1e1b4b'); // indigo-950
      bgGrad.addColorStop(1, '#020617');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1200, 800);

      // Gold Outer Border
      ctx.strokeStyle = '#f59e0b'; // amber-500
      ctx.lineWidth = 12;
      ctx.strokeRect(36, 36, 1128, 728);

      // Inner Accent Border
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
      ctx.lineWidth = 2;
      ctx.strokeRect(52, 52, 1096, 696);

      // Corner Blocks
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(36, 36, 24, 24);
      ctx.fillRect(1140, 36, 24, 24);
      ctx.fillRect(36, 740, 24, 24);
      ctx.fillRect(1140, 740, 24, 24);

      // Header Banner Text
      ctx.fillStyle = '#fbbf24'; // amber-400
      ctx.font = '900 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ OFFICIAL VERIFIED ATHLETE RECORD ★', 600, 120);

      // Main Title
      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 900 48px sans-serif';
      ctx.fillText('CERTIFICATE OF ACHIEVEMENT', 600, 185);

      // Decorative Divider Line
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(350, 220);
      ctx.lineTo(850, 220);
      ctx.stroke();

      // Awarded To Label
      ctx.fillStyle = '#94a3b8'; // slate-400
      ctx.font = '700 22px sans-serif';
      ctx.fillText('THIS CERTIFIES THAT ATHLETE', 600, 275);

      // Athlete Name
      ctx.fillStyle = '#fef08a'; // yellow-200
      ctx.font = 'italic 900 60px sans-serif';
      const clientName = (cert.clientName || activeClient?.name || 'ATHLETE').toUpperCase();
      ctx.fillText(clientName, 600, 355);

      // Sub-label
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 22px sans-serif';
      ctx.fillText('HAS OFFICIALLY ACHIEVED A PERSONAL RECORD IN', 600, 430);

      // Exercise
      ctx.fillStyle = '#38bdf8'; // sky-400
      ctx.font = 'italic 900 52px sans-serif';
      ctx.fillText((cert.exercise || 'LIFT').toUpperCase(), 600, 500);

      // Weight & Reps
      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 900 76px sans-serif';
      const weightText = `${cert.weight}${cert.unit || 'kg'} × ${cert.reps} ${cert.reps === 1 ? 'REP' : 'REPS'}`;
      ctx.fillText(weightText, 600, 610);

      // Footer
      ctx.fillStyle = '#64748b'; // slate-500
      ctx.font = '700 18px sans-serif';
      const dateText = cert.date ? `LOGGED ON ${cert.date}` : `LOGGED ON ${new Date().toLocaleDateString()}`;
      ctx.fillText(`${dateText} • LAKAS ATHLETIC CREW • VERIFIED COACH STAMP`, 600, 710);

      // Trigger File Download
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.download = `PR_Certificate_${clientName.replace(/\s+/g, '_')}_${(cert.exercise || 'PR').replace(/\s+/g, '_')}.png`;
      a.href = dataUrl;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      // Clipboard Summary
      if (navigator.clipboard) {
        navigator.clipboard.writeText(`🏆 PR CERTIFICATE: ${clientName} - ${cert.exercise}: ${cert.weight}${cert.unit || 'kg'} x ${cert.reps} reps! Verified by LAKAS Athletic System.`);
      }

      setExportToast('PR Certificate image downloaded & summary copied to clipboard!');
      setTimeout(() => setExportToast(null), 4000);
    } catch (err) {
      console.error('Error generating PR certificate PNG:', err);
      alert('Failed to generate PNG certificate image.');
    }
  };
  
  // Dynamic clientWorkouts from Firestore
  const clientWorkouts = useMemo(() => {
    let list = firestoreSessions.map(s => {
      let vol = 0;
      if (Array.isArray(s.exercises)) {
        s.exercises.forEach(ex => {
          if (Array.isArray(ex.sets)) {
            ex.sets.forEach(st => {
              vol += (parseFloat(st.weight) || 0) * (parseFloat(st.reps) || 0);
            });
          }
        });
      }
      const athlete = clientMap[s.clientId];
      return {
        id: s.id,
        clientId: s.clientId,
        clientName: s.clientName || athlete?.name || 'Athlete',
        date: s.date ? new Date(s.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent',
        title: s.programName || s.workoutName || 'Completed Workout Session',
        exercises: (s.exercises || []).length,
        exerciseNames: (s.exercises || []).map(e => e.name || '').join(' '),
        volume: `${vol} ${activeClient?.unit || 'kg'}`,
        duration: s.duration ? `${s.duration} mins` : '45 mins',
        status: 'Verified Log'
      };
    });

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(w =>
        (w.title && w.title.toLowerCase().includes(q)) ||
        (w.clientName && w.clientName.toLowerCase().includes(q)) ||
        (w.exerciseNames && w.exerciseNames.toLowerCase().includes(q)) ||
        (w.status && w.status.toLowerCase().includes(q)) ||
        (w.date && w.date.toLowerCase().includes(q))
      );
    }
    return list;
  }, [firestoreSessions, activeClient, clientMap, searchQuery]);

  // Dynamic upcoming schedule from active assignment or program
  const upcomingSchedule = useMemo(() => {
    let raw = [];
    if (isAllClients && allAssignments.length > 0) {
      allAssignments.forEach(assign => {
        const athlete = clientMap[assign.clientId];
        const athleteName = assign.clientName || athlete?.name || 'Athlete';
        if (Array.isArray(assign.programWorkouts) && assign.programWorkouts.length > 0) {
          assign.programWorkouts.forEach((w, idx) => {
            raw.push({
              day: `Day ${idx + 1}`,
              title: w.name || `Workout Block ${idx + 1}`,
              time: `${(w.exercises || []).length} Exercises Prescribed`,
              workout: w,
              programName: assign.programName,
              clientName: athleteName
            });
          });
        } else {
          raw.push({
            day: 'Active Plan',
            title: assign.programName || 'Custom Athletic Program',
            time: 'Assigned Program',
            workout: null,
            programName: assign.programName,
            clientName: athleteName
          });
        }
      });
    } else {
      if (assignedProgram && Array.isArray(assignedProgram.workouts) && assignedProgram.workouts.length > 0) {
        raw = assignedProgram.workouts.map((w, idx) => ({
          day: `Day ${idx + 1}`,
          title: w.name || `Workout Block ${idx + 1}`,
          time: `${(w.exercises || []).length} Exercises Prescribed`,
          workout: w,
          programName: assignedProgram.name,
          clientName: activeClient?.name
        }));
      } else if (activeAssignment && Array.isArray(activeAssignment.programWorkouts) && activeAssignment.programWorkouts.length > 0) {
        raw = activeAssignment.programWorkouts.map((w, idx) => ({
          day: `Day ${idx + 1}`,
          title: w.name || `Workout Block ${idx + 1}`,
          time: `${(w.exercises || []).length} Exercises Prescribed`,
          workout: w,
          programName: activeAssignment.programName,
          clientName: activeClient?.name
        }));
      } else if (activeAssignment) {
        raw = [
          { 
            day: 'Active Plan', 
            title: activeAssignment.programName || 'Custom Athletic Program', 
            time: 'Assigned Program',
            workout: null,
            programName: activeAssignment.programName,
            clientName: activeClient?.name
          }
        ];
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      raw = raw.filter(s =>
        (s.title && s.title.toLowerCase().includes(q)) ||
        (s.programName && s.programName.toLowerCase().includes(q)) ||
        (s.clientName && s.clientName.toLowerCase().includes(q)) ||
        (s.day && s.day.toLowerCase().includes(q)) ||
        (s.time && s.time.toLowerCase().includes(q))
      );
    }
    return raw;
  }, [isAllClients, allAssignments, assignedProgram, activeAssignment, activeClient, clientMap, searchQuery]);

  // Filter PR records for active client or all clients
  const clientPRs = useMemo(() => {
    let list = records;
    if (!isAllClients && activeClient) {
      list = records.filter(r => r.clientId === selectedClientId || (r.clientName && activeClient.name && r.clientName.toLowerCase().includes(activeClient.name.toLowerCase())));
    }

    list = list.map(r => {
      const athlete = clientMap[r.clientId];
      return {
        ...r,
        clientName: r.clientName || athlete?.name || 'Athlete'
      };
    });

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(r => 
        (r.exercise && r.exercise.toLowerCase().includes(q)) ||
        (r.clientName && r.clientName.toLowerCase().includes(q)) ||
        (r.category && r.category.toLowerCase().includes(q)) ||
        (r.notes && r.notes.toLowerCase().includes(q)) ||
        (r.weight && String(r.weight).includes(q))
      );
    }
    return list;
  }, [records, isAllClients, selectedClientId, activeClient, clientMap, searchQuery]);

  // Filtered clients list for All Athletes view or search
  const filteredAthletes = useMemo(() => {
    if (!searchQuery.trim()) return allClients;
    const q = searchQuery.toLowerCase().trim();
    return allClients.filter(c =>
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.category && c.category.toLowerCase().includes(q))
    );
  }, [allClients, searchQuery]);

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
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-[0.25em] px-3 py-1 rounded-full flex items-center gap-1.5">
                  <User className="w-3 h-3" /> Athlete Self-Service Portal
                </span>
                {firestoreClients.length > 0 && (
                  <span className="bg-purple-500/10 border border-purple-500/20 text-purple-400 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> {firestoreClients.length} Live Athletes
                  </span>
                )}
              </div>
              <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">
                Client <span className="text-slate-400">Hub</span>
              </h1>
            </div>

            {/* Client Controls & Database Clean Actions */}
            <div className="flex flex-wrap items-center gap-3">
              {activeClient && (
                <div className="bg-slate-900/90 border border-slate-800 p-2 rounded-2xl flex items-center gap-3">
                  <span className="text-[10px] text-slate-500 font-black uppercase tracking-wider px-2">Viewing As:</span>
                  <div className="flex items-center gap-2">
                    {isAllClients ? (
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 border border-purple-400/50 flex items-center justify-center font-black text-white text-xs italic shadow-md shrink-0">
                        ALL
                      </div>
                    ) : activeClient.avatar ? (
                      <img 
                        src={activeClient.avatar} 
                        alt={activeClient.name} 
                        className="w-9 h-9 rounded-xl object-cover border border-purple-500/40 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-purple-600/30 border border-purple-500/40 flex items-center justify-center font-black text-purple-300 text-xs italic shrink-0">
                        {activeClient.name ? activeClient.name.substring(0, 2).toUpperCase() : 'AT'}
                      </div>
                    )}
                    <select
                      value={selectedClientId}
                      onChange={(e) => setSelectedClientId(e.target.value)}
                      className="bg-slate-950 border border-slate-800 text-xs font-black text-white px-3 py-2 rounded-xl focus:outline-none focus:border-purple-500 cursor-pointer max-w-[220px]"
                    >
                      <option value="all" className="bg-slate-900 text-purple-300 font-bold">
                        🌟 All Athletes ({allClients.length})
                      </option>
                      {allClients.map(c => (
                        <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                          {c.name} ({c.category})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <button
                onClick={() => navigate('/clients')}
                className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs uppercase tracking-wider py-3 px-4 rounded-2xl shadow-lg shadow-purple-600/30 flex items-center gap-2 transition-all"
              >
                <User className="w-4 h-4" /> Manage Athletes
              </button>

              <button
                onClick={handleCleanDatabase}
                title="Clean PR records stored locally"
                className="bg-slate-900 hover:bg-red-950/40 text-slate-400 hover:text-red-300 border border-slate-800 hover:border-red-500/40 font-bold text-xs uppercase py-3 px-3.5 rounded-2xl transition-all flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4 text-red-400" /> Clean PRs
              </button>
            </div>
          </div>

          {/* Interactive Search Bar & Navigation Bar */}
          <div className="mt-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: 'overview', label: 'Overview', icon: <Activity className="w-4 h-4" /> },
                { id: 'prs', label: `Personal Bests (${clientPRs.length})`, icon: <Trophy className="w-4 h-4" /> },
                { id: 'history', label: `Workout History (${clientWorkouts.length})`, icon: <Clock className="w-4 h-4" /> },
                { id: 'schedule', label: 'Upcoming Schedule', icon: <Calendar className="w-4 h-4" /> }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all shrink-0 ${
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

            {/* Search Bar */}
            <div className="relative w-full md:w-80">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-purple-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search athletes, PRs, exercises..."
                className="w-full pl-10 pr-9 py-2.5 bg-slate-900/90 border border-slate-800 focus:border-purple-500 rounded-xl text-xs font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-purple-500 transition-all shadow-inner"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Active Search Badge Indicator */}
          {searchQuery.trim() && (
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="bg-purple-500/10 border border-purple-500/30 text-purple-300 px-3 py-1 rounded-xl font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                Filtered by: "{searchQuery}"
              </span>
              <button 
                onClick={() => setSearchQuery('')}
                className="text-slate-400 hover:text-white text-xs underline ml-1"
              >
                Reset Search
              </button>
            </div>
          )}
        </div>

        {/* Main Content Area */}
        <div className="px-4 sm:px-6 md:px-12 py-8">

          {!activeClient ? (
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-8 sm:p-14 text-center max-w-2xl mx-auto space-y-6 my-12">
              <div className="w-20 h-20 bg-purple-500/10 border border-purple-500/30 rounded-3xl flex items-center justify-center text-purple-400 mx-auto">
                <User className="w-10 h-10" />
              </div>
              <div>
                <h3 className="text-2xl sm:text-3xl font-black italic uppercase text-white">No Athletes Found</h3>
                <p className="text-slate-400 text-xs sm:text-sm mt-2 leading-relaxed">
                  When you create an athlete in the Athletes roster, they will automatically sync and appear here in the Client Portal!
                </p>
              </div>
              <div className="flex justify-center pt-2">
                <button
                  onClick={() => navigate('/clients')}
                  className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs uppercase px-6 py-3.5 rounded-xl shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all"
                >
                  <Plus className="w-4 h-4" /> Go To Athletes Roster
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* OVERVIEW TAB */}
              {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* Athlete Banner */}
              <div className="bg-gradient-to-r from-slate-900 via-purple-950/40 to-slate-900 border border-slate-800 p-6 sm:p-8 rounded-3xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-5 z-10">
                  <div className="relative">
                    {activeClient.avatar ? (
                      <img 
                        src={activeClient.avatar} 
                        alt={activeClient.name}
                        className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-purple-500 shadow-xl"
                      />
                    ) : (
                      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center font-black text-white text-2xl sm:text-3xl italic uppercase border-2 border-purple-500/50 shadow-xl">
                        {activeClient.name ? activeClient.name.substring(0, 2).toUpperCase() : 'AT'}
                      </div>
                    )}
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
                      Training with <span className="text-purple-300 font-bold">{coachName}</span> since <span className="text-slate-200 font-bold">{activeClient.joinedDate}</span>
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
                  <p className="text-slate-400 text-xs mb-6">Assigned by <span className="text-purple-300 font-bold">{coachName}</span></p>

                   {upcomingSchedule.length > 0 ? (
                    <div className="space-y-3">
                      {upcomingSchedule.map((sch, i) => (
                        <div key={i} className="bg-slate-950/80 border border-slate-800/80 p-4 rounded-2xl flex items-center justify-between gap-3">
                          <div>
                            <span className="text-[10px] font-black uppercase text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">
                              {sch.day} • {sch.time}
                            </span>
                            <h5 className="text-xs font-bold text-white mt-1.5">{sch.title}</h5>
                          </div>
                          <button
                            onClick={() => setSelectedSessionPlan(sch)}
                            className="bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-[11px] font-bold px-3 py-1.5 rounded-xl transition-all shrink-0 flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> View Plan
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-slate-950/50 border border-slate-800/60 p-6 rounded-2xl text-center space-y-1.5">
                      <p className="text-xs text-slate-300 font-bold">No assigned program schedule</p>
                      <p className="text-[11px] text-slate-500">When {coachName} assigns a program, active workouts will automatically appear here.</p>
                    </div>
                  )}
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
                  <p className="text-slate-400 text-xs mt-1">
                    {isAllClients ? `All Personal Bests across ${allClients.length} athletes` : `Tracked milestones for ${activeClient.name}`}
                  </p>
                </div>
              </div>

              {clientPRs.length === 0 ? (
                <div className="bg-slate-900/40 border border-slate-800 p-12 rounded-3xl text-center space-y-3">
                  <Trophy className="w-10 h-10 text-amber-400/60 mx-auto" />
                  <h3 className="text-base font-black italic uppercase text-white">No Personal Records Found</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {searchQuery ? `No PRs matching "${searchQuery}"` : `No personal records logged for ${activeClient?.name || 'selected view'}.`}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {clientPRs.map(pr => (
                    <div key={pr.id} className="bg-slate-900/40 border border-slate-800 p-5 rounded-2xl hover:border-purple-500/50 transition-all flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-center mb-2 gap-2 flex-wrap">
                          <span className="text-[10px] font-black text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full uppercase">
                            ⭐ ALL-TIME PR
                          </span>
                          {(isAllClients || pr.clientName) && (
                            <span className="text-[10px] font-black text-purple-300 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded-md truncate max-w-[140px]">
                              {pr.clientName || 'Athlete'}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-500 ml-auto">{pr.date}</span>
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
              )}
            </div>
          )}

          {/* HISTORY TAB */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              <h2 className="text-2xl font-black italic uppercase tracking-tight mb-2">Completed Session Logs</h2>
              {clientWorkouts.length === 0 ? (
                <div className="bg-slate-900/40 border border-slate-800 p-12 rounded-3xl text-center space-y-3">
                  <Clock className="w-10 h-10 text-slate-600 mx-auto" />
                  <h3 className="text-base font-black italic uppercase text-white">No Completed Logs Found</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {searchQuery ? `No sessions matching "${searchQuery}"` : `No completed workout sessions found.`}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {clientWorkouts.map(w => (
                    <div key={w.id} className="bg-slate-900/40 border border-slate-800 p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-black px-2 py-0.5 rounded uppercase">
                            {w.status}
                          </span>
                          {(isAllClients || w.clientName) && (
                            <span className="text-[10px] font-black text-purple-300 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded-md">
                              {w.clientName}
                            </span>
                          )}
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
              )}
            </div>
          )}

          {/* SCHEDULE TAB */}
          {activeTab === 'schedule' && (
            <div className="space-y-4">
              <h2 className="text-2xl font-black italic uppercase tracking-tight mb-2">Upcoming Training Calendar</h2>
              {upcomingSchedule.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {upcomingSchedule.map((sch, idx) => (
                    <div key={idx} className="bg-slate-900/40 border border-slate-800 p-5 rounded-2xl">
                      <div className="flex justify-between items-center mb-2 gap-2">
                        <span className="text-[10px] font-black text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-full uppercase">
                          {sch.day}
                        </span>
                        {sch.clientName && (
                          <span className="text-[10px] font-black text-purple-300 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded-md truncate max-w-[130px]">
                            {sch.clientName}
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-black italic text-white uppercase mt-2">{sch.title}</h3>
                      <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-500" /> {sch.time}
                      </p>
                      <button 
                        onClick={() => setSelectedSessionPlan(sch)}
                        className="mt-4 w-full bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-xs font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-4 h-4" /> View Session Plan
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-slate-900/40 border border-slate-800 p-12 rounded-3xl text-center space-y-3">
                  <Calendar className="w-10 h-10 text-indigo-400/60 mx-auto" />
                  <h3 className="text-base font-black italic uppercase text-white">No Active Program Calendar</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {searchQuery ? `No workouts matching "${searchQuery}"` : `There are no scheduled workouts currently assigned to ${activeClient?.name || 'selected view'}. Once a program is assigned, active workouts will automatically appear here.`}
                  </p>
                </div>
              )}
            </div>
          )}
            </>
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

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => handleDownloadCertificate(selectedCertPR)}
                className="w-full sm:flex-1 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-black text-xs uppercase tracking-wider py-3.5 px-4 rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all"
              >
                <Download className="w-4 h-4" /> Export / Save Certificate PNG
              </button>
              <button
                onClick={() => window.print()}
                className="w-full sm:w-auto bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs uppercase py-3.5 px-5 rounded-xl border border-slate-800"
              >
                Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT TOAST NOTIFICATION */}
      {exportToast && (
        <div className="fixed bottom-6 right-6 z-[200] bg-emerald-500 text-slate-950 px-5 py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider shadow-2xl flex items-center gap-3 animate-bounce border border-emerald-300">
          <CheckCircle2 className="w-5 h-5" />
          <span>{exportToast}</span>
        </div>
      )}

      {/* SESSION PLAN MODAL */}
      {selectedSessionPlan && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl relative my-8">
            <button 
              onClick={() => setSelectedSessionPlan(null)}
              className="absolute right-6 top-6 text-slate-500 hover:text-white transition-colors"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-indigo-500/10 border border-indigo-500/30 rounded-2xl flex items-center justify-center text-indigo-400 shrink-0">
                <Dumbbell className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">
                  {selectedSessionPlan.programName || 'Training Program'} • {selectedSessionPlan.day}
                </p>
                <h2 className="text-2xl font-black italic uppercase text-white mt-0.5">
                  {selectedSessionPlan.title}
                </h2>
              </div>
            </div>

            {selectedSessionPlan.workout?.exercises && selectedSessionPlan.workout.exercises.length > 0 ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs font-black uppercase text-slate-400 tracking-wider pb-2 border-b border-slate-800">
                  <span>Prescribed Exercises</span>
                  <span className="text-indigo-400">{selectedSessionPlan.workout.exercises.length} Total Exercises</span>
                </div>

                <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                  {selectedSessionPlan.workout.exercises.map((ex, idx) => (
                    <div key={idx} className="bg-slate-950/80 border border-slate-800/80 p-4 rounded-2xl">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-xl bg-indigo-500/10 text-indigo-400 text-xs font-black flex items-center justify-center border border-indigo-500/20 shrink-0">
                            {idx + 1}
                          </span>
                          <h4 className="text-sm font-bold text-white italic uppercase">{ex.name || `Exercise ${idx + 1}`}</h4>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-black text-indigo-300 bg-indigo-500/10 px-3 py-1 rounded-xl border border-indigo-500/20 shrink-0">
                          <span>{ex.targetSets || ex.sets || 3} Sets</span>
                          <span>×</span>
                          <span>{ex.targetReps || ex.reps || '10-12'} Reps</span>
                        </div>
                      </div>

                      {(ex.notes || ex.targetWeight || ex.weight) && (
                        <div className="mt-3 pt-2.5 border-t border-slate-800/60 flex flex-wrap items-center justify-between text-xs text-slate-400 gap-2">
                          {ex.targetWeight || ex.weight ? (
                            <span className="font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                              Target Weight: {ex.targetWeight || ex.weight}
                            </span>
                          ) : null}
                          {ex.notes && <p className="text-slate-400 italic text-[11px] bg-slate-900/60 px-3 py-1.5 rounded-xl border border-slate-800/60">{ex.notes}</p>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-slate-950/50 border border-slate-800/60 p-8 rounded-2xl text-center space-y-2">
                <Dumbbell className="w-10 h-10 text-indigo-400/50 mx-auto mb-1" />
                <h4 className="text-sm font-bold text-white uppercase italic">Session Block Overview</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Active training block in <span className="text-indigo-300 font-bold">{selectedSessionPlan.programName || 'assigned program'}</span>. Consult your coach for detailed reps and weight progression guidelines.
                </p>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedSessionPlan(null)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider px-6 py-2.5 rounded-xl shadow-lg shadow-indigo-600/20 transition-all"
              >
                Close Plan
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
