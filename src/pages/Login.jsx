import React, { useEffect, useState } from 'react';
import { auth, db } from '../firebase/config';
import { 
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  updateProfile 
} from 'firebase/auth';
import { doc, setDoc, getDoc, collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import LakasLogo from '../components/brand/LakasLogo.jsx';
import { useAuth } from '../context/AuthContext';
import { saveClientToLocal } from '../utils/clientUtils';
import { User, Mail, Lock, ShieldCheck, Dumbbell, Sparkles, AlertCircle, ArrowRight } from 'lucide-react';

function Login() {
  const navigate = useNavigate();
  const { currentUser, demoLogin, setCurrentUser } = useAuth();
  
  const [isSignUp, setIsSignUp] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Form States
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('coach'); // 'coach' or 'client'

  // Coach Assignment States
  const [coachesList, setCoachesList] = useState(() => {
    try {
      const local = JSON.parse(localStorage.getItem('lakas_coaches') || '[]');
      if (!local.some(c => c.id === 'demo-coach-123')) {
        local.push({
          id: 'demo-coach-123',
          name: 'Demo Coach (Head Coach)',
          email: 'coach@lakasfit.com'
        });
      }
      return local;
    } catch (e) {
      return [{
        id: 'demo-coach-123',
        name: 'Demo Coach (Head Coach)',
        email: 'coach@lakasfit.com'
      }];
    }
  });
  const [selectedCoachId, setSelectedCoachId] = useState(() => coachesList[0]?.id || 'demo-coach-123');

  useEffect(() => {
    if (currentUser) {
      navigate('/');
    }
  }, [currentUser, navigate]);

  // Fetch available coaches from Firestore users & coaches collections with real-time listener
  useEffect(() => {
    let firestoreCoachesUsers = [];
    let firestoreCoachesList = [];

    const updateCombinedCoaches = () => {
      const firestoreCoaches = [...firestoreCoachesUsers, ...firestoreCoachesList];

      let localCoaches = [];
      try {
        localCoaches = JSON.parse(localStorage.getItem('lakas_coaches') || '[]');
      } catch (e) {
        localCoaches = [];
      }

      // Merge & prioritize live registered coaches at the top of the dropdown list
      const combined = [];
      
      // 1. First add live Firestore registered coaches
      firestoreCoaches.forEach(fc => {
        if (!combined.some(c => c.id === fc.id || (fc.email && c.email.toLowerCase() === fc.email.toLowerCase()))) {
          combined.push(fc);
        }
      });

      // 2. Add local storage coaches if missing
      localCoaches.forEach(lc => {
        if (!combined.some(c => c.id === lc.id || (lc.email && c.email.toLowerCase() === lc.email.toLowerCase()))) {
          combined.push(lc);
        }
      });

      // 3. Include currentUser if they are a coach
      if (currentUser && (currentUser.role || '').toLowerCase().includes('coach')) {
        if (!combined.some(c => c.id === currentUser.uid || (currentUser.email && c.email.toLowerCase() === currentUser.email.toLowerCase()))) {
          combined.unshift({
            id: currentUser.uid,
            name: currentUser.displayName || currentUser.fullName || currentUser.email || 'Coach',
            email: currentUser.email || ''
          });
        }
      }

      // 4. Demo fallback coach at the bottom for quick testing
      if (!combined.some(c => c.id === 'demo-coach-123')) {
        combined.push({
          id: 'demo-coach-123',
          name: 'Demo Coach (Head Coach)',
          email: 'coach@lakasfit.com'
        });
      }

      setCoachesList(combined);
      setSelectedCoachId(prev => (combined.some(c => c.id === prev) ? prev : combined[0].id));
    };

    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      firestoreCoachesUsers = snap.docs
        .filter(d => {
          const r = (d.data().role || d.data().userRole || '').toLowerCase();
          return r.includes('coach') || d.data().isCoach === true;
        })
        .map(d => ({
          id: d.id,
          name: d.data().fullName || d.data().displayName || d.data().name || d.data().email || 'Coach',
          email: d.data().email || ''
        }));
      updateCombinedCoaches();
    }, (err) => {
      console.warn("Fetch users coaches notice:", err);
      updateCombinedCoaches();
    });

    const unsubCoaches = onSnapshot(collection(db, 'coaches'), (snap) => {
      firestoreCoachesList = snap.docs.map(d => ({
        id: d.id,
        name: d.data().fullName || d.data().displayName || d.data().name || d.data().email || 'Coach',
        email: d.data().email || ''
      }));
      updateCombinedCoaches();
    }, (err) => {
      console.warn("Fetch coaches notice:", err);
      updateCombinedCoaches();
    });

    return () => {
      unsubUsers();
      unsubCoaches();
    };
  }, [currentUser]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!email || !password) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }

    if (isSignUp) {
      if (!fullName.trim()) {
        setErrorMessage('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setErrorMessage('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
      if (role === 'client' && !selectedCoachId) {
        setErrorMessage('Please select an assigned coach.');
        return;
      }
    }

    setIsAuthenticating(true);

    try {
      if (isSignUp) {
        // Create Account
        const res = await createUserWithEmailAndPassword(auth, email, password);
        if (res.user) {
          // Update Firebase auth profile display name
          await updateProfile(res.user, {
            displayName: fullName.trim()
          }).catch(err => console.warn('Profile name update notice:', err));

          const chosenCoach = coachesList.find(c => c.id === selectedCoachId) || {
            id: selectedCoachId || 'demo-coach-123',
            name: 'Demo Coach (Head Coach)',
            email: 'coach@lakasfit.com'
          };

          // 1. Save user record to Firestore doc
          try {
            const isCoachRole = role === 'coach';
            const userDocPayload = {
              uid: res.user.uid,
              fullName: fullName.trim(),
              displayName: fullName.trim(),
              name: fullName.trim(),
              email: email,
              role: isCoachRole ? 'COACH' : 'CLIENT',
              status: 'ACTIVE',
              isPublic: true,
              coachId: role === 'client' ? chosenCoach.id : null,
              assignedCoachId: role === 'client' ? chosenCoach.id : null,
              coachName: role === 'client' ? chosenCoach.name : null,
              coachEmail: role === 'client' ? chosenCoach.email : null,
              createdAt: new Date().toISOString()
            };

            await setDoc(doc(db, 'users', res.user.uid), userDocPayload, { merge: true });

            if (isCoachRole) {
              await setDoc(doc(db, 'coaches', res.user.uid), {
                id: res.user.uid,
                uid: res.user.uid,
                fullName: fullName.trim(),
                displayName: fullName.trim(),
                name: fullName.trim(),
                email: email,
                role: 'COACH',
                status: 'ACTIVE',
                isPublic: true,
                createdAt: new Date().toISOString()
              }, { merge: true });
            }
          } catch (dbErr) {
            console.warn('Firestore user/coach doc creation notice:', dbErr);
          }

          // If Coach, save to local storage list so they are immediately available for Athlete signup
          if (role === 'coach') {
            try {
              const existing = JSON.parse(localStorage.getItem('lakas_coaches') || '[]');
              if (!existing.some(c => c.id === res.user.uid || (email && c.email === email))) {
                existing.push({
                  id: res.user.uid,
                  name: fullName.trim(),
                  email: email
                });
                localStorage.setItem('lakas_coaches', JSON.stringify(existing));
              }
            } catch (e) {
              console.warn('LocalStorage coach save notice:', e);
            }
          }

          // 2. If Athlete, create document in 'clients' and 'athletes' collections
          if (role === 'client') {
            const athleteClientObj = {
              id: res.user.uid,
              uid: res.user.uid,
              name: fullName.trim(),
              email: email,
              coachId: chosenCoach.id,
              assignedCoachId: chosenCoach.id,
              coachName: chosenCoach.name,
              coachEmail: chosenCoach.email,
              status: 'active',
              createdAt: new Date().toISOString(),
              joinedDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
              unitPreference: 'kg',
              initialWeight: 0,
              goalWeight: 0,
              height: 0
            };

            try {
              await setDoc(doc(db, 'clients', res.user.uid), athleteClientObj, { merge: true });
              await setDoc(doc(db, 'athletes', res.user.uid), athleteClientObj, { merge: true });
            } catch (clientDocErr) {
              console.warn('Firestore client/athlete doc creation notice:', clientDocErr);
            }

            saveClientToLocal(athleteClientObj);
          }

          if (setCurrentUser) {
            setCurrentUser({
              uid: res.user.uid,
              displayName: fullName.trim(),
              email: email,
              role: role,
              coachId: role === 'client' ? chosenCoach.id : null,
              coachName: role === 'client' ? chosenCoach.name : null,
              isDemo: false
            });
          }

          navigate(role === 'client' ? '/portal' : '/');
        }
      } else {
        // Sign In
        try {
          const cred = await signInWithEmailAndPassword(auth, email, password);
          let userRole = 'coach';
          try {
            const userDoc = await getDoc(doc(db, 'users', cred.user.uid));
            if (userDoc.exists() && userDoc.data().role) {
              userRole = userDoc.data().role;
            }
          } catch (e) {
            console.warn("Role check notice:", e);
          }
          navigate(userRole === 'client' || userRole === 'athlete' ? '/portal' : '/');
        } catch (signInErr) {
          if (email === 'coach@lakasfit.com' || email === 'athlete@lakasfit.com' || email.includes('demo')) {
            const demoRole = (email.includes('athlete') || email.includes('client')) ? 'client' : 'coach';
            await demoLogin(demoRole);
            navigate(demoRole === 'client' ? '/portal' : '/');
            return;
          }
          throw signInErr;
        }
      }
    } catch (error) {
      console.warn("Auth Error:", error.code, error.message);
      let friendlyMsg = "Authentication failed. Please check your details.";
      if (error.code === 'auth/email-already-in-use') {
        friendlyMsg = "An account with this email already exists. Please sign in instead.";
      } else if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        friendlyMsg = "Invalid email or password. Please try again.";
      } else if (error.code === 'auth/user-not-found') {
        friendlyMsg = "No account found with this email. Please sign up first.";
      } else if (error.code === 'auth/weak-password') {
        friendlyMsg = "Password should be at least 6 characters.";
      } else if (error.code === 'auth/invalid-email') {
        friendlyMsg = "Please enter a valid email address.";
      }
      setErrorMessage(friendlyMsg);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleGoogleAuth = async () => {
    setIsAuthenticating(true);
    setErrorMessage('');
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      if (result.user) {
        const chosenCoach = coachesList.find(c => c.id === selectedCoachId) || {
          id: selectedCoachId || 'demo-coach-123',
          name: 'Demo Coach (Head Coach)',
          email: 'coach@lakasfit.com'
        };

        // Store user role and assigned coach in Firestore if new user
        try {
          const userObjName = result.user.displayName || 'Coach User';
          const isCoachRole = role === 'coach';
          await setDoc(doc(db, 'users', result.user.uid), {
            uid: result.user.uid,
            fullName: userObjName,
            displayName: userObjName,
            name: userObjName,
            email: result.user.email,
            role: isCoachRole ? 'COACH' : 'CLIENT',
            status: 'ACTIVE',
            isPublic: true,
            coachId: role === 'client' ? chosenCoach.id : null,
            assignedCoachId: role === 'client' ? chosenCoach.id : null,
            coachName: role === 'client' ? chosenCoach.name : null,
            coachEmail: role === 'client' ? chosenCoach.email : null,
            lastLogin: new Date().toISOString()
          }, { merge: true });

          if (isCoachRole) {
            await setDoc(doc(db, 'coaches', result.user.uid), {
              id: result.user.uid,
              uid: result.user.uid,
              fullName: userObjName,
              displayName: userObjName,
              name: userObjName,
              email: result.user.email,
              role: 'COACH',
              status: 'ACTIVE',
              isPublic: true,
              lastLogin: new Date().toISOString()
            }, { merge: true });
          }

          if (role === 'coach') {
            try {
              const existing = JSON.parse(localStorage.getItem('lakas_coaches') || '[]');
              if (!existing.some(c => c.id === result.user.uid || (result.user.email && c.email === result.user.email))) {
                existing.unshift({
                  id: result.user.uid,
                  name: userObjName,
                  email: result.user.email
                });
                localStorage.setItem('lakas_coaches', JSON.stringify(existing));
              }
            } catch (e) {
              console.warn('LocalStorage google coach save notice:', e);
            }
          }

          if (role === 'client') {
            const googleAthleteObj = {
              id: result.user.uid,
              uid: result.user.uid,
              name: result.user.displayName || 'Athlete User',
              email: result.user.email,
              coachId: chosenCoach.id,
              assignedCoachId: chosenCoach.id,
              coachName: chosenCoach.name,
              coachEmail: chosenCoach.email,
              status: 'active',
              createdAt: new Date().toISOString(),
              joinedDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
              unitPreference: 'kg'
            };
            await setDoc(doc(db, 'clients', result.user.uid), googleAthleteObj, { merge: true });
            await setDoc(doc(db, 'athletes', result.user.uid), googleAthleteObj, { merge: true });
          }
        } catch (dbErr) {
          console.warn('Google user doc save notice:', dbErr);
        }

        navigate(role === 'client' ? '/portal' : '/');
      }
    } catch (error) {
      console.error("Google Auth Error:", error.code, error.message);
      if (error.code !== 'auth/popup-closed-by-user') {
        setErrorMessage("Failed to authenticate with Google. Please try again.");
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen bg-slate-950 p-4 sm:p-6 overflow-hidden font-sans">
      {/* Decorative Background Elements */}
      <div aria-hidden="true" className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-600/15 rounded-full blur-[140px] pointer-events-none" />
      <div aria-hidden="true" className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/20 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-md w-full z-10 my-6">
        <div className="bg-slate-900/60 backdrop-blur-2xl border border-slate-800 rounded-[2.5rem] shadow-2xl p-8 sm:p-10 text-center relative overflow-hidden">
          
          <LakasLogo className="w-52 h-auto mx-auto mb-6 drop-shadow-[0_0_25px_rgba(168,85,247,0.4)]" />
          
          <p className="text-slate-400 text-[11px] font-black uppercase tracking-[0.3em] mb-8">
            Elite Athletic Intelligence
          </p>

          {/* Mode Selector Tabs (Sign In vs Create Account) */}
          <div className="bg-slate-950/80 p-1.5 rounded-2xl border border-slate-800 flex items-center mb-8">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(false);
                setErrorMessage('');
              }}
              className={`flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-xl transition-all ${
                !isSignUp 
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/30' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(true);
                setErrorMessage('');
              }}
              className={`flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-xl transition-all ${
                isSignUp 
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/30' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-6 bg-rose-500/10 border border-rose-500/30 p-3.5 rounded-2xl flex items-center gap-3 text-left">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <p className="text-xs font-bold text-rose-300 leading-tight">{errorMessage}</p>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleAuthSubmit} className="space-y-4 mb-6 text-left">
            {isSignUp && (
              <>
                {/* Full Name Input */}
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-500">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    placeholder="Full Name (e.g., Demo Coach)"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={isAuthenticating}
                    className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-11 pr-5 py-3.5 focus:border-purple-500 outline-none text-white text-xs font-bold placeholder:text-slate-600 transition-all"
                    required={isSignUp}
                  />
                </div>

                {/* Role Selection */}
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-2 block pl-1">
                    Select Account Type
                  </label>
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <button
                      type="button"
                      onClick={() => setRole('coach')}
                      className={`p-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-2 transition-all ${
                        role === 'coach'
                          ? 'bg-purple-600/20 border-purple-500 text-purple-300 shadow-md shadow-purple-600/20'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4" /> Coach
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('client')}
                      className={`p-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-2 transition-all ${
                        role === 'client'
                          ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-600/20'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <Dumbbell className="w-4 h-4" /> Athlete
                    </button>
                  </div>

                  {/* Coach Assignment Field for Athletes */}
                  {role === 'client' && (
                    <div className="bg-purple-950/20 p-3.5 rounded-2xl border border-purple-800/40">
                      <label className="text-[10px] font-black uppercase text-purple-300 tracking-wider mb-1.5 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                        Assign To Specific Coach <span className="text-rose-400">*</span>
                      </label>
                      <select
                        value={selectedCoachId}
                        onChange={(e) => setSelectedCoachId(e.target.value)}
                        disabled={isAuthenticating}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 focus:border-purple-500 outline-none text-white text-xs font-bold transition-all"
                      >
                        {coachesList.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} {c.email ? `(${c.email})` : ''}
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-slate-400 mt-1.5 pl-0.5 leading-tight">
                        Your assigned coach will oversee your program templates, workout tracking, and performance stats.
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Email Input */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-500">
                <Mail className="w-4 h-4" />
              </div>
              <input
                type="email"
                placeholder="Email Address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isAuthenticating}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-11 pr-5 py-3.5 focus:border-purple-500 outline-none text-white text-xs font-bold placeholder:text-slate-600 transition-all"
                required
              />
            </div>

            {/* Password Input */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-500">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isAuthenticating}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-11 pr-5 py-3.5 focus:border-purple-500 outline-none text-white text-xs font-bold placeholder:text-slate-600 transition-all"
                required
              />
            </div>

            {/* Confirm Password (Sign Up only) */}
            {isSignUp && (
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  placeholder="Confirm Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isAuthenticating}
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-11 pr-5 py-3.5 focus:border-purple-500 outline-none text-white text-xs font-bold placeholder:text-slate-600 transition-all"
                  required={isSignUp}
                />
              </div>
            )}

            {/* Primary Action Button */}
            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black uppercase text-xs tracking-widest py-4 px-6 rounded-2xl transition-all shadow-lg shadow-purple-600/30 active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
            >
              {isAuthenticating ? (
                <span>Processing...</span>
              ) : isSignUp ? (
                <>
                  <span>Create Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* OR Divider */}
          <div className="flex items-center gap-4 mb-5">
            <div className="h-[1px] flex-1 bg-slate-800"></div>
            <span className="text-[10px] text-slate-600 font-bold uppercase tracking-widest">OR</span>
            <div className="h-[1px] flex-1 bg-slate-800"></div>
          </div>

          {/* Social Sign In */}
          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={isAuthenticating}
            className="group w-full flex items-center justify-center gap-3 bg-white text-slate-950 font-black uppercase text-xs tracking-widest py-3.5 px-6 rounded-2xl hover:bg-slate-100 transition-all active:scale-[0.98] shadow-md shadow-white/5 disabled:opacity-50 disabled:cursor-not-allowed mb-3"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/layout/google.svg" alt="Google" className="w-4 h-4" />
            <span>{isSignUp ? 'Sign Up with Google' : 'Sign In with Google'}</span>
          </button>

          {/* Demo Quick Access Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
            <button
              type="button"
              onClick={async () => {
                setIsAuthenticating(true);
                await demoLogin('coach');
                setIsAuthenticating(false);
                navigate('/');
              }}
              disabled={isAuthenticating}
              className="w-full bg-slate-950 hover:bg-slate-900 text-indigo-400 font-black uppercase text-[10px] tracking-wider py-3 px-3 rounded-2xl transition-all border border-slate-800 flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>Demo Coach</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                setIsAuthenticating(true);
                await demoLogin('client');
                setIsAuthenticating(false);
                navigate('/portal');
              }}
              disabled={isAuthenticating}
              className="w-full bg-slate-950 hover:bg-slate-900 text-purple-400 font-black uppercase text-[10px] tracking-wider py-3 px-3 rounded-2xl transition-all border border-slate-800 flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Dumbbell className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span>Demo Athlete</span>
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800/60">
            <p className="text-[10px] text-slate-500 uppercase tracking-[0.3em] font-black">
              Lakas Performance Network
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;

