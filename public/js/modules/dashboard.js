/* ==========================================================================
   Dashboard Manager - Factory for role-based dashboards
   ========================================================================== */

import { SlogansManager } from './slogans.js?v=60';

export class DashboardManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.currentDashboard = null;
    this.slogans = new SlogansManager(db);
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData) return this.getLoadingState();

    // Determine which dashboard to use based on role
    const role = userData.role || 'member';
    this.currentDashboard = await this.createDashboard(role);

    return await this.currentDashboard.getContent();
  }

  async createDashboard(role) {
    // Load only the dashboard required by this account's role.
    if (role === 'super_admin') {
      const { SuperAdminDashboard } = await import('./SuperAdminDashboard.js?v=61');
      return new SuperAdminDashboard(this.db, this.storage);
    }
    if (['itetero_admin', 'subfamily_leader', 'committee_member'].includes(role)) {
      const { AdminDashboard } = await import('./AdminDashboard.js?v=61');
      return new AdminDashboard(this.db, this.storage);
    }
    const { MemberDashboard } = await import('./MemberDashboard.js?v=61');
    return new MemberDashboard(this.db, this.storage);
  }

  async init() {
    const userData = window.App?.userData;
    if (!userData) return;

    const role = userData.role || 'member';
    this.currentDashboard = await this.createDashboard(role);
  }

  getLoadingState() {
    return `
      <div class="dashboard">
        <section class="dashboard-hero">
          <div class="hero-content">
            <div class="skeleton skeleton-title" style="width: 300px;"></div>
            <div class="skeleton skeleton-text" style="width: 400px; margin-top: var(--space-3);"></div>
          </div>
        </section>
        <section class="dashboard-stats">
          <div class="grid grid-auto-lg stats-grid">
            ${Array(6).fill('<div class="stat-card card"><div class="skeleton-card"><div class="skeleton" style="width: 48px; height: 48px; border-radius: var(--radius-lg);"></div><div class="skeleton skeleton-title" style="margin-top: var(--space-3); width: 80px;"></div><div class="skeleton skeleton-text" style="width: 120px;"></div></div></div>').join('')}
          </div>
        </section>
        <div class="dashboard-grid">
          <div class="dashboard-main">
            ${Array(3).fill('<section class="dashboard-section card card-elevated"><div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></section>').join('')}
          </div>
          <aside class="dashboard-sidebar">
            ${Array(4).fill('<section class="dashboard-section card card-elevated"><div class="skeleton-card"><div class="skeleton skeleton-text"></div></section>').join('')}
          </aside>
        </div>
      </div>
    `;
  }

  onPageLoad() {
    const userData = window.App?.userData;
    this.slogans.mount(userData);

    document.querySelectorAll('[data-dismiss-username]').forEach(button => {
      button.addEventListener('click', () => {
        const prompt = document.getElementById('username-prompt');
        if (prompt) prompt.remove();
        try {
          if (userData?.id) localStorage.setItem(`itetero:username-prompt-dismissed:${userData.id}`, '1');
        } catch (error) {
          // Storage may be unavailable; dismissing for this visit is enough.
        }
      });
    });

    if (this.currentDashboard && this.currentDashboard.onPageLoad) {
      this.currentDashboard.onPageLoad();
    }
  }

  cleanup() {
    this.slogans.cleanup();
    if (this.currentDashboard && this.currentDashboard.cleanup) {
      this.currentDashboard.cleanup();
    }
  }
}