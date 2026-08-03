// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getAuth, signInWithCustomToken, connectAuthEmulator } from "firebase/auth";

// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDemoKeyForPreviewEnvironmentOnly",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "demo-app.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "demo-app",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "demo-app.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "000000000000",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:000000000000:web:000000000000",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || ""
};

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

export const db = getFirestore(app);
export const auth = getAuth(app);

// Connect to local emulators only if explicitly configured in environment variables.
// Using 127.0.0.1 avoids IPv6 resolution delays on Windows.
const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true';

if (useEmulators) {
  connectFirestoreEmulator(db, "127.0.0.1", 8081);
  connectAuthEmulator(auth, "http://127.0.0.1:9099");
}