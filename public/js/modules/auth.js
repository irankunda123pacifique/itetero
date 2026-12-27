/* ==========================================================================
   Auth Manager
   ========================================================================== */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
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
  increment,
  serverTimestamp,
  collection,
  addDoc,
  query,
  where,
  getDocs,
  runTransaction
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { emptyPermissions } from '../utils/permissions.js?v=46';
import { getFamilyRole, defaultPermissionsForRole } from '../utils/roles.js?v=46';
import { buildDirectoryEntry } from '../utils/directory-entry.js?v=47';
import { fileToCompressedDataUrl } from '../utils/image.js?v=46';
import {
  normalizeUsername,
  validateUsername,
  encryptEmailForUsername,
  decryptEmailForUsername
} from '../utils/username.js?v=46';

const FAMILY_INVITATION_CODE = '11nov2006';

export class AuthManager {
  constructor(auth, db, storage) {
    this.auth = auth;
    this.db = db;
    this.storage = storage;
    this.userData = null;
    this.recaptchaVerifier = null;
    this.registerData = {};
    this.currentStep = 1;
    this.totalSteps = 4;
    this.loginInProgress = false;
    this.registerInProgress = false;
    this.initForms();
  }

  initForms() {
    // Login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => this.handleLogin(e));
    }

    // Register form - multi-step
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', (e) => this.handleRegister(e));
      this.initRegisterForm();
      this.initMultiStepRegister();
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

