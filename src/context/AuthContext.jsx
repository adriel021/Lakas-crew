import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth } from '../firebase/config';
import { onAuthStateChanged, signOut, signInAnonymously } from 'firebase/auth';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const demoLogin = async () => {
    try {
      const cred = await signInAnonymously(auth);
      const user = cred.user;
      setCurrentUser({
        uid: user.uid,
        displayName: 'Coach Alex (Demo)',
        email: 'alex@lakasfit.com',
        isDemo: true
      });
    } catch (err) {
      console.warn("Anonymous auth fallback:", err);
      setCurrentUser({
        uid: 'demo-coach-123',
        displayName: 'Coach Alex (Demo)',
        email: 'alex@lakasfit.com',
        isDemo: true
      });
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.warn("SignOut notice:", err);
    } finally {
      setCurrentUser(null);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser(prev => ({
          uid: user.uid,
          displayName: user.displayName || prev?.displayName || 'Coach Alex',
          email: user.email || prev?.email || 'alex@lakasfit.com',
          isDemo: prev?.isDemo || false
        }));
      } else {
        setCurrentUser(prev => (prev?.isDemo ? prev : null));
      }
      setLoading(false);
    }, (err) => {
      console.warn("Auth state listener handled:", err);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ currentUser, loading, demoLogin, logout, setCurrentUser }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);