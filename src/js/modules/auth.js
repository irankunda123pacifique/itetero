/* ==========================================================================
   Auth Manager
   ========================================================================== */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signOut as firebaseSignOut,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  PhoneAuthProvider,
  RecaptchaVerifier
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  serverTimestamp,
  collection,
  query,
  where,
  getDocs
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { ref, uploadBytes, getDownloadURL, deleteObject } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';

export class AuthManager {
  constructor(auth, db) {
    this.auth = auth;
    this.db = db;
    this.userData = null;
    this.recaptchaVerifier = null;
    this.initForms();
  }

  initForms() {
    // Login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => this.handleLogin(e));
    }

    // Register form
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', (e) => this.handleRegister(e));
      this.initRegisterForm();
    }

    // Forgot password form
    const forgotForm = document.getElementById('forgot-form');
    if (forgotForm) {
      forgotForm.addEventListener('submit', (e) => this.handleForgotPassword(e));
    }

    // Profile photo upload
    const profileUpload = document.getElementById('reg-profile');
    if (profileUpload) {
      profileUpload.addEventListener('change', (e) => this.handleProfilePhotoSelect(e));
    }

    const profileUploadBtn = document.getElementById('profile-upload-btn');
    if (profileUploadBtn) {
      profileUploadBtn.addEventListener('click', () => profileUpload?.click());
    }

    const removePhoto = document.querySelector('.remove-photo');
    if (removePhoto) {
      removePhoto.addEventListener('click', () => this.clearProfilePhoto());
    }
  }

  initRegisterForm() {
    // Password strength meter
    const passwordInput = document.getElementById('reg-password');
    if (passwordInput) {
      passwordInput.addEventListener('input', (e) => this.updatePasswordStrength(e.target.value));
    }

    // Confirm password validation
    const confirmInput = document.getElementById('reg-confirm-password');
    if (confirmInput) {
      confirmInput.addEventListener('input', (e) => this.validatePasswordMatch(e.target.value));
    }
  }

  updatePasswordStrength(password) {
    const fill = document.querySelector('.strength-fill');
    const text = document.querySelector('.strength-text');
    if (!fill || !text) return;

    let strength = 0;
    let label = '';

    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;

    switch (strength) {
      case 0:
      case 1:
        fill.className = 'strength-fill weak';
        label = 'Weak';
        break;
      case 2:
        fill.className = 'strength-fill fair';
        label = 'Fair';
        break;
      case 3:
      case 4:
        fill.className = 'strength-fill good';
        label = 'Good';
        break;
      case 5:
        fill.className = 'strength-fill strong';
        label = 'Strong';
        break;
    }

    text.textContent = label;
  }

  validatePasswordMatch(confirmPassword) {
    const password = document.getElementById('reg-password')?.value;
    const confirmInput = document.getElementById('reg-confirm-password');
    if (!confirmInput) return;

    if (confirmPassword && password !== confirmPassword) {
      confirmInput.setCustomValidity('Passwords do not match');
      confirmInput.classList.add('error');
    } else {
      confirmInput.setCustomValidity('');
      confirmInput.classList.remove('error');
    }
  }

  handleProfilePhotoSelect(e) {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file
    if (!file.type.startsWith('image/')) {
      window.App?.managers.toast?.error('Please select an image file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      window.App?.managers.toast?.error('File size must be less than 5MB');
      return;
    }

    // Show preview
    const reader = new FileReader();
    reader.onload = (event) => {
      const preview = document.querySelector('.profile-preview');
      const previewImg = document.getElementById('profile-preview-img');
      const fileName = document.querySelector('.file-name');

      if (preview && previewImg) {
        previewImg.src = event.target.result;
        preview.classList.remove('hidden');
      }
      if (fileName) {
        fileName.textContent = file.name;
      }
    };
    reader.readAsDataURL(file);
  }

  clearProfilePhoto() {
    const preview = document.querySelector('.profile-preview');
    const fileName = document.querySelector('.file-name');
    const fileInput = document.getElementById('reg-profile');

    if (preview) preview.classList.add('hidden');
    if (fileName) fileName.textContent = 'No file chosen';
    if (fileInput) fileInput.value = '';
  }

  async handleLogin(e) {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const identifier = form.identifier.value.trim();
    const password = form.password.value;
    const rememberMe = form.rememberMe?.checked;

    if (!identifier || !password) {
      window.App?.managers.toast?.error('Please enter email/phone and password');
      return;
    }

    this.setLoading(submitBtn, true);

    try {
      // Determine if identifier is email or phone
      const isEmail = identifier.includes('@');

      if (isEmail) {
        await signInWithEmailAndPassword(this.auth, identifier, password);
      } else {
        // Phone sign in would require RecaptchaVerifier setup
        // For now, we'll use email/password and store phone in user profile
        window.App?.managers.toast?.error('Phone login not yet implemented. Please use email.');
        this.setLoading(submitBtn, false);
        return;
      }

      // Set persistence
      if (rememberMe) {
        await this.auth.setPersistence('local');
      } else {
        await this.auth.setPersistence('session');
      }

      window.App?.managers.toast?.success('Signed in successfully');
    } catch (error) {
      console.error('Login error:', error);
      this.handleAuthError(error);
    } finally {
      this.setLoading(submitBtn, false);
    }
  }

  async handleRegister(e) {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');

    // Validate form
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    // Check invitation code
    const inviteCode = form.inviteCode?.value?.trim();
    if (inviteCode !== '20octo1996') {
      window.App?.managers.toast?.error('Invalid invitation code. Please contact a family member.');
      return;
    }

    // Check password match
    const password = form.password.value;
    const confirmPassword = form.confirmPassword.value;
    if (password !== confirmPassword) {
      window.App?.managers.toast?.error('Passwords do not match');
      return;
    }

    // Check terms accepted
    if (!form.terms.checked) {
      window.App?.managers.toast?.error('Please accept the terms and conditions');
      return;
    }

    this.setLoading(submitBtn, true);

    try {
      // Create user with email and password
      const userCredential = await createUserWithEmailAndPassword(
        this.auth,
        form.email.value.trim(),
        password
      );

      const user = userCredential.user;

      // Upload profile picture if provided
      let profilePictureUrl = '';
      const profileFile = form.profilePicture.files[0];
      if (profileFile) {
        profilePictureUrl = await this.uploadProfilePicture(user.uid, profileFile);
      }

      // Create user document in Firestore
      const userData = {
        fullName: form.fullName.value.trim(),
        email: form.email.value.trim().toLowerCase(),
        phone: form.phone.value.trim(),
        gender: form.gender.value || null,
        dateOfBirth: form.dateOfBirth.value || null,
        subfamily: form.subfamily.value,
        familyName: form.familyName.value.trim(),
        roleInFamily: form.roleInFamily.value,
        positionInItetero: form.positionInItetero.value.trim() || null,
        profilePicture: profilePictureUrl,
        status: 'pending', // pending, approved, suspended, deactivated
        role: 'member', // member, subfamily_leader, committee_member, itetero_admin, super_admin
        committeeMember: false,
        suspended: false,
        deactivated: false,
        theme: 'light',
        language: 'en',
        notificationsEnabled: true,
        privacySettings: {
          showPhone: false,
          showEmail: false,
          showBirthday: false
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await setDoc(doc(this.db, 'users', user.uid), userData);

      window.App?.managers.toast?.success('Registration submitted for approval');

      // Navigate to pending page
      window.App?.managers.navigation?.navigate('pending');
    } catch (error) {
      console.error('Registration error:', error);
      this.handleAuthError(error);
    } finally {
      this.setLoading(submitBtn, false);
    }
  }

  async handleForgotPassword(e) {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const identifier = form.identifier.value.trim();

    if (!identifier) {
      window.App?.managers.toast?.error('Please enter email or phone');
      return;
    }

    this.setLoading(submitBtn, true);

    try {
      const isEmail = identifier.includes('@');

      if (isEmail) {
        await sendPasswordResetEmail(this.auth, identifier);
        window.App?.managers.toast?.success('Password reset link sent to your email');
      } else {
        // Phone password reset would need custom implementation
        window.App?.managers.toast?.error('Phone password reset not available. Please use email.');
      }
    } catch (error) {
      console.error('Forgot password error:', error);
      this.handleAuthError(error);
    } finally {
      this.setLoading(submitBtn, false);
    }
  }

  async uploadProfilePicture(userId, file) {
    const storageRef = ref(this.storage, `profile_pictures/${userId}/${Date.now()}_${file.name}`);
    const snapshot = await uploadBytes(storageRef, file);
    return await getDownloadURL(snapshot.ref);
  }

  async loadUserData(userId) {
    try {
      const userDoc = await getDoc(doc(this.db, 'users', userId));
      if (userDoc.exists()) {
        this.userData = { id: userDoc.id, ...userDoc.data() };
        return this.userData;
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
    return null;
  }

  async updateUserData(userId, data) {
    try {
      await updateDoc(doc(this.db, 'users', userId), {
        ...data,
        updatedAt: serverTimestamp()
      });
      this.userData = { ...this.userData, ...data };
      return true;
    } catch (error) {
      console.error('Error updating user data:', error);
      return false;
    }
  }

  async changePassword(currentPassword, newPassword) {
    const user = this.auth.currentUser;
    if (!user || !user.email) return false;

    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      return true;
    } catch (error) {
      console.error('Change password error:', error);
      throw error;
    }
  }

  async signOut() {
    try {
      await firebaseSignOut(this.auth);
      this.userData = null;
    } catch (error) {
      console.error('Sign out error:', error);
    }
  }

  handleAuthError(error) {
    const messages = {
      'auth/user-not-found': 'No account found with this email',
      'auth/wrong-password': 'Incorrect password',
      'auth/invalid-email': 'Invalid email address',
      'auth/email-already-in-use': 'An account with this email already exists',
      'auth/weak-password': 'Password should be at least 6 characters',
      'auth/phone-number-already-exists': 'An account with this phone number already exists',
      'auth/invalid-phone-number': 'Invalid phone number format',
      'auth/too-many-requests': 'Too many attempts. Please try again later',
      'auth/network-request-failed': 'Network error. Please check your connection'
    };

    const message = messages[error.code] || 'An error occurred. Please try again.';
    window.App?.managers.toast?.error(message);
  }

  setLoading(btn, loading) {
    if (!btn) return;
    if (loading) {
      btn.disabled = true;
      btn.dataset.originalText = btn.textContent;
      btn.innerHTML = '<span class="loading-spinner" style="width: 20px; height: 20px; border-width: 2px;"></span>';
    } else {
      btn.disabled = false;
      btn.textContent = btn.dataset.originalText || btn.textContent;
    }
  }
}