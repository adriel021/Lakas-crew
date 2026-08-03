import React, { useState, useEffect, useMemo } from 'react';
import Sidebar from '../components/layout/Sidebar';
import { ScrollText, Plus, Trash2, Save, ChevronRight, Dumbbell, X, ArrowUp, ArrowDown, User, Check, Copy, History, Search, Filter } from 'lucide-react';
import { db } from '../firebase/config';
import { collection, addDoc, query, where, onSnapshot, serverTimestamp, deleteDoc, doc, orderBy, updateDoc, getDoc, getDocs } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';

const EXERCISE_LIBRARY = [
  "Barbell Squat", "Goblet Squat", "Front Squat", "Leg Press", "Leg Extension", "Leg Curl",
  "Deadlift", "Romanian Deadlift", "Sumo Deadlift", "Bulgarian Split Squat", "Lunges",
  "Bench Press", "Incline Bench Press", "Dumbbell Press", "Chest Fly", "Pushups",
  "Overhead Press", "Shoulder Press", "Lateral Raise", "Front Raise", "Rear Delt Fly",
  "Pull-ups", "Lat Pulldown", "Seated Row", "Bent Over Row", "Face Pulls",
  "Bicep Curls", "Hammer Curls", "Tricep Pushdown", "Skullcrushers", "Dips",
  "Plank", "Hanging Leg Raise", "Ab Wheel", "Russian Twist"
].sort();

