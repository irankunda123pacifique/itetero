/* ==========================================================================
   Profile Manager - Premium Profile Interface
   ========================================================================== */

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { fileToCompressedDataUrl } from '../utils/image.js?v=46';
import { buildDirectoryEntry } from '../utils/directory-entry.js?v=46';
import {
  normalizeUsername,
  validateUsername,
  encryptEmailForUsername,
  reuseUsernameMapping,
  getUsernameCooldown,
  USERNAME_CHANGE_COOLDOWN_DAYS
} from '../utils/username.js?v=46';

export class ProfileManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.userData = null;
  }

  async getContent() {
    this.userData = window.App?.userData;
    if (!this.userData) return '<div class="card"><div class="card-body"><p>Please sign in</p></div></div>';

    const isAdmin = ['super_admin', 'itetero_admin'].includes(this.userData.role);
    const subfamilyOptions = ['intwari', 'ingenzi', 'isange']
      .map(value => `<option value="${value}" ${this.userData.subfamily === value ? 'selected' : ''}>${this.formatSubfamily(value)}</option>`)
      .join('');
    const subfamilyField = isAdmin
      ? `
        <div class="form-group">
          <label for="profile-subfamily" data-i18n="subfamily">Subfamily</label>
          <div class="select-wrapper">
            <select id="profile-subfamily" name="subfamily" class="form-input">${subfamilyOptions}</select>
          </div>
          <small class="form-hint">As an admin you can switch subfamily to use the app as a member of that family.</small>
        </div>`
      : `
        <div class="form-group">
          <label data-i18n="subfamily">Subfamily</label>
          <div class="subfamily-display">
            <span class="badge badge-subfamily ${this.userData.subfamily} badge-lg" style="background: var(--${this.userData.subfamily}); color: var(--color-white);">
              <span class="subfamily-icon">${this.getSubfamilyIcon(this.userData.subfamily)}</span>
              <span>${this.formatSubfamily(this.userData.subfamily)}</span>
            </span>
            <small class="form-hint">Subfamily cannot be changed. Contact admin if needed.</small>
          </div>
        </div>`;

    const hasUsername = Boolean(this.userData.username);
    const usernameCooldown = getUsernameCooldown(this.userData.usernameChangedAt);
    const usernameLocked = usernameCooldown.locked;
    const nextChange = usernameCooldown.availableAt
      ? usernameCooldown.availableAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : '';
    const usernameHint = usernameLocked
      ? `You can change your username again on ${nextChange} (once every ${USERNAME_CHANGE_COOLDOWN_DAYS} days).`
      : hasUsername
        ? `You can change your username once every ${USERNAME_CHANGE_COOLDOWN_DAYS} days.`
        : 'Choose a username for faster sign-in. A password is only needed to set the first one.';

    return `
      <div class="profile-container">
        <!-- Profile Header -->
        <section class="profile-header card card-elevated">
          <div class="profile-header-bg"></div>
          <div class="profile-header-content">
            <div class="profile-avatar-wrapper">
              <img id="profile-avatar" src="${this.userData.profilePicture || '/images/default-avatar.svg'}" alt="${this.userData.fullName}" class="avatar avatar-xxl">
              <button class="btn btn-icon btn-primary avatar-edit-btn" id="change-avatar-btn" aria-label="Change avatar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="20" height="20"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              </button>
              <input type="file" id="avatar-input" accept="image/*" hidden>
            </div>
            <div class="profile-header-info">
              <h2 id="profile-name">${this.userData.fullName}</h2>
              <div class="profile-badges">
                <span class="badge badge-subfamily ${this.userData.subfamily}" style="--badge-color: var(--${this.userData.subfamily})">
                  <span class="badge-dot"></span>
                  ${this.formatSubfamily(this.userData.subfamily)}
                </span>
                <span class="badge badge-status">${this.formatRole(this.userData.role)}</span>
                <span class="badge badge-status status-${this.userData.status}">${this.userData.status}</span>
              </div>
              <p class="profile-meta">
                <span>${this.userData.email}</span>
                ${this.userData.phone ? `<span>${this.userData.phone}</span>` : ''}
                ${this.userData.familyName ? `<span>${this.userData.familyName}</span>` : ''}
              </p>
            </div>
          </div>
        </section>

        <!-- Profile Tabs -->
        <div class="profile-tabs card card-elevated" role="tablist">
          <button class="profile-tab active" role="tab" data-tab="info" data-i18n="personal_info">Personal Info</button>
          <button class="profile-tab" role="tab" data-tab="family" data-i18n="family_info">Family Info</button>
          <button class="profile-tab" role="tab" data-tab="security" data-i18n="account_security">Security</button>
          <button class="profile-tab" role="tab" data-tab="privacy" data-i18n="privacy_settings">Privacy</button>
          <button class="profile-tab" role="tab" data-tab="notifications" data-i18n="notification_settings">Notifications</button>
        </div>

        <!-- Tab Panels -->
        <div class="profile-panels">
          <div class="profile-panel active" id="panel-info" role="tabpanel">
            <form class="profile-form card card-elevated" id="personal-info-form">
              <div class="form-section">
                <h3 data-i18n="personal_info">Personal Information</h3>
                <div class="form-row">
                  <div class="form-group">
                    <label for="profile-fullname" data-i18n="full_name">Full Name *</label>
                    <input type="text" id="profile-fullname" name="fullName" value="${this.userData.fullName}" required class="form-input">
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label for="profile-email" data-i18n="email">Email *</label>
                    <input type="email" id="profile-email" name="email" value="${this.userData.email}" required disabled class="form-input">
                    <small class="form-hint">Email cannot be changed here</small>
                  </div>
                  <div class="form-group">
                    <label for="profile-phone" data-i18n="phone">Phone *</label>
                    <input type="tel" id="profile-phone" name="phone" value="${this.userData.phone || ''}" required class="form-input">
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label for="profile-gender" data-i18n="gender">Gender</label>
                    <div class="select-wrapper">
                      <select id="profile-gender" name="gender" class="form-input">
                        <option value="" data-i18n="select_gender">Select</option>
                        <option value="male" data-i18n="male" ${this.userData.gender === 'male' ? 'selected' : ''}>Male</option>
                        <option value="female" data-i18n="female" ${this.userData.gender === 'female' ? 'selected' : ''}>Female</option>
                        <option value="other" data-i18n="other" ${this.userData.gender === 'other' ? 'selected' : ''}>Other</option>
                        <option value="prefer_not" data-i18n="prefer_not" ${this.userData.gender === 'prefer_not' ? 'selected' : ''}>Prefer not to say</option>
                      </select>
                    </div>
                  </div>
                  <div class="form-group">
                    <label for="profile-dob" data-i18n="date_of_birth">Date of Birth</label>
                    <input type="date" id="profile-dob" name="dateOfBirth" value="${this.formatDateForInput(this.userData.dateOfBirth)}" max="2010-12-31" class="form-input">
                  </div>
                </div>
                <div class="form-group">
                  <label for="profile-bio">Short biography</label>
                  <textarea id="profile-bio" name="bio" rows="3" maxlength="280" class="form-input" placeholder="A short introduction other members can read">${this.escapeAttribute(this.userData.bio || '')}</textarea>
                  <small class="form-hint">Visible only when you allow it in Privacy settings.</small>
                </div>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-accent" data-i18n="update_profile">Update Profile</button>
              </div>
            </form>

            <form class="profile-form card card-elevated" id="username-form">
              <div class="form-section">
                <h3>Sign-in Username</h3>
                <p class="form-hint">You can sign in with this username or your email address.</p>
                <div class="form-row">
                  <div class="form-group">
                    <label for="profile-username">Username</label>
                    <input type="text" id="profile-username" name="username" value="${this.escapeAttribute(this.userData.username || '')}" minlength="3" maxlength="20" autocomplete="username" placeholder="e.g. aline.k" class="form-input" ${usernameLocked ? 'disabled' : ''}>
                    <small class="form-hint">3&ndash;20 characters: lowercase letters, numbers, dots, dashes or underscores.</small>
                    <small class="form-hint" id="username-cooldown-hint">${usernameHint}</small>
                  </div>
                  <div class="form-group" id="username-password-group" style="${hasUsername ? 'display:none' : ''}">
                    <label for="profile-username-password">Current Password ${hasUsername ? '' : '*'}</label>
                    <div class="password-input-wrapper">
                      <input type="password" id="profile-username-password" name="currentPassword" ${hasUsername ? '' : 'required'} autocomplete="current-password" class="form-input">
                      <button type="button" class="toggle-password" aria-label="Toggle visibility">
                        <svg class="eye-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                        <svg class="eye-closed hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                      </button>
                    </div>
                    <small class="form-hint">Only needed once to secure a first username.</small>
                  </div>
                </div>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-accent" ${usernameLocked ? 'disabled' : ''}>Save Username</button>
              </div>
            </form>
          </div>

          <div class="profile-panel" id="panel-family" role="tabpanel">
            <form class="profile-form card card-elevated" id="family-info-form">
              <div class="form-section">
                <h3 data-i18n="family_info">Family Information</h3>
                ${subfamilyField}
                <div class="form-row">
                  <div class="form-group">
                    <label for="profile-family-name" data-i18n="family_name">Family/Household Name</label>
                    <input type="text" id="profile-family-name" name="familyName" value="${this.userData.familyName || ''}" class="form-input">
                  </div>
                  <div class="form-group">
                    <label for="profile-school" data-i18n="school_university">School / University</label>
                    <input type="text" id="profile-school" name="school" value="${this.userData.school || ''}" placeholder="e.g. University of Rwanda" class="form-input">
                  </div>
                  <div class="form-group">
                    <label for="profile-role-family" data-i18n="role_in_family">Role in Family</label>
                    <div class="select-wrapper">
                      <select id="profile-role-family" name="roleInFamily" class="form-input">
                        <option value="" data-i18n="select_role">Select</option>
                        <option value="parent" data-i18n="parent" ${this.userData.roleInFamily === 'parent' ? 'selected' : ''}>Parent</option>
                        <option value="child" data-i18n="child" ${this.userData.roleInFamily === 'child' ? 'selected' : ''}>Child</option>
                        <option value="sibling" data-i18n="sibling" ${this.userData.roleInFamily === 'sibling' ? 'selected' : ''}>Sibling</option>
                        <option value="spouse" data-i18n="spouse" ${this.userData.roleInFamily === 'spouse' ? 'selected' : ''}>Spouse</option>
                        <option value="other" data-i18n="other_role" ${this.userData.roleInFamily === 'other' ? 'selected' : ''}>Other</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div class="form-group">
                  <label for="profile-position" data-i18n="position_in_itetero">Position in ITETERO</label>
                  <input type="text" id="profile-position" name="positionInItetero" value="${this.userData.positionInItetero || ''}" placeholder="e.g., Committee Member, Subfamily Leader" class="form-input">
                </div>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-accent" data-i18n="update_profile">Update Family Info</button>
              </div>
            </form>
          </div>

          <div class="profile-panel" id="panel-security" role="tabpanel">
            <form class="profile-form card card-elevated" id="security-form">
              <div class="form-section">
                <h3 data-i18n="change_password">Change Password</h3>
                <div class="form-group">
                  <label for="current-password" data-i18n="current_password">Current Password *</label>
                  <div class="password-input-wrapper">
                    <input type="password" id="current-password" name="currentPassword" required autocomplete="current-password" class="form-input">
                    <button type="button" class="toggle-password" aria-label="Toggle visibility">
                      <svg class="eye-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                      <svg class="eye-closed hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                    </button>
                  </div>
                </div>
                <div class="form-group">
                  <label for="new-password" data-i18n="new_password">New Password *</label>
                  <div class="password-input-wrapper">
                    <input type="password" id="new-password" name="newPassword" required autocomplete="new-password" minlength="8" class="form-input">
                    <button type="button" class="toggle-password" aria-label="Toggle visibility">
                      <svg class="eye-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                      <svg class="eye-closed hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                    </button>
                  </div>
                  <div class="password-strength">
                    <div class="strength-bar"><div class="strength-fill"></div></div>
                    <span class="strength-text" data-i18n="password_strength">Password strength</span>
                  </div>
                </div>
                <div class="form-group">
                  <label for="confirm-new-password" data-i18n="confirm_new_password">Confirm New Password *</label>
                  <input type="password" id="confirm-new-password" name="confirmNewPassword" required autocomplete="new-password" class="form-input">
                </div>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-accent" data-i18n="change_password">Change Password</button>
              </div>
            </form>

            <div class="security-section card card-elevated">
              <h3 data-i18n="two_factor_auth">Two-Factor Authentication</h3>
              <p class="form-hint">Add an extra layer of security to your account</p>
              <button class="btn btn-outline" id="enable-2fa" data-i18n="enable_2fa">Enable 2FA</button>
            </div>

            <div class="security-section card card-elevated">
              <h3 data-i18n="login_activity">Login Activity</h3>
              <div class="login-activity" id="login-activity">
                <p class="empty-state" style="padding: var(--space-8);">Login history will be displayed here</p>
              </div>
            </div>
          </div>

          <div class="profile-panel" id="panel-privacy" role="tabpanel">
            <form class="profile-form card card-elevated" id="privacy-form">
              <div class="form-section">
                <h3 data-i18n="privacy_settings">Privacy Settings</h3>
                <p class="form-hint">Control who can find you and what information other members can see.</p>
                <div class="form-group">
                  <label for="privacy-visibility">Profile visibility</label>
                  <div class="select-wrapper">
                    <select id="privacy-visibility" name="profileVisibility" class="form-input">
                      <option value="public" ${(this.userData.privacySettings?.profileVisibility || 'public') === 'public' ? 'selected' : ''}>Public to approved members</option>
                      <option value="committee" ${this.userData.privacySettings?.profileVisibility === 'committee' ? 'selected' : ''}>Committee members only</option>
                      <option value="private" ${this.userData.privacySettings?.profileVisibility === 'private' ? 'selected' : ''}>Private (not listed in the directory)</option>
                    </select>
                  </div>
                  <small class="form-hint">Private profiles are hidden from member search. Administrators can still see your account.</small>
                </div>
                <div class="form-group checkbox-group">
                  <label class="checkbox-wrapper">
                    <input type="checkbox" name="showBio" id="privacy-bio" ${this.userData.privacySettings?.showBio ? 'checked' : ''}>
                    <span class="checkmark"></span>
                    <span>Show my biography in my profile</span>
                  </label>
                </div>
                <div class="form-group checkbox-group">
                  <label class="checkbox-wrapper">
                    <input type="checkbox" name="showJoinedDate" id="privacy-joined" ${this.userData.privacySettings?.showJoinedDate ? 'checked' : ''}>
                    <span class="checkmark"></span>
                    <span>Show my membership joining date</span>
                  </label>
                </div>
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
              <div class="form-actions">
                <button type="submit" class="btn btn-accent" data-i18n="save_changes">Save Privacy Settings</button>
              </div>
            </form>
          </div>

          <div class="profile-panel" id="panel-notifications" role="tabpanel">
            <form class="profile-form card card-elevated" id="notifications-form">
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
              <div class="form-actions">
                <button type="submit" class="btn btn-accent" data-i18n="save_changes">Save Notification Settings</button>
              </div>
            </form>
          </div>
        </div>
        <section class="card card-elevated profile-install-card" aria-labelledby="profile-install-title">
          <div class="card-body install-card-body">
            <div class="install-card-info">
              <div class="install-card-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="26" height="26">
                  <rect x="6" y="2" width="12" height="20" rx="2.5"></rect>
                  <line x1="10" y1="18.5" x2="14" y2="18.5"></line>
                  <path d="M12 7v6"></path>
                  <polyline points="9.5 10.5 12 13 14.5 10.5"></polyline>
                </svg>
              </div>
              <div class="install-card-text">
                <h3 id="profile-install-title" class="section-title">Install the ITETERO app</h3>
                <p class="install-card-desc" data-install-app-desc>Add ITETERO to your home screen for one-tap access, full-screen use and automatic updates.</p>
              </div>
            </div>
            <div class="install-card-actions">
              <button type="button" class="btn btn-accent" data-install-app>
                <span data-install-label>INSTALL ITETERO APP</span>
              </button>
              <button type="button" class="btn btn-ghost btn-sm" data-install-guide>Install guide</button>
            </div>
          </div>
        </section>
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
    document.getElementById('username-form')?.addEventListener('submit', (e) => this.handleUsernameSubmit(e));
    document.getElementById('family-info-form')?.addEventListener('submit', (e) => this.handleFamilyInfoSubmit(e));
    document.getElementById('security-form')?.addEventListener('submit', (e) => this.handleSecuritySubmit(e));
    document.getElementById('privacy-form')?.addEventListener('submit', (e) => this.handlePrivacySubmit(e));
    document.getElementById('notifications-form')?.addEventListener('submit', (e) => this.handleNotificationsSubmit(e));

    // Password strength
    document.getElementById('new-password')?.addEventListener('input', (e) => this.updatePasswordStrength(e.target.value));
    document.getElementById('confirm-new-password')?.addEventListener('input', (e) => this.validatePasswordMatch(e.target.value));

    // Toggle password visibility
    document.querySelectorAll('#security-form .toggle-password, #username-form .toggle-password').forEach(btn => {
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
      const downloadURL = await fileToCompressedDataUrl(file, {
        maxSize: 256,
        quality: 0.75,
        maxLength: 80000
      });

      await updateDoc(doc(this.db, 'users', userData.id), {
        profilePicture: downloadURL,
        updatedAt: serverTimestamp()
      });
      userData.profilePicture = downloadURL;
      await this.syncDirectory({ profilePicture: downloadURL });

      document.getElementById('profile-avatar').src = downloadURL;
      window.App?.updateUserChrome?.();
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
      bio: String(formData.get('bio') || '').trim(),
      gender: formData.get('gender') || null,
      dateOfBirth: formData.get('dateOfBirth') || null,
      updatedAt: serverTimestamp()
    };

    try {
      await updateDoc(doc(this.db, 'users', userData.id), updates);
      Object.assign(userData, {
        fullName: updates.fullName,
        phone: updates.phone,
        bio: updates.bio,
        gender: updates.gender,
        dateOfBirth: updates.dateOfBirth
      });
      await this.syncDirectory();
      window.App?.managers.toast?.success('Profile updated');
      document.getElementById('profile-name').textContent = updates.fullName;
    } catch (error) {
      console.error('Error updating profile:', error);
      window.App?.managers.toast?.error('Failed to update profile');
    }
  }

  async handleUsernameSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const userData = window.App?.userData;
    if (!userData) return;

    const username = normalizeUsername(form.username.value);
    const password = String(form.currentPassword?.value || '').trim();
    const validationError = validateUsername(username);
    if (validationError) {
      window.App?.managers.toast?.error(validationError);
      return;
    }
    if (username === (userData.username || '')) {
      window.App?.managers.toast?.info('That is already your username');
      return;
    }

    const cooldown = getUsernameCooldown(userData.usernameChangedAt);
    if (cooldown.locked) {
      const date = cooldown.availableAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      window.App?.managers.toast?.error(`You can change your username again on ${date}`);
      return;
    }

    let lockForm = false;
    if (submitBtn) submitBtn.disabled = true;
    try {
      const existing = await getDoc(doc(this.db, 'usernames', username));
      if (existing.exists()) {
        window.App?.managers.toast?.error('That username is already taken');
        return;
      }

      const previousUsername = userData.username || '';
      let previousRecord = null;
      let record = null;

      if (previousUsername) {
        const previousSnap = await getDoc(doc(this.db, 'usernames', previousUsername));
        if (previousSnap.exists()) {
          previousRecord = previousSnap.data();
          // Re-point the existing ciphertext at the new username; the original
          // AAD username is kept inside the record so login still decrypts it.
          record = reuseUsernameMapping(previousRecord, username, userData.id);
        }
      }

      if (!record) {
        // First-ever username: the email can only be sealed with the password.
        if (!password) {
          const group = document.getElementById('username-password-group');
          if (group) group.style.display = '';
          const passwordInput = document.getElementById('profile-username-password');
          if (passwordInput) {
            passwordInput.required = true;
            passwordInput.focus();
          }
          window.App?.managers.toast?.info('Enter your password once to secure this username');
          return;
        }
        record = {
          ...(await encryptEmailForUsername(username, password, userData.email)),
          username,
          uid: userData.id
        };
      }

      await setDoc(doc(this.db, 'usernames', username), {
        ...record,
        username,
        uid: userData.id,
        createdAt: previousRecord?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      await updateDoc(doc(this.db, 'users', userData.id), {
        username,
        usernameChangedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      userData.username = username;
      userData.usernameChangedAt = new Date();
      if (window.App?.userData) {
        window.App.userData.username = username;
        window.App.userData.usernameChangedAt = userData.usernameChangedAt;
      }

      if (previousUsername && previousUsername !== username) {
        try {
          await deleteDoc(doc(this.db, 'usernames', previousUsername));
        } catch (deleteError) {
          console.warn('Could not remove previous username mapping:', deleteError);
        }
      }

      if (form.currentPassword) form.currentPassword.value = '';

      const nextDate = new Date(Date.now() + USERNAME_CHANGE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000)
        .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const hint = document.getElementById('username-cooldown-hint');
      if (hint) hint.textContent = `You can change your username again on ${nextDate} (once every ${USERNAME_CHANGE_COOLDOWN_DAYS} days).`;
      const input = document.getElementById('profile-username');
      if (input) input.disabled = true;

      lockForm = true;
      window.App?.managers.toast?.success('Username saved. You can now sign in with it.');
    } catch (error) {
      console.error('Error saving username:', error);
      window.App?.managers.toast?.error('Failed to save username. It may already be taken.');
    } finally {
      if (submitBtn) submitBtn.disabled = lockForm;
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
      school: (formData.get('school') || '').trim(),
      roleInFamily: formData.get('roleInFamily'),
      positionInItetero: formData.get('positionInItetero'),
      updatedAt: serverTimestamp()
    };

    const isAdmin = ['super_admin', 'itetero_admin'].includes(userData.role);
    const nextSubfamily = formData.get('subfamily');
    const subfamilyChanged = isAdmin && nextSubfamily && nextSubfamily !== userData.subfamily;

    try {
      await updateDoc(doc(this.db, 'users', userData.id), updates);

      // Subfamily lives in the admin-managed field set, so it is written separately.
      if (subfamilyChanged) {
        await updateDoc(doc(this.db, 'users', userData.id), {
          subfamily: nextSubfamily,
          updatedAt: serverTimestamp()
        });
      }

      Object.assign(userData, {
        familyName: updates.familyName,
        school: updates.school,
        roleInFamily: updates.roleInFamily,
        positionInItetero: updates.positionInItetero,
        ...(subfamilyChanged ? { subfamily: nextSubfamily } : {})
      });
      await this.syncDirectory({
        familyName: updates.familyName,
        school: updates.school,
        roleInFamily: updates.roleInFamily,
        ...(subfamilyChanged ? { subfamily: nextSubfamily } : {})
      });
      window.App?.managers.toast?.success('Family info updated');

      if (subfamilyChanged) {
        window.App?.managers.toast?.info?.('Switching to your new subfamily view...');
        setTimeout(() => window.location.reload(), 900);
      }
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
        profileVisibility: formData.get('profileVisibility') || 'public',
        showBio: formData.get('showBio') === 'on',
        showJoinedDate: formData.get('showJoinedDate') === 'on',
        showPhone: formData.get('showPhone') === 'on',
        showEmail: formData.get('showEmail') === 'on',
        showBirthday: formData.get('showBirthday') === 'on'
      },
      updatedAt: serverTimestamp()
    };

    try {
      await updateDoc(doc(this.db, 'users', userData.id), updates);
      userData.privacySettings = updates.privacySettings;
      await this.syncDirectory();
      window.App?.managers.toast?.success('Privacy settings saved');
    } catch (error) {
      console.error('Error saving privacy settings:', error);
      window.App?.managers.toast?.error('Failed to save privacy settings');
    }
  }

  async syncDirectory() {
    const userData = window.App?.userData;
    if (!userData?.id) return;
    try {
      const entry = buildDirectoryEntry(userData);
      await setDoc(doc(this.db, 'member_directory', userData.id), entry, { merge: true });
    } catch (error) {
      console.warn('Could not update directory entry:', error);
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

    const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
    const classes = ['weak', 'fair', 'good', 'strong', 'very-strong'];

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
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' };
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

  escapeAttribute(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }
}