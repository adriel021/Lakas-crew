import React, { useEffect, useState, useCallback } from 'react';
import { auth } from '../firebase/config';
import { GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import LakasLogo from '../components/brand/LakasLogo.jsx';
import { useAuth } from '../context/AuthContext';

function Login() {
  const navigate = useNavigate();
  const { currentUser, demoLogin } = useAuth();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) return;
    
    setIsLoggingIn(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate('/');
    } catch (error) {
      console.error("Email Login Error:", error.code, error.message);
      alert("Invalid email or password.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    const provider = new GoogleAuthProvider();
    try {
      // Reverting to Popup for maximum stability on localhost
      // This avoids "Missing Initial State" and redirect loops
      const result = await signInWithPopup(auth, provider);
      if (result.user) {
        navigate('/');
      }
    } catch (error) {
      console.error("Login Error:", error.code, error.message);
      if (error.code !== 'auth/popup-closed-by-user') {
        alert("Failed to log in. Please ensure popups are enabled for this site.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      navigate('/');
    }
  }, [currentUser, navigate]);

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen bg-slate-950 p-6 overflow-hidden font-sans">
      {/* Decorative Background Elements */}
      <div aria-hidden="true" className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div aria-hidden="true" className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-md w-full z-10">
        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-[2.5rem] shadow-2xl p-12 text-center">
          <LakasLogo className="w-56 h-auto mx-auto mb-8 drop-shadow-[0_0_20px_rgba(168,85,247,0.35)]" />
          
          <p className="text-slate-400 text-xs font-bold uppercase tracking-[0.3em] mb-12">
            Elite Coaching Intelligence
          </p>
          
          <form onSubmit={handleEmailLogin} className="space-y-4 mb-6">
            <input
              type="email"
              placeholder="Coach Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-cy="login-email"
              disabled={isLoggingIn}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4 focus:border-indigo-600 outline-none text-white text-sm font-bold placeholder:text-slate-600 transition-all"
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-cy="login-password"
              disabled={isLoggingIn}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4 focus:border-indigo-600 outline-none text-white text-sm font-bold placeholder:text-slate-600 transition-all"
              required
            />
            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black uppercase text-xs tracking-widest py-5 px-6 rounded-2xl transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {isLoggingIn ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          <div className="flex items-center gap-4 mb-6">
            <div className="h-[1px] flex-1 bg-slate-800"></div>
            <span className="text-[10px] text-slate-600 font-bold uppercase tracking-widest">OR</span>
            <div className="h-[1px] flex-1 bg-slate-800"></div>
          </div>

          <button
            onClick={handleGoogleLogin}
            disabled={isLoggingIn} // Disable button while logging in
            className="group w-full flex items-center justify-center gap-4 bg-white text-slate-950 font-black uppercase text-xs tracking-widest py-5 px-6 rounded-2xl hover:bg-slate-100 transition-all active:scale-[0.98] shadow-[0_0_30px_rgba(255,255,255,0.1)] disabled:opacity-50 disabled:cursor-not-allowed mb-3"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/layout/google.svg" alt="Google" className="w-5 h-5" />
            {isLoggingIn ? 'Logging In...' : 'Sign In With Google'}
          </button>

          <button
            type="button"
            onClick={async () => {
              setIsLoggingIn(true);
              await demoLogin();
              setIsLoggingIn(false);
              navigate('/');
            }}
            disabled={isLoggingIn}
            className="w-full bg-slate-800/80 hover:bg-slate-800 text-indigo-400 font-black uppercase text-xs tracking-widest py-4 px-6 rounded-2xl transition-all border border-slate-700/60 disabled:opacity-50"
          >
            Explore Demo Coach Dashboard
          </button>

          <div className="mt-12 pt-8 border-t border-slate-800/50">
            <p className="text-[10px] text-slate-500 uppercase tracking-[0.4em] font-black">
              Secure Lakas Network
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
