import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/config';
import { collection, addDoc, serverTimestamp, query, where, onSnapshot, orderBy, doc, updateDoc, deleteDoc, getDocs } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import { subscribeToCoachClients, saveClientToLocal, updateClientData } from '../utils/clientUtils';
import { 
  Users, 
  Search, 
  Plus, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  ArrowRight,
  Archive,
  ArchiveRestore,
  Trash2,
  Clock
} from 'lucide-react';

function Clients() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewTab, setViewTab] = useState('active'); // 'active' or 'archived'
  const [goalFilter, setGoalFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeAssignments, setActiveAssignments] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customTagInput, setCustomTagInput] = useState('');
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '', phone: '', email: '', initialWeight: '', goalWeight: '', 
    height: '', unitPreference: 'kg', dob: '', gender: '', occupation: '', 
    tags: [], customTags: [], injuries: ''
  });
  const [formError, setFormError] = useState('');
  const [athleteToDelete, setAthleteToDelete] = useState(null);
  const [isDeletingAthlete, setIsDeletingAthlete] = useState(false);

  // Calculate minimum birth date (100 years ago) and maximum birth date (10 years ago)
  const maxBirthDate = useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 10);
    return d.toISOString().split('T')[0];
  }, []);

  const minBirthDate = '1920-01-01';

  const validateStep1 = () => {
    setFormError('');
    if (!formData.name.trim()) {
      setFormError('⚠️ Required Field Missing: Please enter the athlete full name to proceed.');
      return false;
    }
    if (formData.email && formData.email.trim() !== '') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        setFormError('⚠️ Invalid Email: Please enter a valid email address containing @ (e.g. athlete@lakas.com).');
        return false;
      }
    }
    return true;
  };

  const validateStep2 = () => {
    setFormError('');
    if (!formData.dob) {
      setFormError('⚠️ Required Field Missing: Date of Birth / Age is strictly required.');
      return false;
    }
    const birthDate = new Date(formData.dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    if (age < 10) {
      setFormError('⚠️ Minimum Age Limit: Athlete must be at least 10 years old. Recent years or future birth dates are not allowed.');
      return false;
    }
    if (age > 100) {
      setFormError('⚠️ Invalid Date of Birth: Please enter a realistic birth date.');
      return false;
    }

    if (!formData.gender) {
      setFormError('⚠️ Required Field Missing: Please select Gender (Male or Female).');
      return false;
    }

    if (!formData.height || parseFloat(formData.height) <= 0 || isNaN(parseFloat(formData.height))) {
      setFormError('⚠️ Required Field Missing: Height in cm is strictly required (must be greater than 0).');
      return false;
    }

    if (!formData.initialWeight || parseFloat(formData.initialWeight) <= 0 || isNaN(parseFloat(formData.initialWeight))) {
      setFormError(`⚠️ Required Field Missing: Starting Weight (${formData.unitPreference}) is strictly required (must be greater than 0).`);
      return false;
    }

    return true;
  };

  const validateStep3 = () => {
    setFormError('');
    if (!formData.goalWeight || parseFloat(formData.goalWeight) <= 0 || isNaN(parseFloat(formData.goalWeight))) {
      setFormError(`⚠️ Required Field Missing: Goal Weight (${formData.unitPreference}) is strictly required (must be greater than 0).`);
      return false;
    }
    return true;
  };

  const handleNextStep = () => {
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    setFormError('');
    setStep(prev => prev + 1);
  };

  useEffect(() => {
    if (!currentUser) return;
    const unsub = subscribeToCoachClients(currentUser, (list) => {
      setClients(list);
      setLoading(false);
    });
    return () => unsub();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    const q = query(
      collection(db, 'programAssignments'),
      where('coachId', '==', currentUser.uid)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const active = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(a => a.status === 'active');
      setActiveAssignments(active);
    }, (err) => {
      console.warn("Assignments snapshot error:", err);
    });
    return () => unsubscribe();
  }, [currentUser]);

  const filteredClients = useMemo(() => {
    return clients.filter(c => {
      // Filter by Roster Status first
      const rosterStatus = c.status || 'active';
      if (rosterStatus !== viewTab) return false;

      const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase());
      // Match against new tags array OR legacy goal string
      const matchesGoal = goalFilter === 'all' || (c.tags && c.tags.includes(goalFilter)) || c.goal === goalFilter;
      
      const hasActiveProgram = activeAssignments.some(a => a.clientId === c.id);
      const matchesStatus = statusFilter === 'all' || 
                            (statusFilter === 'active' && hasActiveProgram) || 
                            (statusFilter === 'none' && !hasActiveProgram);

      return matchesSearch && matchesGoal && matchesStatus;
    });
  }, [clients, searchTerm, goalFilter, statusFilter, activeAssignments, viewTab]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const toggleTag = (tag) => {
    setFormData(prev => {
      const tags = prev.tags || [];
      const newTags = tags.includes(tag) ? tags.filter(t => t !== tag) : [...tags, tag];
      return { ...prev, tags: newTags };
    });
  };

  const addCustomTag = () => {
    const tag = customTagInput.trim().toUpperCase();
    if (!tag) return;
    if (formData.customTags?.includes(tag)) {
      setCustomTagInput('');
      return;
    }
    setFormData(prev => ({
      ...prev,
      customTags: [...(prev.customTags || []), tag]
    }));
    setCustomTagInput('');
  };

  const removeCustomTag = (tagToRemove) => {
    setFormData(prev => ({
      ...prev,
      customTags: (prev.customTags || []).filter(t => t !== tagToRemove)
    }));
  };

  const handleAddClient = async (e) => {
    e.preventDefault();
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!validateStep2()) {
      setStep(2);
      return;
    }
    if (!validateStep3()) {
      setStep(3);
      return;
    }
    setIsSubmitting(true);
    try {
      const clientData = {
        ...formData,
        initialWeight: parseFloat(formData.initialWeight) || 0,
        goalWeight: parseFloat(formData.goalWeight) || 0,
        height: parseFloat(formData.height) || 0,
        coachId: currentUser.uid,
        assignedCoachId: currentUser.uid,
        coachEmail: currentUser.email || '',
        coachName: currentUser.displayName || currentUser.fullName || '',
        createdAt: new Date().toISOString(),
        joinedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        status: 'active'
      };

      const docRef = await addDoc(collection(db, 'clients'), {
        ...clientData,
        createdAt: serverTimestamp(),
        joinedAt: serverTimestamp()
      });

      try {
        await setDoc(doc(db, 'athletes', docRef.id), {
          ...clientData,
          id: docRef.id,
          createdAt: serverTimestamp(),
          joinedAt: serverTimestamp()
        }, { merge: true });
      } catch (athErr) {
        console.warn('Athletes doc set notice:', athErr);
      }

      saveClientToLocal({ id: docRef.id, ...clientData });

      setIsModalOpen(false);
      setFormData({ name: '', phone: '', email: '', initialWeight: '', goalWeight: '', height: '', unitPreference: 'kg', dob: '', gender: '', occupation: '', tags: [], customTags: [], injuries: '' });
      setStep(1);
      setFormError('');
    } catch (e) { 
      console.error(e);
      alert("Failed to save athlete: " + e.message); 
    } finally { setIsSubmitting(false); }
  };

  const handleDeleteClient = (e, clientId, clientName) => {
    e.stopPropagation();
    setAthleteToDelete({ id: clientId, name: clientName });
  };

  const confirmDeleteAthlete = async () => {
    if (!athleteToDelete) return;
    setIsDeletingAthlete(true);
    try {
      await deleteDoc(doc(db, 'clients', athleteToDelete.id));
      
      // Clean up program assignments
      try {
        const paQuery = query(collection(db, 'programAssignments'), where('clientId', '==', athleteToDelete.id));
        const paDocs = await getDocs(paQuery);
        for (const d of paDocs.docs) {
          await deleteDoc(doc(db, 'programAssignments', d.id));
        }
      } catch (err) {
        console.warn("Clean up programAssignments error:", err);
      }

      // Clean up sessions
      try {
        const sessQuery = query(collection(db, 'sessions'), where('clientId', '==', athleteToDelete.id));
        const sessDocs = await getDocs(sessQuery);
        for (const d of sessDocs.docs) {
          await deleteDoc(doc(db, 'sessions', d.id));
        }
      } catch (err) {
        console.warn("Clean up sessions error:", err);
      }
      setAthleteToDelete(null);
    } catch (error) {
      console.error("Error deleting athlete:", error);
      alert("Failed to delete athlete: " + error.message);
    } finally {
      setIsDeletingAthlete(false);
    }
  };

  const handleToggleArchive = async (e, clientId, currentStatus) => {
    e.stopPropagation();
    const isArchiving = currentStatus !== 'archived';
    const newStatus = isArchiving ? 'archived' : 'active';
    try {
      await updateClientData(clientId, {
        status: newStatus
      });
      // Update local clients state immediately for instant feedback
      setClients(prev => prev.map(c => c.id === clientId ? { ...c, status: newStatus } : c));
    } catch (error) {
      console.error("Error updating status:", error);
      alert("Failed to update athlete status.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex font-sans text-white w-full max-w-full overflow-x-hidden">
      <Sidebar />
      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 p-4 sm:p-6 md:p-10 lg:p-14 pt-20 lg:pt-10 pb-24 lg:pb-14 overflow-y-auto">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-12">
          <div>
            <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black italic uppercase tracking-tighter leading-none text-white">Athlete <span className="text-indigo-600">Roster.</span></h2>
            <p className="text-slate-500 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.4em] mt-2">Management Hub</p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-6 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 w-4 h-4" />
              <input 
                type="text" placeholder="Search athletes..." value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-xl pl-12 pr-6 py-3 text-xs outline-none focus:border-indigo-500 transition-colors w-full sm:w-64 text-white"
              />
            </div>
            <button onClick={() => setIsModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500 px-6 sm:px-8 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl flex items-center justify-center gap-3 shadow-lg transition-all font-black text-[11px] uppercase tracking-widest text-white shrink-0">
              <Plus size={16} /> Onboard Athlete
            </button>
          </div>
        </header>

        <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800 w-full sm:w-fit mb-6 overflow-x-auto">
          {[
            { id: 'active', label: 'ACTIVE ROSTER' },
            { id: 'archived', label: 'PAST ATHLETES' }
          ].map((v) => (
            <button 
              key={v.id} 
              onClick={() => setViewTab(v.id)}
              className={`flex-1 sm:flex-none px-4 sm:px-6 py-2 rounded-lg text-[10px] font-black tracking-widest transition-all whitespace-nowrap ${v.id === viewTab ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4 mb-8">
          <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800 overflow-x-auto max-w-full">
            {['all', 'Strength', 'Fat Loss', 'Muscle Gain', 'Powerlifting', 'Rehab'].map((g) => (
              <button 
                key={g} 
                onClick={() => setGoalFilter(g)}
                className={`px-3 sm:px-4 py-1.5 rounded-lg text-[10px] font-black tracking-widest transition-all whitespace-nowrap ${g === goalFilter ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
              >
                {g.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800 overflow-x-auto max-w-full">
            {[
              { id: 'all', label: 'ALL STATUS' },
              { id: 'active', label: 'PROGRAMMED' },
              { id: 'none', label: 'UNPROGRAMMED' }
            ].map((s) => (
              <button 
                key={s.id} 
                onClick={() => setStatusFilter(s.id)}
                className={`px-3 sm:px-4 py-1.5 rounded-lg text-[10px] font-black tracking-widest transition-all whitespace-nowrap ${s.id === statusFilter ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-20">
          {loading ? (
            <div className="col-span-full py-20 text-center text-slate-600 italic font-bold uppercase tracking-widest">Syncing with database...</div>
          ) : filteredClients.length > 0 ? (
            filteredClients.map((client) => {
              const activeAssignment = activeAssignments.find(a => a.clientId === client.id);
              const hasProgram = !!activeAssignment;

              let progressText = '';
              if (activeAssignment) {
                const now = new Date();
                const start = new Date(activeAssignment.startDate + 'T00:00:00');
                const totalWeeks = parseInt(activeAssignment.durationWeeks) || 4;
                const diffDays = Math.floor((now - start) / (1000 * 60 * 60 * 24));
                const currentWeek = Math.max(1, Math.ceil((diffDays + 1) / 7));
                progressText = `Week ${currentWeek} / ${totalWeeks}`;
              }

              return (
                <div 
                  key={client.id} onClick={() => navigate(`/client/${client.id}`)}
                  className="bg-slate-900 border border-slate-800 rounded-3xl p-8 hover:border-indigo-500/50 transition-all group cursor-pointer shadow-xl relative overflow-hidden"
                >
                  <div className="absolute top-4 left-4 flex gap-1 z-10">
                    <button 
                      onClick={(e) => handleToggleArchive(e, client.id, client.status || 'active')}
                      className="p-2 bg-slate-950/80 backdrop-blur-md border border-slate-800 rounded-xl text-slate-400 hover:text-indigo-400 opacity-0 group-hover:opacity-100 transition-all"
                      title={viewTab === 'active' ? "Archive Athlete" : "Restore Athlete"}
                    >
                      {viewTab === 'active' ? <Archive size={15} /> : <ArchiveRestore size={15} />}
                    </button>
                    <button 
                      onClick={(e) => handleDeleteClient(e, client.id, client.name)}
                      className="p-2 bg-slate-950/80 backdrop-blur-md border border-slate-800 rounded-xl text-rose-500 hover:text-rose-400 hover:bg-rose-950/40 opacity-0 group-hover:opacity-100 transition-all"
                      title="Delete Athlete Permanently"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <div className={`absolute top-0 right-0 ${hasProgram ? 'bg-indigo-600' : 'bg-slate-800'} text-[8px] font-black uppercase px-4 py-1.5 rounded-bl-xl tracking-[0.2em]`}>
                    {hasProgram ? 'PROGRAMMED' : 'NO PLAN'}
                  </div>
                  <h3 className="text-3xl font-black italic uppercase tracking-tighter text-white group-hover:text-indigo-400 transition-colors mb-4 leading-none">{client.name}</h3>
                  <div className="flex flex-wrap gap-1 mb-4">
                    {[...(client.tags || []), ...(client.customTags || [])].length > 0 ? 
                      [...(client.tags || []), ...(client.customTags || [])].map(tag => (
                        <span key={tag} className="text-[8px] font-black text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 uppercase tracking-widest">{tag}</span>
                      )) : 
                      client.goal && <span className="text-[8px] font-black text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 uppercase tracking-widest">{client.goal}</span>
                    }
                  </div>
                  {hasProgram && (
                    <div className="flex items-center gap-2 text-indigo-400 mb-6">
                      <Clock size={12} strokeWidth={3} />
                      <span className="text-[10px] font-black uppercase tracking-widest">{progressText}</span>
                    </div>
                  )}
                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="text-5xl font-black italic text-white tracking-tighter">{client.initialWeight}</span>
                    <span className="text-slate-600 font-black uppercase text-xs tracking-widest">{client.unitPreference}</span>
                  </div>
                  <div className="w-full bg-slate-950 group-hover:bg-indigo-600 py-4 rounded-xl text-[10px] font-black uppercase tracking-[0.3em] text-center transition-all border border-slate-800 group-hover:border-transparent">Launch Portfolio</div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full py-20 text-center border-2 border-dashed border-slate-800 rounded-[3rem]">
              <p className="text-slate-500 font-black uppercase text-xs tracking-widest italic">No athletes match the current criteria.</p>
            </div>
          )}
        </div>
      </main>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto font-sans">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-2xl rounded-2xl sm:rounded-3xl p-5 sm:p-10 shadow-2xl my-auto relative max-h-[90vh] overflow-y-auto">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-8">
              <h2 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter leading-none text-white">ONBOARD <span className="text-indigo-600">ATHLETE</span></h2>
              <div className="flex gap-1.5 self-start sm:self-auto">{[1, 2, 3].map(i => (<div key={i} className={`h-1.5 w-6 sm:w-8 rounded-full transition-all ${step >= i ? 'bg-indigo-600' : 'bg-slate-800'}`} />))}</div>
            </div>

            {formError && (
              <div className="mb-6 bg-rose-500/10 border border-rose-500/30 text-rose-400 p-3.5 rounded-xl text-xs font-bold flex items-center justify-between">
                <span>{formError}</span>
                <button type="button" onClick={() => setFormError('')} className="hover:text-white"><X size={14} /></button>
              </div>
            )}

            <form onSubmit={handleAddClient} className="space-y-6">
              {step === 1 && (
                <div className="space-y-4">
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">Step 1: Athlete Identity</p>
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest">Full Name <span className="text-rose-500">*</span></label>
                      {!formData.name.trim() && formError && (
                        <span className="text-rose-400 text-[10px] font-bold animate-pulse">Required Field</span>
                      )}
                    </div>
                    <input 
                      name="name" 
                      type="text" 
                      value={formData.name} 
                      onChange={(e) => {
                        handleChange(e);
                        if (formError) setFormError('');
                      }} 
                      placeholder="e.g. Juan Dela Cruz" 
                      className={`w-full bg-slate-950 border rounded-xl px-4 py-3 outline-none text-white text-sm font-bold transition-all ${
                        !formData.name.trim() && formError 
                          ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-950/10' 
                          : 'border-slate-800 focus:border-indigo-600'
                      }`} 
                      required 
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Email Address (Optional)</label>
                      <input name="email" type="email" value={formData.email} onChange={handleChange} placeholder="athlete@lakas.com (Optional)" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm" />
                      <p className="text-[10px] text-slate-500 mt-1">If provided, must be a valid email containing @</p>
                    </div>
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Phone / CP Number (Optional)</label>
                      <input name="phone" type="tel" value={formData.phone} onChange={handleChange} placeholder="09XX-XXX-XXXX (Optional)" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm" />
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-3">Custom Segment Tags (On the fly)</label>
                    <div className="flex gap-2 mb-3">
                      <input 
                        type="text" 
                        value={customTagInput} 
                        onChange={(e) => setCustomTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustomTag();
                          }
                        }}
                        placeholder="E.G. AM SESSION" 
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 focus:border-indigo-600 outline-none text-white text-xs font-bold uppercase" 
                      />
                      <button 
                        type="button" 
                        onClick={addCustomTag}
                        className="bg-slate-800 hover:bg-slate-700 text-indigo-400 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-slate-700"
                      >
                        Add
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {formData.customTags?.map((tag) => (
                        <div key={tag} className="flex items-center gap-2 bg-indigo-600/10 border border-indigo-500/30 text-indigo-400 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest">
                          {tag}
                          <button type="button" onClick={() => removeCustomTag(tag)} className="hover:text-rose-500 transition-colors">
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {step === 2 && (
                <div className="space-y-4">
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">Step 2: Physical Specs & Measurements</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">
                        Date of Birth / Age <span className="text-rose-500">*</span>
                      </label>
                      <input 
                        name="dob" 
                        type="date" 
                        min={minBirthDate}
                        max={maxBirthDate}
                        value={formData.dob} 
                        onChange={(e) => {
                          handleChange(e);
                          if (formError) setFormError('');
                        }} 
                        className={`w-full bg-slate-950 border rounded-xl px-4 py-3 outline-none text-white text-sm transition-all ${
                          !formData.dob && formError ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-950/10' : 'border-slate-800 focus:border-indigo-600'
                        }`}
                        required 
                      />
                      <p className="text-[10px] text-slate-500 mt-1">Strictly Required (Min. 10 years old)</p>
                    </div>
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">
                        Gender <span className="text-rose-500">*</span>
                      </label>
                      <select 
                        name="gender" 
                        value={formData.gender} 
                        onChange={(e) => {
                          handleChange(e);
                          if (formError) setFormError('');
                        }} 
                        className={`w-full bg-slate-950 border rounded-xl px-4 py-3 outline-none text-white text-sm transition-all ${
                          !formData.gender && formError ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-950/10' : 'border-slate-800 focus:border-indigo-600'
                        }`}
                        required
                      >
                        <option value="">Select Gender *</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">
                        Height (cm) <span className="text-rose-500">*</span>
                      </label>
                      <input 
                        name="height" 
                        type="number" 
                        step="any" 
                        min="1" 
                        placeholder="e.g. 170" 
                        value={formData.height} 
                        onChange={(e) => {
                          handleChange(e);
                          if (formError) setFormError('');
                        }} 
                        className={`w-full bg-slate-950 border rounded-xl px-4 py-3 outline-none text-white text-sm font-bold transition-all ${
                          (!formData.height || parseFloat(formData.height) <= 0) && formError ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-950/10' : 'border-slate-800 focus:border-indigo-600'
                        }`}
                        required 
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Weight Unit</label>
                      <select name="unitPreference" value={formData.unitPreference} onChange={handleChange} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm font-bold text-indigo-400">
                        <option value="kg">kg (Kilograms)</option>
                        <option value="lbs">lbs (Pounds)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">
                        Starting Weight ({formData.unitPreference}) <span className="text-rose-500">*</span>
                      </label>
                      <input 
                        name="initialWeight" 
                        type="number" 
                        step="any" 
                        min="1" 
                        placeholder={`e.g. ${formData.unitPreference === 'lbs' ? '150' : '70'}`} 
                        value={formData.initialWeight} 
                        onChange={(e) => {
                          handleChange(e);
                          if (formError) setFormError('');
                        }} 
                        className={`w-full bg-slate-950 border rounded-xl px-4 py-3 outline-none text-white text-sm font-bold transition-all ${
                          (!formData.initialWeight || parseFloat(formData.initialWeight) <= 0) && formError ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-950/10' : 'border-slate-800 focus:border-indigo-600'
                        }`}
                        required 
                      />
                    </div>
                  </div>
                </div>
              )}
              {step === 3 && (
                <div className="space-y-4">
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">Step 3: Goals & Vision</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">
                        Goal Weight ({formData.unitPreference}) <span className="text-rose-500">*</span>
                      </label>
                      <input 
                        name="goalWeight" 
                        type="number" 
                        step="any" 
                        min="1" 
                        placeholder={`e.g. ${formData.unitPreference === 'lbs' ? '160' : '75'}`} 
                        value={formData.goalWeight} 
                        onChange={(e) => {
                          handleChange(e);
                          if (formError) setFormError('');
                        }} 
                        className={`w-full bg-slate-950 border rounded-xl px-4 py-3 outline-none text-white text-sm font-bold transition-all ${
                          (!formData.goalWeight || parseFloat(formData.goalWeight) <= 0) && formError ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-950/10' : 'border-slate-800 focus:border-indigo-600'
                        }`}
                        required 
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Occupation / Background</label>
                      <input name="occupation" type="text" value={formData.occupation} onChange={handleChange} placeholder="e.g. Software Engineer / Student" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-3">Training Focus (Select Multiple)</label>
                    <div className="flex flex-wrap gap-2">
                      {['Strength', 'Fat Loss', 'Muscle Gain', 'Powerlifting', 'Rehab'].map((tag) => (
                        <button
                          key={tag} type="button" onClick={() => toggleTag(tag)}
                          className={`px-4 py-2 rounded-xl text-[10px] font-black border transition-all ${formData.tags?.includes(tag) ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg' : 'bg-slate-950 text-slate-500 border-slate-800 hover:border-slate-700'}`}
                        >
                          {tag.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Injuries / Health Notes</label>
                    <textarea name="injuries" value={formData.injuries} onChange={handleChange} placeholder="Any medical considerations or past injuries..." className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm h-20 resize-none" />
                  </div>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                {step > 1 ? (
                  <button type="button" onClick={() => { setFormError(''); setStep(step - 1); }} className="flex-1 py-4 rounded-2xl border border-slate-800 text-slate-500 font-black uppercase text-[10px] tracking-widest flex items-center justify-center gap-2"><ChevronLeft size={14} /> Back</button>
                ) : (
                  <button type="button" onClick={() => { setFormError(''); setIsModalOpen(false); }} className="flex-1 py-4 rounded-2xl border border-slate-800 text-slate-500 font-black uppercase text-[10px] tracking-widest">Cancel</button>
                )}
                {step < 3 ? (
                  <button type="button" onClick={handleNextStep} className="flex-1 py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black uppercase text-[10px] tracking-widest flex items-center justify-center gap-2">Next <ChevronRight size={14} /></button>
                ) : (
                  <button type="submit" disabled={isSubmitting || !formData.name} className="flex-1 py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase text-[10px] tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30">{isSubmitting ? 'Saving...' : <>Save Athlete <ArrowRight size={14} /></>}</button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      {athleteToDelete && (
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
              <p className="text-slate-300 font-bold">Athlete: <span className="text-rose-400">{athleteToDelete.name}</span></p>
              <p className="text-slate-400 text-[11px]">Deleting this athlete will remove their profile, training assignments, and recorded workout sessions.</p>
            </div>

            <div className="flex gap-3">
              <button 
                type="button" 
                onClick={() => setAthleteToDelete(null)}
                disabled={isDeletingAthlete}
                className="flex-1 py-3.5 rounded-2xl border border-slate-800 text-slate-400 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all"
              >
                Cancel
              </button>
              <button 
                type="button" 
                onClick={confirmDeleteAthlete}
                disabled={isDeletingAthlete}
                className="flex-1 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-rose-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isDeletingAthlete ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Clients;
