/* ==========================================================================
   Super Admin Dashboard - Full system administration with all capabilities
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getCountFromServer,
  onSnapshot,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
  Timestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { renderSlogansSection } from './slogans.js?v=46';
import { usernamePromptHtml } from '../utils/username.js?v=46';

export class SuperAdminDashboard {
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
      <div class="dashboard super-admin-dashboard">
        <section class="dashboard-hero" aria-labelledby="welcome-title">
          <div class="hero-content">
            <div class="hero-greeting">
              <span class="greeting-time" id="greeting-time">${this.getGreeting()}</span>
              <h1 id="welcome-title" class="hero-title">${userData.fullName}</h1>
              <p class="hero-subtitle" data-i18n="super_admin_dashboard">Super Admin Dashboard</p>
            </div>
            <div class="hero-profile">
              <div class="profile-avatar-wrapper">
                <img id="dashboard-avatar" src="${userData.profilePicture || '/images/default-avatar.svg'}" alt="${userData.fullName}" class="avatar avatar-xxl">
                <span class="avatar-status online" aria-label="Online"></span>
              </div>
              <div class="profile-badges">
                <span class="badge badge-subfamily ${userData.subfamily}" style="--badge-color: var(--${userData.subfamily})"><span class="badge-dot"></span>${this.formatSubfamily(userData.subfamily)}</span>
                <span class="badge badge-super-admin">${this.formatRole(userData.role)}</span>
              </div>
            </div>
          </div>
          <div class="hero-decoration"><div class="decoration-ring"></div><div class="decoration-ring"></div><div class="decoration-ring"></div></div>
        </section>

        ${renderSlogansSection(userData)}

        ${usernamePromptHtml(userData)}

        <section class="dashboard-stats" aria-labelledby="stats-title">
          <h2 id="stats-title" class="sr-only" data-i18n="system_overview">System Overview</h2>
          <div class="grid grid-auto-lg stats-grid" role="list">
            <article class="stat-card card card-interactive" role="listitem" data-page="admin" data-tab="users">
              <div class="card-stat"><div class="card-stat-icon" style="background: var(--accent-gold-bg); color: var(--accent-gold);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle></svg></div><div><span class="card-stat-value" id="total-users">—</span><span class="card-stat-label" data-i18n="total_users">Total Users</span></div><span class="card-stat-trend" id="users-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="active">Active</span></span></div>
            </article>
            <article class="stat-card card card-interactive" role="listitem" data-page="admin" data-tab="admins">
              <div class="card-stat"><div class="card-stat-icon" style="background: var(--intwari-bg); color: var(--intwari-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09a1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09a1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg></div><div><span class="card-stat-value" id="admin-count">—</span><span class="card-stat-label" data-i18n="admins">Admins</span></div><span class="card-stat-trend" id="admins-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="active">Active</span></span></div>
            </article>
            <article class="stat-card card card-interactive" role="listitem" data-page="admin" data-tab="invitations">
              <div class="card-stat"><div class="card-stat-icon" style="background: var(--ingenzi-bg); color: var(--ingenzi-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg></div><div><span class="card-stat-value" id="total-invites">—</span><span class="card-stat-label" data-i18n="invitation_codes">Invitation Codes</span></div><span class="card-stat-trend" id="invites-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="total">Total</span></span></div>
            </article>
            <article class="stat-card card card-interactive" role="listitem" data-page="admin" data-tab="system">
              <div class="card-stat"><div class="card-stat-icon" style="background: var(--isange-bg); color: var(--isange-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg></div><div><span class="card-stat-value" id="storage-used">—</span><span class="card-stat-label" data-i18n="storage_used">Storage Used</span></div><span class="card-stat-trend" id="storage-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="of_limit">of Limit</span></span></div>
            </article>
            <article class="stat-card card card-interactive" role="listitem" data-page="admin" data-tab="audit">
              <div class="card-stat"><div class="card-stat-icon" style="background: var(--bg-tertiary); color: var(--text-tertiary);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg></div><div><span class="card-stat-value" id="audit-logs-count">—</span><span class="card-stat-label" data-i18n="audit_logs">Audit Logs</span></div><span class="card-stat-trend" id="audit-trend"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="23 6 13.5 15.5 8.5 10.5"></polyline></svg><span data-i18n="today">Today</span></span></div>
            </article>
            <article class="stat-card card card-interactive" role="listitem" data-page="admin" data-tab="settings">
              <div class="card-stat"><div class="card-stat-icon" style="background: linear-gradient(135deg, var(--accent-gold) 0%, var(--accent-gold-dark) 100%); color: var(--color-black);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09a1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09a1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg></div><div><span class="card-stat-value" id="system-settings-count">—</span><span class="card-stat-label" data-i18n="system_settings">System Settings</span></div></div>
            </article>
          </div>
        </section>

        <div class="dashboard-grid">
          <div class="dashboard-main">
            <section class="dashboard-section card card-elevated" aria-labelledby="user-management-title">
              <div class="card-header"><div class="section-header-flex"><div><h3 id="user-management-title" class="section-title" data-i18n="user_management">User Management</h3><p class="section-subtitle" data-i18n="manage_all_users">Manage all family members and roles</p></div><a href="#" class="btn btn-ghost btn-sm" data-page="admin" data-tab="users" data-i18n="view_all">View All</a></div></div>
              <div class="card-body p-0">
                <div class="user-management-preview" id="user-management-preview">
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                </div>
              </div>
            </section>

            <section class="dashboard-section card card-elevated" aria-labelledby="audit-title">
              <div class="card-header"><div class="section-header-flex"><div><h3 id="audit-title" class="section-title" data-i18n="audit_logs">Recent Audit Logs</h3><p class="section-subtitle" data-i18n="system_changes">Track all system changes</p></div><a href="#" class="btn btn-ghost btn-sm" data-page="admin" data-tab="audit" data-i18n="view_all">View All</a></div></div>
              <div class="card-body p-0">
                <div class="audit-logs-preview" id="audit-logs-preview">
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                  <div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>
                </div>
              </div>
            </section>

            <section class="dashboard-section card card-elevated" aria-labelledby="system-alerts-title">
              <div class="card-header"><h3 id="system-alerts-title" class="section-title" data-i18n="system_alerts">System Alerts</h3></div>
              <div class="card-body p-0">
                <div class="system-alerts" id="system-alerts">
                  <article class="alert-item warning"><div class="alert-icon" style="background: var(--warning-bg); color: var(--warning);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg></div><div class="alert-content"><h4 class="alert-title" data-i18n="storage_warning">Storage Usage High</h4><p class="alert-message" data-i18n="storage_warning_desc">Storage is at 85% capacity. Consider cleanup.</p></div><span class="alert-time">2h ago</span></article>
                  <article class="alert-item info"><div class="alert-icon" style="background: var(--info-bg); color: var(--info);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg></div><div class="alert-content"><h4 class="alert-title" data-i18n="new_version">New Version Available</h4><p class="alert-message" data-i18n="update_available">Version 2.1.0 is ready for deployment.</p></div><span class="alert-time">1d ago</span></article>
                  <article class="alert-item success"><div class="alert-icon" style="background: var(--success-bg); color: var(--success);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="20 6 9 17 4 12"></polyline></svg></div><div class="alert-content"><h4 class="alert-title" data-i18n="backup_complete">Backup Completed</h4><p class="alert-message" data-i18n="backup_success">Daily backup completed successfully.</p></div><span class="alert-time">3d ago</span></article>
                </div>
              </div>
            </section>
          </div>

          <aside class="dashboard-sidebar">
            <section class="dashboard-section card card-elevated" aria-labelledby="role-distribution-title">
              <div class="card-header"><h3 id="role-distribution-title" class="section-title" data-i18n="role_distribution">Role Distribution</h3></div>
              <div class="card-body p-0"><div class="role-distribution" id="role-distribution">${this.renderRoleDistribution()}</div></div>
            </section>

            <section class="dashboard-section card card-elevated" aria-labelledby="quick-super-admin-title">
              <div class="card-header"><h3 id="quick-super-admin-title" class="section-title" data-i18n="super_admin_actions">Super Admin Actions</h3></div>
              <div class="card-body p-0">
                <div class="super-admin-quick-actions">
                  <button class="action-btn card card-interactive super-admin-action danger" data-page="admin" data-tab="users" data-action="bulk"><div class="action-icon" style="background: var(--danger-bg); color: var(--danger);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></div><div class="action-content"><span class="action-label" data-i18n="bulk_operations">Bulk Operations</span><span class="action-hint" data-i18n="mass_actions">Mass approve/reject users</span></div><svg class="action-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="9 18 15 12 9 6"></polyline></svg></button>
                  <button class="action-btn card card-interactive super-admin-action" data-page="admin" data-tab="admins"><div class="action-icon" style="background: var(--intwari-bg); color: var(--intwari-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg></div><div class="action-content"><span class="action-label" data-i18n="manage_admins">Manage Admins</span><span class="action-hint" data-i18n="assign_revoke">Assign/revoke admin roles</span></div><svg class="action-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="9 18 15 12 9 6"></polyline></svg></button>
                  <button class="action-btn card card-interactive super-admin-action" data-page="admin" data-tab="settings"><div class="action-icon" style="background: var(--accent-gold-bg); color: var(--accent-gold);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09a1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09a1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg></div><div class="action-content"><span class="action-label" data-i18n="system_settings">System Settings</span><span class="action-hint" data-i18n="configure_system">Configure platform settings</span></div><svg class="action-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="9 18 15 12 9 6"></polyline></svg></button>
                  <button class="action-btn card card-interactive super-admin-action" data-page="admin" data-tab="backup"><div class="action-icon" style="background: var(--isange-bg); color: var(--isange-light);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg></div><div class="action-content"><span class="action-label" data-i18n="backup_restore">Backup & Restore</span><span class="action-hint" data-i18n="data_backup">Manage data backups</span></div><svg class="action-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="9 18 15 12 9 6"></polyline></svg></button>
                </div>
              </div>
            </section>

            <section class="dashboard-section card card-elevated" aria-labelledby="system-health-title">
              <div class="card-header"><h3 id="system-health-title" class="section-title" data-i18n="system_health">System Health</h3></div>
              <div class="card-body p-0"><div class="system-health" id="system-health"><div class="health-item"><span class="health-label" data-i18n="database">Database</span><span class="health-status healthy"><span class="health-dot"></span><span data-i18n="healthy">Healthy</span></span></div><div class="health-item"><span class="health-label" data-i18n="storage">Storage</span><span class="health-status warning"><span class="health-dot"></span><span data-i18n="warning">85% Full</span></span></div><div class="health-item"><span class="health-label" data-i18n="authentication">Authentication</span><span class="health-status healthy"><span class="health-dot"></span><span data-i18n="healthy">Healthy</span></span></div><div class="health-item"><span class="health-label" data-i18n="notifications">Notifications</span><span class="health-status healthy"><span class="health-dot"></span><span data-i18n="healthy">Healthy</span></span></div><div class="health-item"><span class="health-label" data-i18n="functions">Cloud Functions</span><span class="health-status healthy"><span class="health-dot"></span><span data-i18n="healthy">Healthy</span></span></div><div class="health-item"><span class="health-label" data-i18n="hosting">Hosting</span><span class="health-status healthy"><span class="health-dot"></span><span data-i18n="healthy">Healthy</span></span></div></div></div>
            </section>
          </aside>
        </div>
      </div>
    `;
  }

  getLoadingState() { return `<div class="dashboard"><section class="dashboard-hero"><div class="hero-content"><div class="skeleton skeleton-title" style="width: 300px;"></div><div class="skeleton skeleton-text" style="width: 400px; margin-top: var(--space-3);"></div></div></section><section class="dashboard-stats"><div class="grid grid-auto-lg stats-grid">${Array(6).fill('<div class="stat-card card"><div class="skeleton-card"><div class="skeleton" style="width: 48px; height: 48px; border-radius: var(--radius-lg);"></div><div class="skeleton skeleton-title" style="margin-top: var(--space-3); width: 80px;"></div><div class="skeleton skeleton-text" style="width: 120px;"></div></div></div>').join('')}</div></section><div class="dashboard-grid"><div class="dashboard-main">${Array(3).fill('<section class="dashboard-section card card-elevated"><div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></section>').join('')}</div><aside class="dashboard-sidebar">${Array(4).fill('<section class="dashboard-section card card-elevated"><div class="skeleton-card"><div class="skeleton skeleton-text"></div></section>').join('')}</aside></div></div>`; }

  renderRoleDistribution() {
    const roles = [
      { role: 'super_admin', label: 'Super Admin', color: 'accent-gold', count: 0 },
      { role: 'itetero_admin', label: 'ITETERO Admin', color: 'intwari', count: 0 },
      { role: 'subfamily_leader', label: 'Subfamily Leaders', color: 'ingenzi', count: 0 },
      { role: 'committee_member', label: 'Committee Members', color: 'isange', count: 0 },
      { role: 'member', label: 'Members', color: 'text-tertiary', count: 0 }
    ];
    return roles.map(r => `<div class="role-dist-item"><div class="role-dist-info"><span class="role-dist-color" style="background: var(--${r.color});"></span><span class="role-dist-label">${r.label}</span></div><span class="role-dist-count" id="role-${r.role}-count">${r.count}</span></div>`).join('');
  }

  async loadDynamicContent(userData) {
    await Promise.all([
      this.loadUserManagementPreview(userData),
      this.loadAuditLogsPreview(userData),
      this.loadRoleDistribution(userData),
      this.loadSuperAdminStats(userData)
    ]);
  }

  async loadUserManagementPreview(userData) {
    const container = document.getElementById('user-management-preview');
    if (!container) return;
    try {
      const q = query(collection(this.db, 'users'), orderBy('createdAt', 'desc'), limit(5));
      const snapshot = await getDocs(q);
      if (snapshot.empty) { container.innerHTML = `<div class="empty-state" style="padding: var(--space-8);"><h4 data-i18n="no_users">No users found</h4></div>`; return; }
      container.innerHTML = snapshot.docs.map(doc => { const data = doc.data(); return `<article class="user-preview-item card"><div class="user-preview-avatar"><img src="${data.profilePicture || '/images/default-avatar.svg'}" alt="${data.fullName}" class="avatar avatar-sm" loading="lazy" decoding="async"></div><div class="user-preview-info"><h4 class="user-preview-name">${data.fullName}</h4><p class="user-preview-meta">${data.email} • ${this.formatSubfamily(data.subfamily)}</p><div class="user-preview-badges"><span class="badge badge-status status-${data.status}">${data.status}</span><span class="badge badge-role">${this.formatRole(data.role)}</span></div></div><div class="user-preview-actions"><button class="btn btn-icon edit-user" data-user-id="${doc.id}" aria-label="Edit user"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button><button class="btn btn-icon danger suspend-user" data-user-id="${doc.id}" aria-label="Suspend user"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg></button></div></article>`; }).join('');
    } catch (error) { console.error('Error loading users:', error); }
  }

  async loadAuditLogsPreview(userData) {
    const container = document.getElementById('audit-logs-preview');
    if (!container) return;
    try {
      const q = query(collection(this.db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(5));
      const snapshot = await getDocs(q);
      if (snapshot.empty) { container.innerHTML = `<div class="empty-state" style="padding: var(--space-8);"><h4 data-i18n="no_logs">No audit logs</h4></div>`; return; }
      container.innerHTML = snapshot.docs.map(doc => { const data = doc.data(); return `<article class="audit-log-item card"><div class="audit-log-icon" style="background: var(--${data.type}-bg); color: var(--${data.type}-light);">${data.icon}</div><div class="audit-log-content"><h4 class="audit-log-title">${data.action}</h4><p class="audit-log-meta">${data.actorName} • ${data.targetName || ''}</p><time class="audit-log-time">${this.formatRelativeTime(data.createdAt)}</time></div></article>`; }).join('');
    } catch (error) { console.error('Error loading audit logs:', error); }
  }

  async loadRoleDistribution(userData) {
    try {
      const roles = ['super_admin', 'itetero_admin', 'subfamily_leader', 'committee_member', 'member'];
      await Promise.all(roles.map(async role => {
        const count = await this.countQuery(query(collection(this.db, 'users'), where('role', '==', role)));
        const el = document.getElementById(`role-${role}-count`);
        if (el) el.textContent = count;
      }));
    } catch (error) { console.error('Error loading role distribution:', error); }
  }

  async loadSuperAdminStats(userData) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const [usersCount, adminsCount, invitesCount, todayLogs] = await Promise.all([
        this.countQuery(collection(this.db, 'users')),
        this.countQuery(query(collection(this.db, 'users'), where('role', 'in', ['itetero_admin', 'super_admin']))),
        this.countQuery(collection(this.db, 'invitation_codes')),
        this.countQuery(query(collection(this.db, 'audit_logs'), where('createdAt', '>=', Timestamp.fromDate(today))))
      ]);

      const usersEl = document.getElementById('total-users');
      const adminsEl = document.getElementById('admin-count');
      const invitesEl = document.getElementById('total-invites');
      const auditEl = document.getElementById('audit-logs-count');

      if (usersEl) usersEl.textContent = usersCount;
      if (adminsEl) adminsEl.textContent = adminsCount;
      if (invitesEl) invitesEl.textContent = invitesCount;
      if (auditEl) auditEl.textContent = todayLogs;
    } catch (error) { console.error('Error loading super admin stats:', error); }
  }

  formatSubfamily(subfamily) { const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' }; return names[subfamily] || subfamily; }
  formatRole(role) { const roles = { member: 'Member', parent: 'Parent', child: 'Child', sibling: 'Sibling', spouse: 'Spouse', subfamily_leader: 'Subfamily Leader', committee_member: 'Committee Member', itetero_admin: 'ITETERO Admin', super_admin: 'Super Admin' }; return roles[role] || role; }
  getGreeting() { const hour = new Date().getHours(); if (hour < 12) return 'Good Morning'; if (hour < 17) return 'Good Afternoon'; return 'Good Evening'; }
  formatRelativeTime(timestamp) { if (!timestamp) return ''; const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp); const now = new Date(); const diff = now - date; const minutes = Math.floor(diff / 60000); const hours = Math.floor(diff / 3600000); const days = Math.floor(diff / 86400000); if (minutes < 1) return 'Just now'; if (minutes < 60) return `${minutes}m ago`; if (hours < 24) return `${hours}h ago`; if (days < 7) return `${days}d ago`; return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  truncate(text, length) { if (!text) return ''; return text.length > length ? text.substring(0, length) + '...' : text; }

  onPageLoad() {
    document.querySelectorAll('[data-page]').forEach(el => { el.addEventListener('click', (e) => { e.preventDefault(); const page = e.currentTarget.dataset.page; const tab = e.currentTarget.dataset.tab; const action = e.currentTarget.dataset.action; const id = e.currentTarget.dataset.id; if (tab) window.App?.managers.navigation?.navigate(page, { tab }); else if (action) window.App?.managers.navigation?.navigate(page, { action }); else if (id) window.App?.managers.navigation?.navigate(page, { id }); else window.App?.managers.navigation?.navigate(page); }); });

    document.querySelectorAll('.edit-user').forEach(btn => { btn.addEventListener('click', async (e) => { e.preventDefault(); const userId = e.currentTarget.dataset.userId; await this.openUserEditor(userId); }); });
    document.querySelectorAll('.suspend-user').forEach(btn => { btn.addEventListener('click', async (e) => { e.preventDefault(); const userId = e.currentTarget.dataset.userId; await this.suspendUser(userId); }); });
  }

  async openUserEditor(userId) {
    const userDoc = await getDoc(doc(this.db, 'users', userId));
    if (!userDoc.exists()) return;
    const data = userDoc.data();
    window.App?.managers.modal?.open({
      title: 'Edit User',
      content: `<form id="edit-user-form"><div class="form-group"><label>Full Name</label><input type="text" name="fullName" value="${data.fullName}" class="form-input" required></div><div class="form-group"><label>Role</label><select name="role" class="form-input"><option value="member" ${data.role === 'member' ? 'selected' : ''}>Member</option><option value="subfamily_leader" ${data.role === 'subfamily_leader' ? 'selected' : ''}>Subfamily Leader</option><option value="committee_member" ${data.role === 'committee_member' ? 'selected' : ''}>Committee Member</option><option value="itetero_admin" ${data.role === 'itetero_admin' ? 'selected' : ''}>ITETERO Admin</option><option value="super_admin" ${data.role === 'super_admin' ? 'selected' : ''}>Super Admin</option></select></div><div class="form-group"><label>Status</label><select name="status" class="form-input"><option value="approved" ${data.status === 'approved' ? 'selected' : ''}>Approved</option><option value="pending" ${data.status === 'pending' ? 'selected' : ''}>Pending</option><option value="suspended" ${data.status === 'suspended' ? 'selected' : ''}>Suspended</option><option value="deactivated" ${data.status === 'deactivated' ? 'selected' : ''}>Deactivated</option></select></div></form>`,
      actions: [{ label: 'Save', primary: true, action: async () => { const form = document.getElementById('edit-user-form'); const formData = new FormData(form); await updateDoc(doc(this.db, 'users', userId), { role: formData.get('role'), status: formData.get('status'), fullName: formData.get('fullName'), updatedAt: serverTimestamp() }); window.App?.managers.toast?.success('User updated'); window.App?.managers.modal?.close(); this.loadUserManagementPreview(window.App?.userData); } }, { label: 'Cancel', action: () => window.App?.managers.modal?.close() }]
    });
  }

  async suspendUser(userId) {
    if (!confirm('Are you sure you want to suspend this user?')) return;
    try { await updateDoc(doc(this.db, 'users', userId), { status: 'suspended', suspended: true, updatedAt: serverTimestamp() }); window.App?.managers.toast?.success('User suspended'); this.loadUserManagementPreview(window.App?.userData); } catch (error) { console.error('Error suspending:', error); window.App?.managers.toast?.error('Failed to suspend'); }
  }

  cleanup() { this.unsubscribes.forEach(unsub => unsub()); this.unsubscribes = []; }
}