/* ==========================================================================
   Member Dashboard - Standard family member view
   ========================================================================== */

import {
  collection,
  query,
  where,
  getDocs,
  getCountFromServer
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { renderSlogansSection } from './slogans.js?v=46';
import { usernamePromptHtml } from '../utils/username.js?v=46';

export class MemberDashboard {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData) return this.getLoadingState();

    setTimeout(() => this.loadSubfamilyCounts(), 0);

    const familyName = String(userData.familyName || '').trim();

    return `
      <div class="dashboard member-dashboard">
        <section class="dashboard-hero" aria-labelledby="welcome-title">
          <div class="hero-content">
            <div class="hero-greeting">
              <span class="greeting-time" id="greeting-time">${this.getGreeting()}</span>
              <h1 id="welcome-title" class="hero-title">${this.escapeHtml(userData.fullName)}</h1>
              ${familyName
                ? `<p class="hero-subtitle hero-family-name">${this.escapeHtml(familyName)}</p>`
                : `<p class="hero-subtitle" data-i18n="welcome_to_itetero">Welcome to ITETERO</p>`}
            </div>
            <div class="hero-profile">
              <div class="profile-avatar-wrapper">
                <img id="dashboard-avatar" src="${userData.profilePicture || '/images/default-avatar.svg'}" alt="${userData.fullName}" class="avatar avatar-xxl">
                <span class="avatar-status online" aria-label="Online"></span>
              </div>
              <div class="profile-badges">
                <span class="badge badge-subfamily ${userData.subfamily}" style="--badge-color: var(--${userData.subfamily})">
                  <span class="badge-dot"></span>
                  ${this.formatSubfamily(userData.subfamily)}
                </span>
                <span class="badge badge-status">${this.formatRole(userData.roleInFamily)}</span>
              </div>
            </div>
          </div>
          <div class="hero-decoration">
            <div class="decoration-ring"></div>
            <div class="decoration-ring"></div>
            <div class="decoration-ring"></div>
          </div>
        </section>

        ${renderSlogansSection(userData)}

        ${usernamePromptHtml(userData)}

        <section class="dashboard-section card card-elevated dashboard-subfamilies" aria-labelledby="subfamilies-quick-title">
          <div class="card-header">
            <div>
              <h3 id="subfamilies-quick-title" class="section-title" data-i18n="subfamilies">Subfamilies</h3>
              <p class="section-subtitle">The three pillars of ITETERO</p>
            </div>
          </div>
          <div class="card-body">
            <div class="subfamily-quick-grid" id="subfamilies-quick">
              ${this.renderSubfamilyQuickCards(userData)}
            </div>
          </div>
        </section>

        <section class="dashboard-section card card-elevated dashboard-install" aria-labelledby="install-card-title">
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
                <h3 id="install-card-title" class="section-title">Get the ITETERO app</h3>
                <p class="install-card-desc" data-install-app-desc>Install ITETERO on your phone or computer. It opens full screen, launches from your home screen and stays up to date automatically.</p>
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

  getLoadingState() {
    return `
      <div class="dashboard">
        <section class="dashboard-hero"><div class="hero-content"><div class="skeleton skeleton-title" style="width: 300px;"></div><div class="skeleton skeleton-text" style="width: 400px; margin-top: var(--space-3);"></div></div></section>
        <section class="slogans-section"><div class="skeleton skeleton-title" style="width: 220px; margin: 0 auto;"></div><div class="skeleton skeleton-text" style="width: min(560px, 80%); margin: var(--space-4) auto 0;"></div></section>
        <section class="dashboard-section card card-elevated"><div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div></section>
      </div>
    `;
  }

  renderSubfamilyQuickCards(userData) {
    const subfamilies = [
      { id: 'intwari', name: 'INTWARI', desc: 'The Brave Ones', icon: '⚔️', color: 'intwari', count: 0 },
      { id: 'ingenzi', name: 'INGENZI', desc: 'The Excellent Ones', icon: '💎', color: 'ingenzi', count: 0 },
      { id: 'isange', name: 'ISANGE', desc: 'The Peaceful Ones', icon: '🕊️', color: 'isange', count: 0 }
    ];

    return subfamilies.map(sf => `
      <article class="subfamily-quick-card" data-subfamily="${sf.id}" style="--subfamily-color: var(--${sf.color})">
        <div class="subfamily-quick-icon" style="background: var(--${sf.color}-bg); color: var(--${sf.color}-light);">${sf.icon}</div>
        <div class="subfamily-quick-info">
          <h4>${sf.name}</h4>
          <p class="subfamily-quick-desc">${sf.desc}</p>
        </div>
        <span class="subfamily-quick-count" id="subfamily-${sf.id}-count">${sf.count}</span>
        <span class="subfamily-quick-label" data-i18n="members">members</span>
      </article>
    `).join('');
  }

  async countQuery(queryRef) {
    try {
      const snapshot = await getCountFromServer(queryRef);
      return snapshot.data().count;
    } catch (error) {
      // Count aggregations need list permission too; fall back to reads.
      const snapshot = await getDocs(queryRef);
      return snapshot.size;
    }
  }

  async loadSubfamilyCounts() {
    try {
      const subfamilies = ['intwari', 'ingenzi', 'isange'];
      const counts = await Promise.all(subfamilies.map(async sf => {
        try {
          const count = await this.countQuery(
            query(collection(this.db, 'member_directory'), where('subfamily', '==', sf))
          );
          return [sf, count];
        } catch (error) {
          return null;
        }
      }));

      counts.forEach(entry => {
        if (!entry) return;
        const [sf, count] = entry;
        const countEl = document.getElementById(`subfamily-${sf}-count`);
        if (countEl) countEl.textContent = count;
      });
    } catch (error) {
      console.error('Error loading subfamily counts:', error);
    }
  }

  formatSubfamily(subfamily) { const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' }; return names[subfamily] || subfamily; }
  escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
  formatRole(role) { const roles = { member: 'Member', parent: 'Parent', child: 'Child', sibling: 'Sibling', spouse: 'Spouse', subfamily_leader: 'Subfamily Leader', committee_member: 'Committee Member', itetero_admin: 'ITETERO Admin', super_admin: 'Super Admin' }; return roles[role] || role; }
  getGreeting() { const hour = new Date().getHours(); if (hour < 12) return 'Good Morning'; if (hour < 17) return 'Good Afternoon'; return 'Good Evening'; }

  onPageLoad() {
    document.querySelectorAll('[data-page]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const page = e.currentTarget.dataset.page;
        const chat = e.currentTarget.dataset.chat;
        const id = e.currentTarget.dataset.id;
        const action = e.currentTarget.dataset.action;
        if (chat) window.App?.managers.navigation?.navigate(page, { chat });
        else if (id) window.App?.managers.navigation?.navigate(page, { id });
        else if (action) window.App?.managers.navigation?.navigate(page, { action });
        else window.App?.managers.navigation?.navigate(page);
      });
    });
  }
}
