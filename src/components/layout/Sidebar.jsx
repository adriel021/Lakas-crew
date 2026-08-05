import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  ScrollText, 
  Calendar, 
  Target, 
  Trophy, 
  BarChart3, 
  LogOut,
  Users,
  UserCheck,
  Menu,
  X,
  Dumbbell,
  ShieldCheck,
  User
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import LakasLogo from '../brand/LakasLogo';
import { useAuth } from '../../context/AuthContext';

const Sidebar = ({ teamStats }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, currentUser } = useAuth();
  const [now, setNow] = useState(new Date());
  const [isOpen, setIsOpen] = useState(false);

  const isAthlete = currentUser?.role === 'client' || currentUser?.role === 'athlete';

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const coachNavItems = [
    { icon: <LayoutDashboard size={20} />, label: 'Dashboard', path: '/' },
    { icon: <Users size={20} />, label: 'Athletes', path: '/clients' },
    { icon: <ScrollText size={20} />, label: 'Programs', path: '/programs' },
    { icon: <Calendar size={20} />, label: 'Schedule', path: '/schedule' },
    { icon: <Target size={20} />, label: 'Goals', path: '/goals' },
    { icon: <Trophy size={20} />, label: 'Records', path: '/records' },
    { icon: <UserCheck size={20} />, label: 'Client Portal', path: '/portal' },
    { icon: <BarChart3 size={20} />, label: 'Analytics', path: '/analytics' },
  ];

  const athleteNavItems = [
    { icon: <UserCheck size={20} />, label: 'Athlete Portal', path: '/portal' },
    { icon: <Dumbbell size={20} />, label: 'Active Workout', path: `/workout/${currentUser?.uid || 'me'}` },
    { icon: <Trophy size={20} />, label: 'My PR Records', path: '/records' },
    { icon: <Target size={20} />, label: 'Training Goals', path: '/goals' },
    { icon: <BarChart3 size={20} />, label: 'Performance Analytics', path: '/analytics' },
  ];

  const navItems = isAthlete ? athleteNavItems : coachNavItems;

  const coachBottomNavItems = [
    { icon: <LayoutDashboard size={18} />, label: 'Home', path: '/' },
    { icon: <Users size={18} />, label: 'Athletes', path: '/clients' },
    { icon: <ScrollText size={18} />, label: 'Programs', path: '/programs' },
    { icon: <Calendar size={18} />, label: 'Schedule', path: '/schedule' },
    { icon: <Target size={18} />, label: 'Goals', path: '/goals' },
    { icon: <Trophy size={18} />, label: 'Records', path: '/records' },
    { icon: <UserCheck size={18} />, label: 'Portal', path: '/portal' },
    { icon: <BarChart3 size={18} />, label: 'Analytics', path: '/analytics' },
  ];

  const athleteBottomNavItems = [
    { icon: <UserCheck size={18} />, label: 'Portal', path: '/portal' },
    { icon: <Dumbbell size={18} />, label: 'Workout', path: `/workout/${currentUser?.uid || 'me'}` },
    { icon: <Trophy size={18} />, label: 'Records', path: '/records' },
    { icon: <Target size={18} />, label: 'Goals', path: '/goals' },
    { icon: <BarChart3 size={18} />, label: 'Analytics', path: '/analytics' },
  ];

  const bottomNavItems = isAthlete ? athleteBottomNavItems : coachBottomNavItems;

  const handleNavClick = (path) => {
    navigate(path);
    setIsOpen(false);
  };


  return (
    <>
      {/* Mobile Top Header (Screens < lg) */}
      <header className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 z-40 px-4 flex items-center justify-between overflow-hidden">
        <div onClick={() => navigate('/')} className="cursor-pointer flex items-center shrink-0">
          <LakasLogo className="w-44 h-auto drop-shadow-[0_0_12px_rgba(168,85,247,0.35)]" />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleLogout}
            className="p-2 px-3 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-600 hover:text-white transition-all border border-rose-500/30 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider shadow-sm"
            title="Sign Out"
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-2 rounded-xl bg-slate-800/80 text-white hover:bg-slate-700 transition-colors border border-slate-700/50"
            aria-label="Toggle Menu"
          >
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div 
          onClick={() => setIsOpen(false)}
          className="lg:hidden fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-40 animate-in fade-in duration-200"
        />
      )}

      {/* Mobile Drawer Navigation (Screens < lg) */}
      <aside className={`lg:hidden fixed top-0 left-0 h-full w-72 bg-slate-900 border-r border-slate-800 z-50 flex flex-col transition-transform duration-300 ease-in-out font-sans ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between mb-8">
            <div onClick={() => handleNavClick('/')} className="cursor-pointer flex items-center">
              <LakasLogo className="w-44 h-auto drop-shadow-[0_0_12px_rgba(168,85,247,0.35)]" />
            </div>
            <button 
              onClick={() => setIsOpen(false)}
              className="p-2 text-slate-400 hover:text-white rounded-lg bg-slate-800/50"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mb-6 px-1">
            <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mb-0.5">
              {now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
            <p className="text-indigo-400 text-base font-black italic tracking-tighter">
              {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.path}
                onClick={() => handleNavClick(item.path)}
                className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl transition-all font-bold text-xs uppercase tracking-widest group ${
                  location.pathname === item.path 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <span className={`${location.pathname === item.path ? 'text-white' : 'text-slate-500 group-hover:text-indigo-400'}`}>
                  {item.icon}
                </span>
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-6 border-t border-slate-800 space-y-4 shrink-0">
          {teamStats && (
            <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 text-[9px] font-black uppercase tracking-widest">Engagement</span>
                <span className="text-white font-black italic text-sm">{teamStats.engagement}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 text-[9px] font-black uppercase tracking-widest">Weekly Vol</span>
                <span className="text-indigo-400 font-black italic text-sm">{teamStats.volume}</span>
              </div>
            </div>
          )}

          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 transition-all font-black text-xs uppercase tracking-widest group shadow-md"
          >
            <div className="flex items-center gap-2.5">
              <LogOut size={18} className="text-rose-400 group-hover:text-white transition-colors" />
              <span>Sign Out</span>
            </div>
            <span className="text-[9px] font-bold uppercase tracking-wider text-rose-400 group-hover:text-white bg-rose-500/10 group-hover:bg-rose-700/50 px-2 py-0.5 rounded">
              Exit
            </span>
          </button>
        </div>
      </aside>

      {/* Desktop Persistent Sidebar (Screens lg+) */}
      <aside className="hidden lg:flex w-72 bg-slate-900 border-r border-slate-800 flex-col fixed inset-y-0 left-0 z-30 font-sans">
        <div className="p-6 pb-5 border-b border-slate-800/80 shrink-0">
          <div 
            onClick={() => navigate('/')}
            className="mb-5 cursor-pointer hover:opacity-90 transition-all flex items-center"
          >
            <LakasLogo className="w-44 h-auto drop-shadow-[0_0_12px_rgba(168,85,247,0.35)]" />
          </div>

          <div className="flex items-center justify-between bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
            <div>
              <p className="text-slate-500 text-[9px] font-black uppercase tracking-[0.2em]">
                {now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </p>
              <p className="text-indigo-400 text-sm font-black italic tracking-tighter">
                {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <div className={`flex items-center gap-1.5 border px-2.5 py-1 rounded-md ${
              isAthlete 
                ? 'bg-purple-500/10 border-purple-500/20 text-purple-300' 
                : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isAthlete ? 'bg-purple-400' : 'bg-emerald-400'} animate-pulse`}></span>
              <span className="text-[9px] font-black uppercase tracking-wider">
                {isAthlete ? 'Athlete' : 'Coach'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl transition-all font-bold text-xs uppercase tracking-widest group ${
                location.pathname === item.path 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <span className={`${location.pathname === item.path ? 'text-white' : 'text-slate-500 group-hover:text-indigo-400'}`}>
                {item.icon}
              </span>
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-900/95 backdrop-blur-md shrink-0 space-y-3">
          {teamStats && (
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 text-[9px] font-black uppercase tracking-widest">Engagement</span>
                <span className="text-white font-black italic text-xs">{teamStats.engagement}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 text-[9px] font-black uppercase tracking-widest">Weekly Vol</span>
                <span className="text-indigo-400 font-black italic text-xs">{teamStats.volume}</span>
              </div>
            </div>
          )}

          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 transition-all font-black text-xs uppercase tracking-widest shadow-md group cursor-pointer"
            title="Sign Out of Coach Portal"
          >
            <div className="flex items-center gap-2.5">
              <LogOut size={16} className="text-rose-400 group-hover:text-white transition-colors" />
              <span>Sign Out</span>
            </div>
            <span className="text-[9px] font-bold uppercase tracking-wider text-rose-400 group-hover:text-white bg-rose-500/10 group-hover:bg-rose-700/50 px-2 py-0.5 rounded">
              Exit
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar (Screens < lg) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 z-40 flex items-center justify-start gap-1 py-1.5 px-2 overflow-x-auto [ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {bottomNavItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 px-3 rounded-xl transition-all shrink-0 min-w-[62px] ${
                isActive ? 'text-indigo-400 font-bold bg-indigo-500/10 border border-indigo-500/20' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <div className={`${isActive ? 'scale-110 text-indigo-400' : ''} transition-transform`}>
                {item.icon}
              </div>
              <span className="text-[9px] font-bold uppercase tracking-wider">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};

export default Sidebar;