  initMultiStepRegister() {
    const form = document.getElementById('register-form');
    if (!form) return;

    this.registerData = {};
    this.currentStep = 1;
    this.totalSteps = 4;

    const nextBtn = document.getElementById('register-next');
    const prevBtn = document.getElementById('register-prev');
    const submitBtn = document.getElementById('register-submit');
    const stepTitles = {
      1: { title: 'personal_info', desc: 'personal_info_desc' },
      2: { title: 'family_info', desc: 'family_info_desc' },
      3: { title: 'account_info', desc: 'account_info_desc' },
      4: { title: 'security', desc: 'security_desc' }
    };
    this.stepTitles = stepTitles;

    // Next button
    nextBtn?.addEventListener('click', () => {
      if (this.validateStep(this.currentStep)) {
        this.collectStepData(this.currentStep);
        this.goToStep(this.currentStep + 1);
      }
    });

    // Previous button
    prevBtn?.addEventListener('click', () => {
      this.goToStep(this.currentStep - 1);
    });

    // Keyboard navigation
    form.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'submit') {
        e.preventDefault();
        if (this.currentStep < this.totalSteps) {
          if (this.validateStep(this.currentStep)) {
            this.collectStepData(this.currentStep);
            this.goToStep(this.currentStep + 1);
          }
        } else if (this.currentStep === this.totalSteps) {
          form.dispatchEvent(new Event('submit'));
        }
      }
    });

    this.setupRoleSelection();
    this.updateStepUI(stepTitles);
  }

  setupRoleSelection() {
    const form = document.getElementById('register-form');
    if (!form) return;

    const updateSubfamilyOptions = () => {
      const role = form.querySelector('input[name="familyRole"]:checked')?.value;
      const noneOption = document.getElementById('reg-subfamily-none-option');
      const noneRadio = noneOption?.querySelector('input');
      const requiredMark = document.getElementById('subfamily-required');

      noneOption?.classList.toggle('hidden', role !== 'grandparent');
      if (role !== 'grandparent' && noneRadio?.checked) noneRadio.checked = false;
      if (requiredMark) requiredMark.style.display = role === 'grandparent' ? 'none' : '';
    };

    form.querySelectorAll('input[name="familyRole"]').forEach(radio => {
      radio.addEventListener('change', updateSubfamilyOptions);
    });

    updateSubfamilyOptions();
  }

  validateStep(step) {
    const stepEl = document.querySelector(`.register-step[data-step="${step}"]`);
    if (!stepEl) return true;

    const inputs = stepEl.querySelectorAll('input[required], select[required], textarea[required]');
    let valid = true;

    inputs.forEach(input => {
      if (!input.checkValidity()) {
        input.reportValidity();
        input.focus();
        valid = false;
      }
    });

    // Step-specific validations
    if (step === 1) {
      const school = stepEl.querySelector('#reg-school');
      const fullName = stepEl.querySelector('#reg-fullname');
      if (fullName && fullName.value.trim().length < 3) {
        this.showFieldError(fullName, 'Please enter your full names');
        valid = false;
      }
      if (school && school.value.trim().length < 2) {
        this.showFieldError(school, 'Please enter your school or university');
        valid = false;
      }
    }

    if (step === 2) {
      const role = stepEl.querySelector('input[name="familyRole"]:checked')?.value;
      const subfamily = stepEl.querySelector('input[name="subfamily"]:checked')?.value;
      if (!role) {
        window.App?.managers.toast?.error('Please choose the role you serve in ITETERO');
        valid = false;
      }
      if (!subfamily) {
        window.App?.managers.toast?.error('Please choose a subfamily');
        valid = false;
      } else if (subfamily === 'none' && role !== 'grandparent') {
        window.App?.managers.toast?.error('Only grandparents may join without a subfamily');
        valid = false;
      }
    }

    if (step === 3) {
      const email = stepEl.querySelector('#reg-email');
      if (email && !this.isValidEmail(email.value)) {
        this.showFieldError(email, 'Please enter a valid email address');
        valid = false;
      }
      const usernameField = stepEl.querySelector('#reg-username');
      if (usernameField) {
        const usernameError = validateUsername(usernameField.value);
        if (usernameError) {
          this.showFieldError(usernameField, usernameError);
          valid = false;
        }
      }
      const phone = stepEl.querySelector('#reg-phone');
      if (phone && phone.value && !this.isValidPhone(phone.value)) {
        this.showFieldError(phone, 'Please enter a valid phone number');
        valid = false;
      }
      const password = stepEl.querySelector('#reg-password');
      const confirmPassword = stepEl.querySelector('#reg-confirm-password');
      if (password && confirmPassword && password.value !== confirmPassword.value) {
        this.showFieldError(confirmPassword, 'Passwords do not match');
        valid = false;
      }
      if (password && password.value.length < 8) {
        this.showFieldError(password, 'Password must be at least 8 characters');
        valid = false;
      }
    }

    if (step === 4) {
      const terms = stepEl.querySelector('#terms');
      if (terms && !terms.checked) {
        this.showFieldError(terms, 'You must accept the terms and conditions');
        valid = false;
      }
    }

    return valid;
  }

  isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  isValidPhone(phone) {
    const normalized = phone.replace(/[\s().-]/g, '');
    return /^\+?\d{7,15}$/.test(normalized);
  }

  showFieldError(field, message) {
    field.setCustomValidity(message);
    field.reportValidity();
    field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
  }

  collectStepData(step) {
    const stepEl = document.querySelector(`.register-step[data-step="${step}"]`);
    if (!stepEl) return;

    const formData = new FormData(stepEl.querySelector('form') || document.getElementById('register-form'));
    for (const [key, value] of formData.entries()) {
      if (value !== '') {
        this.registerData[key] = value;
      }
    }

    // Handle file input separately
    const fileInput = stepEl.querySelector('input[type="file"]');
    if (fileInput && fileInput.files[0]) {
      this.registerData.profileFile = fileInput.files[0];
    }
  }

  goToStep(step) {
    if (step < 1 || step > this.totalSteps) return;

    // Hide current step
    document.querySelector(`.register-step[data-step="${this.currentStep}"]`)?.classList.remove('active');
    document.querySelector(`.progress-step[data-step="${this.currentStep}"]`)?.classList.remove('active');

    // Show new step
    document.querySelector(`.register-step[data-step="${step}"]`)?.classList.add('active');
    document.querySelector(`.progress-step[data-step="${step}"]`)?.classList.add('active');

    this.currentStep = step;
    this.updateStepUI(this.stepTitles);
  }

  updateStepUI(stepTitles = {}) {
    const nextBtn = document.getElementById('register-next');
    const prevBtn = document.getElementById('register-prev');
    const submitBtn = document.getElementById('register-submit');
    const stepTitle = document.getElementById('register-step-title');
    const stepDesc = document.getElementById('register-step-desc');

    prevBtn.style.display = this.currentStep === 1 ? 'none' : 'block';
    nextBtn.style.display = this.currentStep === this.totalSteps ? 'none' : 'block';
    submitBtn.style.display = this.currentStep === this.totalSteps ? 'block' : 'none';

    if (stepTitles[this.currentStep]) {
      stepTitle.dataset.i18n = stepTitles[this.currentStep].title;
      stepDesc.dataset.i18n = stepTitles[this.currentStep].desc;
      if (window.App?.managers.language) {
        window.App.managers.language.translatePage();
      }
    }

    // Update progress connectors
    document.querySelectorAll('.progress-connector').forEach((connector, index) => {
      connector.classList.toggle('completed', index < this.currentStep - 1);
    });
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
    if (this.loginInProgress) return;
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const identifier = form.identifier.value.trim();
    const password = form.password.value;

    if (!identifier || !password) {
      window.App?.managers.toast?.error('Please enter your username or email and password');
      return;
    }

    this.loginInProgress = true;
    this.setLoading(submitBtn, true);

    try {
      const isEmail = identifier.includes('@');
      let email = identifier;
      let username = null;
      let mapping = null;

      if (!isEmail) {
        // Usernames resolve through an encrypted mapping document: only the
        // ciphertext is readable without the password, so member emails are
        // never exposed.
        username = normalizeUsername(identifier);
        const invalid = validateUsername(username);
        if (invalid) {
          window.App?.managers.toast?.error(invalid);
          this.setLoading(submitBtn, false);
          return;
        }

        const lookup = await getDoc(doc(this.db, 'usernames', username));
        if (!lookup.exists()) {
          window.App?.managers.toast?.error('Wrong username or password. Please try again.');
          this.setLoading(submitBtn, false);
          return;
        }

        mapping = lookup.data();
        try {
          email = await decryptEmailForUsername(username, password, mapping);
        } catch (error) {
          window.App?.managers.toast?.error('Wrong username or password. Please try again.');
          this.setLoading(submitBtn, false);
          return;
        }
      }

      // Always persist the authenticated session on this device/browser.
      // Members only leave their account when they explicitly sign out.
      await setPersistence(this.auth, browserLocalPersistence);
      const credential = await signInWithEmailAndPassword(this.auth, email, password);

      if (mapping?.uid && credential.user.uid !== mapping.uid) {
        await firebaseSignOut(this.auth);
        window.App?.managers.toast?.error('This username is not linked to that account');
        this.setLoading(submitBtn, false);
        return;
      }

      window.App?.managers.toast?.success('Signed in successfully');

      // Refresh the ciphertext after every successful login. This keeps the
      // username mapping working after an email-based password reset.
      this.refreshUsernameMapping(username || null, password, email, credential.user.uid);

      // Enter the app straight from the credential. Waiting for the auth-state
      // listener can take seconds; the cached profile makes this immediate.
      document.getElementById('loading-screen')?.classList.remove('hidden');
      await window.App?.enterApp?.(credential.user);
    } catch (error) {
      console.error('Login error:', error);
      document.getElementById('loading-screen')?.classList.add('hidden');
      this.handleAuthError(error);
    } finally {
      this.loginInProgress = false;
      this.setLoading(submitBtn, false);
    }
  }

  async refreshUsernameMapping(username, password, email, uid) {
    try {
      let targetUsername = username;
      if (!targetUsername) {
        // Email login: recover the stored username from the user's own profile.
        const userSnap = await getDoc(doc(this.db, 'users', uid));
        targetUsername = userSnap.exists() ? normalizeUsername(userSnap.data().username || '') : '';
      }
      if (!targetUsername) return;

      const record = await encryptEmailForUsername(targetUsername, password, email);
      await setDoc(doc(this.db, 'usernames', targetUsername), {
        ...record,
        username: targetUsername,
        uid,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      console.warn('Could not refresh username mapping:', error);
    }
  }

  async handleRegister(e) {
    e.preventDefault();
    if (this.registerInProgress) return;
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');

    // Validate final step
    if (!this.validateStep(this.currentStep)) {
      return;
    }

    // Collect final step data
    this.collectStepData(this.currentStep);
    this.registerInProgress = true;
    this.setLoading(submitBtn, true);
    const abortRegistration = () => {
      this.registerInProgress = false;
      this.setLoading(submitBtn, false);
    };

    // Check invitation code - validate against server-side stored codes
    const inviteCode = this.registerData.inviteCode?.trim();
    if (!inviteCode) {
      window.App?.managers.toast?.error('Invitation code is required');
      abortRegistration();
      return;
    }

    // Validate invitation code via secure server-side check
    const isValidCode = await this.validateInvitationCode(inviteCode);
    if (!isValidCode) {
      window.App?.managers.toast?.error('Invalid or expired invitation code. Please contact a family member.');
      abortRegistration();
      return;
    }

    // Check terms accepted
    if (!this.registerData.terms) {
      window.App?.managers.toast?.error('Please accept the terms and conditions');
      abortRegistration();
      return;
    }

    const username = normalizeUsername(this.registerData.username || '');
    const usernameError = validateUsername(username);
    if (usernameError) {
      window.App?.managers.toast?.error(usernameError);
      this.goToStep(3);
      abortRegistration();
      return;
    }

    try {
      const existingUsername = await getDoc(doc(this.db, 'usernames', username));
      if (existingUsername.exists()) {
        window.App?.managers.toast?.error('That username is already taken. Please choose another one.');
        this.goToStep(3);
        abortRegistration();
        return;
      }
    } catch (error) {
      console.warn('Could not check username availability:', error);
    }

    try {
      // Create user with email and password
      const userCredential = await createUserWithEmailAndPassword(
        this.auth,
        this.registerData.email.trim().toLowerCase(),
        this.registerData.password
      );

      const user = userCredential.user;
      const school = this.registerData.school?.trim() || '';
      const roleKey = this.registerData.familyRole || 'children';
      const roleDefinition = getFamilyRole(roleKey) || getFamilyRole('children');
      const isCommitteeRole = roleDefinition.isCommittee === true;
      const subfamily = this.registerData.subfamily || (roleKey === 'grandparent' ? 'none' : '');
      const roleStatus = isCommitteeRole ? 'pending' : 'approved';
      const committeeStatus = isCommitteeRole ? 'pending' : 'not_applicable';

      // Cover the form while the profile is written and the app opens.
      document.getElementById('loading-screen')?.classList.remove('hidden');

      // Write the profile document immediately so the auth listener can open
      // the app right away. The photo upload happens afterwards and updates it.
      const userData = {
        fullName: this.registerData.fullName?.trim(),
        email: this.registerData.email.trim().toLowerCase(),
        username,
        phone: this.registerData.phone?.trim() || '',
        bio: '',
        gender: this.registerData.gender || null,
        school,
        subfamily,
        subfamilyId: subfamily === 'none' ? null : subfamily,
        familyName: this.registerData.familyName?.trim() || '',
        familyRole: roleKey,
        roleInFamily: roleDefinition.label,
        roleStatus,
        committeeStatus,
        isCommitteeMember: false,
        invitationCode: inviteCode.trim().toLowerCase(),
        profilePicture: '',
        status: 'approved', // approved, suspended, deactivated
        role: 'member', // account role: member, subfamily_leader, committee_member, itetero_admin, super_admin
        committeeMember: false,
        committeePosition: '',
        permissions: isCommitteeRole ? { ...emptyPermissions(), ...defaultPermissionsForRole(roleKey) } : emptyPermissions(),
        joinedAt: serverTimestamp(),
        approvedBy: isCommitteeRole ? null : user.uid,
        approvedAt: isCommitteeRole ? null : serverTimestamp(),
        suspended: false,
        deactivated: false,
        theme: 'dark',
        language: 'en',
        notificationsEnabled: true,
        privacySettings: {
          profileVisibility: 'public',
          showBio: false,
          showJoinedDate: false,
          showPhone: false,
          showEmail: false,
          showBirthday: false
        },
        createdAt: serverTimestamp(),
        usernameChangedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // Commit the profile and username claim atomically. Concurrent signups
      // cannot claim the same username or leave a profile without its mapping.
      const mapping = await encryptEmailForUsername(username, this.registerData.password, userData.email);
      const userRef = doc(this.db, 'users', user.uid);
      const usernameRef = doc(this.db, 'usernames', username);
      await runTransaction(this.db, async (transaction) => {
        const existingUsername = await transaction.get(usernameRef);
        if (existingUsername.exists()) {
          const duplicateError = new Error('That username is already taken. Please choose another one.');
          duplicateError.code = 'itetero/username-taken';
          throw duplicateError;
        }
        transaction.set(userRef, userData);
        transaction.set(usernameRef, {
          ...mapping,
          username,
          uid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });

      this.userData = { id: user.uid, ...userData };
      if (window.App) {
        window.App.currentUser = user;
        window.App.userData = this.userData;
      }

      // Publish the safe directory entry used by the member directory.
      try {
        await setDoc(doc(this.db, 'member_directory', user.uid), buildDirectoryEntry(this.userData));
      } catch (directoryError) {
        console.warn('Could not create directory entry:', directoryError);
      }

      // Let administrators know that a new member joined.
      try {
        await addDoc(collection(this.db, 'notifications'), {
          audience: 'admins',
          actorId: user.uid,
          type: isCommitteeRole ? 'role_request' : 'new_member',
          title: isCommitteeRole ? 'New committee role request' : 'New member registered',
          message: `${userData.fullName} registered as ${userData.roleInFamily}${subfamily && subfamily !== 'none' ? ` in ${subfamily.toUpperCase()}` : ' with no subfamily'}${school ? ` - ${school}` : ''}`,
          read: false,
          createdAt: serverTimestamp()
        });
      } catch (notificationError) {
        console.warn('Could not create admin notification:', notificationError);
      }

      // Track usage of generated invitation codes (the family code is unlimited)
      if (inviteCode.trim().toLowerCase() !== FAMILY_INVITATION_CODE) {
        try {
          await updateDoc(doc(this.db, 'invitation_codes', inviteCode.trim().toLowerCase()), {
            usedCount: increment(1)
          });
        } catch (usageError) {
          console.warn('Could not update invitation usage:', usageError);
        }
      }

      window.App?.managers.toast?.success(`Welcome to ITETERO, ${userData.fullName.split(' ')[0]}!`);
      window.App?.updateUserChrome?.();

      // Enter the app directly with the profile we just wrote instead of
      // waiting for the auth-state listener.
      this.cacheUserData(this.userData);
      if (window.App?.enterApp) {
        await window.App.enterApp(user, this.userData);
      } else if (window.App?.managers.navigation) {
        await window.App.managers.navigation.navigate('dashboard');
      } else {
        window.location.hash = 'dashboard';
      }

      // Upload the chosen profile photo once the account is already usable.
      const profileFile = this.registerData.profileFile;
      if (profileFile) {
        try {
          const profilePictureUrl = await this.uploadProfilePicture(user.uid, profileFile);
          await updateDoc(doc(this.db, 'users', user.uid), {
            profilePicture: profilePictureUrl,
            updatedAt: serverTimestamp()
          });
          this.userData.profilePicture = profilePictureUrl;
          if (window.App?.userData) window.App.userData.profilePicture = profilePictureUrl;
          try {
            await updateDoc(doc(this.db, 'member_directory', user.uid), {
              profilePicture: profilePictureUrl,
              updatedAt: serverTimestamp()
            });
          } catch (directoryPhotoError) {
            console.warn('Could not update directory photo:', directoryPhotoError);
          }
          window.App?.updateUserChrome?.();
        } catch (photoError) {
          console.warn('Could not upload profile photo:', photoError);
        }
      }

      try {
        await window.App?.managers.chat?.ensureDefaultConversations(window.App?.userData);
      } catch (chatError) {
        console.warn('Could not prepare default chats:', chatError);
      }
    } catch (error) {
      console.error('Registration error:', error);
      document.getElementById('loading-screen')?.classList.add('hidden');
      this.handleAuthError(error);
    } finally {
      this.registerInProgress = false;
      this.setLoading(submitBtn, false);
    }
  }

  async validateInvitationCode(code) {
    const normalizedCode = code.trim().toLowerCase();

    try {
      // The active family code lives in invitation_codes/family so the admin
      // can change it without a redeploy.
      const familySnap = await getDoc(doc(this.db, 'invitation_codes', 'family'));
      const familyActive = familySnap.exists() && familySnap.data().active !== false;
      const familyCode = familySnap.exists()
        ? String(familySnap.data().code || '').trim().toLowerCase()
        : FAMILY_INVITATION_CODE;

      if (familyActive && normalizedCode === familyCode) return true;

      // Check invitation code from secure Firestore collection (admin-managed)
      const inviteRef = doc(this.db, 'invitation_codes', normalizedCode);
      const inviteSnap = await getDoc(inviteRef);

      if (!inviteSnap.exists()) return false;

      const data = inviteSnap.data();

      // Check if code is active
      if (!data.active) return false;

      // Check usage limit
      if (data.maxUses && data.usedCount >= data.maxUses) return false;

      // Check expiration
      if (data.expiresAt && data.expiresAt.toDate() < new Date()) return false;

      return true;
    } catch (error) {
      console.error('Error validating invitation code:', error);
      return false;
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
        // Email is the only recovery channel; a username alone cannot decrypt
        // the mapping because that requires the password.
        window.App?.managers.toast?.error('Enter your account email address to reset your password.');
      }
    } catch (error) {
      console.error('Forgot password error:', error);
      this.handleAuthError(error);
    } finally {
      this.setLoading(submitBtn, false);
    }
  }

  async uploadProfilePicture(userId, file) {
    return fileToCompressedDataUrl(file, { maxSize: 256, quality: 0.75, maxLength: 80000 });
  }

  cacheUserData(data) {
    if (!data?.id) return;
    try {
      localStorage.setItem(`itetero:user:${data.id}`, JSON.stringify(data));
    } catch (error) {
      // Storage can be full or unavailable; caching is best-effort.
    }
  }

  readCachedUser(userId) {
    try {
      const raw = localStorage.getItem(`itetero:user:${userId}`);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  async loadUserData(userId) {
    const cached = this.readCachedUser(userId);
    if (cached) {
      this.userData = cached;
      this.refreshUserData(userId);
      return this.userData;
    }

    await this.refreshUserData(userId);
    return this.userData;
  }

  async refreshUserData(userId) {
    try {
      const userDoc = await getDoc(doc(this.db, 'users', userId));
      if (userDoc.exists()) {
        this.userData = { id: userDoc.id, ...userDoc.data() };
        this.cacheUserData(this.userData);
        if (window.App?.currentUser?.uid === userId) {
          window.App.userData = this.userData;
          window.App.updateUserChrome?.();
        }
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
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

  async signOut({ redirect = false } = {}) {
    try {
      await firebaseSignOut(this.auth);
      this.userData = null;
      if (window.App) {
        window.App.currentUser = null;
        window.App.userData = null;
        window.App.enteredUid = null;
      }
      // A full reload on explicit sign-out clears every manager's in-memory
      // state, so switching to a different account starts from a clean app.
      if (redirect) window.location.replace('/');
    } catch (error) {
      console.error('Sign out error:', error);
      window.App?.managers.toast?.error('Could not sign out. Please try again.');
    }
  }

  handleAuthError(error) {
    const messages = {
      'auth/user-not-found': 'Wrong username or password. Please try again.',
      'auth/wrong-password': 'Wrong username or password. Please try again.',
      'auth/invalid-credential': 'Wrong username or password. Please try again.',
      'auth/invalid-login-credentials': 'Wrong username or password. Please try again.',
      'auth/invalid-email': 'Invalid email address',
      'auth/email-already-in-use': 'An account with this email already exists',
      'auth/weak-password': 'Password should be at least 6 characters',
      'auth/phone-number-already-exists': 'An account with this phone number already exists',
      'auth/invalid-phone-number': 'Invalid phone number format',
      'auth/too-many-requests': 'Too many attempts. Please try again later',
      'auth/network-request-failed': 'Network error. Please check your connection',
      'itetero/username-taken': 'That username is already taken. Please choose another one.'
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