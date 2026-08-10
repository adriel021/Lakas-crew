import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { initializeFirestore, memoryLocalCache, connectFirestoreEmulator } from "firebase/firestore";
import { getAuth, connectAuthEmulator } from "firebase/auth";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDemoKeyForPreviewEnvironmentOnly",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "demo-app.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "demo-app",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "demo-app.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "000000000000",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:000000000000:web:000000000000",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || ""
};

// Intercept uncaught Firebase SDK internal assertion failures in browser runtime
if (typeof window !== 'undefined') {
  const isFirestoreInternalError = (err) => {
    if (!err) return false;
    const str = String(err?.message || err?.stack || err?.reason || err || '');
    return str.includes('INTERNAL ASSERTION FAILED') ||
           str.includes('ca9') ||
           str.includes('b815') ||
           str.includes('Unexpected state') ||
           str.includes('WatchChangeAggregator') ||
           str.includes('TargetState') ||
           str.includes('onWatchStreamChange') ||
           str.includes('Could not reach Cloud Firestore backend') ||
           str.includes('code=unavailable');
  };

  const originalConsoleError = console.error;
  console.error = (...args) => {
    const msg = args.map(a => (typeof a === 'object' && a !== null ? (a.message || a.stack || JSON.stringify(a)) : String(a))).join(' ');
    if (isFirestoreInternalError(msg)) {
      console.warn('[Firestore SDK Suppressed Internal Assertion]:', ...args);
      return;
    }
    originalConsoleError.apply(console, args);
  };

  window.addEventListener('error', (event) => {
    if (isFirestoreInternalError(event?.error) || isFirestoreInternalError(event?.message)) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      return true;
    }
  }, true);

  window.addEventListener('unhandledrejection', (event) => {
    if (isFirestoreInternalError(event?.reason) || isFirestoreInternalError(event?.reason?.message)) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    }
  }, true);

  const prevOnError = window.onerror;
  window.onerror = (msg, url, line, col, error) => {
    if (isFirestoreInternalError(error) || isFirestoreInternalError(msg)) {
      return true;
    }
    if (typeof prevOnError === 'function') {
      return prevOnError(msg, url, line, col, error);
    }
    return false;
  };
}

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Analytics safely in the browser environment.
export const analytics = (() => {
  if (typeof window !== 'undefined' && firebaseConfig.measurementId && firebaseConfig.apiKey !== "AIzaSyDemoKeyForPreviewEnvironmentOnly") {
    try {
      return getAnalytics(app);
    } catch (e) {
      console.warn("Analytics initialization skipped:", e);
      return null;
    }
  }
  return null;
})();

export const db = initializeFirestore(app, {
  localCache: memoryLocalCache(),
  experimentalAutoDetectLongPolling: true,
});

export const auth = getAuth(app);

// Connect to local emulators only if explicitly configured in environment variables.
const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true';

if (useEmulators) {
  connectFirestoreEmulator(db, "127.0.0.1", 8081);
  connectAuthEmulator(auth, "http://127.0.0.1:9099");
}

