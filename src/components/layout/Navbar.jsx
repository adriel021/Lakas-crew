import React, { useState, useEffect } from 'react';
import { User, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const Navbar = () => {
  const navigate = useNavigate();
  const { logout, currentUser } = useAuth();
  const [now, setNow] = useState(new Date());
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  return (
    <nav className="flex items-center justify-between px-4 sm:px-8 py-4 bg-slate-950/80 backdrop-blur-sm sticky top-0 z-30 border-b border-slate-800/50">
      <div className="flex flex-col">
        <span className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.2em]">
          {now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
          <span className="ml-2 text-indigo-400">{now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
        </span>
        <h1 
          onClick={() => navigate('/')}
          className="text-2xl sm:text-3xl font-black italic uppercase tracking-tighter text-white leading-tight cursor-pointer hover:text-indigo-400 transition-colors"
        >
          Keep Pushing.
        </h1>
      </div>

      <div className="flex items-center gap-3 sm:gap-4 relative">
        <div className="hidden sm:flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-full px-4 py-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-white text-xs font-bold uppercase tracking-wider">Live Session</span>
        </div>
        
        <div className="relative">
          <button 
            onClick={() => setShowDropdown(!showDropdown)}
            className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl hover:bg-slate-800 transition-colors text-slate-300"
            title="User menu"
          >
            <User className="w-5 h-5 text-indigo-400" />
          </button>

          {showDropdown && (
            <div className="absolute right-0 mt-2 w-48 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-3 py-2 border-b border-slate-800 mb-1">
                <p className="text-white text-xs font-bold truncate">{currentUser?.displayName || 'Coach'}</p>
                <p className="text-slate-500 text-[10px] truncate">{currentUser?.email || ''}</p>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-rose-400 hover:bg-rose-500/10 text-xs font-bold uppercase tracking-wider transition-colors"
              >
                <LogOut size={16} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;