import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db } from '../firebase/config';
import { onAuthStateChanged, signOut, signInAnonymously } from 'firebase/auth';
import { collection, query, where, getDocs } from 'firebase/firestore';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const demoLogin = async (role = 'coach') => {
    const demoUid = role === 'client' ? 'demo-athlete-123' : 'demo-coach-123';
    try {
      await signInAnonymously(auth);
      setCurrentUser({
        uid: demoUid,
        displayName: role === 'client' ? 'Athlete (Demo)' : 'Coach (Demo)',
        email: role === 'client' ? 'athlete@lakasfit.com' : 'coach@lakasfit.com',
        role: role,
        isDemo: true
      });
    } catch (err) {
      console.warn("Anonymous auth fallback:", err);
      setCurrentUser({
        uid: demoUid,
        displayName: role === 'client' ? 'Athlete (Demo)' : 'Coach (Demo)',
        email: role === 'client' ? 'athlete@lakasfit.com' : 'coach@lakasfit.com',
        role: role,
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
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        if (user.isAnonymous) {
          setCurrentUser(prev => ({
            uid: prev?.uid || user.uid,
            displayName: prev?.displayName || (prev?.role === 'client' ? 'Athlete (Demo)' : 'Coach (Demo)'),
            email: prev?.email || (prev?.role === 'client' ? 'athlete@lakasfit.com' : 'coach@lakasfit.com'),
            role: prev?.role || 'coach',
            isDemo: true
          }));
          setLoading(false);
          return;
        }

        let userRole = 'coach';
        let userDisplayName = user.displayName || 'User';

        try {
          const qUser = query(collection(db, 'users'), where('uid', '==', user.uid));
          const userSnap = await getDocs(qUser);
          if (!userSnap.empty) {
            const data = userSnap.docs[0].data();
            if (data.role) userRole = data.role;
            if (data.fullName) userDisplayName = data.fullName;
          } else {
            const qClient = query(collection(db, 'clients'), where('uid', '==', user.uid));
            const clientSnap = await getDocs(qClient);
            if (!clientSnap.empty) {
              userRole = 'client';
              const clientData = clientSnap.docs[0].data();
              if (clientData.name) userDisplayName = clientData.name;
            }
          }
        } catch (err) {
          console.warn("User role fetch notice:", err);
        }

        setCurrentUser(prev => ({
          uid: user.uid,
          displayName: userDisplayName || prev?.displayName || 'User',
          email: user.email || prev?.email || '',
          role: prev?.role || userRole,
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
