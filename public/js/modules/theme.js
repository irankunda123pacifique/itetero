/* ==========================================================================
   Theme Manager
   ========================================================================== */

export class ThemeManager {
  constructor() {
    this.currentTheme = localStorage.getItem('itetero_theme') || 'system';
    this.init();
  }

  init() {
    // Apply saved theme (black & gray is the default look)
    this.applyTheme(this.currentTheme);

    // Follow the device appearance while System mode is selected.
    this.systemPreference = window.matchMedia('(prefers-color-scheme: dark)');
    this.systemPreference.addEventListener?.('change', () => {
      if (this.currentTheme === 'system') {
        this.applyTheme('system');
        this.updateToggleButton();
      }
    });

    // Update toggle button icon
    this.updateToggleButton();
  }

  toggle() {
    const activeTheme = this.resolveTheme(this.currentTheme);
    this.setTheme(activeTheme === 'light' ? 'dark' : 'light');
  }

  setTheme(theme) {
    if (!['light', 'dark', 'system'].includes(theme)) return;

    this.currentTheme = theme;
    localStorage.setItem('itetero_theme', theme);
    this.applyTheme(theme);
    this.updateToggleButton();
  }

  resolveTheme(theme) {
    if (theme === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return theme;
  }

  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', this.resolveTheme(theme));
    this.currentTheme = theme;
  }

  updateToggleButton() {
    const toggleBtn = document.getElementById('theme-toggle');
    if (toggleBtn) {
      const sunIcon = toggleBtn.querySelector('.sun-icon');
      const moonIcon = toggleBtn.querySelector('.moon-icon');

      if (this.resolveTheme(this.currentTheme) === 'dark') {
        sunIcon?.classList.add('hidden');
        moonIcon?.classList.remove('hidden');
      } else {
        sunIcon?.classList.remove('hidden');
        moonIcon?.classList.add('hidden');
      }
    }
  }

  getCurrentTheme() {
    return this.currentTheme;
  }
}