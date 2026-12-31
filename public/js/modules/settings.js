/* ==========================================================================
   Settings Manager - Premium Settings Interface
   ========================================================================== */

import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { updateInstallButtons } from '../utils/install.js?v=46';
import { auth } from '../firebase-config.js';
import { EmailAuthProvider, reauthenticateWithCredential } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

export class SettingsManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData) return '<div class="card"><div class="card-body"><p>Please sign in</p></div></div>';

    const currentTheme = localStorage.getItem('itetero_theme') || 'system';
    const currentLanguage = localStorage.getItem('itetero_language') || 'en';

    return `
      <div class="settings-container">
        <!-- Theme Settings -->
        <section class="settings-section">
          <div class="section-header">
            <h3 class="section-title" data-i18n="theme">Theme</h3>
            <p class="section-subtitle" data-i18n="theme_desc">Choose your preferred color scheme</p>
          </div>
          <div class="settings-options theme-options-row">
            <div class="setting-option theme-option-card card card-interactive ${currentTheme === 'light' ? 'active' : ''}" data-theme="light">
              <div class="setting-info">
                <div class="setting-icon" style="background: linear-gradient(135deg, var(--color-white), var(--color-gray-100)); border: 1px solid var(--border-primary)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
                </div>
                <div>
                  <h4 data-i18n="light_mode">Light Mode</h4>
                  <p class="setting-desc" data-i18n="light_mode_desc">Clean and bright interface</p>
                </div>
              </div>
              <div class="setting-radio">
                <input type="radio" name="theme" value="light" ${currentTheme === 'light' ? 'checked' : ''}>
                <span class="radio-indicator"></span>
              </div>
            </div>
            <div class="setting-option card card-interactive ${currentTheme === 'dark' ? 'active' : ''}" data-theme="dark">
              <div class="setting-info">
                <div class="setting-icon" style="background: linear-gradient(135deg, var(--color-black), var(--color-black-soft))">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
                </div>
                <div>
                  <h4 data-i18n="dark_mode">Dark Mode</h4>
                  <p class="setting-desc" data-i18n="dark_mode_desc">Easy on the eyes in low light</p>
                </div>
              </div>
              <div class="setting-radio">
                <input type="radio" name="theme" value="dark" ${currentTheme === 'dark' ? 'checked' : ''}>
                <span class="radio-indicator"></span>
              </div>
            </div>
            <div class="setting-option card card-interactive ${currentTheme === 'system' ? 'active' : ''}" data-theme="system">
              <div class="setting-info">
                <div class="setting-icon" style="background: linear-gradient(135deg, var(--accent-gold), var(--accent-gold-dark))">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
                </div>
                <div>
                  <h4 data-i18n="system_theme">System Theme</h4>
                  <p class="setting-desc" data-i18n="system_theme_desc">Matches your device settings</p>
                </div>
              </div>
              <div class="setting-radio">
                <input type="radio" name="theme" value="system" ${currentTheme === 'system' ? 'checked' : ''}>
                <span class="radio-indicator"></span>
              </div>
            </div>
          </div>
        </section>

        <!-- Language Settings -->
        <section class="settings-section">
          <div class="section-header">
            <h3 class="section-title" data-i18n="language">Language</h3>
            <p class="section-subtitle" data-i18n="language_desc">Choose your preferred language</p>
          </div>
          <div class="settings-options">
            <div class="setting-option card card-interactive ${currentLanguage === 'en' ? 'active' : ''}" data-lang="en">
              <div class="setting-info">
                <div class="setting-icon" style="background: linear-gradient(135deg, #0066CC, #004499)">
                  <span style="font-size: 1.5rem;">🇬🇧</span>
                </div>
                <div>
                  <h4 data-i18n="english">English</h4>
                  <p class="setting-desc">Default language</p>
                </div>
              </div>
              <div class="setting-radio">
                <input type="radio" name="language" value="en" ${currentLanguage === 'en' ? 'checked' : ''}>
                <span class="radio-indicator"></span>
              </div>
            </div>
            <div class="setting-option card card-interactive ${currentLanguage === 'rw' ? 'active' : ''}" data-lang="rw">
              <div class="setting-info">
                <div class="setting-icon" style="background: linear-gradient(135deg, var(--intwari), var(--accent-gold), var(--isange))">
                  <span style="font-size: 1.5rem;">🇷🇼</span>
                </div>
                <div>
                  <h4 data-i18n="kinyarwanda">Kinyarwanda</h4>
                  <p class="setting-desc">Ikinyarwanda</p>
                </div>
              </div>
              <div class="setting-radio">
                <input type="radio" name="language" value="rw" ${currentLanguage === 'rw' ? 'checked' : ''}>
                <span class="radio-indicator"></span>
              </div>
            </div>
          </div>
        </section>

        <!-- Data & Privacy -->
        <section class="settings-section">
          <div class="section-header">
            <h3 class="section-title" data-i18n="data_privacy">Data & Privacy</h3>
            <p class="section-subtitle" data-i18n="data_privacy_desc">Manage your personal data and account</p>
          </div>
          <div class="settings-actions">
            <div class="action-card card card-elevated card-interactive">
              <div class="action-info">
                <div class="action-icon" style="background: var(--accent-gold-bg); color: var(--accent-gold);">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                </div>
                <div>
                  <h4 data-i18n="export_data">Export My Data</h4>
                  <p class="action-desc" data-i18n="export_data_desc">Download a copy of your personal data</p>
                </div>
              </div>
              <button class="btn btn-outline" id="export-data-btn" data-i18n="export_data">Export</button>
            </div>
            <div class="action-card card card-elevated card-interactive danger">
              <div class="action-info">
                <div class="action-icon" style="background: var(--error-bg); color: var(--error);">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </div>
                <div>
                  <h4 data-i18n="delete_account">Delete Account</h4>
                  <p class="action-desc" data-i18n="delete_account_desc">Permanently delete your account and all data</p>
                </div>
              </div>
              <button class="btn btn-outline danger" id="delete-account-btn" data-i18n="delete_account">Delete</button>
            </div>
          </div>
        </section>

        <!-- App Settings -->
        <section class="settings-section">
          <div class="section-header">
            <h3 class="section-title" data-i18n="app_settings">App Settings</h3>
            <p class="section-subtitle" data-i18n="app_settings_desc">Customize your app experience</p>
          </div>
          <div class="settings-list">
            <div class="setting-item card card-elevated">
              <div class="setting-info">
                <h4 data-i18n="autoplay_media">Auto-play Media</h4>
                <p class="setting-desc" data-i18n="autoplay_media_desc">Automatically play videos and voice messages</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="autoplay-media" ${localStorage.getItem('itetero_autoplay') !== 'false' ? 'checked' : ''}>
                <span class="toggle-slider"></span>
              </label>
            </div>
            <div class="setting-item card card-elevated">
              <div class="setting-info">
                <h4 data-i18n="reduce_motion">Reduce Motion</h4>
                <p class="setting-desc" data-i18n="reduce_motion_desc">Minimize animations for accessibility</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="reduce-motion" ${window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'checked' : ''}>
                <span class="toggle-slider"></span>
              </label>
            </div>
            <div class="setting-item card card-elevated">
              <div class="setting-info">
                <h4 data-i18n="offline_support">Offline Support</h4>
                <p class="setting-desc" data-i18n="offline_support_desc">Enable offline access to recent content</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="offline-support" ${localStorage.getItem('itetero_offline') !== 'false' ? 'checked' : ''}>
                <span class="toggle-slider"></span>
              </label>
            </div>
            <div class="setting-item card card-elevated">
              <div class="setting-info">
                <h4>Family Notifications</h4>
                <p class="setting-desc">Receive alerts for new messages and family updates on this device.</p>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="enable-notifications-btn">Enable notifications</button>
            </div>
            <div class="setting-item card card-elevated">
              <div class="setting-info">
                <h4>Install ITETERO</h4>
                <p class="setting-desc" data-install-app-desc>Add the app to your phone or computer home screen</p>
              </div>
              <div class="setting-actions">
                <button type="button" class="btn btn-primary btn-sm" data-install-app>
                  <span data-install-label>INSTALL ITETERO APP</span>
                </button>
                <button type="button" class="btn btn-ghost btn-sm" data-install-guide>Install guide</button>
              </div>
            </div>
          </div>
        </section>

        <!-- About App -->
        <section class="settings-section">
          <div class="section-header">
            <h3 class="section-title">About ITETERO App</h3>
          </div>
          <div class="app-info card card-elevated">
            <div class="app-icon">
              <svg viewBox="0 0 80 80" class="logo-icon-large">
                <circle cx="40" cy="40" r="38" fill="var(--accent-gold)" />
                <path d="M40 16 C53.5 16 64 26.5 64 40 C64 53.5 53.5 64 40 64 C26.5 64 16 53.5 16 40 C16 26.5 26.5 16 40 16 Z" fill="var(--color-black)" />
                <path d="M26 40 L36 50 L54 30" stroke="var(--accent-gold)" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </div>
            <div class="app-details">
              <h4>ITETERO</h4>
              <p>Version 1.0.0</p>
              <p class="app-desc" data-i18n="app_description">AERG Family Connection & Communication System</p>
            </div>
            <div class="app-links">
              <a href="#" class="btn btn-link btn-sm" data-i18n="terms_conditions">Terms & Conditions</a>
              <a href="#" class="btn btn-link btn-sm" data-i18n="privacy_policy">Privacy Policy</a>
              <a href="#" class="btn btn-link btn-sm" data-i18n="contact_us">Contact Support</a>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  async onPageLoad() {
    updateInstallButtons();
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Theme options
    document.querySelectorAll('.setting-option[data-theme]').forEach(option => {
      option.addEventListener('click', () => {
        const theme = option.dataset.theme;
        document.querySelectorAll('.setting-option[data-theme]').forEach(o => o.classList.remove('active'));
        option.classList.add('active');
        option.querySelector('input').checked = true;

        window.App?.managers.theme?.setTheme(theme);
      });
    });

    // Language options
    document.querySelectorAll('.setting-option[data-lang]').forEach(option => {
      option.addEventListener('click', () => {
        const lang = option.dataset.lang;
        document.querySelectorAll('.setting-option[data-lang]').forEach(o => o.classList.remove('active'));
        option.classList.add('active');
        option.querySelector('input').checked = true;
        window.App?.managers.language?.setLanguage(lang);
      });
    });

    // Export data
    document.getElementById('export-data-btn')?.addEventListener('click', () => this.exportData());

    // Delete account
    document.getElementById('delete-account-btn')?.addEventListener('click', () => this.deleteAccount());

    // App settings toggles
    document.getElementById('autoplay-media')?.addEventListener('change', (e) => {
      localStorage.setItem('itetero_autoplay', e.target.checked);
    });
    document.getElementById('reduce-motion')?.addEventListener('change', (e) => {
      localStorage.setItem('itetero_reduce_motion', e.target.checked);
      document.documentElement.style.setProperty('--transition-fast', e.target.checked ? '0.01ms' : '120ms');
      document.documentElement.style.setProperty('--transition-normal', e.target.checked ? '0.01ms' : '200ms');
    });
    document.getElementById('offline-support')?.addEventListener('change', (e) => {
      localStorage.setItem('itetero_offline', e.target.checked);
    });

    document.getElementById('enable-notifications-btn')?.addEventListener('click', async () => {
      const notifications = window.App?.managers?.notifications;
      if (!notifications?.requestPermission) {
        window.App?.managers.toast?.info('Open the notification bell once, then try again.');
        return;
      }
      await notifications.requestPermission();
    });
  }

  async exportData() {
    const userData = window.App?.userData;
    if (!userData) return;

    try {
      // Collect user data
      const exportData = {
        profile: userData,
        exportedAt: new Date().toISOString(),
        version: '1.0.0'
      };

      // Create download
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `itetero-data-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);

      window.App?.managers.toast?.success('Data exported successfully');
    } catch (error) {
      console.error('Error exporting data:', error);
      window.App?.managers.toast?.error('Failed to export data');
    }
  }

  async deleteAccount() {
    const user = auth.currentUser;
    if (!user?.email) {
      window.App?.managers.toast?.error('Please sign in with your email account before requesting deletion.');
      return;
    }

    const password = await window.App?.managers.modal?.prompt(
      'For your security, re-enter your current account password to continue.',
      { title: 'Verify Your Password', type: 'password', placeholder: 'Current password', confirmText: 'Verify' }
    );
    if (!password) return;

    try {
      const credential = EmailAuthProvider.credential(user.email, password);
      await reauthenticateWithCredential(user, credential);
    } catch (error) {
      console.warn('Account deletion password verification failed:', error);
      const message = error?.code === 'auth/too-many-requests'
        ? 'Too many attempts. Please wait and try again later.'
        : 'The password is incorrect. Your account has not been changed.';
      window.App?.managers.toast?.error(message);
      return;
    }

    const confirmed = await window.App?.managers.modal?.confirm(
      'Are you sure you want to request permanent deletion of your ITETERO account? This cannot be undone.',
      { title: 'Delete Account', danger: true, confirmText: 'Continue' }
    );
    if (!confirmed) return;

    const confirmationText = await window.App?.managers.modal?.prompt(
      'Type DELETE to confirm that you understand this request is permanent.',
      { title: 'Final Confirmation', placeholder: 'Type DELETE', confirmText: 'Confirm deletion' }
    );
    if (confirmationText !== 'DELETE') {
      window.App?.managers.toast?.info('Deletion cancelled. Your account is unchanged.');
      return;
    }

    // A secure server-side deletion endpoint is required to remove the account
    // and its related family content without leaving orphaned records.
    window.App?.managers.toast?.error('Password verified. Permanent deletion is not yet available in the app. Please contact ITETERO support to complete the request.');
  }
}