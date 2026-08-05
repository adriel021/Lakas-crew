import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import { Calendar, Clock, User, ChevronRight, CheckCircle2, AlertCircle, Trash2, ChevronLeft, LayoutList, CalendarDays } from 'lucide-react';
import { db } from '../firebase/config';
import { collection, query, where, onSnapshot, orderBy, deleteDoc, doc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';

function Schedule() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState([]);
  const [clients, setClients] = useState({});
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'calendar'
  const [viewDate, setViewDate] = useState(new Date());

  useEffect(() => {
    if (!currentUser) return;

    // 1. Fetch Clients to map names to assignments
    const isDemoCoach = currentUser.isDemo || currentUser.uid === 'demo-coach-123' || currentUser.email === 'coach@lakasfit.com';
    const unsubscribeClients = onSnapshot(collection(db, 'clients'), (snapshot) => {
      const clientMap = {};
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (
          data.coachId === currentUser.uid ||
          (currentUser.email && data.coachEmail === currentUser.email) ||
          (isDemoCoach && (data.coachId === 'demo-coach-123' || data.coachEmail === 'coach@lakasfit.com'))
        ) {
          clientMap[doc.id] = data;
        }
      });
      setClients(clientMap);
    }, (err) => {
      console.warn("Clients snapshot error:", err);
    });

    // 2. Fetch active/upcoming assignments (filter & sort client-side to avoid composite index errors)
    const assignQ = query(
      collection(db, 'programAssignments'),
      where('coachId', '==', currentUser.uid)
    );

    const unsubscribeAssign = onSnapshot(assignQ, (snapshot) => {
      const allAssign = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const activeAssign = allAssign
        .filter(a => a.status === 'active')
        .sort((a, b) => new Date(a.startDate || 0) - new Date(b.startDate || 0));
      setAssignments(activeAssign);
      setLoading(false);
    }, (err) => {
      console.warn("Assignments snapshot error:", err);
      setLoading(false);
    });

    // 3. Fetch sessions to calculate block compliance
    const sessionsQ = query(
      collection(db, 'sessions'),
      where('coachId', '==', currentUser.uid)
    );
    const unsubscribeSessions = onSnapshot(sessionsQ, (snapshot) => {
      setSessions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => {
      console.warn("Sessions snapshot error:", err);
    });

    return () => {
      unsubscribeClients();
      unsubscribeAssign();
      unsubscribeSessions();
    };
  }, [currentUser]);

  const handleDeleteAssignment = async (id) => {
    if (window.confirm("Remove this training block from the schedule? This will not delete the athlete's history.")) {
      try {
        await deleteDoc(doc(db, 'programAssignments', id));
      } catch (error) {
        console.error("Error deleting assignment:", error);
        alert("Failed to remove assignment.");
      }
    }
  };

  const processedAssignments = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    return assignments.map(a => {
      // Fix: Force local time parsing to prevent the "Upcoming" UTC glitch
      const start = new Date(a.startDate + 'T00:00:00'); 
      const weeks = parseInt(a.durationWeeks) || 4; // Fallback to standard 4-week block
      
      // Validate start date before proceeding
      if (isNaN(start.getTime())) {
        console.warn(`Critical Error: Invalid startDate for assignment ${a.id}.`);
        return {
          ...a,
          client: clients[a.clientId],
          endDate: 'N/A', // Indicate invalid date
          currentWeek: 0,
          isUpcoming: true, // Treat as upcoming if date is invalid
          progress: 0
        };
      }

      // Calculate Sessions Logged specifically during this block
      const blockSessions = sessions.filter(s => 
        s.clientId === a.clientId && 
        s.date?.toDate() >= start
      ).length;

      const end = new Date(start);
      end.setDate(start.getDate() + (weeks * 7)); // Calculate end date
      const diffTime = now - start;
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      
      // Total Expected Sessions in this block
      const sessionsPerWeek = a.trainingDays?.length || 0;
      const totalExpectedSessions = weeks * sessionsPerWeek;

      // Fix: logic to count "Started" status accurately
      const isUpcoming = start > now;
      const daysElapsed = isUpcoming ? 0 : diffDays + 1;
      const progress = isUpcoming ? 0 : totalExpectedSessions > 0 ? Math.min(100, (blockSessions / totalExpectedSessions) * 100) : 0;
      const currentWeek = Math.max(1, Math.ceil(daysElapsed / 7));

      // Expectation Logic
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const todayDayName = dayNames[now.getDay()];
      const isExpectedToday = a.trainingDays?.includes(todayDayName);
      const isLoggedToday = sessions.some(s => 
        s.clientId === a.clientId && 
        s.date?.toDate().toDateString() === now.toDateString()
      );

      // Final safety check for end date before calling toISOString
      const safeEndDate = !isNaN(end.getTime()) ? end.toISOString().split('T')[0] : 'N/A';

      return {
        ...a,
        client: clients[a.clientId],
        endDate: safeEndDate,
        currentWeek,
        isUpcoming,
        progress,
        completedSessions: blockSessions,
        totalExpectedSessions,
        isExpectedToday,
        isLoggedToday
      };
    });
  }, [assignments, clients, sessions]);

  // Logic for the Monthly Grid
  const calendarGrid = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 (Sun) to 6 (Sat)
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const grid = [];
    // Pad beginning of month
    for (let i = 0; i < firstDayOfMonth; i++) {
      grid.push({ type: 'empty' });
    }

    // Fill days
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const dateString = date.toDateString();
      const dayName = dayNames[date.getDay()];

      // Find completed sessions on this day
      const completed = sessions.filter(s => s.date?.toDate().toDateString() === dateString);

      // Find planned sessions on this day (based on active assignments)
      const planned = processedAssignments.filter(a => {
        const start = new Date(a.startDate + 'T00:00:00');
        const end = new Date(a.endDate + 'T23:59:59');
        const isWithinBlock = date >= start && date <= end;
        const isTrainingDay = a.trainingDays?.includes(dayName);
        const notLoggedYet = !completed.some(s => s.clientId === a.clientId);
        return isWithinBlock && isTrainingDay && notLoggedYet && !a.isUpcoming;
      });

      grid.push({
        type: 'day',
        day: d,
        date: date,
        completed,
        planned
      });
    }
    return grid;
  }, [viewDate, sessions, processedAssignments]);

  const changeMonth = (offset) => {
    setViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() + offset, 1));
  };

  return (
    <div className="min-h-screen bg-slate-950 flex font-sans text-white w-full max-w-full overflow-x-hidden">
      <Sidebar />
      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 p-4 sm:p-6 md:p-10 lg:p-14 pt-20 lg:pt-10 pb-24 lg:pb-14">
        <header className="mb-8 sm:mb-12 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 sm:gap-6">
          <div>
            <p className="text-slate-500 font-bold uppercase text-[10px] sm:text-[11px] tracking-[0.4em] mb-2">Programming Roadmap</p>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black italic uppercase tracking-tighter leading-none text-white">Training <span className="text-indigo-600">Schedule.</span></h1>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 w-full lg:w-auto">
            <div className="bg-slate-900 border border-slate-800 px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl flex items-center gap-4">
              <div className="flex flex-col items-end">
                <span className="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest">Active Blocks</span>
                <span className="text-lg sm:text-xl font-black italic text-indigo-400">{processedAssignments.filter(a => !a.isUpcoming).length}</span>
              </div>
              <div className="w-[1px] h-8 bg-slate-800"></div>
              <div className="flex flex-col items-end">
                <span className="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest">Next Launches</span>
                <span className="text-lg sm:text-xl font-black italic text-emerald-400">{processedAssignments.filter(a => a.isUpcoming).length}</span>
              </div>
            </div>
            
            {/* View Toggle */}
            <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800">
              <button 
                onClick={() => setViewMode('list')}
                className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-[10px] font-black tracking-widest transition-all ${viewMode === 'list' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
              >
                <LayoutList size={14} />
                LIST
              </button>
              <button 
                onClick={() => setViewMode('calendar')}
                className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-[10px] font-black tracking-widest transition-all ${viewMode === 'calendar' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
              >
                <CalendarDays size={14} />
                CALENDAR
              </button>
            </div>
          </div>
        </header>

        {viewMode === 'list' ? (
          <div className="space-y-6">
          {loading ? (
            <div className="py-20 text-center text-slate-600 italic font-bold uppercase tracking-widest">Synchronizing Schedule...</div>
          ) : processedAssignments.length > 0 ? (
            processedAssignments.map((assignment) => (
              <div key={assignment.id} className="bg-slate-900 border border-slate-800 rounded-[2rem] p-8 hover:border-indigo-500/30 transition-all group">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                  <div className="flex items-center gap-6">
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center border ${assignment.isUpcoming ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : 'bg-indigo-600/10 border-indigo-500/20 text-indigo-500'}`}>
                      {assignment.isUpcoming ? <Clock size={32} /> : <Calendar size={32} />}
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-2xl font-black italic uppercase tracking-tighter text-white">{assignment.client?.name || 'Loading...'}</h3>
                        {assignment.isUpcoming && (
                          <span className="bg-emerald-500/10 text-emerald-500 text-[9px] font-black px-2 py-0.5 rounded border border-emerald-500/20 uppercase tracking-widest">Upcoming</span>
                        )}
                      {assignment.isExpectedToday && !assignment.isLoggedToday && (
                        <span className="bg-amber-500/10 text-amber-500 text-[9px] font-black px-2 py-0.5 rounded border border-amber-500/20 uppercase tracking-widest animate-pulse">Session Required Today</span>
                      )}
                      {assignment.isLoggedToday && (
                        <span className="bg-emerald-500/10 text-emerald-500 text-[9px] font-black px-2 py-0.5 rounded border border-emerald-500/20 uppercase tracking-widest">Plan Compliant</span>
                      )}
                      </div>
                      <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em]">
                        {assignment.programName} • {assignment.durationWeeks} Week Block
                      </p>
                    <div className="flex gap-1 mt-2">
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                        <div 
                          key={day}
                          className={`w-6 h-6 rounded-md flex items-center justify-center text-[8px] font-black uppercase transition-all ${
                            assignment.trainingDays?.includes(day)
                              ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30'
                              : 'bg-slate-950/40 text-slate-700 border border-slate-800/50'
                          }`}
                        >
                          {day[0]}
                        </div>
                      ))}
                    </div>
                    </div>
                  </div>

                  <div className="flex-1 w-full max-w-md">
                    <div className="flex justify-between items-end mb-2">
                      <span className="text-slate-500 text-[10px] font-black uppercase tracking-widest italic">
                        {assignment.isUpcoming ? `Starts in ${assignment.startDate}` : `Week ${assignment.currentWeek} of ${assignment.durationWeeks}`}
                      </span>
                      <span className="text-white font-black italic text-xs">{Math.round(assignment.progress)}%</span>
                    </div>
                    {assignment.totalExpectedSessions > 0 && (
                      <p className="text-[9px] text-indigo-400 font-black uppercase tracking-widest mb-1.5 flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <CheckCircle2 size={10} /> {assignment.completedSessions} / {assignment.totalExpectedSessions} Sessions Completed
                        </span>
                        <span className={assignment.completedSessions >= (assignment.currentWeek * (assignment.trainingDays?.length || 0)) ? "text-emerald-400" : "text-amber-500"}>
                          Compliance: {assignment.completedSessions >= (assignment.currentWeek * (assignment.trainingDays?.length || 0)) ? 'ON TRACK' : 'BEHIND'}
                        </span>
                      </p>
                    )}
                    <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                      <div 
                        className={`h-full transition-all duration-1000 ${assignment.isUpcoming ? 'bg-emerald-500/30' : 'bg-indigo-600'}`}
                        style={{ width: `${assignment.progress}%` }}
                      ></div>
                    </div>
                  </div>

                  <div className="flex items-center gap-8 min-w-[200px] justify-end">
                    <div className="text-right">
                      <p className="text-slate-600 text-[9px] font-black uppercase tracking-widest">End Date</p>
                      <p className="text-white font-bold italic text-sm">{assignment.endDate}</p>
                    </div>
                    <button 
                      onClick={() => handleDeleteAssignment(assignment.id)}
                      className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-700 hover:text-rose-500 transition-all"
                      title="Remove Assignment"
                    >
                      <Trash2 size={18} />
                    </button>
                    <button 
                      onClick={() => navigate(`/client/${assignment.clientId}`)}
                      className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-500 hover:text-indigo-400 hover:border-indigo-500/50 transition-all"
                      title="View Portfolio"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="bg-slate-900/50 border-2 border-dashed border-slate-800 rounded-[3rem] p-20 text-center">
              <Calendar size={48} className="text-slate-800 mx-auto mb-4" />
              <p className="text-slate-500 font-black uppercase text-xs tracking-widest italic mb-2">No Training Blocks Scheduled</p>
              <p className="text-slate-600 text-[10px] uppercase font-bold tracking-widest">Go to Programs or Athlete Portfolio to assign a blueprint.</p>
            </div>
          )}
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 shadow-2xl animate-in fade-in zoom-in-95 duration-500">
            <div className="flex justify-between items-center mb-10 px-4">
              <div className="flex items-center gap-6">
                <h2 className="text-3xl font-black italic uppercase tracking-tight">
                  {viewDate.toLocaleString('default', { month: 'long' })} <span className="text-indigo-600">{viewDate.getFullYear()}</span>
                </h2>
                <div className="flex gap-2">
                  <button onClick={() => changeMonth(-1)} className="p-2 hover:bg-slate-800 rounded-lg transition-colors border border-slate-800"><ChevronLeft size={20}/></button>
                  <button onClick={() => setViewDate(new Date())} className="px-4 py-2 text-[10px] font-black uppercase tracking-widest border border-slate-800 rounded-lg hover:bg-slate-800 transition-colors">Today</button>
                  <button onClick={() => changeMonth(1)} className="p-2 hover:bg-slate-800 rounded-lg transition-colors border border-slate-800"><ChevronRight size={20}/></button>
                </div>
              </div>
              <div className="flex gap-6">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]"></div>
                  <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Logged</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full border border-indigo-500/50"></div>
                  <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Planned</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(d => (
                <div key={d} className="text-center text-[10px] font-black text-slate-600 tracking-[0.2em] mb-4">{d}</div>
              ))}
              {calendarGrid.map((cell, idx) => (
                <div 
                  key={idx} 
                  className={`min-h-[120px] p-3 rounded-2xl border transition-all ${
                    cell.type === 'empty' 
                      ? 'bg-transparent border-transparent' 
                      : 'bg-slate-950/40 border-slate-800/50 hover:border-slate-700'
                  } ${cell.date?.toDateString() === new Date().toDateString() ? 'ring-1 ring-indigo-500 border-indigo-500/50' : ''}`}
                >
                  {cell.type === 'day' && (
                    <>
                      <div className="flex justify-between items-start mb-3">
                        <span className={`text-xs font-black ${cell.date?.toDateString() === new Date().toDateString() ? 'text-indigo-400' : 'text-slate-600'}`}>
                          {cell.day.toString().padStart(2, '0')}
                        </span>
                      </div>
                      <div className="space-y-1.5 overflow-y-auto max-h-[80px] no-scrollbar">
                        {/* Completed Sessions */}
                        {cell.completed.map(s => (
                          <div 
                            key={s.id}
                            onClick={() => navigate(`/client/${s.clientId}`)}
                            className="bg-emerald-500/10 border border-emerald-500/20 rounded-md px-2 py-1 flex items-center gap-1.5 group cursor-pointer hover:bg-emerald-500/20 transition-all"
                          >
                            <div className="w-1 h-1 rounded-full bg-emerald-500"></div>
                            <span className="text-[8px] font-black uppercase text-emerald-400 truncate leading-none">
                              {clients[s.clientId]?.name?.split(' ')[0]}
                            </span>
                          </div>
                        ))}
                        {/* Planned Workouts */}
                        {cell.planned.map(a => (
                          <div 
                            key={a.id}
                            onClick={() => navigate(`/client/${a.clientId}`)}
                            className="bg-slate-900 border border-slate-800 rounded-md px-2 py-1 flex items-center gap-1.5 cursor-pointer hover:border-indigo-500/50 transition-all"
                          >
                            <div className="w-1 h-1 rounded-full border border-indigo-400"></div>
                            <span className="text-[8px] font-black uppercase text-slate-500 truncate leading-none">
                              {clients[a.clientId]?.name?.split(' ')[0]}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default Schedule;