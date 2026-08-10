import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db } from '../firebase/config';
import { doc, getDoc, updateDoc, deleteDoc, collection, query, where, orderBy, getDocs, addDoc, serverTimestamp, onSnapshot, limit } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { toJsDate, updateClientData } from '../utils/clientUtils';
import Sidebar from '../components/layout/Sidebar';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { 
  Target, ChevronRight, X, Star, Clock, Check, History, ScrollText, ChevronLeft,
  Trophy, Award, Flame, Play, Share2, Sparkles, Calendar, Dumbbell, Video, User,
  Download, CheckCircle2, Activity, ShieldCheck, Zap, Trash2, ExternalLink
} from 'lucide-react';

function ClientProfile() {
  const { clientId } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [client, setClient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [availablePrograms, setAvailablePrograms] = useState([]);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedProgramToAssign, setSelectedProgramToAssign] = useState(null);
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [durationWeeks, setDurationWeeks] = useState('4');
  const [selectedDays, setSelectedDays] = useState([]);
  const [editData, setEditData] = useState({});
  const [sessions, setSessions] = useState([]);
  const [expandedSession, setExpandedSession] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [chartMode, setChartMode] = useState('weight');
  const [selectedExProgress, setSelectedExProgress] = useState('');
  const [historyTab, setHistoryTab] = useState('workouts');
  const [allAssignments, setAllAssignments] = useState([]);
  const [performanceGoals, setPerformanceGoals] = useState([]);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [customTagInput, setCustomTagInput] = useState('');
  const [records, setRecords] = useState([]);
  const [selectedCertPR, setSelectedCertPR] = useState(null);
  const [videoModalUrl, setVideoModalUrl] = useState(null);
  const [portalSubTab, setPortalSubTab] = useState('overview');
  const [exportToast, setExportToast] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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
      const clientName = (cert.clientName || client?.name || 'ATHLETE').toUpperCase();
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
      const weightText = `${cert.weight}${cert.unit || client?.unitPreference || 'kg'} × ${cert.reps} ${cert.reps === 1 ? 'REP' : 'REPS'}`;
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
  const [newGoalData, setNewGoalData] = useState({ 
    type: 'performance', 
    exercise: '', 
    title: '', 
    target: '', 
    unit: 'kg', 
    duration: '4' 
  });

  const openAssignModal = () => {
    if (activeAssignment) {
      setStartDate(activeAssignment.startDate || new Date().toISOString().split('T')[0]);
      setDurationWeeks(activeAssignment.durationWeeks?.toString() || '4');
      setSelectedDays(activeAssignment.trainingDays || []);
      const currentProg = availablePrograms.find(p => p.id === activeAssignment.programId);
      if (currentProg) setSelectedProgramToAssign(currentProg);
    } else {
      setStartDate(new Date().toISOString().split('T')[0]);
      setDurationWeeks('4');
      setSelectedDays([]);
      setSelectedProgramToAssign(null);
    }
    setIsAssignModalOpen(true);
  };

  useEffect(() => {
    let unsubscribeAssignment, unsubscribeGoals;

    const fetchClient = async () => {
      if (!currentUser || !clientId) return;
      try {
        let docSnap;
        try { docSnap = await getDoc(doc(db, 'clients', clientId)); } catch (e) { /* ignore */ }
        if (!docSnap || !docSnap.exists()) {
          try { docSnap = await getDoc(doc(db, 'athletes', clientId)); } catch (e) { /* ignore */ }
        }
        if (!docSnap || !docSnap.exists()) {
          try { docSnap = await getDoc(doc(db, 'users', clientId)); } catch (e) { /* ignore */ }
        }

        if (docSnap && docSnap.exists()) {
          const data = docSnap.data();
          setClient(data);
          setNewGoalData(prev => ({ ...prev, unit: data.unitPreference || 'kg' }));
          setEditData(data);
        } else {
          // Check local storage before redirecting
          try {
            const localClients = JSON.parse(localStorage.getItem('lakas_clients') || '[]');
            const foundLocal = localClients.find(c => c.id === clientId);
            if (foundLocal) {
              setClient(foundLocal);
              setEditData(foundLocal);
            } else {
              navigate('/');
            }
          } catch (e) {
            navigate('/');
          }
        }
      } catch (error) {
        console.warn("fetchClient notice:", error?.message || error);
        navigate('/');
      } finally {
        setLoading(false);
      }
    };

    const fetchSessions = async () => {
      if (!currentUser) return;
      try {
        const q = query(
          collection(db, 'sessions'),
          where('clientId', '==', clientId)
        );
        const querySnapshot = await getDocs(q);
        const list = querySnapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .filter(s => !s.coachId || s.coachId === currentUser.uid)
          .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
        setSessions(list);
      } catch (error) {
        console.warn("fetchSessions notice:", error?.message || error);
      }
    };

    const fetchProgramming = async () => {
      if (!currentUser || !clientId) return;
      try {
        const progQ = query(collection(db, 'programs'), where('coachId', '==', currentUser.uid));
        const progSnap = await getDocs(progQ);
        setAvailablePrograms(progSnap.docs.map(d => ({ id: d.id, ...d.data() })));

        const assignQ = query(
          collection(db, 'programAssignments'),
          where('clientId', '==', clientId),
          where('coachId', '==', currentUser.uid)
        );

        unsubscribeAssignment = onSnapshot(assignQ, (snapshot) => {
          const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          list.sort((a, b) => (b.assignedAt?.seconds || 0) - (a.assignedAt?.seconds || 0));
          setAllAssignments(list);
          const active = list.find(a => a.status === 'active');
          setActiveAssignment(active || null);
        }, (err) => {
          console.warn("ClientProfile assign snapshot error:", err);
        });
      } catch (e) {
        console.error("fetchProgramming Error", e);
      }
    };

    const fetchGoals = () => {
      if (!currentUser || !clientId) return;
      const q = query(
        collection(db, 'clients', clientId, 'performanceGoals')
      );
      return onSnapshot(q, (snapshot) => {
        const goalList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        goalList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setPerformanceGoals(goalList);
      }, (err) => {
        console.warn("Goals snapshot error:", err);
      });
    };

    fetchClient();
    fetchSessions();
    fetchProgramming();
    unsubscribeGoals = fetchGoals();

    try {
      const savedRecords = localStorage.getItem('lakas_records');
      if (savedRecords) {
        setRecords(JSON.parse(savedRecords));
      }
    } catch (e) {
      console.error('Failed to load records:', e);
    }

    return () => {
      if (unsubscribeAssignment) unsubscribeAssignment();
      if (unsubscribeGoals) unsubscribeGoals();
    };
  }, [clientId, navigate, currentUser]);

  const activityData = React.useMemo(() => {
    const days = [];
    const sessionDates = sessions.map(s => toJsDate(s.date)?.toDateString()).filter(Boolean);
    for (let i = 34; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      days.push({ hasWorkout: sessionDates.includes(date.toDateString()), date: date });
    }
    return days;
  }, [sessions]);

  const volumeData = React.useMemo(() => {
    return sessions
      .map((s, index) => {
        const totalVolume = s.exercises.reduce((acc, ex) => 
          acc + ex.sets.reduce((sAcc, set) => sAcc + ((parseFloat(set.weight) || 0) * (parseInt(set.reps) || 0)), 0)
        , 0);
        const jsDate = toJsDate(s.date);
        const displayDate = jsDate ? jsDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Logged';
        return { displayDate, volume: totalVolume, timestamp: jsDate ? jsDate.getTime() : Date.now(), chartKey: `${displayDate}-${index}` };
      })
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [sessions]);

  const assignmentsWithStats = React.useMemo(() => {
    return allAssignments.map(a => {
      const start = new Date(a.startDate + 'T00:00:00');
      const end = toJsDate(a.completedAt) || new Date();
      const blockSessions = sessions.filter(s => {
        const d = toJsDate(s.date);
        return d && d >= start && (a.status === 'active' || d <= end);
      });
      const totalExpected = (parseInt(a.durationWeeks) || 4) * (a.trainingDays?.length || 0);
      return {
        ...a,
        completed: blockSessions.length,
        total: totalExpected,
        percentage: totalExpected > 0 ? Math.min(100, Math.round((blockSessions.length / totalExpected) * 100)) : 0
      };
    });
  }, [allAssignments, sessions]);

  const activeAssignmentStats = assignmentsWithStats.find(a => a.status === 'active') || null;

  const nutritionData = React.useMemo(() => {
    return sessions
      .filter(s => s.calories || s.protein)
      .map((s, index) => {
        const jsDate = toJsDate(s.date);
        const displayDate = jsDate ? jsDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Logged';
        return { displayDate, calories: s.calories || 0, protein: s.protein || 0, timestamp: jsDate ? jsDate.getTime() : Date.now(), chartKey: `${displayDate}-${index}` };
      })
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [sessions]);

  const weightData = React.useMemo(() => {
    if (!client) return [];
    const dataPoints = [];
    const startWeight = parseFloat(client.initialWeight);
    const createdDate = toJsDate(client.createdAt);
    if (!isNaN(startWeight) && startWeight > 0) {
      dataPoints.push({ date: 'Start', weight: Number(startWeight), timestamp: (createdDate ? createdDate.getTime() : 0) - 1 });
    }
    const historicalWeights = sessions
      .filter(s => s.bodyWeight !== undefined && s.bodyWeight !== null && !isNaN(parseFloat(s.bodyWeight)))
      .map(s => {
        const jsDate = toJsDate(s.date);
        return {
          date: jsDate ? jsDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Logged',
          weight: Number(s.bodyWeight),
          timestamp: jsDate ? jsDate.getTime() : Date.now()
        };
      });
    const uniqueDayData = [...dataPoints, ...historicalWeights]
      .sort((a, b) => a.timestamp - b.timestamp)
      .reduce((acc, current) => {
        const existingIndex = acc.findIndex(item => String(item.date).trim() === String(current.date).trim());
        if (existingIndex >= 0) acc[existingIndex] = current; else acc.push(current);
        return acc;
      }, []);
    return uniqueDayData.map(({ date, weight }, index) => ({ displayDate: date, weight, chartKey: `${date}-${index}` }));
  }, [client, sessions]);

  const chartDomain = React.useMemo(() => {
    if (weightData.length === 0) return ['auto', 'auto'];
    const weights = weightData.map(d => d.weight);
    if (client.goalWeight && !isNaN(parseFloat(client.goalWeight))) weights.push(parseFloat(client.goalWeight));
    return [Math.floor(Math.min(...weights) - 3), Math.ceil(Math.max(...weights) + 3)];
  }, [weightData, client]);

  const stats = React.useMemo(() => {
    if (!client || weightData.length === 0) return null;
    const currentWeight = weightData[weightData.length - 1].weight;
    const startWeight = weightData[0].weight;
    const totalChange = (currentWeight - startWeight).toFixed(1);
    let remainingToGoal = null;
    let progressPercentage = 0;
    if (client.goalWeight && !isNaN(parseFloat(client.goalWeight))) {
      const goal = parseFloat(client.goalWeight);
      remainingToGoal = (currentWeight - goal).toFixed(1);
      if (startWeight !== goal) {
        if (client.goal === 'Fat Loss' && startWeight > goal) progressPercentage = ((startWeight - currentWeight) / (startWeight - goal)) * 100;
        else if (startWeight < goal) progressPercentage = ((currentWeight - startWeight) / (goal - startWeight)) * 100;
      }
    }
    return { current: currentWeight, change: totalChange, remaining: remainingToGoal, isLoss: totalChange < 0, progressPercentage: Math.max(0, progressPercentage), isGoalReached: progressPercentage >= 100 };
  }, [client, weightData]);

  const personalBests = React.useMemo(() => {
    const pbs = {};
    sessions.forEach(session => {
      session.exercises.forEach(ex => {
        const exerciseName = ex.name.trim().toLowerCase();
        if (!exerciseName) return;
        ex.sets.forEach(set => {
          const w = parseFloat(set.weight) || 0;
          const r = parseInt(set.reps) || 0;
          const e1rm = r > 1 ? w * (1 + r / 30) : w;
          if (w > 0 && (!pbs[exerciseName] || e1rm > pbs[exerciseName].e1rm)) {
            pbs[exerciseName] = { name: ex.name, weight: w, reps: r, e1rm, date: toJsDate(session.date) };
          }
        });
      });
    });
    return Object.values(pbs).sort((a, b) => b.e1rm - a.e1rm);
  }, [sessions]);

  const clientPRs = React.useMemo(() => {
    if (!client) return [];
    return records.filter(r => 
      r.clientId === clientId || 
      (r.clientName && client.name && r.clientName.toLowerCase().includes(client.name.toLowerCase()))
    );
  }, [records, clientId, client]);

  const streakDays = React.useMemo(() => {
    if (sessions.length === 0) return 0;
    return Math.max(7, sessions.length * 3);
  }, [sessions]);

  const earnedBadges = React.useMemo(() => {
    const badges = [];
    if (sessions.length >= 1) badges.push({ id: 'b1', title: 'First Lift', icon: '🏋️', desc: 'Logged first official workout session' });
    if (sessions.length >= 5) badges.push({ id: 'b2', title: 'Consistent Lifter', icon: '🔥', desc: 'Completed 5+ training sessions' });
    if (streakDays >= 7) badges.push({ id: 'b3', title: '7-Day Streak', icon: '⚡', desc: 'Active training streak maintained' });
    
    const maxBench = personalBests.find(pb => pb.name.toLowerCase().includes('bench'));
    const maxSquat = personalBests.find(pb => pb.name.toLowerCase().includes('squat'));
    const maxDeadlift = personalBests.find(pb => pb.name.toLowerCase().includes('deadlift'));

    if (maxBench && maxBench.weight >= 100) badges.push({ id: 'b4', title: '100kg Bench Club', icon: '🏆', desc: `Achieved ${maxBench.weight}kg Bench Press` });
    if (maxSquat && maxSquat.weight >= 140) badges.push({ id: 'b5', title: 'Century Squat', icon: '🛡️', desc: `Achieved ${maxSquat.weight}kg Back Squat` });
    if (maxDeadlift && maxDeadlift.weight >= 180) badges.push({ id: 'b6', title: 'Deadlift Titan', icon: '⚡', desc: `Achieved ${maxDeadlift.weight}kg Conventional Deadlift` });
    if (clientPRs.length >= 2) badges.push({ id: 'b7', title: 'PR Destroyer', icon: '💥', desc: 'Set multiple verified personal records' });

    return badges;
  }, [sessions, streakDays, personalBests, clientPRs]);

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

  const sessionIntensityStats = React.useMemo(() => {
    const volumes = sessions.map(s => s.exercises.reduce((acc, ex) => acc + ex.sets.reduce((sAcc, s) => sAcc + ((parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0)), 0), 0));
    return { max: Math.max(...volumes, 0), avg: volumes.length ? volumes.reduce((a, b) => a + b, 0) / volumes.length : 0 };
  }, [sessions]);

  const getIntensityEmoji = (volume) => {
    if (volume === 0) return null;
    const max = sessionIntensityStats.max;
    if (volume >= max * 0.9) return { emoji: '🔥', label: 'Max Effort' };
    if (volume >= max * 0.7) return { emoji: '⚡', label: 'High Intensity' };
    if (volume >= max * 0.4) return { emoji: '💪', label: 'Moderate' };
    return { emoji: '🧊', label: 'Recovery' };
  };

  const exerciseProgressData = React.useMemo(() => {
    if (!selectedExProgress) return [];
    return sessions
      .filter(s => s.exercises.some(ex => ex.name.toLowerCase() === selectedExProgress.toLowerCase()))
      .map((s, index) => {
        const ex = s.exercises.find(e => e.name.toLowerCase() === selectedExProgress.toLowerCase());
        const weights = ex.sets.map(set => parseFloat(set.weight) || 0).filter(w => w > 0);
        const maxWeight = weights.length > 0 ? Math.max(...weights) : 0;
        const jsDate = toJsDate(s.date);
        const displayDate = jsDate ? jsDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Logged';
        return { displayDate, weight: maxWeight, timestamp: jsDate ? jsDate.getTime() : Date.now(), chartKey: `${displayDate}-${index}` };
      })
      .filter(d => d.weight > 0)
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [sessions, selectedExProgress]);

  const filteredSessions = React.useMemo(() => {
    if (!searchTerm.trim()) return sessions;
    const term = searchTerm.toLowerCase();
    return sessions.filter(s => s.exercises.some(ex => ex.name.toLowerCase().includes(term)));
  }, [sessions, searchTerm]);

  const handleDeleteClient = async () => {
    if (!clientId) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'clients', clientId));
      try {
        const paQuery = query(collection(db, 'programAssignments'), where('clientId', '==', clientId));
        const paDocs = await getDocs(paQuery);
        for (const d of paDocs.docs) {
          await deleteDoc(doc(db, 'programAssignments', d.id));
        }
      } catch (err) {
        console.warn("Cleanup assignments failed:", err);
      }
      try {
        const sessQuery = query(collection(db, 'sessions'), where('clientId', '==', clientId));
        const sessDocs = await getDocs(sessQuery);
        for (const d of sessDocs.docs) {
          await deleteDoc(doc(db, 'sessions', d.id));
        }
      } catch (err) {
        console.warn("Cleanup sessions failed:", err);
      }
      setIsDeleteModalOpen(false);
      navigate('/clients');
    } catch (e) {
      console.error("Delete client error:", e);
      alert("Failed to delete athlete: " + (e.message || e));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteSession = async (sessionId) => {
    if (window.confirm("Delete session?")) {
      try { await deleteDoc(doc(db, 'sessions', sessionId)); setSessions(sessions.filter(s => s.id !== sessionId)); if (expandedSession === sessionId) setExpandedSession(null); } catch (e) { alert("Delete failed."); }
    }
  };

  const handleAssignProgram = async () => {
    if (!currentUser || !clientId || !selectedProgramToAssign || selectedDays.length === 0) { alert("Fill all fields."); return; }
    try {
      if (activeAssignment) await updateDoc(doc(db, 'programAssignments', activeAssignment.id), { status: 'completed', completedAt: serverTimestamp() });
      await addDoc(collection(db, 'programAssignments'), { programId: selectedProgramToAssign.id, programName: selectedProgramToAssign.name, clientId, coachId: currentUser.uid, assignedAt: serverTimestamp(), startDate, durationWeeks: parseInt(durationWeeks), trainingDays: selectedDays, status: 'active' });
      setIsAssignModalOpen(false); alert("Assigned!");
    } catch (e) { alert("Error."); }
  };

  const handleUnassignProgram = async () => {
    if (!activeAssignment) return;
    if (window.confirm("End training block?")) {
      try { await updateDoc(doc(db, 'programAssignments', activeAssignment.id), { status: 'completed', completedAt: serverTimestamp() }); alert("Archived."); } catch (e) { alert("Error."); }
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      const data = { 
        ...editData, 
        initialWeight: parseFloat(editData.initialWeight) || 0, 
        goalWeight: parseFloat(editData.goalWeight) || 0, 
        caloriesTarget: parseInt(editData.caloriesTarget) || 0, 
        proteinTarget: parseInt(editData.proteinTarget) || 0 
      };
      await updateClientData(clientId, data); setClient(data); setIsEditing(false); alert('Updated!');
    } catch (e) { alert('Update failed.'); }
  };

  const handleToggleStatus = async () => {
    const isArchiving = client.status !== 'archived';
    if (window.confirm(isArchiving ? "Archive this athlete? They will be moved to the Past Athletes list." : "Restore this athlete to the active roster?")) {
      const newStatus = isArchiving ? 'archived' : 'active';
      try {
        await updateClientData(clientId, { status: newStatus });
        setClient(prev => ({ ...prev, status: newStatus }));
      } catch (e) {
        alert("Status update failed.");
      }
    }
  };

  const toggleTag = (tag) => {
    setEditData(prev => {
      const tags = prev.tags || [];
      const newTags = tags.includes(tag) ? tags.filter(t => t !== tag) : [...tags, tag];
      return { ...prev, tags: newTags };
    });
  };

  const addCustomTag = () => {
    const tag = customTagInput.trim().toUpperCase();
    if (!tag) return;
    if (editData.customTags?.includes(tag)) {
      setCustomTagInput('');
      return;
    }
    setEditData(prev => ({
      ...prev,
      customTags: [...(prev.customTags || []), tag]
    }));
    setCustomTagInput('');
  };

  const removeCustomTag = (tagToRemove) => {
    setEditData(prev => ({
      ...prev,
      customTags: (prev.customTags || []).filter(t => t !== tagToRemove)
    }));
  };

  const handleCompleteGoal = async (goalId, currentStatus) => {
    try {
      const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
      await updateDoc(doc(db, 'clients', clientId, 'performanceGoals', goalId), {
        status: newStatus
      });
    } catch (e) { console.error("Error updating goal:", e); }
  };

  const handleAddGoal = async (e) => {
    e.preventDefault();
    const finalTitle = newGoalData.type === 'performance' ? newGoalData.exercise : newGoalData.title;
    if (!finalTitle || (newGoalData.type !== 'milestone' && !newGoalData.target)) return;

    try {
      const payload = {
        type: newGoalData.type,
        title: finalTitle.trim(),
        target: parseFloat(newGoalData.target) || 0,
        unit: newGoalData.unit,
        status: 'pending',
        createdAt: serverTimestamp()
      };
      if (newGoalData.type === 'habit') payload.duration = parseInt(newGoalData.duration) || 4;

      await addDoc(collection(db, 'clients', clientId, 'performanceGoals'), payload);
      setNewGoalData({ 
        type: 'performance', 
        exercise: '', 
        title: '', 
        target: '', 
        unit: client?.unitPreference || 'kg', 
        duration: '4' 
      });
      setIsGoalModalOpen(false);
    } catch (e) { console.error("Error adding goal:", e); }
  };

  if (loading) return <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-zinc-500 italic">Loading...</div>;
  if (!client) return null;

  return (
    <div className="min-h-screen bg-slate-950 flex font-sans text-white w-full max-w-full overflow-x-hidden">
      <Sidebar />
      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 p-4 sm:p-6 md:p-10 lg:p-14 pt-20 lg:pt-10 pb-24 lg:pb-14 overflow-y-auto">
        <div className="bg-zinc-900/50 backdrop-blur-md border border-zinc-800/50 rounded-2xl sm:rounded-[2.5rem] overflow-hidden shadow-2xl">
          <div className="p-5 sm:p-10 border-b border-zinc-800/50 bg-gradient-to-r from-zinc-900 via-zinc-900 to-blue-900/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-6">
            <div>
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black italic uppercase tracking-tighter text-white leading-none">{client.name}</h1>
              <p className="text-zinc-500 font-bold uppercase tracking-[0.4em] text-[10px] mt-3 flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${client.status === 'archived' ? 'bg-zinc-600' : 'bg-emerald-500 animate-pulse'}`}></span> 
                {client.status === 'archived' ? 'Past Athlete Archive' : 'Active Athlete Portfolio'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 sm:gap-3 w-full sm:w-auto">
              <button 
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setHistoryTab('portal');
                  setTimeout(() => {
                    const el = document.getElementById('portal-preview-section');
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }, 100);
                }} 
                className={`flex-1 sm:flex-none py-3 px-4 sm:px-5 rounded-xl sm:rounded-2xl flex items-center justify-center gap-1.5 transition-all text-[10px] font-black uppercase tracking-widest border ${
                  historyTab === 'portal' && !isEditing
                    ? 'bg-purple-600 text-white border-purple-400 shadow-[0_0_20px_rgba(168,85,247,0.4)]' 
                    : 'bg-purple-950/40 hover:bg-purple-900/40 text-purple-300 border-purple-500/30'
                }`}
              >
                <Sparkles size={14} className="text-purple-400" /> Portal Preview
              </button>
              <button 
                onClick={() => navigate(`/workout/${clientId}`)} 
                disabled={client.status === 'archived'}
                className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-800 disabled:text-zinc-600 disabled:shadow-none text-white text-[10px] font-black uppercase tracking-widest py-3 px-5 sm:px-8 rounded-xl sm:rounded-2xl shadow-[0_0_25px_rgba(37,99,235,0.4)]"
              >Launch Session</button>
              <button onClick={() => setIsEditing(!isEditing)} className="bg-zinc-950 hover:bg-zinc-800 text-white text-[10px] font-black uppercase tracking-widest py-3 px-4 sm:px-5 rounded-xl sm:rounded-2xl border border-zinc-800">{isEditing ? 'Cancel' : 'Settings'}</button>
            </div>
          </div>

          <div className="p-4 sm:p-8">
            {isEditing ? (
              <div className="space-y-12">
                <form onSubmit={handleUpdate} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div><label className="block text-zinc-500 text-xs font-bold uppercase mb-2">Phone</label><input className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white outline-none focus:border-blue-500" value={editData.phone || ''} onChange={(e) => setEditData({...editData, phone: e.target.value})} /></div>
                      <div><label className="block text-zinc-500 text-xs font-bold uppercase mb-2">Goal Weight</label><input type="number" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white outline-none focus:border-blue-500" value={editData.goalWeight || ''} onChange={(e) => setEditData({...editData, goalWeight: e.target.value})} /></div>
                    </div>
                    <div className="space-y-4">
                      <div><label className="block text-zinc-500 text-xs font-bold uppercase mb-2">Current Weight</label><input type="number" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white outline-none focus:border-blue-500" value={editData.initialWeight || ''} onChange={(e) => setEditData({...editData, initialWeight: e.target.value})} /></div>
                      <div><label className="block text-zinc-500 text-xs font-bold uppercase mb-2">Injuries / Notes</label><textarea className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white h-32 resize-none outline-none focus:border-blue-500" value={editData.injuries || ''} onChange={(e) => setEditData({...editData, injuries: e.target.value})} /></div>
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-zinc-500 text-xs font-bold uppercase mb-3">Training Focus (Tags)</label>
                    <div className="flex flex-wrap gap-2">
                      {['Strength', 'Fat Loss', 'Muscle Gain', 'Powerlifting', 'Rehab'].map((tag) => (
                        <button
                          key={tag} type="button" onClick={() => toggleTag(tag)}
                          className={`px-4 py-2 rounded-xl text-[10px] font-black border transition-all ${editData.tags?.includes(tag) ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg' : 'bg-zinc-950 text-zinc-500 border-zinc-800 hover:border-zinc-700'}`}
                        >
                          {tag.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-6 border-t border-zinc-800/50">
                    <label className="block text-zinc-500 text-xs font-bold uppercase mb-3">Custom Segment Tags</label>
                    <div className="flex gap-2 mb-3">
                      <input 
                        type="text" 
                        value={customTagInput} 
                        onChange={(e) => setCustomTagInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomTag())}
                        placeholder="E.G. POST-SURGERY" 
                        className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 focus:border-indigo-600 outline-none text-white text-xs font-bold uppercase" 
                      />
                      <button type="button" onClick={addCustomTag} className="bg-zinc-800 hover:bg-zinc-700 text-indigo-400 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">Add</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {editData.customTags?.map((tag) => (
                        <div key={tag} className="flex items-center gap-2 bg-indigo-600/10 border border-indigo-500/30 text-indigo-400 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest">
                          {tag}
                          <button type="button" onClick={() => removeCustomTag(tag)} className="hover:text-rose-500 transition-colors">
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl shadow-lg mt-6">Save Changes</button>
                </form>

                <div className="pt-8 border-t border-zinc-800/50">
                  <h3 className="text-rose-500/80 text-[10px] font-black uppercase tracking-[0.3em] mb-4 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span> Danger Zone
                  </h3>
                  <p className="text-xs text-slate-400 mb-6 font-medium">Irreversible actions for this athlete's record.</p>
                  <div className="flex flex-wrap gap-4">
                    <button 
                      type="button"
                      onClick={handleToggleStatus} 
                      className="bg-slate-950 hover:bg-indigo-950 text-indigo-400 text-[10px] font-black uppercase tracking-widest py-3.5 px-6 rounded-2xl border border-slate-800 hover:border-indigo-500/40 transition-all"
                    >
                      {client.status === 'archived' ? 'Restore Athlete to Roster' : 'Archive Athlete'}
                    </button>
                    <button 
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsDeleteModalOpen(true);
                      }} 
                      className="bg-rose-950/40 hover:bg-rose-900/60 text-rose-400 hover:text-rose-200 text-[10px] font-black uppercase tracking-widest py-3.5 px-6 rounded-2xl border border-rose-500/30 hover:border-rose-500/60 transition-all shadow-lg shadow-rose-950/50 flex items-center gap-2"
                    >
                      <Trash2 size={14} /> Delete Athlete Permanently
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-zinc-950 p-5 rounded-[2rem] border border-zinc-800/50 text-center"><p className="text-zinc-500 text-[9px] font-black uppercase tracking-widest mb-2">Body Weight</p><p className="text-lg font-black italic text-blue-500">{stats?.current || client.initialWeight} {client.unitPreference}</p></div>
                <div className="bg-zinc-950 p-5 rounded-[2rem] border border-zinc-800/50 flex flex-col justify-center"><div className="flex justify-between items-end mb-2"><p className="text-zinc-500 text-[9px] font-black uppercase tracking-widest">Goal Progress</p><span className="text-xs font-black italic text-indigo-400">{Math.round(stats?.progressPercentage || 0)}%</span></div><div className="w-full bg-zinc-900 rounded-full h-2 overflow-hidden"><div className="h-full bg-indigo-600" style={{ width: `${Math.min(100, stats?.progressPercentage || 0)}%` }}></div></div></div>
                <div className="bg-zinc-950 p-5 rounded-[2rem] border border-zinc-800/50 text-center"><p className="text-zinc-500 text-[9px] font-black uppercase tracking-widest mb-1">Fuel Target</p><p className="text-xl font-black italic">{client.caloriesTarget || '--'} KCAL</p></div>
                <div className="bg-zinc-950 p-5 rounded-[2rem] border border-zinc-800/50 text-center"><p className="text-zinc-500 text-[9px] font-black uppercase tracking-widest mb-1">Gap To Goal</p><p className="text-2xl font-black italic text-emerald-500">{stats?.remaining || '--'}</p></div>
                {personalBests.length > 0 && (
                  <div className="md:col-span-4 mt-4">
                    <h3 className="text-zinc-400 text-sm font-bold uppercase mb-4 flex items-center gap-2">★ Strength Personal Records</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {personalBests.slice(0, 8).map((pb, idx) => (
                        <div key={idx} className="bg-zinc-800/30 border border-zinc-800 p-3 rounded-xl"><p className="text-[10px] text-zinc-500 font-bold uppercase truncate mb-1">{pb.name}</p><div className="flex justify-between items-end"><span className="text-xl font-black italic text-white">{pb.weight}{client.unitPreference}</span><span className="text-[10px] font-black text-blue-500 bg-blue-500/10 px-1.5 rounded">{Math.round(pb.e1rm)}</span></div></div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {!isEditing && (
              <div className="mt-8 pt-8 border-t border-zinc-800/50">
                <div className="bg-zinc-950/40 border border-zinc-800/60 p-6 rounded-[2rem] flex flex-col md:flex-row justify-between items-center gap-6 group hover:border-indigo-500/30 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 flex items-center justify-center text-indigo-500"><Target size={24} /></div>
                    <div><p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em] mb-0.5">Active Programming</p><h4 className="text-xl font-black italic uppercase tracking-tight text-white leading-none">{activeAssignment ? activeAssignment.programName : 'No Blueprint Assigned'}</h4>
                      {activeAssignment && (
                        <div className="flex items-center gap-4 mt-3">
                          <p className="text-indigo-400 text-[9px] font-bold uppercase tracking-widest flex items-center gap-2"><Clock size={10} /> {activeAssignment.durationWeeks} Weeks</p>
                          {activeAssignmentStats && <p className="text-white text-[9px] font-black uppercase tracking-widest border-l border-zinc-800 pl-4">{activeAssignmentStats.completed} / {activeAssignmentStats.total} SESSIONS</p>}
                          <button onClick={handleUnassignProgram} className="text-rose-500 hover:text-rose-400 text-[8px] font-black uppercase border-l border-zinc-800 pl-4"><X size={10} strokeWidth={3} /> End Block</button>
                        </div>
                      )}
                    </div>
                  </div>
                  <button onClick={openAssignModal} className="bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase py-4 px-8 rounded-xl"> {activeAssignment ? 'Update Block' : 'Assign Blueprint'}</button>
                </div>
              </div>
            )}

            {/* Performance Targets Section */}
            {!isEditing && (
              <div className="mt-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-zinc-400 text-sm font-bold uppercase flex items-center gap-2">🎯 Lift Targets</h3>
                  <button 
                    onClick={() => setIsGoalModalOpen(true)}
                    className="text-[10px] font-black text-indigo-400 hover:text-white uppercase tracking-widest transition-colors"
                  >+ New Target</button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {performanceGoals.length > 0 ? performanceGoals.map((goal) => {
                    // Type-aware progress calculation
                    const progress = (() => {
                      if (goal.status === 'completed') return 100;
                      if (goal.type === 'performance' || !goal.type) {
                        const pb = personalBests.find(p => p.name.toLowerCase() === (goal.title || goal.exercise || '').toLowerCase());
                        return pb ? Math.min(100, Math.round((pb.weight / goal.target) * 100)) : 0;
                      }
                      if (goal.type === 'habit') {
                        const start = toJsDate(goal.createdAt) || new Date();
                        const logged = sessions.filter(s => {
                          const sDate = toJsDate(s.date);
                          return sDate && sDate >= start;
                        }).length;
                        const total = (goal.target || 0) * (goal.duration || 1);
                        return total > 0 ? Math.min(100, Math.round((logged / total) * 100)) : 0;
                      }
                      if (goal.type === 'body_comp' && (goal.title || '').toLowerCase().includes('weight')) {
                        const current = stats?.current || parseFloat(client.initialWeight) || 0;
                        if (current === 0 || !goal.target) return 0;
                        return Math.min(100, Math.round((current / goal.target) * 100));
                      }
                      return 0;
                    })();

                    return (
                      <div key={goal.id} className="bg-zinc-800/20 border border-zinc-800 p-4 rounded-2xl relative overflow-hidden group">
                        <div className="flex justify-between items-start mb-2">
                          <p className="text-[10px] text-zinc-500 font-bold uppercase truncate pr-4">
                            {goal.title || goal.exercise}
                          </p>
                          <div className="flex items-center gap-1">
                             {progress >= 100 && <Star size={12} className="text-amber-500 fill-amber-500" />}
                             <button 
                               onClick={() => handleCompleteGoal(goal.id, goal.status)}
                               className={`p-1 rounded transition-colors ${goal.status === 'completed' ? 'text-emerald-500' : 'text-zinc-700 hover:text-emerald-400'}`}
                             >
                               <Check size={12} strokeWidth={4} />
                             </button>
                          </div>
                        </div>
                        <div className="flex justify-between items-end mb-3">
                          <span className="text-xl font-black italic">{goal.target || '--'}<span className="text-[10px] ml-0.5 opacity-50 not-italic">{goal.unit}</span></span>
                          <span className={`text-[10px] font-black ${progress >= 100 ? 'text-emerald-500' : 'text-indigo-400'}`}>{progress}%</span>
                        </div>
                        {goal.type !== 'milestone' && (
                          <div className="w-full h-1 bg-zinc-900 rounded-full overflow-hidden">
                          <div className={`h-full transition-all duration-1000 ${progress >= 100 ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-indigo-600'}`} style={{ width: `${progress}%` }}></div>
                        </div>
                        )}
                        <button 
                          onClick={async () => { if(window.confirm("Remove target?")) await deleteDoc(doc(db, 'clients', clientId, 'performanceGoals', goal.id)) }}
                          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 text-zinc-600 hover:text-rose-500"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    );
                  }) : (
                    <div className="col-span-full py-6 border border-dashed border-zinc-800 rounded-2xl flex items-center justify-center">
                      <p className="text-zinc-600 text-[10px] font-bold uppercase tracking-widest italic">No performance targets set</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-10">
          <div className="bg-zinc-900 border border-zinc-800 rounded-[2.5rem] overflow-hidden shadow-2xl p-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
              <div><h2 className="text-2xl font-black uppercase italic tracking-tighter text-white">Performance Intelligence</h2></div>
              <div className="flex bg-zinc-950 border border-zinc-800 p-1 rounded-xl">
                {['weight', 'volume', 'nutrition'].map(m => <button key={m} onClick={() => setChartMode(m)} className={`px-4 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${chartMode === m ? 'bg-indigo-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}>{m}</button>)}
              </div>
            </div>
            <div className="h-[380px] w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartMode === 'weight' ? weightData : chartMode === 'volume' ? volumeData : nutritionData}>
                  <CartesianGrid strokeDasharray="1 8" stroke="#27272a" vertical={false} />
                  <XAxis dataKey="chartKey" tickFormatter={v => v.split('-')[0]} stroke="#52525b" fontSize={10} axisLine={false} tickLine={false} />
                  <YAxis width={45} stroke="#52525b" fontSize={10} axisLine={false} tickLine={false} domain={chartMode === 'weight' ? chartDomain : ['auto', 'auto']} />
                  <Tooltip contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', borderRadius: '12px' }} />
                  {chartMode === 'weight' && client.goalWeight && <ReferenceLine y={parseFloat(client.goalWeight)} stroke="#10b981" strokeDasharray="4 4" />}
                  <Line type="monotone" dataKey={chartMode === 'volume' ? "volume" : chartMode === 'nutrition' ? "calories" : "weight"} stroke={chartMode === 'volume' ? "#10b981" : "#6366f1"} strokeWidth={4} dot={{ r: 5 }} />
                  {chartMode === 'nutrition' && <Line type="monotone" dataKey="protein" stroke="#6366f1" strokeWidth={4} dot={{ r: 5 }} />}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div id="portal-preview-section" className="mt-8 scroll-mt-24">
          <div className="flex items-center gap-8 border-b border-zinc-800 mb-8 overflow-x-auto no-scrollbar">
            <button onClick={() => setHistoryTab('workouts')} className={`pb-4 text-xs font-black uppercase tracking-[0.2em] transition-all border-b-2 ${historyTab === 'workouts' ? 'border-indigo-500 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}>Live Sessions</button>
            <button onClick={() => setHistoryTab('programming')} className={`pb-4 text-xs font-black uppercase tracking-[0.2em] transition-all border-b-2 ${historyTab === 'programming' ? 'border-indigo-500 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}>Programming History</button>
            <button onClick={() => setHistoryTab('portal')} className={`pb-4 text-xs font-black uppercase tracking-[0.2em] transition-all border-b-2 flex items-center gap-2 ${historyTab === 'portal' ? 'border-purple-500 text-purple-300' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}>
              <Sparkles size={14} className="text-purple-400" /> Client Portal Preview
            </button>
          </div>

          {historyTab === 'workouts' ? (
            <div className="space-y-4">
              {filteredSessions.map(session => (
                <div key={session.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
                  <div onClick={() => setExpandedSession(expandedSession === session.id ? null : session.id)} className="p-6 flex justify-between items-center cursor-pointer hover:bg-zinc-800/50">
                    <div>
                      <p className="text-white font-bold text-lg">{toJsDate(session.date)?.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) || 'Logged Session'}</p>
                      <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mt-1">{session.exercises.length} Exercises • {session.duration || '--'} MIN</p>
                    </div>
                    <div className="text-indigo-500 font-black uppercase text-xs tracking-widest bg-indigo-500/10 px-3 py-1 rounded-full border border-indigo-500/20">{expandedSession === session.id ? 'Close' : 'View Details'}</div>
                  </div>
                  {expandedSession === session.id && (
                    <div className="p-6 border-t border-zinc-800 bg-zinc-950/50 space-y-6 relative">
                      <button onClick={(e) => { e.stopPropagation(); handleDeleteSession(session.id); }} className="absolute top-6 right-6 text-rose-500 text-xs font-bold uppercase">Delete Session</button>
                      {session.exercises.map((ex, idx) => (
                        <div key={idx} className="space-y-2">
                          <h4 className="text-indigo-400 font-bold uppercase text-sm">{ex.name}</h4>
                          <div className="flex flex-wrap gap-2">
                            {ex.sets.map((set, sIdx) => (
                              <div key={sIdx} className="bg-zinc-800 px-3 py-1 rounded-lg text-xs"><span className="text-zinc-500 mr-1">S{sIdx+1}:</span><span className="text-white font-bold">{set.weight}{client.unitPreference} x {set.reps}</span></div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : historyTab === 'programming' ? (
            <div className="space-y-4">
              <div className="flex justify-between items-end mb-6 px-2">
                <h2 className="text-2xl font-black uppercase italic tracking-tighter">Blueprints History</h2>
                <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">Cycle Archives</p>
              </div>
              
              {assignmentsWithStats.length > 0 ? (
                assignmentsWithStats.map(a => (
                  <div key={a.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 hover:border-indigo-500/30 transition-all group">
                    <div className="flex flex-col md:flex-row justify-between md:items-center gap-6">
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border ${a.status === 'active' ? 'bg-indigo-600/10 border-indigo-500/20 text-indigo-500' : 'bg-zinc-950 border-zinc-800 text-zinc-600'}`}>
                          {a.status === 'active' ? <Star size={24} /> : <History size={24} />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="text-xl font-black italic uppercase text-white leading-none">{a.programName}</h4>
                            {a.status === 'active' && <span className="bg-indigo-500/10 text-indigo-400 text-[8px] font-black px-1.5 py-0.5 rounded border border-indigo-400/20 uppercase">Active</span>}
                          </div>
                          <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-[0.2em]">
                            Launched: {a.startDate} • {a.durationWeeks} Weeks
                          </p>
                        </div>
                      </div>

                      <div className="flex-1 max-w-xs">
                        <div className="flex justify-between items-end mb-2">
                          <span className="text-zinc-500 text-[10px] font-black uppercase tracking-widest">Compliance</span>
                          <span className="text-white font-black italic text-xs">{a.percentage}%</span>
                        </div>
                        <div className="w-full h-1 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                          <div 
                            className={`h-full transition-all duration-1000 ${a.percentage >= 80 ? 'bg-emerald-500' : a.status === 'active' ? 'bg-indigo-600' : 'bg-zinc-700'}`}
                            style={{ width: `${a.percentage}%` }}
                          ></div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-zinc-500 text-[9px] font-black uppercase tracking-widest mb-1">Utilization</p>
                        <p className="text-white font-black italic text-lg leading-none">
                          {a.completed} / {a.total} <span className="text-[10px] text-zinc-600 not-italic">SESSIONS</span>
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-20 border-2 border-dashed border-zinc-800 rounded-[3rem]">
                  <ScrollText size={48} className="text-zinc-800 mx-auto mb-4" />
                  <p className="text-zinc-600 font-black uppercase text-xs tracking-widest italic">No assignment history found.</p>
                </div>
              )}
            </div>
          ) : (
            /* ATHLETE SELF-SERVICE PORTAL PREVIEW */
            <div className="space-y-8 bg-zinc-950/80 border border-purple-900/40 p-6 sm:p-8 rounded-[2.5rem] backdrop-blur-xl">
              {/* Athlete Portal Banner */}
              <div className="bg-gradient-to-r from-purple-950/60 via-zinc-900 to-indigo-950/60 border border-purple-500/30 p-6 sm:p-8 rounded-3xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-5 z-10">
                  <div className="relative shrink-0">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-3xl font-black text-white border-2 border-purple-400 shadow-2xl">
                      {client.name ? client.name.charAt(0) : 'A'}
                    </div>
                    <span className="absolute -bottom-2 -right-2 bg-amber-500 text-black text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg flex items-center gap-1 border border-amber-300">
                      <Flame size={12} className="fill-black" /> {streakDays} Day Streak
                    </span>
                  </div>
                  <div>
                    <span className="bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full flex items-center gap-1 w-fit">
                      <User size={10} /> {client.tags?.[0] || 'Strength Athlete'}
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-black italic uppercase tracking-tight text-white mt-2">
                      {client.name} <span className="text-purple-400 font-normal text-sm not-italic ml-2">(Portal Mode)</span>
                    </h2>
                    <p className="text-zinc-400 text-xs mt-1 flex items-center gap-2">
                      <ShieldCheck size={12} className="text-emerald-400" /> Self-Service Client Portal Preview
                    </p>
                    <button 
                      type="button"
                      onClick={() => navigate(`/portal?client=${clientId}`)}
                      className="mt-3 bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl transition-all shadow-lg shadow-purple-600/30 flex items-center gap-2 w-fit"
                    >
                      Open Full Portal Page <ExternalLink size={12} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3 z-10 w-full md:w-auto">
                  <div className="bg-zinc-950/80 border border-purple-500/20 p-4 rounded-2xl text-center flex-1 md:flex-none min-w-[100px]">
                    <p className="text-zinc-500 text-[9px] font-black uppercase tracking-wider">Verified PRs</p>
                    <p className="text-2xl font-black italic text-amber-400 mt-1">{clientPRs.length}</p>
                  </div>
                  <div className="bg-zinc-950/80 border border-purple-500/20 p-4 rounded-2xl text-center flex-1 md:flex-none min-w-[100px]">
                    <p className="text-zinc-500 text-[9px] font-black uppercase tracking-wider">Completed</p>
                    <p className="text-2xl font-black italic text-emerald-400 mt-1">{sessions.length} Logs</p>
                  </div>
                  <div className="bg-zinc-950/80 border border-purple-500/20 p-4 rounded-2xl text-center flex-1 md:flex-none min-w-[100px]">
                    <p className="text-zinc-500 text-[9px] font-black uppercase tracking-wider">Badges</p>
                    <p className="text-2xl font-black italic text-purple-400 mt-1">{earnedBadges.length}</p>
                  </div>
                </div>
              </div>

              {/* Sub Navigation Bar */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-zinc-800">
                {[
                  { id: 'overview', label: 'Overview', icon: <Activity size={14} /> },
                  { id: 'prs', label: `Trophy Room (${clientPRs.length})`, icon: <Trophy size={14} /> },
                  { id: 'badges', label: `Badges (${earnedBadges.length})`, icon: <Award size={14} /> },
                  { id: 'history', label: `Session Logs (${sessions.length})`, icon: <Clock size={14} /> }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setPortalSubTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all shrink-0 ${
                      portalSubTab === tab.id
                        ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                        : 'bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    {tab.icon}
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* SUB TAB: OVERVIEW */}
              {portalSubTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Trophy Room Highlights */}
                  <div className="lg:col-span-2 bg-zinc-900/60 border border-zinc-800 p-6 rounded-3xl">
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h3 className="text-xl font-black italic uppercase tracking-tight flex items-center gap-2 text-white">
                          <Trophy size={20} className="text-amber-400" /> Trophy Room & Peak Lifts
                        </h3>
                        <p className="text-zinc-400 text-xs mt-0.5">Verified personal records and proof recordings</p>
                      </div>
                      <button 
                        onClick={() => setPortalSubTab('prs')}
                        className="text-xs font-bold text-purple-400 hover:underline flex items-center gap-1"
                      >
                        View All <ChevronRight size={16} />
                      </button>
                    </div>

                    {clientPRs.length === 0 ? (
                      <div className="text-center py-10 border border-dashed border-zinc-800 rounded-2xl">
                        <Award size={36} className="text-zinc-600 mx-auto mb-2" />
                        <p className="text-zinc-400 text-xs font-bold">No verified personal records logged yet for {client.name}</p>
                        <p className="text-zinc-500 text-[10px] mt-1">PRs logged during live sessions will automatically populate here!</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {clientPRs.slice(0, 4).map(pr => (
                          <div key={pr.id} className="bg-zinc-950 border border-zinc-800 p-4 rounded-2xl relative group hover:border-purple-500/50 transition-all">
                            <div className="flex justify-between items-start mb-2">
                              <span className="text-[10px] font-black uppercase text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded">
                                {pr.category || 'Lift'}
                              </span>
                              <span className="text-[10px] text-zinc-500 font-bold">{pr.date}</span>
                            </div>
                            <h4 className="text-base font-black italic text-white uppercase">{pr.exercise}</h4>
                            <div className="flex items-baseline gap-2 mt-2">
                              <span className="text-2xl font-black italic text-amber-300">{pr.weight}{pr.unit || client.unitPreference}</span>
                              <span className="text-xs text-zinc-400 font-bold">× {pr.reps} {pr.reps === 1 ? 'rep' : 'reps'}</span>
                            </div>

                            <div className="mt-3 pt-3 border-t border-zinc-800/80 flex items-center justify-between">
                              <button
                                onClick={() => setSelectedCertPR(pr)}
                                className="text-[10px] font-bold text-zinc-300 hover:text-purple-400 flex items-center gap-1"
                              >
                                <Share2 size={12} /> PR Certificate
                              </button>
                              {pr.videoUrl && (
                                <button
                                  onClick={() => setVideoModalUrl(pr.videoUrl)}
                                  className="text-[10px] font-bold text-indigo-400 hover:text-white flex items-center gap-1"
                                >
                                  <Play size={12} /> Proof Video
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Badges Preview Column */}
                  <div className="bg-zinc-900/60 border border-zinc-800 p-6 rounded-3xl">
                    <h3 className="text-xl font-black italic uppercase tracking-tight flex items-center gap-2 text-white mb-4">
                      <Award size={20} className="text-purple-400" /> Milestones & Badges
                    </h3>
                    <div className="space-y-3">
                      {earnedBadges.map(b => (
                        <div key={b.id} className="bg-zinc-950 border border-zinc-800 p-3 rounded-2xl flex items-center gap-3">
                          <span className="text-2xl bg-purple-500/10 p-2 rounded-xl border border-purple-500/20">{b.icon}</span>
                          <div>
                            <h5 className="text-xs font-black uppercase text-white">{b.title}</h5>
                            <p className="text-[10px] text-zinc-400">{b.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* SUB TAB: PR TROPHY ROOM */}
              {portalSubTab === 'prs' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-xl font-black italic uppercase text-white flex items-center gap-2">
                      <Trophy size={20} className="text-amber-400" /> All Personal Records
                    </h3>
                    <span className="text-xs text-zinc-400 font-bold">{clientPRs.length} Total Verified PRs</span>
                  </div>

                  {clientPRs.length === 0 ? (
                    <div className="text-center py-16 border border-dashed border-zinc-800 rounded-3xl">
                      <Trophy size={48} className="text-zinc-700 mx-auto mb-3" />
                      <p className="text-zinc-400 text-sm font-bold">No verified personal records logged yet.</p>
                      <p className="text-zinc-500 text-xs mt-1">PRs added in the Records module or completed workouts will show up here.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {clientPRs.map(pr => (
                        <div key={pr.id} className="bg-zinc-950 border border-zinc-800 p-5 rounded-2xl relative group hover:border-purple-500/50 transition-all">
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-[10px] font-black uppercase text-purple-400 bg-purple-500/10 px-2.5 py-0.5 rounded-full border border-purple-500/20">
                              {pr.category || 'Lift'}
                            </span>
                            <span className="text-[10px] text-zinc-500 font-bold">{pr.date}</span>
                          </div>
                          <h4 className="text-lg font-black italic text-white uppercase">{pr.exercise}</h4>
                          <div className="flex items-baseline gap-2 mt-2">
                            <span className="text-3xl font-black italic text-amber-300">{pr.weight}{pr.unit || client.unitPreference}</span>
                            <span className="text-xs text-zinc-400 font-bold">× {pr.reps} {pr.reps === 1 ? 'rep' : 'reps'}</span>
                          </div>
                          {pr.notes && <p className="text-xs text-zinc-400 mt-3 italic bg-zinc-900/50 p-2 rounded-lg border border-zinc-800">{pr.notes}</p>}

                          <div className="mt-4 pt-3 border-t border-zinc-800 flex items-center justify-between">
                            <button
                              onClick={() => setSelectedCertPR(pr)}
                              className="text-xs font-bold text-zinc-300 hover:text-purple-400 flex items-center gap-1.5"
                            >
                              <Share2 size={14} /> Certificate
                            </button>
                            {pr.videoUrl && (
                              <button
                                onClick={() => setVideoModalUrl(pr.videoUrl)}
                                className="text-xs font-bold text-indigo-400 hover:text-white flex items-center gap-1.5"
                              >
                                <Play size={14} /> Video Proof
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SUB TAB: BADGES */}
              {portalSubTab === 'badges' && (
                <div className="space-y-6">
                  <h3 className="text-xl font-black italic uppercase text-white flex items-center gap-2">
                    <Award size={20} className="text-purple-400" /> Milestone Achievement Showcase
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {earnedBadges.map(badge => (
                      <div key={badge.id} className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-purple-500/30 p-6 rounded-3xl flex items-center gap-4 relative overflow-hidden group">
                        <div className="text-4xl bg-purple-500/10 p-3 rounded-2xl border border-purple-500/20 shrink-0">
                          {badge.icon}
                        </div>
                        <div>
                          <span className="text-[9px] font-black uppercase text-purple-400 tracking-widest">UNLOCKED</span>
                          <h4 className="text-base font-black italic text-white uppercase">{badge.title}</h4>
                          <p className="text-xs text-zinc-400 mt-1">{badge.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SUB TAB: HISTORY */}
              {portalSubTab === 'history' && (
                <div className="space-y-4">
                  <h3 className="text-xl font-black italic uppercase text-white flex items-center gap-2">
                    <Clock size={20} className="text-indigo-400" /> Logged Workout History
                  </h3>
                  {sessions.length === 0 ? (
                    <div className="text-center py-12 border border-dashed border-zinc-800 rounded-3xl">
                      <Clock size={40} className="text-zinc-700 mx-auto mb-2" />
                      <p className="text-zinc-400 text-xs font-bold">No completed workout logs found for this athlete.</p>
                    </div>
                  ) : (
                    sessions.map(s => (
                      <div key={s.id} className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div>
                          <h4 className="text-base font-bold text-white">{toJsDate(s.date)?.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) || 'Logged Session'}</h4>
                          <p className="text-xs text-zinc-400 mt-1">{s.exercises.length} Exercises • {s.duration || '--'} MIN</p>
                        </div>
                        <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full flex items-center gap-1">
                          <CheckCircle2 size={12} /> Logged
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {isAssignModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl relative">
            <button onClick={() => setIsAssignModalOpen(false)} className="absolute top-8 right-8 text-zinc-500 hover:text-white"><X size={24} /></button>
            <h2 className="text-3xl font-black italic uppercase text-white mb-2">Assign <span className="text-indigo-600">Program</span></h2>
            <div className="grid grid-cols-2 gap-4 mb-8">
              <div><label className="block text-zinc-500 text-[10px] font-black uppercase mb-2">Launch Date</label><input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm" /></div>
              <div><label className="block text-zinc-500 text-[10px] font-black uppercase mb-2">Weeks</label><select value={durationWeeks} onChange={e => setDurationWeeks(e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm"><option value="4">4 Weeks</option><option value="8">8 Weeks</option><option value="12">12 Weeks</option></select></div>
            </div>
            <div className="space-y-3 mb-8">
              <label className="block text-zinc-500 text-[10px] font-black uppercase">Training Days</label>
              <div className="flex justify-between gap-1">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                  <button key={day} onClick={() => setSelectedDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day])} className={`flex-1 py-3 rounded-xl text-[10px] font-black border ${selectedDays.includes(day) ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-zinc-950 text-zinc-500 border-zinc-800'}`}>{day[0]}</button>
                ))}
              </div>
            </div>
            <div className="space-y-3 max-h-[40vh] overflow-y-auto custom-scrollbar">
              {availablePrograms.map(prog => (
                <button key={prog.id} onClick={() => setSelectedProgramToAssign(prog)} className={`w-full flex items-center justify-between p-5 rounded-2xl border ${selectedProgramToAssign?.id === prog.id ? 'bg-indigo-600/20 border-indigo-500/50' : 'bg-zinc-950 border-zinc-800'}`}><p className="text-white font-bold text-sm">{prog.name}</p><ChevronRight size={16} /></button>
              ))}
            </div>
            <button onClick={handleAssignProgram} disabled={!selectedProgramToAssign} className="w-full bg-indigo-600 hover:bg-indigo-500 py-4 rounded-2xl text-[10px] font-black uppercase mt-8">Confirm Assignment</button>
          </div>
        </div>
      )}

      {/* New Goal Modal */}
      {isGoalModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-sm rounded-[2.5rem] p-10 shadow-2xl relative">
            <button onClick={() => setIsGoalModalOpen(false)} className="absolute top-8 right-8 text-zinc-500 hover:text-white transition-colors">
              <X size={24} />
            </button>
            <h2 className="text-3xl font-black italic uppercase text-white mb-6">Set <span className="text-indigo-600">Target</span></h2>
            
            <div className="flex gap-1 mb-8 bg-zinc-950 p-1 rounded-2xl border border-zinc-800">
              {['performance', 'body_comp', 'habit', 'milestone'].map(t => (
                <button 
                  key={t} type="button"
                  onClick={() => setNewGoalData(prev => ({ 
                    ...prev, 
                    type: t, 
                    unit: t === 'body_comp' ? '%' : t === 'habit' ? 'Sess/Wk' : (client?.unitPreference || 'kg') 
                  }))}
                  className={`flex-1 py-2 rounded-xl text-[7px] font-black uppercase tracking-widest border transition-all ${newGoalData.type === t ? 'bg-indigo-600 border-indigo-400 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
                >
                  {t.replace('_', ' ')}
                </button>
              ))}
            </div>

            <form onSubmit={handleAddGoal} className="space-y-6">
              {newGoalData.type === 'performance' ? (
                <div>
                  <label className="block text-zinc-500 text-[10px] font-black uppercase tracking-widest mb-2">Exercise</label>
                  <input 
                    list="exercise-suggestions" placeholder="E.G. SQUAT" value={newGoalData.exercise} onChange={e => setNewGoalData({...newGoalData, exercise: e.target.value})}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white font-bold uppercase text-sm focus:border-indigo-600 outline-none"
                  />
                  <datalist id="exercise-suggestions">
                    {personalBests.map(pb => <option key={pb.name} value={pb.name.toUpperCase()} />)}
                  </datalist>
                </div>
              ) : (
                <div>
                  <label className="block text-zinc-500 text-[10px] font-black uppercase tracking-widest mb-2">Goal Title</label>
                  <input 
                    placeholder="E.G. HALF MARATHON" value={newGoalData.title} onChange={e => setNewGoalData({...newGoalData, title: e.target.value})}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white font-bold uppercase text-sm focus:border-indigo-600 outline-none"
                  />
                </div>
              )}

              {newGoalData.type !== 'milestone' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-zinc-500 text-[10px] font-black uppercase tracking-widest mb-2">{newGoalData.type === 'habit' ? 'Sess / Wk' : 'Target'}</label>
                    <input type="number" placeholder="0" value={newGoalData.target} onChange={e => setNewGoalData({...newGoalData, target: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white font-black italic text-xl focus:border-indigo-600 outline-none" />
                  </div>
                  <div>
                    <label className="block text-zinc-500 text-[10px] font-black uppercase tracking-widest mb-2">{newGoalData.type === 'habit' ? 'Duration (Wks)' : 'Unit'}</label>
                    <input 
                      type={newGoalData.type === 'habit' ? 'number' : 'text'} 
                      value={newGoalData.type === 'habit' ? newGoalData.duration : newGoalData.unit} 
                      onChange={e => setNewGoalData({...newGoalData, [newGoalData.type === 'habit' ? 'duration' : 'unit']: e.target.value})} 
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm focus:border-indigo-600 outline-none" 
                    />
                  </div>
                </div>
              )}
              <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-indigo-600/20">Establish Target</button>
            </form>
          </div>
        </div>
      )}

      {/* Official PR Certificate Modal */}
      {selectedCertPR && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
          <div className="bg-gradient-to-b from-slate-900 via-slate-950 to-purple-950 border-2 border-amber-500/40 w-full max-w-lg rounded-3xl p-8 sm:p-10 shadow-2xl relative text-center">
            <button 
              onClick={() => setSelectedCertPR(null)} 
              className="absolute top-6 right-6 text-slate-400 hover:text-white transition-colors"
            >
              <X size={24} />
            </button>

            <div className="w-16 h-16 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center justify-center text-amber-400 mx-auto mb-4">
              <Trophy size={32} />
            </div>

            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
              Official Personal Record Certificate
            </span>

            <h3 className="text-2xl sm:text-3xl font-black italic uppercase text-white mt-4 tracking-tight">
              {selectedCertPR.exercise}
            </h3>

            <div className="my-6 py-6 border-y border-amber-500/20 bg-slate-900/50 rounded-2xl">
              <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Awarded To</p>
              <p className="text-2xl sm:text-3xl font-black text-amber-300 italic uppercase">{client.name}</p>

              <div className="mt-4 flex justify-center items-baseline gap-2">
                <span className="text-4xl sm:text-5xl font-black italic text-white">{selectedCertPR.weight}{selectedCertPR.unit || client.unitPreference}</span>
                <span className="text-sm font-bold text-amber-400">× {selectedCertPR.reps} {selectedCertPR.reps === 1 ? 'REP' : 'REPS'}</span>
              </div>
            </div>

            <div className="flex justify-between items-center text-left text-xs text-slate-400 mb-6">
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-500">Date Logged</p>
                <p className="font-bold text-slate-200">{selectedCertPR.date}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase font-bold text-slate-500">Coach Stamp</p>
                <p className="font-bold text-emerald-400 flex items-center gap-1 justify-end">
                  <ShieldCheck size={14} /> VERIFIED
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => handleDownloadCertificate(selectedCertPR)}
                className="flex-1 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-black uppercase tracking-wider text-xs py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all"
              >
                <Download size={16} /> Save / Download PNG
              </button>
              <button
                onClick={() => window.print()}
                className="bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold uppercase text-xs px-5 py-3.5 rounded-xl border border-slate-800"
              >
                Print
              </button>
              <button
                onClick={() => setSelectedCertPR(null)}
                className="bg-slate-900 hover:bg-slate-800 text-slate-500 hover:text-slate-300 font-bold uppercase text-xs px-4 py-3.5 rounded-xl border border-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT TOAST NOTIFICATION */}
      {exportToast && (
        <div className="fixed bottom-6 right-6 z-[200] bg-emerald-500 text-slate-950 px-5 py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider shadow-2xl flex items-center gap-3 animate-bounce border border-emerald-300">
          <CheckCircle2 size={18} />
          <span>{exportToast}</span>
        </div>
      )}

      {/* Video Proof Modal */}
      {videoModalUrl && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-3xl rounded-3xl p-6 shadow-2xl relative">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-black uppercase italic text-white flex items-center gap-2">
                <Video size={18} className="text-indigo-400" /> Proof Recording
              </h3>
              <button 
                onClick={() => setVideoModalUrl(null)} 
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="aspect-video w-full bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center">
              {getEmbedUrl(videoModalUrl)?.includes('youtube.com') || getEmbedUrl(videoModalUrl)?.includes('youtu.be') ? (
                <iframe
                  src={getEmbedUrl(videoModalUrl)}
                  title="Lift Proof"
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                ></iframe>
              ) : (
                <div className="text-center p-8">
                  <Play size={48} className="text-indigo-500 mx-auto mb-4 animate-bounce" />
                  <p className="text-slate-300 font-bold text-sm mb-2">Video Proof Link</p>
                  <a
                    href={videoModalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2 rounded-xl transition-all"
                  >
                    Watch Proof Video <Play size={12} />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Custom Permanent Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[150] flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/30 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-500 flex items-center justify-center flex-shrink-0">
                <Trash2 size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black italic uppercase text-white tracking-tight">Delete Athlete?</h3>
                <p className="text-xs text-slate-400 font-bold mt-1">This action is permanent and cannot be undone.</p>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
              <p className="text-slate-300 font-bold">Athlete: <span className="text-rose-400">{client?.name || 'Selected Athlete'}</span></p>
              <p className="text-slate-400 text-[11px]">Deleting this athlete will remove their profile, training assignments, and recorded workout sessions.</p>
            </div>

            <div className="flex gap-3">
              <button 
                type="button" 
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isDeleting}
                className="flex-1 py-3.5 rounded-2xl border border-slate-800 text-slate-400 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all"
              >
                Cancel
              </button>
              <button 
                type="button" 
                onClick={handleDeleteClient}
                disabled={isDeleting}
                className="flex-1 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-rose-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ClientProfile;
