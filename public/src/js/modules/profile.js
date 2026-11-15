/* ==========================================================================
   Profile Manager
   ========================================================================== */

import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { ref, uploadBytes, getDownloadURL, deleteObject } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';

export class ProfileManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.userData = null;
  }

  async getContent() {
    this.userData = window.App?.userData;
    if (!this.userData) return '<div class="card"><div class="card-body"><p>Please sign in</p></div></div>';

    return `
      <div class="profile-container">
        <!-- Profile Header -->
        <section class="profile-header">
          <div class="profile-avatar-wrapper">
            <img id="profile-avatar" src="${this.userData.profilePicture || '/images/default-avatar.svg'}" alt="${this.userData.fullName}">
            <button class="btn btn-icon avatar-edit-btn" id="change-avatar-btn" aria-label="Change avatar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
              </svg>
            </button>
            <input type="file" id="avatar-input" accept="image/*" hidden>
          </div>
          <div class="profile-header-info">
            <h2 id="profile-name">${this.userData.fullName}</h2>
            <div class="profile-badges">
              <span class="subfamily-badge" style="--badge-color: ${this.getSubfamilyColor(this.userData.subfamily)}">
                ${this.formatSubfamily(this.userData.subfamily)}
              </span>
              <span class="role-badge">${this.formatRole(this.userData.role)}</span>
              <span class="status-badge status-${this.userData.status}">${this.userData.status}</span>
            </div>
            <p class="profile-meta">
              <span>${this.userData.email}</span>
              ${this.userData.phone ? `<span>${this.userData.phone}</span>` : ''}
              ${this.userData.familyName ? `<span>${this.userData.familyName}</span>` : ''}
            </p>
          </div>
        </section>

        <!-- Profile Tabs -->
        <div class="profile-tabs" role="tablist">
          <button class="profile-tab active" role="tab" data-tab="info" data-i18n="personal_info">Personal Info</button>
          <button class="profile-tab" role="tab" data-tab="family" data-i18n="family_info">Family Info</button>
          <button class="profile-tab" role="tab" data-tab="security" data-i18n="account_security">Security</button>
          <button class="profile-tab" role="tab" data-tab="privacy" data-i18n="privacy_settings">Privacy</button>
          <button class="profile-tab" role="tab" data-tab="notifications" data-i18n="notification_settings">Notifications</button>
        </div>

        <!-- Tab Panels -->
        <div class="profile-panel active" id="panel-info" role="tabpanel">
          <form class="profile-form" id="personal-info-form">
            <div class="form-section">
              <h3 data-i18n="personal_info">Personal Information</h3>
              <div class="form-row">
                <div class="form-group">
                  <label for="profile-fullname" data-i18n="full_name">Full Name *</label>
                  <input type="text" id="profile-fullname" name="fullName" value="${this.userData.fullName}" required>
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="profile-email" data-i18n="email">Email *</label>
                  <input type="email" id="profile-email" name="email" value="${this.userData.email}" required disabled>
                  <small class="form-hint">Email cannot be changed here</small>
                </div>
                <div class="form-group">
                  <label for="profile-phone" data-i18n="phone">Phone *</label>
                  <input type="tel" id="profile-phone" name="phone" value="${this.userData.phone || ''}" required>
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="profile-gender" data-i18n="gender">Gender</label>
                  <select id="profile-gender" name="gender">
                    <option value="" data-i18n="select_gender">Select</option>
                    <option value="male" data-i18n="male" ${this.userData.gender === 'male' ? 'selected' : ''}>Male</option>
                    <option value="female" data-i18n="female" ${this.userData.gender === 'female' ? 'selected' : ''}>Female</option>
                    <option value="other" data-i18n="other" ${this.userData.gender === 'other' ? 'selected' : ''}>Other</option>
                    <option value="prefer_not" data-i18n="prefer_not" ${this.userData.gender === 'prefer_not' ? 'selected' : ''}>Prefer not to say</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="profile-dob" data-i18n="date_of_birth">Date of Birth</label>
                  <input type="date" id="profile-dob" name="dateOfBirth" value="${this.formatDateForInput(this.userData.dateOfBirth)}" max="2010-12-31">
                </div>
              </div>
            </div>
            <button type="submit" class="btn btn-primary" data-i18n="update_profile">Update Profile</button>
          </form>
        </div>

        <div class="profile-panel" id="panel-family" role="tabpanel">
          <form class="profile-form" id="family-info-form">
            <div class="form-section">
              <h3 data-i18n="family_info">Family Information</h3>
              <div class="form-group">
                <label data-i18n="subfamily">Subfamily</label>
                <div class="subfamily-display">
                  <span class="subfamily-badge-large" style="background: ${this.getSubfamilyColor(this.userData.subfamily)}">
                    <span class="subfamily-icon">${this.getSubfamilyIcon(this.userData.subfamily)}</span>
                    <span>${this.formatSubfamily(this.userData.subfamily)}</span>
                  </span>
                  <small class="form-hint">Subfamily cannot be changed. Contact admin if needed.</small>
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="profile-family-name" data-i18n="family_name">Family/Household Name</label>
                  <input type="text" id="profile-family-name" name="familyName" value="${this.userData.familyName || ''}">
                </div>
                <div class="form-group">
                  <label for="profile-role-family" data-i18n="role_in_family">Role in Family</label>
                  <select id="profile-role-family" name="roleInFamily">
                    <option value="" data-i18n="select_role">Select</option>
                    <option value="parent" data-i18n="parent" ${this.userData.roleInFamily === 'parent' ? 'selected' : ''}>Parent</option>
                    <option value="child" data-i18n="child" ${this.userData.roleInFamily === 'child' ? 'selected' : ''}>Child</option>
                    <option value="sibling" data-i18n="sibling" ${this.userData.roleInFamily === 'sibling' ? 'selected' : ''}>Sibling</option>
                    <option value="spouse" data-i18n="spouse" ${this.userData.roleInFamily === 'spouse' ? 'selected' : ''}>Spouse</option>
                    <option value="other" data-i18n="other_role" ${this.userData.roleInFamily === 'other' ? 'selected' : ''}>Other</option>
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label for="profile-position" data-i18n="position_in_itetero">Position in ITETERO</label>
                <input type="text" id="profile-position" name="positionInItetero" value="${this.userData.positionInItetero || ''}" placeholder="e.g., Committee Member, Subfamily Leader">
              </div>
            </div>
            <button type="submit" class="btn btn-primary" data-i18n="update_profile">Update Family Info</button>
          </form>
        </div>

        <div class="profile-panel" id="panel-security" role="tabpanel">
          <form class="profile-form" id="security-form">
            <div class="form-section">
              <h3 data-i18n="change_password">Change Password</h3>
              <div class="form-group">
                <label for="current-password" data-i18n="current_password">Current Password *</label>
                <div class="password-input-wrapper">
                  <input type="password" id="current-password" name="currentPassword" required autocomplete="current-password">
                  <button type="button" class="toggle-password" aria-label="Toggle visibility">
                    <svg class="eye-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                    <svg class="eye-closed hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                  </button>
                </div>
              </div>
              <div class="form-group">
                <label for="new-password" data-i18n="new_password">New Password *</label>
                <div class="password-input-wrapper">
                  <input type="password" id="new-password" name="newPassword" required autocomplete="new-password" minlength="8">
                  <button type="button" class="toggle-password" aria-label="Toggle visibility">
                    <svg class="eye-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                    <svg class="eye-closed hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                  </button>
                </div>
                <div class="password-strength">
                  <div class="strength-bar"><div class="strength-fill"></div></div>
                  <span class="strength-text" data-i18n="password_strength">Password strength</span>
                </div>
              </div>
              <div class="form-group">
                <label for="confirm-new-password" data-i18n="confirm_new_password">Confirm New Password *</label>
                <input type="password" id="confirm-new-password" name="confirmNewPassword" required autocomplete="new-password">
              </div>
            </div>
            <button type="submit" class="btn btn-primary" data-i18n="change_password">Change Password</button>
          </form>

          <div class="security-section">
            <h3 data-i18n="two_factor_auth">Two-Factor Authentication</h3>
            <p class="form-hint">Add an extra layer of security to your account</p>
            <button class="btn btn-outline" id="enable-2fa" data-i18n="enable_2fa">Enable 2FA</button>
          </div>

          <div class="security-section">
            <h3 data-i18n="login_activity">Login Activity</h3>
            <div class="login-activity" id="login-activity">
              <p class="empty-state">Login history will be displayed here</p>
            </div>
          </div>
        </div>

        <div class="profile-panel" id="panel-privacy" role="tabpanel">
          <form class="profile-form" id="privacy-form">
            <div class="form-section">
              <h3 data-i18n="privacy_settings">Privacy Settings</h3>
              <p class="form-hint">Control what information is visible to other members</p>
              <div class="form-group checkbox-group">
                <label class="checkbox-wrapper">
                  <input type="checkbox" name="showPhone" id="privacy-phone" ${this.userData.privacySettings?.showPhone ? 'checked' : ''}>
                  <span class="checkmark"></span>
                  <span data-i18n="show_phone">Show my phone number to other members</span>
                </label>
              </div>
              <div class="form-group checkbox-group">
                <label class="checkbox-wrapper">
                  <input type="checkbox" name="showEmail" id="privacy-email" ${this.userData.privacySettings?.showEmail ? 'checked' : ''}>
                  <span class="checkmark"></span>
                  <span data-i18n="show_email">Show my email to other members</span>
                </label>
              </div>
              <div class="form-group checkbox-group">
                <label class="checkbox-wrapper">
                  <input type="checkbox" name="showBirthday" id="privacy-birthday" ${this.userData.privacySettings?.showBirthday ? 'checked' : ''}>
                  <span class="checkmark"></span>
                  <span data-i18n="show_birthday">Show my birthday to other members</span>
                </label>
              </div>
            </div>
            <button type="submit" class="btn btn-primary" data-i18n="save_changes">Save Privacy Settings</button>
          </form>
        </div>

        <div class="profile-panel" id="panel-notifications" role="tabpanel">
          <form class="profile-form" id="notifications-form">
            <div class="form-section">
              <h3 data-i18n="notification_settings">Notification Preferences</h3>
              <div class="form-group checkbox-group">
                <label class="checkbox-wrapper">
                  <input type="checkbox" name="pushNotifications" id="notif-push" ${this.userData.notificationsEnabled !== false ? 'checked' : ''}>
                  <span class="checkmark"></span>
                  <span data-i18n="push_notifications">Push Notifications</span>
                </label>
              </div>
              <div class="form-group checkbox-group">
                <label class="checkbox-wrapper">
                  <input type="checkbox" name="emailNotifications" id="notif-email" ${this.userData.emailNotifications !== false ? 'checked' : ''}>
                  <span class="checkmark"></span>
                  <span data-i18n="email_notifications">Email Notifications</span>
                </label>
              </div>
              <div class="form-group checkbox-group">
                <label class="checkbox-wrapper">
                  <input type="checkbox" name="chatNotifications" id="notif-chat" ${this.userData.chatNotifications !== false ? 'checked' : ''}>
                  <span class="checkmark"></span>
                  <span data-i18n="chat_notifications">Chat Messages</span>
                </label>
              </div>
              <div class="form-group checkbox-group">
                <label class="checkbox-wrapper">
                  <input type="checkbox" name="eventNotifications" id="notif-events" ${this.userData.eventNotifications !== false ? 'checked' : ''}>
                  <span class="checkmark"></span>
                  <span data-i18n="event_notifications">Event Updates</span>
                </label>
              </div>
              <div class="form-group checkbox-group">
                <label class="checkbox-wrapper">
                  <input type="checkbox" name="announcementNotifications" id="notif-announcements" ${this.userData.announcementNotifications !== false ? 'checked' : ''}>
                  <span class="checkmark"></span>
                  <span data-i18n="announcement_notifications">Announcements</span>
                </label>
              </div>
            </div>
            <button type="submit" class="btn btn-primary" data-i18n="save_changes">Save Notification Settings</button>
          </form>
        </div>
      </div>
    `;
  }

  async onPageLoad() {
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.profile-tab').forEach(tab => {
      tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
    });

    // Avatar change
    document.getElementById('change-avatar-btn')?.addEventListener('click', () => {
      document.getElementById('avatar-input')?.click();
    });
    document.getElementById('avatar-input')?.addEventListener('change', (e) => this.handleAvatarChange(e));

    // Forms
    document.getElementById('personal-info-form')?.addEventListener('submit', (e) => this.handlePersonalInfoSubmit(e));
    document.getElementById('family-info-form')?.addEventListener('submit', (e) => this.handleFamilyInfoSubmit(e));
    document.getElementById('security-form')?.addEventListener('submit', (e) => this.handleSecuritySubmit(e));
    document.getElementById('privacy-form')?.addEventListener('submit', (e) => this.handlePrivacySubmit(e));
    document.getElementById('notifications-form')?.addEventListener('submit', (e) => this.handleNotificationsSubmit(e));

    // Password strength
    document.getElementById('new-password')?.addEventListener('input', (e) => this.updatePasswordStrength(e.target.value));
    document.getElementById('confirm-new-password')?.addEventListener('input', (e) => this.validatePasswordMatch(e.target.value));

    // Toggle password visibility
    document.querySelectorAll('#security-form .toggle-password').forEach(btn => {
      btn.addEventListener('click', () => this.togglePasswordVisibility(btn));
    });

    // Enable 2FA
    document.getElementById('enable-2fa')?.addEventListener('click', () => this.enable2FA());
  }

  switchTab(tab) {
    document.querySelectorAll('.profile-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    document.querySelectorAll('.profile-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${tab}`));
  }

  async handleAvatarChange(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      window.App?.managers.toast?.error('Please select an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      window.App?.managers.toast?.error('File size must be less than 5MB');
      return;
    }

    const userData = window.App?.userData;
    if (!userData) return;

    try {
      const storageRef = ref(this.storage, `profile_pictures/${userData.id}/${Date.now()}_${file.name}`);
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);

      await updateDoc(doc(this.db, 'users', userData.id), {
        profilePicture: downloadURL,
        updatedAt: serverTimestamp()
      });

      document.getElementById('profile-avatar').src = downloadURL;
      window.App?.managers.toast?.success('Profile picture updated');
    } catch (error) {
      console.error('Error uploading avatar:', error);
      window.App?.managers.toast?.error('Failed to upload avatar');
    }
  }

  async handlePersonalInfoSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const userData = window.App?.userData;
    if (!userData) return;

    const updates = {
      fullName: formData.get('fullName'),
      phone: formData.get('phone'),
      gender: formData.get('gender') || null,
      dateOfBirth: formData.get('dateOfBirth') || null,
      updatedAt: serverTimestamp()
    };

    try {
      await updateDoc(doc(this.db, 'users', userData.id), updates);
      window.App?.managers.toast?.success('Profile updated');
      document.getElementById('profile-name').textContent = updates.fullName;
    } catch (error) {
      console.error('Error updating profile:', error);
      window.App?.managers.toast?.error('Failed to update profile');
    }
  }

  async handleFamilyInfoSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const userData = window.App?.userData;
    if (!userData) return;

    const updates = {
      familyName: formData.get('familyName'),
      roleInFamily: formData.get('roleInFamily'),
      positionInItetero: formData.get('positionInItetero'),
      updatedAt: serverTimestamp()
    };

    try {
      await updateDoc(doc(this.db, 'users', userData.id), updates);
      window.App?.managers.toast?.success('Family info updated');
    } catch (error) {
      console.error('Error updating family info:', error);
      window.App?.managers.toast?.error('Failed to update family info');
    }
  }

  async handleSecuritySubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const userData = window.App?.userData;
    if (!userData) return;

    const currentPassword = formData.get('currentPassword');
    const newPassword = formData.get('newPassword');
    const confirmPassword = formData.get('confirmNewPassword');

    if (newPassword !== confirmPassword) {
      window.App?.managers.toast?.error('Passwords do not match');
      return;
    }

    try {
      // Re-authenticate and update password
      const { EmailAuthProvider, reauthenticateWithCredential, updatePassword } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');
      const credential = EmailAuthProvider.credential(userData.email, currentPassword);
      await reauthenticateWithCredential(window.App.auth.currentUser, credential);
      await updatePassword(window.App.auth.currentUser, newPassword);

      window.App?.managers.toast?.success('Password changed successfully');
      form.reset();
      document.querySelector('.strength-fill').style.width = '0%';
    } catch (error) {
      console.error('Error changing password:', error);
      window.App?.managers.toast?.error(error.code === 'auth/wrong-password' ? 'Current password is incorrect' : 'Failed to change password');
    }
  }

  async handlePrivacySubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const userData = window.App?.userData;
    if (!userData) return;

    const updates = {
      privacySettings: {
        showPhone: formData.get('showPhone') === 'on',
        showEmail: formData.get('showEmail') === 'on',
        showBirthday: formData.get('showBirthday') === 'on'
      },
      updatedAt: serverTimestamp()
    };

    try {
      await updateDoc(doc(this.db, 'users', userData.id), updates);
      window.App?.managers.toast?.success('Privacy settings saved');
    } catch (error) {
      console.error('Error saving privacy settings:', error);
      window.App?.managers.toast?.error('Failed to save privacy settings');
    }
  }

  async handleNotificationsSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const userData = window.App?.userData;
    if (!userData) return;

    const updates = {
      notificationsEnabled: formData.get('pushNotifications') === 'on',
      emailNotifications: formData.get('emailNotifications') === 'on',
      chatNotifications: formData.get('chatNotifications') === 'on',
      eventNotifications: formData.get('eventNotifications') === 'on',
      announcementNotifications: formData.get('announcementNotifications') === 'on',
      updatedAt: serverTimestamp()
    };

    try {
      await updateDoc(doc(this.db, 'users', userData.id), updates);
      window.App?.managers.toast?.success('Notification settings saved');
    } catch (error) {
      console.error('Error saving notification settings:', error);
      window.App?.managers.toast?.error('Failed to save notification settings');
    }
  }

  updatePasswordStrength(password) {
    const fill = document.querySelector('#security-form .strength-fill');
    const text = document.querySelector('#security-form .strength-text');
    if (!fill || !text) return;

    let strength = 0;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;

    const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Strong'];
    const classes = ['weak', 'fair', 'good', 'strong', 'strong'];

    fill.className = `strength-fill ${classes[strength] || ''}`;
    text.textContent = labels[strength] || 'Password strength';
  }

  validatePasswordMatch(confirmPassword) {
    const password = document.getElementById('new-password')?.value;
    const confirmInput = document.getElementById('confirm-new-password');
    if (!confirmInput) return;

    if (confirmPassword && password !== confirmPassword) {
      confirmInput.setCustomValidity('Passwords do not match');
      confirmInput.classList.add('error');
    } else {
      confirmInput.setCustomValidity('');
      confirmInput.classList.remove('error');
    }
  }

  togglePasswordVisibility(btn) {
    const wrapper = btn.closest('.password-input-wrapper');
    const input = wrapper?.querySelector('input');
    const eyeOpen = btn.querySelector('.eye-open');
    const eyeClosed = btn.querySelector('.eye-closed');

    if (input && eyeOpen && eyeClosed) {
      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      eyeOpen.classList.toggle('hidden', isPassword);
      eyeClosed.classList.toggle('hidden', !isPassword);
    }
  }

  enable2FA() {
    window.App?.managers.toast?.info('Two-factor authentication setup coming soon');
  }

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE' };
    return names[subfamily] || subfamily;
  }

  getSubfamilyIcon(subfamily) {
    const icons = { intwari: '⚔️', ingenzi: '💎', isange: '🕊️' };
    return icons[subfamily] || '👥';
  }

  getSubfamilyColor(subfamily) {
    const colors = { intwari: '#C62828', ingenzi: '#F57C00', isange: '#1976D2' };
    return colors[subfamily] || '#2E7D32';
  }

  formatRole(role) {
    const roles = {
      member: 'Member',
      parent: 'Parent',
      child: 'Child',
      sibling: 'Sibling',
      spouse: 'Spouse',
      subfamily_leader: 'Subfamily Leader',
      committee_member: 'Committee Member',
      itetero_admin: 'ITETERO Admin',
      super_admin: 'Super Admin'
    };
    return roles[role] || role;
  }

  formatDateForInput(dateValue) {
    if (!dateValue) return '';
    const date = dateValue?.toDate ? dateValue.toDate() : new Date(dateValue);
    return date.toISOString().split('T')[0];
  }
}