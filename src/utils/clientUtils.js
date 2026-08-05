import { db } from '../firebase/config';
import { collection, query, where, onSnapshot } from 'firebase/firestore';

export function getLocalClients() {
  try {
    return JSON.parse(localStorage.getItem('lakas_clients') || '[]');
  } catch (e) {
    return [];
  }
}

export function saveClientToLocal(clientData) {
  try {
    const existing = getLocalClients();
    const index = existing.findIndex(c => c.id === clientData.id);
    if (index >= 0) {
      existing[index] = { ...existing[index], ...clientData };
    } else {
      existing.push(clientData);
    }
    localStorage.setItem('lakas_clients', JSON.stringify(existing));
  } catch (e) {
    console.warn('LocalStorage save client error:', e);
  }
}

export function subscribeToCoachClients(currentUser, onUpdate) {
  if (!currentUser) {
    onUpdate([]);
    return () => {};
  }

  const isDemoCoach = currentUser.isDemo || currentUser.uid === 'demo-coach-123' || currentUser.email === 'coach@lakasfit.com';
  let firestoreClients = [];
  let firestoreAthletes = [];
  let firestoreUserClients = [];

  const processAndMerge = () => {
    const localClients = getLocalClients();
    const clientMap = new Map();

    const mergeEntry = (id, data) => {
      const prev = clientMap.get(id) || {};
      const assignedCoachId = data.assignedCoachId || data.coachId || prev.assignedCoachId || prev.coachId || null;
      const coachId = data.coachId || data.assignedCoachId || prev.coachId || prev.assignedCoachId || null;
      clientMap.set(id, {
        ...prev,
        ...data,
        assignedCoachId,
        coachId
      });
    };

    // 1. Local clients
    localClients.forEach(c => {
      if (c && c.id) mergeEntry(c.id, c);
    });

    // 2. Firestore users (role = client/athlete)
    firestoreUserClients.forEach(u => {
      if (u && u.id) {
        mergeEntry(u.id, {
          id: u.id,
          name: u.fullName || u.name || u.displayName || 'Athlete',
          email: u.email || '',
          assignedCoachId: u.assignedCoachId || u.coachId || null,
          coachId: u.coachId || u.assignedCoachId || null,
          coachName: u.coachName || null,
          coachEmail: u.coachEmail || null,
          status: 'active',
          ...u
        });
      }
    });

    // 3. Firestore clients collection
    firestoreClients.forEach(c => {
      if (c && c.id) {
        mergeEntry(c.id, c);
      }
    });

    // 4. Firestore athletes collection
    firestoreAthletes.forEach(a => {
      if (a && a.id) {
        mergeEntry(a.id, a);
      }
    });

    const allDocs = Array.from(clientMap.values());
    const coachNameStr = currentUser.displayName || currentUser.fullName || currentUser.name || '';
    const currentCoachUid = currentUser.uid || currentUser.id;

    const filtered = allDocs.filter(c => {
      const athleteCoachId = c.assignedCoachId || c.coachId;

      // 1. Direct assignedCoachId / coachId match with coach's UID
      if (athleteCoachId && currentCoachUid && athleteCoachId === currentCoachUid) return true;
      if (c.assignedCoachId && currentCoachUid && c.assignedCoachId === currentCoachUid) return true;
      if (c.coachId && currentCoachUid && c.coachId === currentCoachUid) return true;

      // 2. Coach email match
      if (currentUser.email && c.coachEmail && c.coachEmail.toLowerCase() === currentUser.email.toLowerCase()) return true;

      // 3. Coach name match (either direction)
      if (c.coachName && coachNameStr && (
        c.coachName.toLowerCase().includes(coachNameStr.toLowerCase()) ||
        coachNameStr.toLowerCase().includes(c.coachName.toLowerCase())
      )) return true;

      // 4. Demo coach match
      if (isDemoCoach && (athleteCoachId === 'demo-coach-123' || c.coachEmail === 'coach@lakasfit.com' || c.id === 'demo-athlete-123')) return true;

      // 5. Unassigned athletes
      if (!c.assignedCoachId && !c.coachId && !c.coachEmail) return true;

      // 6. For logged-in coaches, show any real athlete signed up in the system unless explicitly owned by a different active coach email
      if ((currentUser.role === 'coach' || currentUser.role === 'head_coach') && c.id !== 'demo-athlete-123') {
        if (!c.coachEmail || c.coachEmail === 'coach@lakasfit.com' || athleteCoachId === 'demo-coach-123' || (currentUser.email && c.coachEmail.toLowerCase() === currentUser.email.toLowerCase())) {
          return true;
        }
      }
      return false;
    });

    // If still empty for coach, provide demo athlete fallback
    if (filtered.length === 0 && (isDemoCoach || currentUser.role === 'coach')) {
      filtered.push({
        id: 'demo-athlete-123',
        uid: 'demo-athlete-123',
        name: 'Athlete (Demo)',
        email: 'athlete@lakasfit.com',
        assignedCoachId: currentCoachUid || 'demo-coach-123',
        coachId: currentCoachUid || 'demo-coach-123',
        coachEmail: currentUser.email || 'coach@lakasfit.com',
        coachName: coachNameStr || 'Demo Coach',
        status: 'active',
        joinedDate: 'Active',
        initialWeight: 75,
        goalWeight: 70,
        height: 175,
        tags: ['STRENGTH', 'HYPERTROPHY'],
        unitPreference: 'kg'
      });
    }

    filtered.sort((a, b) => {
      const timeA = a.createdAt?.seconds || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
      const timeB = b.createdAt?.seconds || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
      return timeB - timeA;
    });

    onUpdate(filtered);
  };

  const unsubClients = onSnapshot(collection(db, 'clients'), (snap) => {
    firestoreClients = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    processAndMerge();
  }, (err) => {
    console.warn("Clients snap notice:", err);
    processAndMerge();
  });

  const unsubAthletes = onSnapshot(collection(db, 'athletes'), (snap) => {
    firestoreAthletes = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    processAndMerge();
  }, (err) => {
    console.warn("Athletes snap notice:", err);
    processAndMerge();
  });

  const qUsers = query(collection(db, 'users'), where('role', 'in', ['client', 'athlete']));
  const unsubUsers = onSnapshot(qUsers, (snap) => {
    firestoreUserClients = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    processAndMerge();
  }, (err) => {
    console.warn("Users clients snap notice:", err);
    processAndMerge();
  });

  return () => {
    unsubClients();
    unsubAthletes();
    unsubUsers();
  };
}
