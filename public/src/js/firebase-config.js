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

// Initialize Firebase
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getStorage } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';
import { getMessaging, isSupported } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const messaging = isSupported().then(supported => supported ? getMessaging(app) : null);

export default app;