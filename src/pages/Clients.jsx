import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/config';
import { collection, addDoc, serverTimestamp, query, where, onSnapshot, orderBy, doc, updateDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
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

  useEffect(() => {
    if (!currentUser) return;
    const q = query(
      collection(db, 'clients'),
      where('coachId', '==', currentUser.uid)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const clientList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      clientList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setClients(clientList);
      setLoading(false);
    }, (err) => {
      console.warn("Clients snapshot error:", err);
      setLoading(false);
    });
    return () => unsubscribe();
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
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'clients'), {
        ...formData,
        initialWeight: parseFloat(formData.initialWeight) || 0,
        goalWeight: parseFloat(formData.goalWeight) || 0,
        height: parseFloat(formData.height) || 0,
        coachId: currentUser.uid,
        createdAt: serverTimestamp(),
        joinedAt: serverTimestamp(),
        status: 'active'
      });
      setIsModalOpen(false);
      setFormData({ name: '', phone: '', email: '', initialWeight: '', goalWeight: '', height: '', unitPreference: 'kg', dob: '', gender: '', occupation: '', tags: [], customTags: [], injuries: '' });
      setStep(1);
    } catch (e) { alert(e.message); } finally { setIsSubmitting(false); }
  };

  const handleToggleArchive = async (e, clientId, currentStatus) => {
    e.stopPropagation();
    const isArchiving = currentStatus !== 'archived';
    if (window.confirm(isArchiving ? "Archive this athlete? They will be moved to the Past Athletes list." : "Restore this athlete to the active roster?")) {
      const newStatus = isArchiving ? 'archived' : 'active';
      try {
        await updateDoc(doc(db, 'clients', clientId), {
          status: newStatus
        });
      } catch (error) {
        console.error("Error updating status:", error);
        alert("Failed to update athlete status.");
      }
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
                  <button 
                    onClick={(e) => handleToggleArchive(e, client.id, client.status || 'active')}
                    className="absolute top-4 left-4 p-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-600 hover:text-indigo-400 opacity-0 group-hover:opacity-100 transition-all z-10"
                    title={viewTab === 'active' ? "Archive Athlete" : "Restore Athlete"}
                  >
                    {viewTab === 'active' ? <Archive size={16} /> : <ArchiveRestore size={16} />}
                  </button>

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
            <form onSubmit={handleAddClient} className="space-y-6">
              {step === 1 && (
                <div className="space-y-4">
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">Step 1: Athlete Identity</p>
                  <div>
                    <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Full Name *</label>
                    <input name="name" type="text" value={formData.name} onChange={handleChange} placeholder="Athlete Name" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm" required />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Email</label>
                      <input name="email" type="email" value={formData.email} onChange={handleChange} placeholder="athlete@lakas.com" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm" />
                    </div>
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Phone Number</label>
                      <input name="phone" type="tel" value={formData.phone} onChange={handleChange} placeholder="09XX-XXX-XXXX" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm" />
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
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">Step 2: Physical Specs</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Date of Birth</label>
                      <input name="dob" type="date" value={formData.dob} onChange={handleChange} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm" />
                    </div>
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Gender</label>
                      <select name="gender" value={formData.gender} onChange={handleChange} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm">
                        <option value="">Select</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Height (cm)</label>
                      <input name="height" type="number" value={formData.height} onChange={handleChange} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm" />
                    </div>
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Unit</label>
                      <select name="unitPreference" value={formData.unitPreference} onChange={handleChange} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm">
                        <option value="kg">kg</option>
                        <option value="lbs">lbs</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
              {step === 3 && (
                <div className="space-y-4">
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">Step 3: Goals & Vision</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Starting Weight</label>
                      <input name="initialWeight" type="number" value={formData.initialWeight} onChange={handleChange} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm" />
                    </div>
                    <div>
                      <label className="block text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Goal Weight</label>
                      <input name="goalWeight" type="number" value={formData.goalWeight} onChange={handleChange} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 focus:border-indigo-600 outline-none text-white text-sm" />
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
                </div>
              )}
              <div className="flex gap-3">
                {step > 1 ? (
                  <button type="button" onClick={() => setStep(step - 1)} className="flex-1 py-4 rounded-2xl border border-slate-800 text-slate-500 font-black uppercase text-[10px] tracking-widest flex items-center justify-center gap-2"><ChevronLeft size={14} /> Back</button>
                ) : (
                  <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-4 rounded-2xl border border-slate-800 text-slate-500 font-black uppercase text-[10px] tracking-widest">Cancel</button>
                )}
                {step < 3 ? (
                  <button type="button" onClick={() => setStep(step + 1)} className="flex-1 py-4 rounded-2xl bg-indigo-600 text-white font-black uppercase text-[10px] tracking-widest flex items-center justify-center gap-2">Next <ChevronRight size={14} /></button>
                ) : (
                  <button type="submit" disabled={isSubmitting || !formData.name} className="flex-1 py-4 rounded-2xl bg-indigo-600 text-white font-black uppercase text-[10px] tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30">{isSubmitting ? 'Saving...' : <>Save Athlete <ArrowRight size={14} /></>}</button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Clients;
