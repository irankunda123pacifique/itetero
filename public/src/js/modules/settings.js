/* ==========================================================================
   Settings Manager
   ========================================================================== */

import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export class SettingsManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData) return '<div class="card"><div class="card-body"><p>Please sign in</p></div></div>';

    return `
      <div class="settings-container">
        <!-- Theme Settings -->
        <section class="settings-section">
          <div class="section-header">
            <h3 data-i18n="theme">Theme</h3>
          </div>
          <div class="settings-options">
            <div class="setting-option">
              <div class="setting-info">
                <div class="setting-icon" style="background: linear-gradient(135deg, #FFFFFF, #F5F5F5); border: 1px solid var(--border-color)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="5"></circle>
                    <line x1="12" y1="1" x2="12" y2="3"></line>
                    <line x1="12" y1="21" x2="12" y2="23"></line>
                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                    <line x1="1" y1="12" x2="3" y2="12"></line>
                    <line x1="21" y1="12" x2="23" y2="12"></line>
                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
                  </svg>
                </div>
                <div>
                  <h4 data-i18n="light_mode">Light Mode</h4>
                  <p class="setting-desc" data-i18n="light_mode_desc">Clean and bright interface</p>
                </div>
              </div>
              <label class="theme-toggle" data-theme="light">
                <input type="radio" name="theme" value="light" ${document.documentElement.dataset.theme === 'light' ? 'checked' : ''}>
                <span class="toggle-slider"></span>
              </label>
            </div>
            <div class="setting-option">
              <div class="setting-info">
                <div class="setting-icon" style="background: linear-gradient(135deg, #1E1E1E, #121212)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                  </svg>
                </div>
                <div>
                  <h4 data-i18n="dark_mode">Dark Mode</h4>
                  <p class="setting-desc" data-i18n="dark_mode_desc">Easy on the eyes in low light</p>
                </div>
              </div>
              <label class="theme-toggle" data-theme="dark">
                <input type="radio" name="theme" value="dark" ${document.documentElement.dataset.theme === 'dark' ? 'checked' : ''}>
                <span class="toggle-slider"></span>
              </label>
            </div>
            <div class="setting-option">
              <div class="setting-info">
                <div class="setting-icon" style="background: linear-gradient(135deg, #2E7D32, #4CAF50)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="5"></circle>
                    <line x1="12" y1="1" x2="12" y2="3"></line>
                    <line x1="12" y1="21" x2="12" y2="23"></line>
                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                    <line x1="1" y1="12" x2="3" y2="12"></line>
                    <line x1="21" y1="12" x2="23" y2="12"></line>
                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                  </svg>
                </div>
                <div>
                  <h4 data-i18n="system_theme">System Theme</h4>
                  <p class="setting-desc" data-i18n="system_theme_desc">Matches your device settings</p>
                </div>
              </div>
              <label class="theme-toggle" data-theme="system">
                <input type="radio" name="theme" value="system" ${!localStorage.getItem('itetero_theme') ? 'checked' : ''}>
                <span class="toggle-slider"></span>
              </label>
            </div>
          </div>
        </section>

        <!-- Language Settings -->
        <section class="settings-section">
          <div class="section-header">
            <h3 data-i18n="language">Language</h3>
          </div>
          <div class="settings-options">
            <div class="setting-option">
              <div class="setting-info">
                <div class="setting-icon" style="background: linear-gradient(135deg, #0066CC, #004499)">
                  <span style="font-size: 1.5rem;">🇬🇧</span>
                </div>
                <div>
                  <h4 data-i18n="english">English</h4>
                  <p class="setting-desc">Default language</p>
                </div>
              </div>
              <label class="theme-toggle" data-lang="en">
                <input type="radio" name="language" value="en" ${localStorage.getItem('itetero_language') === 'en' || !localStorage.getItem('itetero_language') ? 'checked' : ''}>
                <span class="toggle-slider"></span>
              </label>
            </div>
            <div class="setting-option">
              <div class="setting-info">
                <div class="setting-icon" style="background: linear-gradient(135deg, #2E7D32, #FFD600, #1976D2)">
                  <span style="font-size: 1.5rem;">🇷🇼</span>
                </div>
                <div>
                  <h4 data-i18n="kinyarwanda">Kinyarwanda</h4>
                  <p class="setting-desc">Ikinyarwanda</p>
                </div>
              </div>
              <label class="theme-toggle" data-lang="rw">
                <input type="radio" name="language" value="rw" ${localStorage.getItem('itetero_language') === 'rw' ? 'checked' : ''}>
                <span class="toggle-slider"></span>
              </label>
            </div>
          </div>
        </section>

        <!-- Data & Privacy -->
        <section class="settings-section">
          <div class="section-header">
            <h3 data-i18n="data_privacy">Data & Privacy</h3>
          </div>
          <div class="settings-actions">
            <div class="action-card">
              <div class="action-info">
                <div class="action-icon" style="background: rgba(46, 125, 50, 0.1); color: var(--primary-color)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="17 8 12 3 7 8"></polyline>
                    <line x1="12" y1="3" x2="12" y2="15"></line>
                  </svg>
                </div>
                <div>
                  <h4 data-i18n="export_data">Export My Data</h4>
                  <p class="action-desc">Download a copy of your personal data</p>
                </div>
              </div>
              <button class="btn btn-outline" id="export-data-btn" data-i18n="export_data">Export</button>
            </div>
            <div class="action-card danger">
              <div class="action-info">
                <div class="action-icon" style="background: rgba(229, 57, 53, 0.1); color: var(--error-color)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  </svg>
                </div>
                <div>
                  <h4 data-i18n="delete_account">Delete Account</h4>
                  <p class="action-desc">Permanently delete your account and all data</p>
                </div>
              </div>
              <button class="btn btn-outline danger" id="delete-account-btn" data-i18n="delete_account">Delete</button>
            </div>
          </div>
        </section>

        <!-- App Settings -->
        <section class="settings-section">
          <div class="section-header">
            <h3 data-i18n="app_settings">App Settings</h3>
          </div>
          <div class="settings-list">
            <div class="setting-item">
              <div class="setting-info">
                <h4>Auto-play Media</h4>
                <p class="setting-desc">Automatically play videos and voice messages</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="autoplay-media" checked>
                <span class="toggle-slider"></span>
              </label>
            </div>
            <div class="setting-item">
              <div class="setting-info">
                <h4>Reduce Motion</h4>
                <p class="setting-desc">Minimize animations for accessibility</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="reduce-motion" ${window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'checked' : ''}>
                <span class="toggle-slider"></span>
              </label>
            </div>
            <div class="setting-item">
              <div class="setting-info">
                <h4>Offline Support</h4>
                <p class="setting-desc">Enable offline access to recent content</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="offline-support" checked>
                <span class="toggle-slider"></span>
              </label>
            </div>
          </div>
        </section>

        <!-- About App -->
        <section class="settings-section">
          <div class="section-header">
            <h3>About ITETERO App</h3>
          </div>
          <div class="app-info">
            <div class="app-icon">
              <svg viewBox="0 0 60 60" class="logo-icon">
                <circle cx="30" cy="30" r="28" fill="var(--primary-color)" />
                <path d="M30 12 C40 12 48 20 48 30 C48 40 40 48 30 48 C20 48 12 40 12 30 C12 20 20 12 30 12 Z" fill="white" />
                <path d="M20 30 L27 37 L40 24" stroke="var(--primary-color)" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </div>
            <div class="app-details">
              <h4>ITETERO</h4>
              <p>Version 1.0.0</p>
              <p class="app-desc">AERG Family Connection & Communication System</p>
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
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Theme toggles
    document.querySelectorAll('input[name="theme"]').forEach(input => {
      input.addEventListener('change', (e) => {
        if (e.target.checked) {
          const theme = e.target.value;
          if (theme === 'system') {
            localStorage.removeItem('itetero_theme');
            const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', systemTheme);
          } else {
            localStorage.setItem('itetero_theme', theme);
            document.documentElement.setAttribute('data-theme', theme);
          }
          window.App?.managers.theme?.updateToggleButton();
        }
      });
    });

    // Language toggles
    document.querySelectorAll('input[name="language"]').forEach(input => {
      input.addEventListener('change', (e) => {
        if (e.target.checked) {
          window.App?.managers.language?.setLanguage(e.target.value);
        }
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
      document.documentElement.style.setProperty('--transition-fast', e.target.checked ? '0.01ms' : '150ms');
      document.documentElement.style.setProperty('--transition-normal', e.target.checked ? '0.01ms' : '250ms');
    });
    document.getElementById('offline-support')?.addEventListener('change', (e) => {
      localStorage.setItem('itetero_offline', e.target.checked);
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
    const confirmed = await window.App?.managers.modal?.confirm(
      'Are you sure you want to permanently delete your account? This action cannot be undone.',
      { title: 'Delete Account', danger: true, confirmText: 'Delete Account' }
    );

    if (!confirmed) return;

    const doubleConfirmed = await window.App?.managers.modal?.confirm(
      'This will permanently delete all your data, messages, photos, and access. Type "DELETE" to confirm.',
      { title: 'Confirm Deletion', danger: true, confirmText: 'Delete', cancelText: 'Cancel' }
    );

    if (!doubleConfirmed) return;

    // Implementation would call a Cloud Function to delete the user account
    window.App?.managers.toast?.error('Account deletion requires admin assistance. Please contact support.');
  }
}