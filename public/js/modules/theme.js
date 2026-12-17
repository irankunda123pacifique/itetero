/* ==========================================================================
   Theme Manager
   ========================================================================== */

export class ThemeManager {
  constructor() {
    this.currentTheme = localStorage.getItem('itetero_theme') || 'dark';
    this.init();
  }

  init() {
    // Apply saved theme (black & gray is the default look)
    this.applyTheme(this.currentTheme);

    // Update toggle button icon
    this.updateToggleButton();
  }

  toggle() {
    const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';
    this.setTheme(newTheme);
  }

  setTheme(theme) {
    if (theme !== 'light' && theme !== 'dark') return;

    this.currentTheme = theme;
    localStorage.setItem('itetero_theme', theme);
    this.applyTheme(theme);
    this.updateToggleButton();
  }

  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    this.currentTheme = theme;
  }

  updateToggleButton() {
    const toggleBtn = document.getElementById('theme-toggle');
    if (toggleBtn) {
      const sunIcon = toggleBtn.querySelector('.sun-icon');
      const moonIcon = toggleBtn.querySelector('.moon-icon');

      if (this.currentTheme === 'dark') {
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