function Programs() {
  const { currentUser } = useAuth();
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  
  // Library View State
  const [searchTerm, setSearchTerm] = useState('');
  const [workoutCountFilter, setWorkoutCountFilter] = useState('all');

  // Builder State
  const [programName, setProgramName] = useState('');
  const [workouts, setWorkouts] = useState([
    { id: Date.now(), name: 'Day 1', exercises: [{ id: Date.now() + 1, name: '', notes: '' }] }
  ]);
  const [activeWorkoutIndex, setActiveWorkoutIndex] = useState(0);

  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // History State
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyVersions, setHistoryVersions] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedProgramForHistory, setSelectedProgramForHistory] = useState(null);

  // Assignment State
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [selectedClients, setSelectedClients] = useState([]);
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [durationWeeks, setDurationWeeks] = useState('4');
  const [selectedDays, setSelectedDays] = useState([]);
  const [clients, setClients] = useState([]);

  const minDate = useMemo(() => {
    return new Date().toISOString().split('T')[0];
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, 'programs'),
      where('coachId', '==', currentUser.uid),
      where('isLatest', '==', true)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const progList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      progList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setPrograms(progList);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching programs:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser]);

  const filteredPrograms = useMemo(() => {
    return programs.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesWorkoutCount = workoutCountFilter === 'all' || 
                                  (workoutCountFilter === '5+' ? p.workouts?.length >= 5 : p.workouts?.length === parseInt(workoutCountFilter));
      
      return matchesSearch && matchesWorkoutCount;
    });
  }, [programs, searchTerm, workoutCountFilter]);

  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, 'clients'),
      where('coachId', '==', currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setClients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => {
      console.warn("Clients snapshot error in Programs:", err);
    });

    return () => unsubscribe();
  }, [currentUser]);

  const openBuilderForEdit = (program) => {
    setEditingId(program.id);
    setProgramName(program.name);
    
    // Safely map workouts and exercises, providing default empty arrays if undefined
    const mappedWorkouts = (program.workouts || []).map((w, wIdx) => ({ 
      ...w, 
      id: Date.now() + wIdx, 
      exercises: (w.exercises || []).map((ex, exIdx) => ({ ...ex, id: Date.now() + wIdx + exIdx })) 
    }));

    // Ensure there's always at least one workout day in the builder
    if (mappedWorkouts.length === 0) {
      setWorkouts([{ id: Date.now(), name: 'Day 1', exercises: [{ id: Date.now() + 1, name: '', notes: '' }] }]);
    } else {
      setWorkouts(mappedWorkouts);
    }
    setActiveWorkoutIndex(0); // Always start with the first workout tab
    setIsBuilderOpen(true);
  };

  const addWorkout = () => {
    setWorkouts(prev => [...prev, { id: Date.now(), name: `Day ${prev.length + 1}`, exercises: [{ id: Date.now() + 1, name: '', notes: '' }] }]);
    setActiveWorkoutIndex(workouts.length); // Switch to the new workout
  };

  const removeWorkout = (index) => {
    if (workouts.length === 1) {
      alert("A program must have at least one workout day.");
      return;
    }
    if (window.confirm(`Remove "${workouts[index].name}" from this program?`)) {
      setWorkouts(prev => prev.filter((_, i) => i !== index));
      setActiveWorkoutIndex(prev => Math.max(0, prev - 1)); // Adjust active index
    }
  };

  const addExerciseField = () => {
    const newWorkouts = [...workouts];
    newWorkouts[activeWorkoutIndex].exercises.push({ id: Date.now(), name: '', notes: '' });
    setWorkouts(newWorkouts);
  };

  const openAssignModal = (program) => {
    setSelectedProgram(program);
    setSelectedClients([]);
    setSelectedDays([]);
    setStartDate(new Date().toISOString().split('T')[0]);
    setDurationWeeks('4');
    setIsAssignModalOpen(true);
  };

  const toggleDay = (day) => {
    setSelectedDays(prev => 
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  const toggleClientSelection = (clientId) => {
    setSelectedClients(prev => 
      prev.includes(clientId) 
        ? prev.filter(id => id !== clientId) 
        : [...prev, clientId]
    );
  };

  const handleAssignProgram = async () => {
    if (!selectedProgram || !currentUser || selectedClients.length === 0 || selectedDays.length === 0) {
      alert("Please select at least one athlete and training frequency.");
      return;
    }

    try {
      setIsSaving(true);
      const promises = selectedClients.map(clientId => 
        addDoc(collection(db, 'programAssignments'), {
          programId: selectedProgram.id,
          programName: selectedProgram.name,
          clientId: clientId,
          coachId: currentUser.uid,
          assignedAt: serverTimestamp(),
          startDate: startDate,
          durationWeeks: parseInt(durationWeeks),
          trainingDays: selectedDays,
          status: 'active'
        })
      );

      await Promise.all(promises);
      
      setIsAssignModalOpen(false);
      alert(`Program assigned to ${selectedClients.length} athlete(s) successfully!`);
    } catch (error) {
      console.error("Error assigning program:", error);
      alert("Failed to assign program.");
    } finally {
      setIsSaving(false);
    }
  };

  const removeExerciseField = (id) => {
    const newWorkouts = [...workouts];
    const currentExercises = newWorkouts[activeWorkoutIndex].exercises;
    if (currentExercises.length === 1) {
      alert("A workout day must have at least one exercise.");
      return;
    }
    if (window.confirm("Remove this exercise from the current workout?")) {
      newWorkouts[activeWorkoutIndex].exercises = currentExercises.filter(ex => ex.id !== id);
      setWorkouts(newWorkouts);
    }
  };

  const updateWorkoutName = (index, newName) => {
    const newWorkouts = [...workouts];
    newWorkouts[index].name = newName;
    setWorkouts(newWorkouts);
  };

  const moveExerciseField = (index, direction) => {
    const newWorkouts = [...workouts];
    const currentExercises = newWorkouts[activeWorkoutIndex].exercises;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentExercises.length) return;
    
    [currentExercises[index], currentExercises[targetIndex]] = [currentExercises[targetIndex], currentExercises[index]];
    setWorkouts(newWorkouts);
  };

  const updateExercise = (id, field, value) => {
    const newWorkouts = [...workouts];
    newWorkouts[activeWorkoutIndex].exercises = newWorkouts[activeWorkoutIndex].exercises.map(ex => ex.id === id ? { ...ex, [field]: value } : ex);
    setWorkouts(newWorkouts);
  };

  const openHistory = async (program) => {
    setSelectedProgramForHistory(program);
    setIsHistoryOpen(true);
    setHistoryLoading(true);
    try {
      // Fetch all versions for this coach to reconstruct the chain
      const q = query(
        collection(db, 'programs'),
        where('coachId', '==', currentUser.uid)
      );
      const snap = await getDocs(q);
      const allCoachPrograms = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      const history = [];
      let currentItem = allCoachPrograms.find(p => p.id === program.id);
      
      if (currentItem) {
        history.push(currentItem);
        let nextParentId = currentItem.parentId;
        
        while (nextParentId) {
          const parent = allCoachPrograms.find(p => p.id === nextParentId);
          if (parent) {
            history.push(parent);
            nextParentId = parent.parentId;
          } else {
            nextParentId = null;
          }
        }
      }
      setHistoryVersions(history.sort((a, b) => (b.version || 1) - (a.version || 1)));
    } catch (error) {
      console.error("Error fetching history:", error);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSaveProgram = async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    
    if (!programName.trim() || workouts.some(w => !w.name.trim() || w.exercises.some(ex => !ex.name || !ex.name.trim()))) {
      alert("Please provide a program name, workout names, and names for all exercises.");
      return;
    }

    setIsSaving(true);
    try {
      const programData = {
        coachId: currentUser.uid,
        name: programName,
        // Workouts array is already sanitized by the builder logic
        workouts: workouts.map(w => ({
          name: w.name.trim(),
          exercises: w.exercises.map(ex => ({
            name: ex.name.trim(),
            notes: ex.notes ? ex.notes.trim() : ''
          }))
        })),
        createdAt: serverTimestamp(),
        lastUpdated: serverTimestamp()
      };

      if (editingId) {
        // When updating, create a new version and mark the old one as superseded
        const oldProgramRef = doc(db, 'programs', editingId);
        const oldProgramSnap = await getDoc(oldProgramRef);
        const oldProgram = oldProgramSnap.data();
        
        const newVersionData = {
          ...programData,
          version: (oldProgram.version || 1) + 1, // Increment version
          parentId: editingId, // Link to the previous version
          isLatest: true,
        };
        await addDoc(collection(db, 'programs'), newVersionData);
        await updateDoc(oldProgramRef, { isLatest: false }); // Mark old version as not latest
      } else {
        // New program
        programData.version = 1;
        programData.parentId = null;
        programData.isLatest = true;
        await addDoc(collection(db, 'programs'), programData);
      }
      
      // Reset and close
      setProgramName('');
      setWorkouts([{ id: Date.now(), name: 'Day 1', exercises: [{ id: Date.now() + 1, name: '', notes: '' }] }]);
      setIsBuilderOpen(false);
      setEditingId(null);
      setActiveWorkoutIndex(0);
      alert(editingId ? 'Program Updated!' : 'Program Saved to Library!');
    } catch (error) {
      console.error("Error saving program:", error.message);
      alert(`Failed to save program: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const deleteProgram = async (id) => {
    if (window.confirm("Delete this program template?")) {
      await deleteDoc(doc(db, 'programs', id));
    }
  };

  const duplicateProgram = async (program) => {
    if (!currentUser) return;
    
    if (!window.confirm(`Duplicate "${program.name}" template?`)) return;

    setIsSaving(true);
    try {
      const duplicatedData = {
        coachId: currentUser.uid,
        name: `${program.name} (COPY)`,
        version: 1, // Duplicates start as version 1
        parentId: program.id, // Link to the program it was copied from
        workouts: (program.workouts || []).map(w => ({
          name: w.name || 'Workout Day',
          exercises: (w.exercises || []).map(ex => ({
            name: ex.name || '',
            notes: ex.notes || ''
          }))
        })),
        isLatest: true, // New duplicates are always the latest version
        createdAt: serverTimestamp(),
        lastUpdated: serverTimestamp()
      };

      await addDoc(collection(db, 'programs'), duplicatedData);
      alert('Program Template Duplicated!');
    } catch (error) {
      console.error("Error duplicating program:", error);
      alert("Failed to duplicate program.");
    } finally {
      setIsSaving(false);
    }
  };

  const closeBuilder = () => {
    setIsBuilderOpen(false);
    setEditingId(null);
    setProgramName('');
    setWorkouts([{ id: Date.now(), name: 'Day 1', exercises: [{ id: Date.now() + 1, name: '', notes: '' }] }]);
    setActiveWorkoutIndex(0);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex font-sans text-white w-full max-w-full overflow-x-hidden">
      <Sidebar />
      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 p-4 sm:p-6 md:p-10 lg:p-14 pt-20 lg:pt-10 pb-24 lg:pb-14">
        <header className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 sm:gap-8 mb-8 sm:mb-12">
          <div>
            <p className="text-slate-500 font-bold uppercase text-[10px] sm:text-[11px] tracking-[0.4em] mb-2">Training Logic</p>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black italic uppercase tracking-tighter leading-none">Athlete <span className="text-indigo-600">Programs.</span></h1>
          </div>
          
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-64">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
              <input 
                type="text"
                placeholder="Search templates..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-12 pr-4 py-3.5 text-xs outline-none focus:border-indigo-600 transition-colors text-white"
              />
            </div>
            <select 
              value={workoutCountFilter}
              onChange={(e) => setWorkoutCountFilter(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-slate-400 outline-none focus:border-indigo-600"
            >
              <option value="all">All Splits</option>
              <option value="3">3-Day</option>
              <option value="4">4-Day</option>
              <option value="5+">5+ Days</option>
            </select>
            <button 
              onClick={() => setIsBuilderOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[10px] uppercase tracking-widest py-3.5 sm:py-4 px-6 sm:px-8 rounded-xl sm:rounded-2xl transition-all shadow-[0_0_25px_rgba(79,70,229,0.3)] active:scale-95 flex items-center justify-center gap-2 shrink-0"
            >
              <Plus size={16} /> Create Template
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading ? (
            <p className="col-span-full text-slate-600 italic font-bold uppercase tracking-widest text-center py-20">Accessing Program Library...</p>
          ) : filteredPrograms.length > 0 ? (
            filteredPrograms.map((program) => (
              <div key={program.id} className="bg-slate-900 border border-slate-800 p-8 rounded-[2.5rem] shadow-xl group relative overflow-hidden">
                <div className="mb-6">
                  <h3 className="text-2xl font-black italic uppercase tracking-tighter text-white group-hover:text-indigo-400 transition-colors leading-none mb-2">{program.name} {program.version > 1 && <span className="text-slate-500 text-sm">v{program.version}</span>}</h3>
                  <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                    {program.workouts?.length} Workouts • {program.workouts?.reduce((acc, w) => acc + (w.exercises?.length || 0), 0)} Exercises
                  </p>
                  {program.lastUpdated && (
                    <p className="text-[9px] text-slate-600 font-black uppercase mt-1 tracking-widest">
                      Last Modified: {program.lastUpdated.toDate ? program.lastUpdated.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Just now'}
                    </p>
                  )}
                </div>
                
                <div className="space-y-2 mb-8">
                  {program.workouts?.flatMap(w => w.exercises || []).slice(0, 3).map((ex, i) => (
                    <div key={i} className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wide">
                      <ChevronRight size={12} className="text-indigo-500" />
                      {ex.name}
                    </div>
                  ))}
                  {program.workouts?.flatMap(w => w.exercises || []).length > 3 && (
                    <p className="text-slate-600 text-[10px] font-black italic">
                      +{program.workouts.flatMap(w => w.exercises || []).length - 3} MORE
                    </p>
                  )}
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={() => openAssignModal(program)}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-500 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-indigo-600/20 active:scale-95"
                  >
                    Assign
                  </button>
                  <button 
                    onClick={() => openBuilderForEdit(program)}
                    className="flex-1 bg-slate-950 hover:bg-slate-800 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-slate-800"
                  >
                    Edit
                  </button>
                  <button 
                    onClick={() => openHistory(program)}
                    className="p-3 bg-slate-950 hover:bg-amber-900/30 text-slate-600 hover:text-amber-500 rounded-xl border border-slate-800 transition-all"
                    title="View Version History"
                  >
                    <History size={16} />
                  </button>
                  <button 
                    onClick={() => duplicateProgram(program)}
                    className="p-3 bg-slate-950 hover:bg-indigo-900/30 text-slate-600 hover:text-indigo-400 rounded-xl border border-slate-800 transition-all"
                    title="Duplicate Template"
                  >
                    <Copy size={16} />
                  </button>
                  <button 
                    onClick={() => deleteProgram(program.id)}
                    className="p-3 bg-slate-950 hover:bg-rose-900/30 text-slate-600 hover:text-rose-500 rounded-xl border border-slate-800 transition-all"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full bg-slate-900/50 border-2 border-dashed border-slate-800 rounded-[2.5rem] p-20 text-center">
              <ScrollText size={48} className="text-slate-800 mx-auto mb-4" />
              <p className="text-slate-500 font-black uppercase text-xs tracking-widest italic">No templates found in library.</p>
            </div>
          )}
        </div>
      </main>

      {/* Builder Modal */}
      {isBuilderOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-3xl rounded-[2.5rem] p-10 shadow-2xl my-8 relative">
            <button 
              onClick={closeBuilder}
              className="absolute top-8 right-8 text-slate-500 hover:text-white transition-colors"
            >
              <X size={24} />
            </button>

            <h2 className="text-4xl font-black italic uppercase tracking-tighter mb-6 leading-none">
              {editingId ? 'Update' : 'Program'} <span className="text-indigo-600">{editingId ? 'Template' : 'Builder'}</span>
            </h2>
            
            <div className="space-y-8">
              {/* Program Name */}
              <div>
                <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-3">Program Name</label>
                <input 
                  type="text" 
                  value={programName}
                  onChange={(e) => setProgramName(e.target.value)}
                  placeholder="E.G. 4-DAY HYPERTROPHY SPLIT"
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4 focus:border-indigo-600 outline-none text-white text-lg font-bold italic uppercase tracking-tight"
                />
              </div>

              {/* Workout Tabs */}
              <div className="flex gap-2 border-b border-slate-800 pb-3 overflow-x-auto custom-scrollbar">
                {workouts.map((workout, index) => (
                  <button
                    key={workout.id}
                    onClick={() => setActiveWorkoutIndex(index)}
                    className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                      index === activeWorkoutIndex ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' : 'bg-slate-900 text-slate-500 hover:bg-slate-800 hover:text-slate-300'
                    }`}
                  >
                    {workout.name}
                  </button>
                ))}
                <button onClick={addWorkout} className="px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest bg-slate-900 text-indigo-400 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-1">
                  <Plus size={14} /> Add Day
                </button>
              </div>

              {/* Active Workout Exercises */}
              {workouts.length > 0 && (
              <div className="space-y-6"> {/* This div now wraps the exercise list */}
                <div className="flex justify-between items-end">
                  <div className="flex-1 max-w-[300px]">
                    <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Workout Label</label>
                    <input 
                      type="text"
                      value={workouts[activeWorkoutIndex]?.name || ''}
                      onChange={(e) => updateWorkoutName(activeWorkoutIndex, e.target.value)}
                      placeholder="E.G. UPPER BODY PUSH"
                      className="w-full bg-transparent border-b border-slate-800 focus:border-indigo-600 outline-none text-white text-xl font-black italic uppercase tracking-tighter pb-1"
                    />
                  </div>
                  <button 
                    onClick={addExerciseField}
                    className="text-indigo-400 hover:text-indigo-300 text-[10px] font-black uppercase tracking-widest flex items-center gap-1"
                  >
                    <Plus size={14} /> Add Move
                  </button>
                </div>

                <div className="max-h-[40vh] overflow-y-auto pr-2 space-y-3 custom-scrollbar"> {/* This is the scrollable area for exercises */}
                  {workouts[activeWorkoutIndex]?.exercises.map((ex, index) => (
                    <div key={ex.id} className="flex gap-4 items-start bg-slate-950 p-4 rounded-2xl border border-slate-800">
                      <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center text-[10px] font-black italic text-slate-500 border border-slate-800 shrink-0 mt-1">
                        {index + 1}
                      </div>
                      <div className="flex-1 space-y-3">
                        <div className="flex justify-between items-center gap-4">
                          <input 
                            list="exercise-library"
                            placeholder="EXERCISE NAME (E.G. BARBELL SQUAT)"
                            value={ex.name}
                            onChange={(e) => updateExercise(ex.id, 'name', e.target.value)}
                            className="flex-1 bg-transparent border-b border-slate-800 focus:border-indigo-600 outline-none text-white font-bold uppercase text-sm pb-1"
                          />
                          <div className="flex gap-1 shrink-0">
                            <button type="button" onClick={() => moveExerciseField(index, 'up')} disabled={index === 0} className="p-1.5 text-slate-600 hover:text-indigo-400 disabled:opacity-20 transition-colors">
                              <ArrowUp size={14} />
                            </button>
                            <button type="button" onClick={() => moveExerciseField(index, 'down')} disabled={index === workouts[activeWorkoutIndex].exercises.length - 1} className="p-1.5 text-slate-600 hover:text-indigo-400 disabled:opacity-20 transition-colors">
                              <ArrowDown size={14} />
                            </button>
                            <button type="button" onClick={() => removeExerciseField(ex.id)} className="p-1.5 text-slate-600 hover:text-rose-500 disabled:opacity-20 transition-colors">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <input 
                          placeholder="PRESCRIBED SETS OR REPS"
                          value={ex.notes}
                          onChange={(e) => updateExercise(ex.id, 'notes', e.target.value)}
                          className="w-full bg-transparent outline-none text-slate-500 text-[11px] font-medium"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                
                <datalist id="exercise-library">
                  {EXERCISE_LIBRARY.map(name => (
                    <option key={name} value={name.toUpperCase()} />
                  ))}
                </datalist>
              </div>
              )}

              <button 
                onClick={handleSaveProgram}
                disabled={isSaving}
                className="w-full bg-indigo-600 hover:bg-indigo-500 py-5 rounded-2xl text-xs font-black uppercase tracking-[0.3em] flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-600/20 disabled:opacity-50"
              >
                <Save size={18} />
                {isSaving ? 'SAVING...' : editingId ? 'Update Template in Library' : 'Save Template to Library'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {isHistoryOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-lg rounded-[2.5rem] p-10 shadow-2xl relative">
            <button 
              onClick={() => setIsHistoryOpen(false)}
              className="absolute top-8 right-8 text-slate-500 hover:text-white transition-colors"
            >
              <X size={24} />
            </button>

            <h2 className="text-3xl font-black italic uppercase tracking-tighter mb-2 leading-none text-white">Version <span className="text-indigo-600">History</span></h2>
            <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-8">{selectedProgramForHistory?.name}</p>

            <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
              {historyLoading ? (
                <p className="text-center text-slate-600 italic font-bold uppercase py-10">Reconstructing Lineage...</p>
              ) : historyVersions.length > 0 ? (
                historyVersions.map((version) => (
                  <div key={version.id} className={`p-5 rounded-2xl border ${version.isLatest ? 'bg-indigo-600/10 border-indigo-500/50' : 'bg-slate-950 border-slate-800'}`}>
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border mr-2 ${version.isLatest ? 'bg-indigo-600 text-white border-transparent' : 'text-slate-500 border-slate-800'}`}>
                          v{version.version || 1}
                        </span>
                        {version.isLatest && <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Current Version</span>}
                      </div>
                      <p className="text-slate-500 text-[9px] font-black uppercase">
                        {version.createdAt?.toDate ? version.createdAt.toDate().toLocaleDateString() : 'Original'}
                      </p>
                    </div>
                    <p className="text-slate-300 text-xs font-bold uppercase tracking-wide mb-3">{version.workouts?.length} Workouts • {version.workouts?.reduce((acc, w) => acc + (w.exercises?.length || 0), 0)} Exercises</p>
                    <button 
                      onClick={() => { setIsHistoryOpen(false); openBuilderForEdit(version); }}
                      className="text-[9px] font-black uppercase tracking-widest text-indigo-400 hover:text-indigo-300 transition-colors flex items-center gap-1"
                    >
                      Preview / Restore <ChevronRight size={10} />
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-center text-slate-600 italic font-bold uppercase py-10">No history found</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Assignment Modal */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl relative">
            <button 
              onClick={() => setIsAssignModalOpen(false)}
              className="absolute top-8 right-8 text-slate-500 hover:text-white transition-colors"
            >
              <X size={24} />
            </button>

            <h2 className="text-3xl font-black italic uppercase tracking-tighter mb-2 leading-none text-white">Deploy <span className="text-indigo-600">Program</span></h2>
            <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-8">{selectedProgram?.name}</p>

            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-3">Launch Date</label>
                  <input 
                    type="date"
                    value={startDate}
                    min={minDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm appearance-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-3">Block Duration</label>
                  <select 
                    value={durationWeeks}
                    onChange={(e) => setDurationWeeks(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm"
                  >
                    <option value="1">1 Week</option>
                    <option value="4">4 Weeks</option>
                    <option value="8">8 Weeks</option>
                    <option value="12">12 Weeks</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest">Training Frequency</label>
                <div className="flex justify-between gap-1">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`flex-1 py-3 rounded-xl text-[10px] font-black transition-all border ${
                        selectedDays.includes(day)
                          ? 'bg-indigo-600 text-white border-indigo-400 shadow-[0_0_10px_rgba(79,70,229,0.3)]'
                          : 'bg-slate-950 text-slate-500 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {day[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest">Select Target Athletes ({selectedClients.length})</label>
                <div className="max-h-[35vh] overflow-y-auto pr-2 custom-scrollbar space-y-2">
                  {clients.length > 0 ? clients.map(client => (
                    <div 
                      key={client.id}
                      onClick={() => toggleClientSelection(client.id)}
                      className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all cursor-pointer border ${
                        selectedClients.includes(client.id) 
                          ? 'bg-indigo-600/20 border-indigo-500/50 shadow-[0_0_15px_rgba(79,70,229,0.1)]' 
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all ${
                        selectedClients.includes(client.id) 
                          ? 'bg-indigo-600 text-white border-transparent' 
                          : 'bg-slate-900 text-slate-500 border-slate-800'
                      }`}>
                        {selectedClients.includes(client.id) ? <Check size={20} /> : <User size={20} />}
                      </div>
                      <div className="text-left">
                        <p className={`font-bold text-sm leading-tight ${selectedClients.includes(client.id) ? 'text-white' : 'text-slate-300'}`}>{client.name}</p>
                        <p className="text-slate-500 text-[9px] font-black uppercase tracking-widest mt-0.5">{client.tags?.[0] || client.goal || 'No Focus Set'}</p>
                      </div>
                    </div>
                  )) : (
                    <div className="text-center py-10 opacity-50">
                      <p className="text-slate-500 text-xs italic font-bold uppercase tracking-widest">No active athletes found</p>
                    </div>
                  )}
                </div>
              </div>

              <button 
                onClick={handleAssignProgram}
                disabled={isSaving || selectedClients.length === 0}
                className="w-full bg-indigo-600 hover:bg-indigo-500 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-indigo-600/20 active:scale-95 disabled:opacity-50 disabled:active:scale-100 mt-4"
              >
                {isSaving ? 'Deploying Program...' : `Confirm Deployment (${selectedClients.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default Programs;
