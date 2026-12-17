/* ==========================================================================
   Admin Dashboard - Admin/ITETERO Admin view with management capabilities
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getCountFromServer,
  doc,
  getDoc,
  updateDoc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { fetchVisibleAnnouncements } from '../utils/announcements-query.js?v=46';
import { renderSlogansSection } from './slogans.js?v=46';
import { usernamePromptHtml } from '../utils/username.js?v=46';

export class AdminDashboard {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.unsubscribes = [];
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

  async getContent() {
    const userData = window.App?.userData;
    if (!userData) return this.getLoadingState();

    setTimeout(() => this.loadDynamicContent(userData), 0);

    return `
      <div class="dashboard admin-dashboard">
        <section class="dashboard-hero" aria-labelledby="welcome-title">
          <div class="hero-content">
            <div class="hero-greeting">
              <span class="greeting-time" id="greeting-time">${this.getGreeting()}</span>
              <h1 id="welcome-title" class="hero-title">${userData.fullName}</h1>
              <p class="hero-subtitle" data-i18n="admin_dashboard_welcome">Admin Dashboard</p>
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
                <span class="badge badge-admin">${this.formatRole(userData.role)}</span>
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

        <section class="dashboard-stats" aria-labelledby="stats-title">
          <h2 id="stats-title" class="sr-only" data-i18n="quick_statistics">Quick Statistics</h2>
          <div class="grid grid-auto-lg stats-grid" role="list">
            <article class="stat-card card card-interactive" role="listitem" data-page="admin" data-tab="members">
              <div class="card-stat">
                <div class="card-stat-icon" style="background: var(--accent-gold-bg); color: var(--accent-gold);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg></div>
                <div><span class="card-stat-value" id="pending-approvals">—</span><span class="card-stat-label" data-i18n="pending_approvals">Pending Approvals</span></div>
                <span class="card-stat-trend positive" id="approvals-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="awaiting_review">Awaiting</span></span>
              </div>
            </article>

            <article class="stat-card card card-interactive" role="listitem" data-page="admin" data-tab="members">
              <div class="card-stat"><div class="card-stat-icon" style="background: var(--ingenzi-bg); color: var(--ingenzi-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle></svg></div><div><span class="card-stat-value" id="total-members">—</span><span class="card-stat-label" data-i18n="total_members">Total Members</span></div><span class="card-stat-trend" id="members-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="active">Active</span></span></div>
            </article>

            <article class="stat-card card card-interactive" role="listitem" data-page="announcements">
              <div class="card-stat"><div class="card-stat-icon" style="background: var(--intwari-bg); color: var(--intwari-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg></div><div><span class="card-stat-value" id="announcements-count">—</span><span class="card-stat-label" data-i18n="announcements">Announcements</span></div><span class="card-stat-trend" id="announcements-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="published">Published</span></span></div>
            </article>

            <article class="stat-card card card-interactive" role="listitem" data-page="events">
              <div class="card-stat"><div class="card-stat-icon" style="background: var(--isange-bg); color: var(--isange-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg></div><div><span class="card-stat-value" id="upcoming-events-count">—</span><span class="card-stat-label" data-i18n="events">Events</span></div><span class="card-stat-trend" id="events-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="upcoming">Upcoming</span></span></div>
            </article>

            <article class="stat-card card card-interactive" role="listitem" data-page="admin" data-tab="invitations">
              <div class="card-stat"><div class="card-stat-icon" style="background: var(--bg-tertiary); color: var(--text-tertiary);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg></div><div><span class="card-stat-value" id="active-invites">—</span><span class="card-stat-label" data-i18n="invitation_codes">Invitation Codes</span></div><span class="card-stat-trend" id="invites-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="active">Active</span></span></div>
            </article>

            <article class="stat-card card card-interactive" role="listitem" data-page="admin" data-tab="reports">
              <div class="card-stat"><div class="card-stat-icon" style="background: linear-gradient(135deg, var(--intwari) 0%, var(--intwari-light) 100%); color: var(--color-white);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg></div><div><span class="card-stat-value" id="reports-count">—</span><span class="card-stat-label" data-i18n="reports">Reports</span></div><span class="card-stat-trend" id="reports-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="pending">Pending</span></span></div>
            </article>
          </div>
        </section>

        <div class="dashboard-grid">
          <div class="dashboard-main">
            <section class="dashboard-section card card-elevated" aria-labelledby="pending-title">
              <div class="card-header">
                <div class="section-header-flex"><div><h3 id="pending-title" class="section-title" data-i18n="pending_registrations">Pending Registrations</h3><p class="section-subtitle" data-i18n="review_approve">Review and approve new family members</p></div><a href="#" class="btn btn-ghost btn-sm" data-page="admin" data-tab="members" data-i18n="view_all">View All</a></div>
              </div>
              <div class="card-body p-0">
                <div class="pending-list" id="pending-registrations">
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                </div>
              </div>
            </section>

            <section class="dashboard-section card card-elevated" aria-labelledby="recent-admin-title">
              <div class="card-header">
                <div class="section-header-flex"><div><h3 id="recent-admin-title" class="section-title" data-i18n="recent_activity">Recent Admin Activity</h3><p class="section-subtitle" data-i18n="latest_changes">Latest changes and updates</p></div><a href="#" class="btn btn-ghost btn-sm" data-page="admin" data-tab="activity" data-i18n="view_all">View All</a></div>
              </div>
              <div class="card-body p-0">
                <div class="activity-feed" id="admin-activity-feed">
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                </div>
              </div>
            </section>

            <section class="dashboard-section card card-elevated" aria-labelledby="quick-admin-title">
              <div class="card-header"><h3 id="quick-admin-title" class="section-title" data-i18n="quick_admin_actions">Quick Admin Actions</h3></div>
              <div class="card-body p-0">
                <div class="admin-quick-actions">
                  <button class="action-btn card card-interactive admin-action" data-page="admin" data-tab="members" data-action="approve"><div class="action-icon" style="background: var(--isange-bg); color: var(--isange-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg></div><div class="action-content"><span class="action-label" data-i18n="approve_members">Approve Members</span><span class="action-hint" data-i18n="review_pending">Review pending registrations</span></div><svg class="action-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="9 18 15 12 9 6"></polyline></svg></button>
                  <button class="action-btn card card-interactive admin-action" data-page="announcements" data-action="create"><div class="action-icon" style="background: var(--intwari-bg); color: var(--intwari-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg></div><div class="action-content"><span class="action-label" data-i18n="create_announcement">Create Announcement</span><span class="action-hint" data-i18n="broadcast_message">Broadcast to family</span></div><svg class="action-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="9 18 15 12 9 6"></polyline></svg></button>
                  <button class="action-btn card card-interactive admin-action" data-page="events" data-action="create"><div class="action-icon" style="background: var(--ingenzi-bg); color: var(--ingenzi-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="12" y1="4" x2="12" y2="22"></line><line x1="4" y1="12" x2="20" y2="12"></line></svg></div><div class="action-content"><span class="action-label" data-i18n="create_event">Create Event</span><span class="action-hint" data-i18n="schedule_gathering">Schedule family gathering</span></div><svg class="action-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="9 18 15 12 9 6"></polyline></svg></button>
                  <button class="action-btn card card-interactive admin-action" data-page="admin" data-tab="invitations"><div class="action-icon" style="background: var(--accent-gold-bg); color: var(--accent-gold);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg></div><div class="action-content"><span class="action-label" data-i18n="manage_invites">Manage Invitations</span><span class="action-hint" data-i18n="create_codes">Create invitation codes</span></div><svg class="action-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="9 18 15 12 9 6"></polyline></svg></button>
                </div>
              </div>
            </section>
          </div>

          <aside class="dashboard-sidebar">
            <section class="dashboard-section card card-elevated" aria-labelledby="subfamily-stats-title">
              <div class="card-header"><h3 id="subfamily-stats-title" class="section-title" data-i18n="subfamily_statistics">Subfamily Statistics</h3></div>
              <div class="card-body p-0"><div class="subfamily-stats-grid" id="subfamily-stats">${this.renderSubfamilyStats()}</div></div>
            </section>

            <section class="dashboard-section card card-elevated" aria-labelledby="committee-requests-title">
              <div class="card-header"><div class="section-header-flex"><h3 id="committee-requests-title" class="section-title" data-i18n="committee_requests">Committee Requests</h3><a href="#" class="btn btn-ghost btn-sm" data-page="admin" data-tab="committees" data-i18n="view_all">View All</a></div></div>
              <div class="card-body p-0"><div class="committee-requests-list" id="committee-requests"><div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div><div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div></div></div>
            </section>

            <section class="dashboard-section card card-elevated" aria-labelledby="system-health-title">
              <div class="card-header"><h3 id="system-health-title" class="section-title" data-i18n="system_health">System Health</h3></div>
              <div class="card-body p-0"><div class="system-health" id="system-health"><div class="health-item"><span class="health-label" data-i18n="database">Database</span><span class="health-status healthy"><span class="health-dot"></span><span data-i18n="healthy">Healthy</span></span></div><div class="health-item"><span class="health-label" data-i18n="storage">Storage</span><span class="health-status healthy"><span class="health-dot"></span><span data-i18n="healthy">Healthy</span></span></div><div class="health-item"><span class="health-label" data-i18n="authentication">Authentication</span><span class="health-status healthy"><span class="health-dot"></span><span data-i18n="healthy">Healthy</span></span></div><div class="health-item"><span class="health-label" data-i18n="notifications">Notifications</span><span class="health-status healthy"><span class="health-dot"></span><span data-i18n="healthy">Healthy</span></span></div></div></div>
            </section>
          </aside>
        </div>
      </div>
    `;
  }

  getLoadingState() {
    return `<div class="dashboard"><section class="dashboard-hero"><div class="hero-content"><div class="skeleton skeleton-title" style="width: 300px;"></div><div class="skeleton skeleton-text" style="width: 400px; margin-top: var(--space-3);"></div></div></section><section class="dashboard-stats"><div class="grid grid-auto-lg stats-grid">${Array(6).fill('<div class="stat-card card"><div class="skeleton-card"><div class="skeleton" style="width: 48px; height: 48px; border-radius: var(--radius-lg);"></div><div class="skeleton skeleton-title" style="margin-top: var(--space-3); width: 80px;"></div><div class="skeleton skeleton-text" style="width: 120px;"></div></div></div>').join('')}</div></section><div class="dashboard-grid"><div class="dashboard-main">${Array(3).fill('<section class="dashboard-section card card-elevated"><div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></section>').join('')}</div><aside class="dashboard-sidebar">${Array(4).fill('<section class="dashboard-section card card-elevated"><div class="skeleton-card"><div class="skeleton skeleton-text"></div></section>').join('')}</aside></div></div>`;
  }

  renderSubfamilyStats() {
    const subfamilies = [
      { id: 'intwari', name: 'INTWARI', icon: '⚔️', color: 'intwari', total: 0, pending: 0, leaders: 0 },
      { id: 'ingenzi', name: 'INGENZI', icon: '💎', color: 'ingenzi', total: 0, pending: 0, leaders: 0 },
      { id: 'isange', name: 'ISANGE', icon: '🕊️', color: 'isange', total: 0, pending: 0, leaders: 0 }
    ];
    return subfamilies.map(sf => `<article class="subfamily-stat-card" style="--subfamily-color: var(--${sf.color})"><div class="subfamily-stat-header"><div class="subfamily-stat-icon" style="background: var(--${sf.color}-bg); color: var(--${sf.color}-light);">${sf.icon}</div><h4>${sf.name}</h4></div><div class="subfamily-stat-metrics"><div class="metric"><span class="metric-value" id="sf-${sf.id}-total">${sf.total}</span><span class="metric-label" data-i18n="members">Members</span></div><div class="metric"><span class="metric-value" id="sf-${sf.id}-pending">${sf.pending}</span><span class="metric-label" data-i18n="pending">Pending</span></div><div class="metric"><span class="metric-value" id="sf-${sf.id}-leaders">${sf.leaders}</span><span class="metric-label" data-i18n="leaders">Leaders</span></div></div></article>`).join('');
  }

  async loadDynamicContent(userData) {
    await Promise.all([
      this.loadPendingRegistrations(userData),
      this.loadAdminActivity(userData),
      this.loadSubfamilyDetailedStats(userData),
      this.loadCommitteeRequests(userData),
      this.loadAdminStats(userData)
    ]);
  }

  async loadPendingRegistrations(userData) {
    const container = document.getElementById('pending-registrations');
    if (!container) return;
    try {
      // Sorted client-side so no composite index is required.
      const snapshot = await getDocs(query(collection(this.db, 'users'), where('status', '==', 'pending'), limit(15)));
      const docs = snapshot.docs
        .sort((a, b) => (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0))
        .slice(0, 5);
      if (!docs.length) {
        container.innerHTML = `<div class="empty-state" style="padding: var(--space-8);"><div class="empty-state-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="32" height="32"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg></div><h4 class="empty-state-title" data-i18n="no_pending">No pending registrations</h4><p class="empty-state-description" data-i18n="all_caught_up">All caught up!</p></div>`;
        return;
      }
      container.innerHTML = docs.map(doc => {
        const data = doc.data();
        return `<article class="pending-item card card-interactive" data-user-id="${doc.id}"><div class="pending-avatar"><img src="${data.profilePicture || '/images/default-avatar.svg'}" alt="${data.fullName}" class="avatar avatar-md" loading="lazy" decoding="async"></div><div class="pending-info"><h4 class="pending-name">${data.fullName}</h4><p class="pending-details">${data.email} • ${this.formatSubfamily(data.subfamily)} • ${this.formatRole(data.roleInFamily)}</p><p class="pending-meta">Requested: ${this.formatRelativeTime(data.createdAt)} ${data.committeeRoleRequested ? `• Requested: ${this.formatRole(data.committeeRoleRequested)}` : ''}</p></div><div class="pending-actions"><button class="btn btn-accent btn-sm approve-btn" data-user-id="${doc.id}" data-i18n="approve">Approve</button><button class="btn btn-outline btn-sm reject-btn" data-user-id="${doc.id}" data-i18n="reject">Reject</button></div></article>`;
      }).join('');
    } catch (error) { console.error('Error loading pending:', error); container.innerHTML = `<div class="empty-state" style="padding: var(--space-8);"><h4>Failed to load</h4></div>`; }
  }

  async loadAdminActivity(userData) {
    const container = document.getElementById('admin-activity-feed');
    if (!container) return;
    try {
      const q = query(collection(this.db, 'admin_activity'), orderBy('createdAt', 'desc'), limit(10));
      const snapshot = await getDocs(q);
      if (snapshot.empty) { container.innerHTML = `<div class="empty-state" style="padding: var(--space-8);"><h4 data-i18n="no_activity">No recent admin activity</h4></div>`; return; }
      container.innerHTML = snapshot.docs.map(doc => { const data = doc.data(); return `<article class="activity-item card" data-page="admin" data-tab="activity" data-id="${doc.id}"><div class="activity-icon" style="background: var(--${data.type}-bg); color: var(--${data.type}-light);">${data.icon}</div><div class="activity-content"><div class="activity-header"><h4 class="activity-title">${data.title}</h4><time class="activity-time">${this.formatRelativeTime(data.createdAt)}</time></div><p class="activity-message">${data.message}</p></div></article>`; }).join('');
    } catch (error) { console.error('Error loading admin activity:', error); }
  }

  async loadSubfamilyDetailedStats(userData) {
    try {
      const subfamilies = ['intwari', 'ingenzi', 'isange'];
      const results = await Promise.all(subfamilies.map(async sf => {
        const [total, pending, leaders] = await Promise.all([
          this.countQuery(query(collection(this.db, 'users'), where('subfamily', '==', sf), where('status', '==', 'approved'))),
          this.countQuery(query(collection(this.db, 'users'), where('subfamily', '==', sf), where('status', '==', 'pending'))),
          this.countQuery(query(collection(this.db, 'users'), where('subfamily', '==', sf), where('role', '==', 'subfamily_leader')))
        ]);
        const totalEl = document.getElementById(`sf-${sf}-total`);
        const pendingEl = document.getElementById(`sf-${sf}-pending`);
        const leaderEl = document.getElementById(`sf-${sf}-leaders`);
        if (totalEl) totalEl.textContent = total;
        if (pendingEl) pendingEl.textContent = pending;
        if (leaderEl) leaderEl.textContent = leaders;
        return sf;
      }));
      return results;
    } catch (error) { console.error('Error loading subfamily stats:', error); }
  }

  async loadCommitteeRequests(userData) {
    const container = document.getElementById('committee-requests');
    if (!container) return;
    try {
      const q = query(collection(this.db, 'users'), where('committeeRoleRequested', '!=', null), where('committeeRoleRequested', '!=', ''), orderBy('committeeRoleRequested'), orderBy('createdAt', 'desc'), limit(5));
      const snapshot = await getDocs(q);
      if (snapshot.empty) { container.innerHTML = `<div class="empty-state" style="padding: var(--space-8);"><h4 data-i18n="no_requests">No committee requests</h4></div>`; return; }
      container.innerHTML = snapshot.docs.map(doc => { const data = doc.data(); return `<article class="committee-request-item card"><div class="committee-request-info"><h4 class="committee-request-name">${data.fullName}</h4><p class="committee-request-role">${this.formatRole(data.committeeRoleRequested)}</p><p class="committee-request-reason">${this.truncate(data.committeeReason || '', 100)}</p></div><div class="committee-request-actions"><button class="btn btn-accent btn-sm assign-btn" data-user-id="${doc.id}" data-i18n="assign">Assign</button><button class="btn btn-outline btn-sm decline-btn" data-user-id="${doc.id}" data-i18n="decline">Decline</button></div></article>`; }).join('');
    } catch (error) { console.error('Error loading committee requests:', error); }
  }

  async loadAdminStats(userData) {
    try {
      const [pendingCount, membersCount, announcements, eventsCount, invitesCount, reportsCount] = await Promise.all([
        this.countQuery(query(collection(this.db, 'users'), where('status', '==', 'pending'))),
        this.countQuery(query(collection(this.db, 'users'), where('status', '==', 'approved'))),
        fetchVisibleAnnouncements(this.db, userData, 50),
        this.countQuery(query(collection(this.db, 'events'), where('status', '==', 'upcoming'))),
        this.countQuery(query(collection(this.db, 'invitation_codes'), where('active', '==', true))),
        this.countQuery(query(collection(this.db, 'reports'), where('status', '==', 'pending')))
      ]);

      const pendingEl = document.getElementById('pending-approvals');
      const membersEl = document.getElementById('total-members');
      const announcementsEl = document.getElementById('announcements-count');
      const eventsEl = document.getElementById('upcoming-events-count');
      const invitesEl = document.getElementById('active-invites');
      const reportsEl = document.getElementById('reports-count');

      if (pendingEl) pendingEl.textContent = pendingCount;
      if (membersEl) membersEl.textContent = membersCount;
      if (announcementsEl) announcementsEl.textContent = announcements.length;
      if (eventsEl) eventsEl.textContent = eventsCount;
      if (invitesEl) invitesEl.textContent = invitesCount;
      if (reportsEl) reportsEl.textContent = reportsCount;
    } catch (error) { console.error('Error loading admin stats:', error); }
  }

  formatSubfamily(subfamily) { const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' }; return names[subfamily] || subfamily; }
  formatRole(role) { const roles = { member: 'Member', parent: 'Parent', child: 'Child', sibling: 'Sibling', spouse: 'Spouse', subfamily_leader: 'Subfamily Leader', committee_member: 'Committee Member', itetero_admin: 'ITETERO Admin', super_admin: 'Super Admin' }; return roles[role] || role; }
  getGreeting() { const hour = new Date().getHours(); if (hour < 12) return 'Good Morning'; if (hour < 17) return 'Good Afternoon'; return 'Good Evening'; }
  formatRelativeTime(timestamp) { if (!timestamp) return ''; const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp); const now = new Date(); const diff = now - date; const minutes = Math.floor(diff / 60000); const hours = Math.floor(diff / 3600000); const days = Math.floor(diff / 86400000); if (minutes < 1) return 'Just now'; if (minutes < 60) return `${minutes}m ago`; if (hours < 24) return `${hours}h ago`; if (days < 7) return `${days}d ago`; return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  truncate(text, length) { if (!text) return ''; return text.length > length ? text.substring(0, length) + '...' : text; }

  onPageLoad() {
    document.querySelectorAll('[data-page]').forEach(el => { el.addEventListener('click', (e) => { e.preventDefault(); const page = e.currentTarget.dataset.page; const tab = e.currentTarget.dataset.tab; const action = e.currentTarget.dataset.action; const id = e.currentTarget.dataset.id; if (tab) window.App?.managers.navigation?.navigate(page, { tab }); else if (action) window.App?.managers.navigation?.navigate(page, { action }); else if (id) window.App?.managers.navigation?.navigate(page, { id }); else window.App?.managers.navigation?.navigate(page); }); });

    document.querySelectorAll('.approve-btn').forEach(btn => { btn.addEventListener('click', async (e) => { e.preventDefault(); const userId = e.currentTarget.dataset.userId; await this.approveUser(userId); }); });
    document.querySelectorAll('.reject-btn').forEach(btn => { btn.addEventListener('click', async (e) => { e.preventDefault(); const userId = e.currentTarget.dataset.userId; await this.rejectUser(userId); }); });
    document.querySelectorAll('.assign-btn').forEach(btn => { btn.addEventListener('click', async (e) => { e.preventDefault(); const userId = e.currentTarget.dataset.userId; await this.assignCommitteeRole(userId); }); });
    document.querySelectorAll('.decline-btn').forEach(btn => { btn.addEventListener('click', async (e) => { e.preventDefault(); const userId = e.currentTarget.dataset.userId; await this.declineCommitteeRequest(userId); }); });
  }

  async approveUser(userId) {
    try { await updateDoc(doc(this.db, 'users', userId), { status: 'approved', role: 'member', approvedAt: serverTimestamp(), updatedAt: serverTimestamp() }); window.App?.managers.toast?.success('User approved'); this.loadPendingRegistrations(window.App?.userData); this.loadAdminStats(window.App?.userData); } catch (error) { console.error('Error approving:', error); window.App?.managers.toast?.error('Failed to approve'); }
  }

  async rejectUser(userId) {
    try { await updateDoc(doc(this.db, 'users', userId), { status: 'rejected', updatedAt: serverTimestamp() }); window.App?.managers.toast?.success('User rejected'); this.loadPendingRegistrations(window.App?.userData); this.loadAdminStats(window.App?.userData); } catch (error) { console.error('Error rejecting:', error); window.App?.managers.toast?.error('Failed to reject'); }
  }

  async assignCommitteeRole(userId) {
    try { const userDoc = await getDoc(doc(this.db, 'users', userId)); if (userDoc.exists()) { const data = userDoc.data(); const newRole = data.committeeRoleRequested; await updateDoc(doc(this.db, 'users', userId), { role: newRole, committeeMember: true, committeeRoleRequested: null, committeeReason: null, updatedAt: serverTimestamp() }); window.App?.managers.toast?.success('Committee role assigned'); this.loadCommitteeRequests(window.App?.userData); } } catch (error) { console.error('Error assigning:', error); window.App?.managers.toast?.error('Failed to assign'); }
  }

  async declineCommitteeRequest(userId) {
    try { await updateDoc(doc(this.db, 'users', userId), { committeeRoleRequested: null, committeeReason: null, updatedAt: serverTimestamp() }); window.App?.managers.toast?.success('Committee request declined'); this.loadCommitteeRequests(window.App?.userData); } catch (error) { console.error('Error declining:', error); window.App?.managers.toast?.error('Failed to decline'); }
  }

  cleanup() { this.unsubscribes.forEach(unsub => unsub()); this.unsubscribes = []; }
}