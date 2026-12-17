/* ==========================================================================
   Firebase Configuration
   ========================================================================== */

// Firebase configuration - ITETERO Production
const firebaseConfig = {
  apiKey: "AIzaSyBsYuj5GaCGJR9Hq-sr3kB6-kxkmOuUhi4",
  authDomain: "itetero-ffc1d.firebaseapp.com",
  projectId: "itetero-ffc1d",
  storageBucket: "itetero-ffc1d.firebasestorage.app",
  messagingSenderId: "777814794522",
  appId: "1:777814794522:web:5cfe3a516396e411f00ca3",
  measurementId: "G-ZWVF1BZGV5"
};

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Persistent IndexedDB cache makes reloads render immediately and cuts
// duplicate Firestore reads across tabs and repeat visits.
let firestoreInstance;
try {
  firestoreInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch (error) {
  firestoreInstance = getFirestore(app);
}
export const db = firestoreInstance;

let storagePromise = null;
export function getStorageInstance() {
  if (!storagePromise) {
    storagePromise = import('https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js')
      .then(({ getStorage }) => getStorage(app));
  }
  return storagePromise;
}

let messagingPromise = null;
export function getMessagingInstance() {
  if (!messagingPromise) {
    messagingPromise = import('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js')
      .then(async ({ getMessaging, isSupported }) => ((await isSupported()) ? getMessaging(app) : null))
      .catch(() => null);
  }
  return messagingPromise;
}

export default app;
