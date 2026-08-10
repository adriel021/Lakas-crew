import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db } from '../firebase/config';
import { doc, getDoc, collection, addDoc, serverTimestamp, updateDoc, query, where, getDocs, limit } from 'firebase/firestore';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../context/AuthContext';
import { updateClientData } from '../utils/clientUtils';
import { Plus, Target, CheckCircle2, Check, Trash2, ArrowUp, ArrowDown, Clock, Star, Trophy, Sparkles } from 'lucide-react';

function ActiveWorkout() {
  const { clientId } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [client, setClient] = useState(null);
  const [bodyWeight, setBodyWeight] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [exercises, setExercises] = useState([{ name: '', notes: '', sets: [{ weight: '', reps: '', completed: false }] }]);
  const [customPrograms, setCustomPrograms] = useState([]);
  const [assignedProgram, setAssignedProgram] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [startTime] = useState(Date.now());
  const [elapsedTime, setElapsedTime] = useState(0);
  const [activeWorkoutName, setActiveWorkoutName] = useState('');
  const [prNotification, setPrNotification] = useState(null);
  const [weightUnit, setWeightUnit] = useState('kg');

  const toggleWeightUnit = (newUnit) => {
    if (newUnit === weightUnit) return;
    
    // Auto convert active numeric weights if coach switches unit mid-session
    const convert = (val) => {
      if (!val || isNaN(parseFloat(val))) return val;
      const num = parseFloat(val);
      if (newUnit === 'lbs') {
        // kg -> lbs
        return (Math.round(num * 2.20462 * 2) / 2).toString();
      } else {
        // lbs -> kg
        return (Math.round((num / 2.20462) * 2) / 2).toString();
      }
    };

    setExercises(prev => prev.map(ex => ({
      ...ex,
      sets: ex.sets.map(s => ({
        ...s,
        weight: s.weight ? convert(s.weight) : s.weight
      }))
    })));

    if (bodyWeight) {
      setBodyWeight(prev => convert(prev));
    }

    setWeightUnit(newUnit);
  };

  // Helper to check and auto-sync PR to lakas_records
  const checkAndAutoSyncPR = (exerciseName, weight, reps) => {
    if (!exerciseName.trim() || !weight || !reps) return;
    const w = parseFloat(weight);
    const r = parseInt(reps);
    if (isNaN(w) || isNaN(r) || w <= 0 || r <= 0) return;

    try {
      const saved = localStorage.getItem('lakas_records');
      const records = saved ? JSON.parse(saved) : [];
      
      const newE1RM = r === 1 ? w : w * (1 + r / 30);
      const athleteName = client?.name || 'Athlete';

      // Find existing PRs for this client & exercise
      const existing = records.filter(rec => 
        (rec.clientId === clientId || rec.clientName?.toLowerCase() === athleteName.toLowerCase()) &&
        rec.exercise?.toLowerCase().trim() === exerciseName.toLowerCase().trim()
      );

      const previousMaxE1RM = existing.reduce((max, rec) => {
        const e1rm = rec.reps === 1 ? rec.weight : rec.weight * (1 + rec.reps / 30);
        return e1rm > max ? e1rm : max;
      }, 0);

      // If this set exceeds previous best or if first PR
      if (existing.length === 0 || newE1RM > previousMaxE1RM || w > (existing[0]?.weight || 0)) {
        const newPR = {
          id: `rec-auto-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          clientName: athleteName,
          clientId: clientId || 'client-1',
          exercise: exerciseName.trim(),
          category: 'Strength',
          weight: w,
          unit: weightUnit,
          reps: r,
          date: new Date().toISOString().split('T')[0],
          notes: `Auto-synced from Live Session (${activeWorkoutName || 'Active Workout'})`,
          videoUrl: '',
          isAllTimePR: true
        };

        const updated = [newPR, ...records];
        localStorage.setItem('lakas_records', JSON.stringify(updated));

        // Display PR notification toast
        setPrNotification({
          exercise: exerciseName.trim(),
          weight: w,
          reps: r,
          unit: weightUnit
        });
        setTimeout(() => setPrNotification(null), 5000);
      }
    } catch (e) {
      console.error('Error auto-syncing PR:', e);
    }
  };

  // Session Duration Timer
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime]);

  const formatDuration = (totalSeconds) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return hrs > 0 
      ? `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
      : `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    let timer;
    if (isTimerActive && timeLeft > 0) {
      timer = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
    } else if (timeLeft === 0 && isTimerActive) {
      // Play notification sound when rest ends
      const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
      audio.play().catch(e => console.error("Audio play failed:", e));
      setIsTimerActive(false);
    }
    return () => clearInterval(timer);
  }, [isTimerActive, timeLeft]);

  useEffect(() => {
    const fetchClient = async () => {
      if (!clientId) return;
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
          const clientData = docSnap.data();
          const athCoachId = clientData.assignedCoachId || clientData.coachId;
          const isOwner = !currentUser || !athCoachId || athCoachId === currentUser.uid || clientData.coachEmail === currentUser?.email || athCoachId === 'demo-coach-123';
          if (!isOwner) {
            console.warn("Access notice: Athlete owned by another coach.");
          }
          setClient(clientData);
          if (clientData.unitPreference) {
            setWeightUnit(clientData.unitPreference);
          }
        } else {
          try {
            const localClients = JSON.parse(localStorage.getItem('lakas_clients') || '[]');
            const foundLocal = localClients.find(c => c.id === clientId);
            if (foundLocal) {
              setClient(foundLocal);
            } else {
              navigate('/');
            }
          } catch (e) {
            navigate('/');
          }
        }
      } catch (error) {
        console.warn("fetchClient notice in ActiveWorkout:", error?.message || error);
        navigate('/');
      }
    };
    fetchClient();
  }, [clientId, currentUser, navigate]);

  useEffect(() => {
    const fetchPrograms = async () => {
      if (!currentUser) return;
      try {
        // Fetch all programs for the current coach
        const q = query(
          collection(db, 'programs'),
          where('coachId', '==', currentUser.uid)
        );
        const snap = await getDocs(q);
        // Filter in memory to include only the latest versions or programs without an isLatest field
        const filteredPrograms = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
          .filter(program => program.isLatest === true || program.isLatest === undefined); // Treat undefined as true for legacy programs
        setCustomPrograms(filteredPrograms);
      } catch (e) {
        console.error("Error fetching custom programs:", e);
      }
    };
    fetchPrograms();
  }, [currentUser]);

  // Fetch the specific assignment for this client
  useEffect(() => {
    const fetchAssignment = async () => {
      if (!currentUser || !clientId) return;
      try {
        const q = query(
          collection(db, 'programAssignments'),
          where('clientId', '==', clientId),
          where('coachId', '==', currentUser.uid),
          where('status', '==', 'active'),
          limit(1)
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          const assignment = snap.docs[0].data();
          const progDoc = await getDoc(doc(db, 'programs', assignment.programId));
          if (progDoc.exists()) {
            setAssignedProgram({ id: progDoc.id, ...progDoc.data() });
          }
        }
      } catch (e) {
        console.error("Error fetching assignment:", e);
      }
    };
    fetchAssignment();
  }, [clientId, currentUser]);

  // Automatically pre-fill the session exercises if an assigned program is found and the logger is empty
  // Note: We skip auto-fill for multi-day programs so the coach can select the specific day.

  const applyCustomProgram = (program, workoutIndex = 0) => {
    // Handle legacy single-day programs or the new multi-workout structure
    const workout = program.workouts ? program.workouts[workoutIndex] : program;
    const exercisesList = workout.exercises || [];

    // Set the name of the workout day for UI context
    if (program.workouts) {
      setActiveWorkoutName(workout.name);
    }

    const newExercises = exercisesList.map(ex => {
      // Determine how many sets are prescribed in the program template (defaults to 3 if not specified)
      const numSets = Math.max(1, parseInt(ex.targetSets || (Array.isArray(ex.sets) ? ex.sets.length : ex.sets)) || 3);
      const targetRepsVal = ex.targetReps || '';

      // Auto-generate the exact number of set rows prescribed in the program!
      const initialSets = Array.from({ length: numSets }, () => ({
        weight: '',
        reps: targetRepsVal,
        completed: false
      }));

      // Combine target reps and coaching notes for clear visual guidance
      let displayNotes = ex.notes || '';
      if (ex.targetReps) {
        const repsCue = `Target: ${numSets} Sets × ${ex.targetReps}`;
        displayNotes = displayNotes ? `${repsCue} • ${displayNotes}` : repsCue;
      }

      return {
        name: ex.name,
        notes: displayNotes,
        targetSets: numSets,
        targetReps: targetRepsVal,
        sets: initialSets
      };
    });

    setExercises(prev => {
      // 1. Identify work that is already finalized (at least one set checked 'Done')
      const completedWork = prev.filter(ex => ex.sets.some(s => s.completed));

      // 2. Deduplicate: Ensure we don't add "New" exercises for things we've already finished.
      // This prevents "Double Squats" if you click the same day twice after logging work.
      const filteredNewExercises = newExercises.filter(newEx => 
        !completedWork.some(compEx => 
          compEx.name.trim().toLowerCase() === newEx.name.trim().toLowerCase()
        )
      );

      // 3. Logic for switching:
      // If the logger is fresh (initial blank exercise) OR no work has been logged yet,
      // we replace the whole list to allow for easy plan switching.
      if ((prev.length === 1 && prev[0].name === '') || completedWork.length === 0) {
        return newExercises;
      }
      
      // 4. Merge: We preserve your completed history and append the new "To-Do" list.
      return [...completedWork, ...filteredNewExercises];
    });
  };

  const startTimer = (seconds = 60) => {
    setTimeLeft(seconds);
    setIsTimerActive(true);
  };

  const skipTimer = () => {
    setTimeLeft(0);
    setIsTimerActive(false);
  };

  const addExercise = () => {
    setExercises([...exercises, { name: '', notes: '', sets: [{ weight: '', reps: '', completed: false }] }]);
  };

  const removeExercise = (index) => {
    if (window.confirm("Are you sure you want to remove this entire exercise and all its sets?")) {
      const newExercises = [...exercises];
      newExercises.splice(index, 1);
      setExercises(newExercises);
    }
  };

  const moveExercise = (index, direction) => {
    const newExercises = [...exercises];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newExercises.length) return;
    [newExercises[index], newExercises[targetIndex]] = [newExercises[targetIndex], newExercises[index]];
    setExercises(newExercises);
  };

  const addSet = (exIndex) => {
    const newExercises = [...exercises];
    newExercises[exIndex].sets.push({ weight: '', reps: '', completed: false });
    setExercises(newExercises);
  };

  const updateSet = (exIndex, setIndex, field, value) => {
    const newExercises = [...exercises];
    newExercises[exIndex].sets[setIndex][field] = value;
    setExercises(newExercises);
  };

  const removeSet = (exIndex, setIndex) => {
    if (exercises[exIndex].sets[setIndex].completed) return;
    if (window.confirm("Remove this set?")) {
      const newExercises = [...exercises];
      newExercises[exIndex].sets.splice(setIndex, 1);
      setExercises(newExercises);
    }
  };

  const markSetComplete = (exIndex, setIndex) => {
    const set = exercises[exIndex].sets[setIndex];
    if (!set.weight.toString().trim() || !set.reps.toString().trim()) {
      alert("Please enter weight and reps before marking the set as done.");
      return;
    }

    const newExercises = [...exercises];
    // Prevent unmarking once complete to avoid accidental data loss
    if (newExercises[exIndex].sets[setIndex].completed) return;

    newExercises[exIndex].sets[setIndex].completed = true;
    setExercises(newExercises);
    
    // Auto-detect and sync Personal Record
    const exerciseName = newExercises[exIndex].name;
    if (exerciseName) {
      checkAndAutoSyncPR(exerciseName, set.weight, set.reps);
    }

    // Auto-start rest timer (defaulting to 60s)
    startTimer(60);
  };

  const finishWorkout = async () => {
    if (!client || !currentUser) return;

    // Validate: At least one exercise must have a name AND at least one set with weight/reps
    const validExercises = exercises.filter(ex => 
      ex.name.trim() !== '' && 
      ex.sets.some(set => set.weight.toString().trim() !== '' && set.reps.toString().trim() !== '')
    );

    if (validExercises.length === 0) {
      alert('Please enter at least one exercise with valid weight and reps before finishing.');
      return;
    }

    setIsSaving(true);
    try {
      // 1. Update client's last workout timestamp for the coach dashboard
      await updateClientData(clientId, {
        lastWorkout: serverTimestamp()
      });

      // 2. Save the session
      await addDoc(collection(db, 'sessions'), {
        clientId,
        coachId: currentUser.uid,
        clientName: client?.name || 'Unknown Athlete',
        date: serverTimestamp(),
        unit: weightUnit,
        bodyWeight: (bodyWeight && bodyWeight.toString().trim() !== '') ? parseFloat(bodyWeight) : null,
        calories: (calories && calories.toString().trim() !== '') ? parseInt(calories) : null,
        protein: (protein && protein.toString().trim() !== '') ? parseInt(protein) : null,
        duration: Math.round((Date.now() - startTime) / 60000), // Duration in minutes
        exercises: validExercises
      });
      alert('Workout Logged Successfully!');
      navigate(`/client/${clientId}`);
    } catch (e) {
      console.error(e);
      alert('Error saving workout');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col relative">
      <Navbar />

      {/* PR Auto-Sync Banner Notification */}
      {prNotification && (
        <div className="fixed top-20 right-6 z-50 bg-gradient-to-r from-amber-500 via-purple-600 to-indigo-600 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-amber-400/40 flex items-center gap-3 animate-bounce">
          <Trophy className="w-6 h-6 text-amber-300 shrink-0" />
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-200">🏆 NEW PR AUTO-SYNCED!</p>
            <p className="text-xs font-bold text-white">
              {prNotification.exercise}: <span className="font-black text-amber-300">{prNotification.weight}{prNotification.unit}</span> × {prNotification.reps} reps
            </p>
          </div>
        </div>
      )}
      
      <main className="max-w-2xl mx-auto p-4 sm:p-6 md:p-8 w-full pb-20">
        <button 
          onClick={() => navigate(`/client/${clientId}`)}
          className="text-rose-500 hover:text-rose-400 mb-6 sm:mb-8 flex items-center gap-2 transition-all font-black text-[10px] uppercase tracking-widest"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7" /></svg>
          Abort Session
        </button>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-8 sm:mb-10">
          <div>
            <div className="flex items-center justify-between gap-4 mb-2">
              <p className="text-indigo-500 font-black text-[10px] uppercase tracking-[0.4em]">{client?.name}</p>
              
              {/* Unit Toggle Switch */}
              <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 p-1 rounded-xl shadow-inner">
                <button
                  type="button"
                  onClick={() => toggleWeightUnit('kg')}
                  className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                    weightUnit === 'kg'
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  KG
                </button>
                <button
                  type="button"
                  onClick={() => toggleWeightUnit('lbs')}
                  className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                    weightUnit === 'lbs'
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  LBS
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div className="flex flex-col">
                <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">Live Session</h1>
                {activeWorkoutName && <span className="text-indigo-400 text-sm sm:text-lg font-black uppercase italic tracking-tight mt-1 animate-in fade-in slide-in-from-left-2">{activeWorkoutName}</span>}
              </div>
              <div className="flex items-center gap-2 bg-zinc-900/80 border border-zinc-800 px-3 py-1.5 rounded-xl self-start sm:self-end shadow-inner group">
                <Clock size={14} className="text-indigo-500 group-hover:animate-spin-slow transition-all" />
                <span className="text-base sm:text-lg font-mono font-bold text-zinc-400 tracking-tight">{formatDuration(elapsedTime)}</span>
              </div>
            </div>
          </div>
          <button 
            onClick={finishWorkout}
            disabled={isSaving}
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] uppercase tracking-[0.2em] py-3.5 sm:py-4 px-6 sm:px-8 rounded-xl sm:rounded-[1.5rem] transition-all active:scale-95 shadow-[0_0_20px_rgba(16,185,129,0.3)] disabled:opacity-50"
          >
            {isSaving ? 'Logging...' : 'Finish Workout'}
          </button>
        </div>

        {/* Rest Timer Hud */}
        <div className={`mb-8 p-4 rounded-3xl border transition-all duration-500 flex items-center justify-between ${timeLeft > 0 ? 'bg-indigo-600 border-indigo-400 shadow-lg shadow-indigo-900/40' : 'bg-zinc-900 border-zinc-800'}`}>
          <div className="flex items-center gap-4">
            <span className="text-2xl">⏱️</span>
            <div>
              <p className={`text-[10px] font-black uppercase tracking-widest ${timeLeft > 0 ? 'text-indigo-100' : 'text-zinc-500'}`}>Rest Interval</p>
              <p className={`text-xl font-black italic ${timeLeft > 0 ? 'text-white' : 'text-zinc-400'}`}>
                {timeLeft > 0 ? `${Math.floor(timeLeft / 60)}:${(timeLeft % 60).toString().padStart(2, '0')}` : '0:00'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            {[30, 60, 90].map(sec => (
              <button 
                key={sec}
                onClick={() => isTimerActive ? setTimeLeft(prev => prev + sec) : startTimer(sec)}
                className={`px-4 py-2 rounded-xl text-[10px] font-black transition-all ${timeLeft > 0 ? 'bg-indigo-500 text-white hover:bg-indigo-400' : 'bg-zinc-800 text-zinc-500 hover:text-white'}`}
              >
                +{sec}s
              </button>
            ))}
            {timeLeft > 0 && (
              <button 
                onClick={skipTimer}
                className="px-4 py-2 rounded-xl text-[10px] font-black bg-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white transition-all border border-rose-500/30"
              >
                Skip
              </button>
            )}
          </div>
        </div>

        {/* Body Weight Logging */}
        <div className="mb-8 bg-zinc-900/50 border border-zinc-800 p-5 rounded-[1.5rem] flex items-center justify-between">
          <div>
            <label className="text-zinc-500 text-[10px] font-black uppercase tracking-widest block">Today's Body Weight</label>
            <span className="text-zinc-700 text-[8px] font-bold uppercase tracking-tight italic">Optional Check-in</span>
          </div>
          <div className="flex items-center gap-2">
            <input 
              type="number" 
              placeholder={client?.initialWeight || "0"}
              value={bodyWeight}
              onChange={(e) => setBodyWeight(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 w-28 text-right text-indigo-400 font-black italic text-lg outline-none focus:border-indigo-600"
            />
            <span className="text-indigo-400 text-[10px] font-black uppercase bg-indigo-950/60 border border-indigo-800/40 px-2 py-1 rounded-md">{weightUnit}</span>
          </div>
        </div>

        {/* Nutrition Check-in */}
        <div className="mb-8 bg-zinc-900/50 border border-zinc-800 p-5 rounded-[1.5rem] space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <label className="text-zinc-500 text-[10px] font-black uppercase tracking-widest block">Fuel Check-in</label>
              <span className="text-zinc-700 text-[8px] font-bold uppercase tracking-tight italic">Daily Totals</span>
            </div>
            <div className="flex gap-3">
              <div className="relative">
                <input 
                  type="number" placeholder="KCAL"
                  value={calories} onChange={(e) => setCalories(e.target.value)}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 w-24 text-right text-emerald-400 font-black italic text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div className="relative">
                <input 
                  type="number" placeholder="PRO (G)"
                  value={protein} onChange={(e) => setProtein(e.target.value)}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 w-24 text-right text-indigo-400 font-black italic text-sm outline-none focus:border-indigo-600"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Program Selection Area */}
        <div className="mb-10 space-y-6">
          {/* 1. Priority: Assigned Program */}
          {assignedProgram && (
            <div>
              <p className="text-amber-500 text-[9px] font-black uppercase tracking-[0.3em] mb-3 px-1 flex items-center gap-2">
                <Star size={10} className="fill-amber-500" /> Assigned Training Plan
              </p>
              <div className="bg-indigo-600/10 border border-indigo-500/20 rounded-2xl p-4">
                <h4 className="text-white font-black italic uppercase tracking-tight text-lg mb-3">{assignedProgram.name}</h4>
                <div className="flex flex-wrap gap-2">
                  {assignedProgram.workouts?.map((workout, idx) => (
                    <button
                      key={idx}
                      onClick={() => applyCustomProgram(assignedProgram, idx)}
                      className={`text-[10px] font-black uppercase tracking-widest py-2 px-4 rounded-xl transition-all shadow-lg border ${
                        activeWorkoutName === workout.name 
                          ? 'bg-indigo-600 text-white border-indigo-400 ring-2 ring-indigo-500/20' 
                          : 'bg-zinc-900 text-indigo-300 border-zinc-800 hover:bg-indigo-600 hover:text-white'
                      }`}
                    >
                      {workout.name}
                    </button>
                  )) || (
                    <button 
                      onClick={() => applyCustomProgram(assignedProgram)}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest py-2 px-4 rounded-xl transition-all"
                    >
                      Launch Plan
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. Secondary: Global Library */}
          {customPrograms.length > 0 && (
            <div>
              <p className="text-zinc-600 text-[9px] font-black uppercase tracking-[0.3em] mb-3 px-1">Global Library Blueprint</p>
              <div className="flex flex-wrap gap-2">
                {customPrograms.filter(p => p.id !== assignedProgram?.id).map((prog) => (
                  <button 
                    key={prog.id}
                    onClick={() => applyCustomProgram(prog)}
                    className="text-[9px] font-black uppercase tracking-widest bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-xl text-zinc-500 hover:border-indigo-500 hover:text-indigo-400 transition-all"
                  >
                    {prog.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {exercises.map((ex, exIndex) => (
            <div key={exIndex} className="bg-zinc-900 border border-zinc-800 rounded-[2rem] p-8 shadow-xl">
              <div className="flex justify-between items-start mb-6 gap-4">
                <div className="flex-1">
                  <input 
                    placeholder="Exercise Name (e.g. Bench Press)"
                    className="w-full bg-transparent text-2xl font-black italic uppercase tracking-tighter outline-none border-b border-zinc-800 focus:border-indigo-600 pb-3 text-white"
                    value={ex.name}
                    onChange={(e) => {
                      const newExs = [...exercises];
                      newExs[exIndex].name = e.target.value;
                      setExercises(newExs);
                    }}
                  />
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => moveExercise(exIndex, 'up')} disabled={exIndex === 0} className="p-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-600 hover:text-indigo-400 transition-all disabled:opacity-0">
                    <ArrowUp size={16} />
                  </button>
                  <button onClick={() => moveExercise(exIndex, 'down')} disabled={exIndex === exercises.length - 1} className="p-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-600 hover:text-indigo-400 transition-all disabled:opacity-0">
                    <ArrowDown size={16} />
                  </button>
                  <button onClick={() => removeExercise(exIndex)} className="p-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-600 hover:text-rose-500 transition-all">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <div className="mb-6">
                {ex.notes && (
                  <div className="mt-3 flex items-center gap-2">
                    <Target size={12} className="text-indigo-500" />
                    <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest italic">{ex.notes}</p>
                  </div>
                )}
              </div>
              
              <div className="space-y-3">
                <div className="grid grid-cols-[2rem_1fr_1fr_2.5rem_3.5rem] items-center gap-3 px-4 text-[9px] font-black uppercase text-zinc-500 tracking-wider">
                  <span className="text-center">SET</span>
                  <span>WEIGHT ({weightUnit.toUpperCase()})</span>
                  <span className="text-center">REPS</span>
                  <span></span>
                  <span className="text-center">DONE</span>
                </div>
                {ex.sets.map((set, setIndex) => (
                  <div 
                    key={setIndex} 
                    className={`grid grid-cols-[2rem_1fr_1fr_2.5rem_3.5rem] items-center gap-3 p-4 rounded-2xl border transition-all duration-300 ${
                      set.completed ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-zinc-950 border-zinc-800/50'
                    }`}
                  >
                    <span className={`font-black italic text-center ${set.completed ? 'text-emerald-500' : 'text-zinc-600'}`}>
                      {setIndex + 1}
                    </span>
                    <input 
                      type="number" placeholder={weightUnit} 
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 outline-none focus:border-indigo-600 text-white font-black italic text-lg placeholder:text-zinc-700 disabled:opacity-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      value={set.weight}
                      onChange={(e) => updateSet(exIndex, setIndex, 'weight', e.target.value)}
                      disabled={set.completed}
                    />
                    <input 
                      type="number" placeholder="reps" 
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 outline-none focus:border-indigo-600 text-white font-black italic text-lg placeholder:text-zinc-700 disabled:opacity-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none text-center"
                      value={set.reps}
                      onChange={(e) => updateSet(exIndex, setIndex, 'reps', e.target.value)}
                      disabled={set.completed}
                    />
                    <button 
                      onClick={() => removeSet(exIndex, setIndex)}
                      disabled={set.completed}
                      className={`h-full flex items-center justify-center transition-colors ${
                        set.completed ? 'opacity-0 cursor-default' : 'text-zinc-700 hover:text-rose-500'
                      }`}
                      title="Remove Set"
                    >
                      <Trash2 size={18} />
                    </button>
                    <button 
                      onClick={() => markSetComplete(exIndex, setIndex)}
                      disabled={set.completed}
                      className={`h-full w-full rounded-xl flex items-center justify-center transition-all ${
                        set.completed ? 'bg-emerald-500 text-white cursor-default' : 'bg-zinc-800 text-zinc-500 hover:text-white active:scale-90'
                      }`}
                    >
                      {set.completed ? <Check size={20} strokeWidth={4} /> : <CheckCircle2 size={20} />}
                    </button>
                  </div>
                ))}
                <button onClick={() => addSet(exIndex)} className="text-zinc-600 text-[10px] font-black uppercase tracking-widest hover:text-white mt-2 flex items-center gap-1 transition-colors">
                   <Plus size={14} /> Add Set
                </button>
              </div>
            </div>
          ))}
          
          <button onClick={addExercise} className="w-full py-6 border-2 border-dashed border-zinc-800 rounded-[2rem] text-zinc-600 font-black uppercase tracking-[0.2em] hover:border-indigo-600/50 hover:text-indigo-400 transition-all flex items-center justify-center gap-2">
            <Plus size={20} /> Add Exercise
          </button>
        </div>
      </main>
    </div>
  );
}

export default ActiveWorkout;