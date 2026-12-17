/* ==========================================================================
   ITETERO - Admin Portal Sign In
   ========================================================================== */

import { auth, db } from './firebase-config.js';
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const ADMIN_ROLES = ['super_admin', 'itetero_admin'];
const BLOCKED_STATUSES = ['suspended', 'deactivated', 'rejected'];

const form = document.getElementById('admin-login-form');
const submitBtn = document.getElementById('admin-submit');
const submitLabel = submitBtn?.querySelector('.admin-submit-label');
const errorBox = document.getElementById('admin-error');

let submitting = false;

function setBusy(busy) {
  submitting = busy;
  if (submitBtn) submitBtn.disabled = busy;
  if (submitLabel) submitLabel.textContent = busy ? 'Signing in…' : 'Sign In';
}

function showError(message) {
  if (errorBox) errorBox.textContent = message;
}

async function loadUserData(uid) {
  const snapshot = await getDoc(doc(db, 'users', uid));
  return snapshot.exists() ? snapshot.data() : null;
}

function canAccessAdmin(userData) {
  return Boolean(
    userData &&
    ADMIN_ROLES.includes(userData.role) &&
    !BLOCKED_STATUSES.includes(userData.status)
  );
}

function goToDashboard() {
  window.location.replace('/#admin');
}

// Continue automatically only when a persisted admin session already exists
onAuthStateChanged(auth, async (user) => {
  if (!user || submitting) return;

  try {
    const userData = await loadUserData(user.uid);
    if (canAccessAdmin(userData)) {
      goToDashboard();
    } else {
      await signOut(auth);
    }
  } catch (error) {
    console.error('Admin session check failed:', error);
    await signOut(auth).catch(() => {});
  }
});

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitting) return;

  const email = form.email.value.trim().toLowerCase();
  const password = form.password.value;

  if (!email || !password) {
    showError('Enter your email and password.');
    return;
  }

  showError('');
  setBusy(true);

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const userData = await loadUserData(credential.user.uid);

    if (!canAccessAdmin(userData)) {
      await signOut(auth);
      showError(
        userData && BLOCKED_STATUSES.includes(userData.status)
          ? 'This administrator account is disabled.'
          : 'This account does not have administrator access.'
      );
      setBusy(false);
      return;
    }

    goToDashboard();
  } catch (error) {
    console.error('Admin sign-in failed:', error);
    const code = error?.code || '';

    if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(code)) {
      showError('Invalid email or password.');
    } else if (code === 'auth/too-many-requests') {
      showError('Too many attempts. Please try again later.');
    } else if (code === 'auth/network-request-failed') {
      showError('Network error. Check your connection and try again.');
    } else {
      showError('Sign in failed. Please try again.');
    }

    setBusy(false);
  }
});
