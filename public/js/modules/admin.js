/* ==========================================================================
   Admin Manager
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getDocs,
  getCountFromServer,
  onSnapshot,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  doc,
  serverTimestamp,
  Timestamp,
  writeBatch
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { COMMITTEE_PERMISSIONS, emptyPermissions, normalizePermissions } from '../utils/permissions.js?v=46';
import {
  FAMILY_ROLES,
  COMMITTEE_ROLES,
  getFamilyRole,
  familyRoleLabel,
  defaultPermissionsForRole
} from '../utils/roles.js?v=46';
import { buildDirectoryEntry } from '../utils/directory-entry.js?v=46';

export class AdminManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.currentTab = 'members';
    this.membersUnsubscribe = null;
    this.familyCode = '11nov2006';
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData || !['super_admin', 'itetero_admin'].includes(userData.role)) {
      return '<div class="card"><div class="card-body"><p data-i18n="permission_denied">Access denied</p></div></div>';
    }

    return `
      <div class="admin-container">
        <div class="admin-header">
          <div>
            <h2 data-i18n="admin_dashboard">Administration Dashboard</h2>
            <p class="admin-header-hint">Tip: open Profile &rarr; Family Info to switch subfamily and use the app as a member.</p>
          </div>
          <a href="#" class="btn btn-secondary" data-page="dashboard">View as member</a>
        </div>

        <!-- Stats Overview -->
        <section class="admin-stats" aria-labelledby="stats-title">
          <h3 id="stats-title" class="sr-only" data-i18n="statistics">Statistics</h3>
          <div class="stats-grid" id="admin-stats">
            <article class="stat-card">
              <div class="stat-icon" style="background: var(--primary-gradient)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                  <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="stat-total-members">0</span>
                <span class="stat-label" data-i18n="total_members">Total Members</span>
              </div>
            </article>
            <article class="stat-card">
              <div class="stat-icon" style="background: linear-gradient(135deg, #C62828, #EF5350)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="stat-intwari">0</span>
                <span class="stat-label" data-i18n="intwari_members">INTWARI</span>
              </div>
            </article>
            <article class="stat-card">
              <div class="stat-icon" style="background: linear-gradient(135deg, #F57C00, #FFB74D)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="stat-ingenzi">0</span>
                <span class="stat-label" data-i18n="ingenzi_members">INGENZI</span>
              </div>
            </article>
            <article class="stat-card">
              <div class="stat-icon" style="background: linear-gradient(135deg, #1976D2, #64B5F6)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="stat-isange">0</span>
                <span class="stat-label" data-i18n="isange_members">ISANGE</span>
              </div>
            </article>
            <article class="stat-card">
              <div class="stat-icon" style="background: linear-gradient(135deg, #FF9800, #FFB74D)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="8.5" cy="7" r="2.5"></circle>
                  <path d="M20 21v-2a4 4 0 0 0-3-3.87"></path>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="stat-committee">0</span>
                <span class="stat-label" data-i18n="committee_members">Committee</span>
              </div>
            </article>
            <article class="stat-card">
              <div class="stat-icon" style="background: linear-gradient(135deg, #E91E63, #F06292)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                  <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="stat-events">0</span>
                <span class="stat-label" data-i18n="upcoming_events_count">Events</span>
              </div>
            </article>
            <article class="stat-card">
              <div class="stat-icon" style="background: linear-gradient(135deg, #9C27B0, #BA68C8)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                  <circle cx="8.5" cy="8.5" r="1.5"></circle>
                  <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="stat-albums">0</span>
                <span class="stat-label">Photos</span>
              </div>
            </article>
          </div>
        </section>

        <!-- Admin Tabs -->
        <div class="admin-tabs" role="tablist">
          <button class="admin-tab active" role="tab" data-tab="members" data-i18n="member_management">Members</button>
          <button class="admin-tab" role="tab" data-tab="committee" data-i18n="committee_management">Committee</button>
          ${userData.role === 'super_admin' ? `<button class="admin-tab" role="tab" data-tab="invitations" data-i18n="invitation_codes">Invitation Codes</button>` : ''}
          <button class="admin-tab" role="tab" data-tab="chats" data-i18n="chat_management">Chats</button>
          <button class="admin-tab" role="tab" data-tab="content" data-i18n="content_management">Content</button>
          <button class="admin-tab" role="tab" data-tab="reports" data-i18n="reports">Reports</button>
          <button class="admin-tab" role="tab" data-tab="settings" data-i18n="settings">Settings</button>
        </div>

        <!-- Tab Panels -->
        <div class="admin-panel active" id="panel-members" role="tabpanel">
          <div class="panel-header">
            <h3 data-i18n="member_management">Member Management</h3>
            <button type="button" class="btn btn-outline btn-sm" id="rebuild-directory-btn" title="Rebuild searchable directory entries for every member">Rebuild search index</button>
            <div class="panel-filters">
              <input type="search" id="member-search" placeholder="Search members..." aria-label="Search members">
              <select id="member-status-filter" aria-label="Status">
                <option value="all" data-i18n="all_status">All Status</option>
                <option value="pending" data-i18n="pending">Pending</option>
                <option value="approved" data-i18n="approved">Approved</option>
                <option value="suspended" data-i18n="suspended">Suspended</option>
                <option value="deactivated" data-i18n="deactivated">Deactivated</option>
              </select>
              <select id="member-subfamily-filter" aria-label="Subfamily">
                <option value="all" data-i18n="all_subfamilies">All Subfamilies</option>
                <option value="intwari" data-i18n="intwari">INTWARI</option>
                <option value="ingenzi" data-i18n="ingenzi">INGENZI</option>
                <option value="isange" data-i18n="isange">ISANGE</option>
              </select>
              <select id="member-role-filter" aria-label="Role">
                <option value="all" data-i18n="all_roles">All Roles</option>
                <option value="member" data-i18n="member">Member</option>
                <option value="subfamily_leader" data-i18n="subfamily_leader">Subfamily Leader</option>
                <option value="committee_member" data-i18n="committee_member">Committee Member</option>
                <option value="itetero_admin" data-i18n="itetero_admin">ITETERO Admin</option>
                <option value="super_admin" data-i18n="super_admin">Super Admin</option>
              </select>
            </div>
          </div>
          <div class="members-table-container">
            <table class="members-table" id="members-table">
              <thead>
                <tr>
                  <th data-i18n="profile_picture">Photo</th>
                  <th data-i18n="full_name">Full Names</th>
                  <th data-i18n="family_name">Family Names</th>
                  <th data-i18n="your_role">Role</th>
                  <th data-i18n="subfamily">Subfamily</th>
                  <th data-i18n="account_role">Account Role</th>
                  <th data-i18n="status">Status</th>
                  <th data-i18n="email">Email</th>
                  <th data-i18n="phone">Phone</th>
                  <th data-i18n="actions">Actions</th>
                </tr>
              </thead>
              <tbody id="members-tbody">
                <tr><td colspan="10" class="loading-placeholder">Loading members...</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="admin-panel" id="panel-committee" role="tabpanel">
          <div class="panel-header">
            <h3 data-i18n="committee_management">Committee Management</h3>
            <p class="panel-subtitle" data-i18n="committee_desc">Appoint committee members and choose exactly what each person can do.</p>
          </div>
          <form class="committee-appoint-form" id="committee-appoint-form">
            <div class="form-group">
              <label for="committee-member-select" data-i18n="select_member">Select a member</label>
              <div class="select-wrapper">
                <select id="committee-member-select" class="form-input"></select>
              </div>
            </div>
            <div class="form-group">
              <label for="committee-position-input" data-i18n="committee_position">Committee Position</label>
              <input type="text" id="committee-position-input" class="form-input" maxlength="60" placeholder="e.g. Secretary">
            </div>
            <button type="submit" class="btn btn-accent" data-i18n="appoint_committee">Appoint to Committee</button>
          </form>
          <div class="committee-list" id="committee-list">
            <p class="empty-state">Loading committee...</p>
          </div>
        </div>

        ${userData.role === 'super_admin' ? `
        <div class="admin-panel" id="panel-invitations" role="tabpanel">
          <div class="panel-header">
            <h3 data-i18n="invitation_codes">Invitation Codes</h3>
            <p class="panel-subtitle">The family code is shown here. Change it any time; the previous code stops working for new registrations.</p>
          </div>

          <div class="invite-code-card" id="family-code-card">
            <div class="invite-code-head">
              <div>
                <h4 style="margin: 0 0 4px 0;">Family Invitation Code</h4>
                <code class="invite-code-value" id="family-code-value">${this.escapeHtml(this.familyCode || '11nov2006')}</code>
              </div>
              <span class="invite-status is-active">Current</span>
            </div>
            <form class="invite-form" id="family-code-form" style="margin-top: var(--space-4);">
              <div class="form-group">
                <label for="family-code-input">New family code</label>
                <input type="text" id="family-code-input" class="form-input" maxlength="24" placeholder="e.g. itetero2026" autocomplete="off" required>
              </div>
              <button type="submit" class="btn btn-accent" id="save-family-code-btn">Update Family Code</button>
            </form>
          </div>

          <div class="panel-header" style="margin-top: var(--space-6);">
            <h3>Single-use Codes</h3>
            <p class="panel-subtitle">Generate extra codes for guests or new members.</p>
          </div>
          <form class="invite-form" id="invite-code-form">
            <div class="form-group">
              <label for="invite-code-input" data-i18n="code_optional">Code (leave blank to auto-generate)</label>
              <input type="text" id="invite-code-input" class="form-input" maxlength="24" placeholder="e.g. family2026" autocomplete="off">
            </div>
            <div class="form-group">
              <label for="invite-max-uses" data-i18n="max_uses">Maximum uses</label>
              <input type="number" id="invite-max-uses" class="form-input" min="0" placeholder="0 = unlimited">
            </div>
            <div class="form-group">
              <label for="invite-expiry-days" data-i18n="expiry_days">Expires after (days)</label>
              <input type="number" id="invite-expiry-days" class="form-input" min="0" placeholder="0 = never">
            </div>
            <button type="submit" class="btn btn-accent" id="generate-invite-btn" data-i18n="generate_code">Generate Code</button>
          </form>
          <div class="invite-codes-list" id="invite-codes-list">
            <p class="empty-state">Loading codes...</p>
          </div>
        </div>
        ` : ''}

        <div class="admin-panel" id="panel-chats" role="tabpanel">
          <div class="panel-header">
            <h3 data-i18n="chat_management">Chat Management</h3>
          </div>
          <div class="chats-management" id="chats-management">
            <p class="empty-state">Chat management features coming soon</p>
          </div>
        </div>

        <div class="admin-panel" id="panel-content" role="tabpanel">
          <div class="panel-header">
            <h3 data-i18n="content_management">Content Management</h3>
          </div>
          <div class="content-management" id="content-management">
            <p class="empty-state">Content management features coming soon</p>
          </div>
        </div>

        <div class="admin-panel" id="panel-reports" role="tabpanel">
          <div class="panel-header">
            <h3 data-i18n="reports">Reports</h3>
          </div>
          <div class="reports-management" id="reports-management">
            <p class="empty-state">Reports management coming soon</p>
          </div>
        </div>

        <div class="admin-panel" id="panel-settings" role="tabpanel">
          <div class="panel-header">
            <h3 data-i18n="settings">Settings</h3>
            <p class="panel-subtitle">Control family access, the member directory and account tools.</p>
          </div>

          <div class="admin-settings-grid">
            <section class="settings-card">
              <div class="settings-card-head">
                <div class="settings-card-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="10" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                </div>
                <div>
                  <h4>Family invitation code</h4>
                  <p>New members use this code to register. Changing it disables the previous code immediately.</p>
                </div>
              </div>
              <div class="settings-code-row">
                <code class="settings-code-value" id="settings-family-code-value">—</code>
                <button type="button" class="btn btn-secondary btn-sm" id="settings-copy-code">Copy</button>
              </div>
              ${userData.role === 'super_admin' ? `
              <form id="settings-family-code-form" class="settings-inline-form">
                <input type="text" id="settings-family-code-input" class="form-input" maxlength="24" placeholder="New family code" autocomplete="off" required>
                <button type="submit" class="btn btn-accent" id="settings-family-code-save">Update code</button>
              </form>
              ` : ''}
              <p class="form-hint">${userData.role === 'super_admin' ? 'Use 4–24 letters, numbers or hyphens. Applies to new registrations only.' : 'Only the super admin can change the family code.'}</p>
            </section>

            <section class="settings-card">
              <div class="settings-card-head">
                <div class="settings-card-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                </div>
                <div>
                  <h4>Member directory</h4>
                  <p>Refresh the searchable profiles after changing roles or privacy settings.</p>
                </div>
              </div>
              <div class="settings-actions">
                <button type="button" class="btn btn-outline" id="settings-rebuild-directory">Rebuild search index</button>
                <button type="button" class="btn btn-secondary" id="settings-open-members">Open member list</button>
              </div>
            </section>

            <section class="settings-card">
              <div class="settings-card-head">
                <div class="settings-card-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                </div>
                <div>
                  <h4>Member profiles</h4>
                  <p>Open any member to see full details — email, phone, school, invitation code and status.</p>
                </div>
              </div>
              <button type="button" class="btn btn-secondary" id="settings-open-member-profiles">View members</button>
            </section>

            <section class="settings-card settings-card-danger">
              <div class="settings-card-head">
                <div class="settings-card-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </div>
                <div>
                  <h4>Remove a member</h4>
                  <p>Deleting a member removes their profile, directory entry and access to the app.</p>
                </div>
              </div>
              <button type="button" class="btn btn-danger" id="settings-open-remove-member">Manage members</button>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  async onPageLoad() {
    this.setupEventListeners();
    await Promise.all([this.loadMembers(), this.loadStats()]);
    await Promise.all([this.loadCommittee(), this.loadInvitationCodes()]);
  }

  setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.admin-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        this.switchTab(tab.dataset.tab);
        if (tab.dataset.tab === 'committee') {
          // Pick up members who registered after the page loaded.
          this.loadMembers().then(() => this.loadCommittee());
        }
      });
    });

    // Member filters
    document.getElementById('member-search')?.addEventListener('input', () => this.filterMembers());
    document.getElementById('member-status-filter')?.addEventListener('change', () => this.filterMembers());
    document.getElementById('member-subfamily-filter')?.addEventListener('change', () => this.filterMembers());
    document.getElementById('member-role-filter')?.addEventListener('change', () => this.filterMembers());
    document.getElementById('rebuild-directory-btn')?.addEventListener('click', () => this.rebuildMemberDirectory());

    // Invitation manager
    document.getElementById('family-code-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveFamilyCode();
    });
    document.getElementById('invite-code-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.generateInvitationCode();
    });
    document.getElementById('invite-codes-list')?.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-invite-action]');
      if (!actionBtn) return;
      const card = actionBtn.closest('[data-code-id]');
      if (!card) return;
      this.handleInvitationAction(actionBtn.dataset.inviteAction, card.dataset.codeId, actionBtn);
    });

    // Settings panel
    document.getElementById('settings-family-code-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveFamilyCodeFromSettings();
    });
    document.getElementById('settings-copy-code')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.familyCode || '');
        window.App?.managers.toast?.success('Invitation code copied');
      } catch (error) {
        window.App?.managers.toast?.error('Could not copy the code');
      }
    });
    document.getElementById('settings-rebuild-directory')?.addEventListener('click', () => {
      this.rebuildMemberDirectory();
    });
    ['settings-open-members', 'settings-open-member-profiles', 'settings-open-remove-member'].forEach(id => {
      document.getElementById(id)?.addEventListener('click', () => this.switchTab('members'));
    });

    // Member actions delegation
    document.getElementById('members-tbody')?.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-member-action]');
      if (actionBtn) {
        const memberId = actionBtn.closest('tr')?.dataset.memberId;
        const action = actionBtn.dataset.memberAction;
        this.handleMemberAction(action, memberId, actionBtn);
      }
    });

    // Committee management
    document.getElementById('committee-appoint-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.appointCommitteeMember();
    });
    document.getElementById('committee-list')?.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-committee-action]');
      if (!actionBtn) return;
      const card = actionBtn.closest('[data-member-id]');
      if (!card) return;
      this.handleCommitteeAction(actionBtn.dataset.committeeAction, card.dataset.memberId);
    });
  }

  async loadStats() {
    try {
      // Aggregation counts keep the dashboard cheap as the family grows; no
      // member documents are downloaded just to produce totals.
      const users = collection(this.db, 'users');
      const approved = where('status', '==', 'approved');
      const countOf = (base, ...filters) => getCountFromServer(query(base, ...filters)).then(s => s.data().count);

      const [total, intwari, ingenzi, isange, committee, events, photos] = await Promise.all([
        countOf(users, approved),
        countOf(users, approved, where('subfamily', '==', 'intwari')),
        countOf(users, approved, where('subfamily', '==', 'ingenzi')),
        countOf(users, approved, where('subfamily', '==', 'isange')),
        countOf(users, approved, where('committeeMember', '==', true)),
        countOf(collection(this.db, 'events'), where('status', '==', 'upcoming')),
        countOf(collection(this.db, 'gallery_media'))
      ]);

      document.getElementById('stat-total-members').textContent = total;
      document.getElementById('stat-intwari').textContent = intwari;
      document.getElementById('stat-ingenzi').textContent = ingenzi;
      document.getElementById('stat-isange').textContent = isange;
      document.getElementById('stat-committee').textContent = committee;
      document.getElementById('stat-events').textContent = events;
      document.getElementById('stat-albums').textContent = photos;

    } catch (error) {
      console.error('Error loading admin stats:', error);
    }
  }

  async loadMembers() {
    const tbody = document.getElementById('members-tbody');
    if (!tbody) return;

    if (this.membersUnsubscribe) {
      this.refreshMemberViews();
      return;
    }

    try {
      this.membersUnsubscribe = onSnapshot(
        query(
          collection(this.db, 'users'),
          orderBy('createdAt', 'desc'),
          limit(200)
        ),
        snapshot => {
          this.allMembers = snapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() }));
          this.refreshMemberViews();
        },
        error => {
          console.error('Error loading members:', error);
          tbody.innerHTML = '<tr><td colspan="10" class="empty-state error">Failed to load members</td></tr>';
        }
      );
    } catch (error) {
      console.error('Error loading members:', error);
      tbody.innerHTML = '<tr><td colspan="10" class="empty-state error">Failed to load members</td></tr>';
    }
  }

  refreshMemberViews() {
    const tbody = document.getElementById('members-tbody');
    if (!tbody) return;
    if (!this.allMembers?.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="empty-state">No members found</td></tr>';
      return;
    }
    const hasFilters = Boolean(
      document.getElementById('member-search')?.value ||
      (document.getElementById('member-status-filter')?.value || 'all') !== 'all' ||
      (document.getElementById('member-subfamily-filter')?.value || 'all') !== 'all' ||
      (document.getElementById('member-role-filter')?.value || 'all') !== 'all'
    );
    if (hasFilters) {
      this.filterMembers();
    } else {
      this.renderMembers(this.allMembers);
    }
    this.populateCommitteeSelect();
  }

  cleanup() {
    if (this.membersUnsubscribe) {
      this.membersUnsubscribe();
      this.membersUnsubscribe = null;
    }
  }

  renderMembers(members) {
    const tbody = document.getElementById('members-tbody');
    if (!tbody) return;

    const currentUserId = window.App?.userData?.id;

    tbody.innerHTML = members.map(member => {
      const statusClass = `status-${this.escapeHtml(member.status)}`;
      const roleLabel = familyRoleLabel(member.familyRole, member.roleInFamily || 'Member');
      const subfamilyLabel = this.formatSubfamily(member.subfamily);
      const canManage = this.canManageMember(member, currentUserId);
      const rolePending = member.roleStatus === 'pending';

      return `
        <tr data-member-id="${this.escapeHtml(member.id)}">
          <td>
            <img src="${this.escapeHtml(member.profilePicture || '/images/default-avatar.svg')}" alt="${this.escapeHtml(member.fullName)}" class="table-avatar" loading="lazy" decoding="async">
          </td>
          <td>
            <div class="member-name-cell">
              <span class="member-name">${this.escapeHtml(member.fullName)}</span>
              <span class="member-id">#${this.escapeHtml(member.id.slice(0, 8))}</span>
            </div>
          </td>
          <td>
            <div class="member-name-cell">
              <span>${this.escapeHtml(member.familyName || '-')}</span>
              <span class="member-id">${this.escapeHtml(member.school || 'School not set')}</span>
            </div>
          </td>
          <td>${this.escapeHtml(member.roleInFamily || '-')}</td>
          <td><span class="subfamily-badge" style="--badge-color: ${this.getSubfamilyColor(member.subfamily)}">${subfamilyLabel}</span></td>
          <td>
            <span class="role-badge">${this.escapeHtml(roleLabel)}</span>
            ${rolePending ? '<div class="member-id role-pending-badge">Awaiting approval</div>' : ''}
            ${member.committeePosition ? `<div class="member-id">${this.escapeHtml(member.committeePosition)}</div>` : ''}
          </td>
          <td><span class="status-badge ${statusClass}">${this.escapeHtml(member.status)}</span></td>
          <td>${this.escapeHtml(member.email || '-')}</td>
          <td>${this.escapeHtml(member.phone || '-')}</td>
          <td>
            <div class="action-buttons">
              <button class="btn btn-icon btn-sm" data-member-action="view" aria-label="View details" title="View details">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
              </button>
              ${canManage && member.status === 'pending' ? `
                <button class="btn btn-icon btn-sm" data-member-action="approve" aria-label="Approve" title="Approve">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                </button>
                <button class="btn btn-icon btn-sm" data-member-action="reject" aria-label="Reject" title="Reject">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              ` : ''}
              ${canManage && rolePending ? `
                <button class="btn btn-icon btn-sm" data-member-action="approve-role" aria-label="Approve role" title="Approve committee role">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                </button>
                <button class="btn btn-icon btn-sm" data-member-action="reject-role" aria-label="Reject role" title="Reject committee role">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>
                </button>
              ` : ''}
              ${canManage && member.status === 'approved' ? `
                <button class="btn btn-icon btn-sm" data-member-action="suspend" aria-label="Suspend" title="Suspend">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg>
                </button>
                <button class="btn btn-icon btn-sm" data-member-action="deactivate" aria-label="Deactivate" title="Deactivate">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>
                </button>
              ` : ''}
              ${canManage && (member.status === 'suspended' || member.status === 'deactivated') ? `
                <button class="btn btn-icon btn-sm" data-member-action="activate" aria-label="Activate" title="Activate">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                </button>
              ` : ''}
              ${canManage ? `
                <button class="btn btn-icon btn-sm" data-member-action="edit" aria-label="Edit" title="Edit">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                </button>
              ` : ''}
              ${member.id !== currentUserId && canManage ? `
                <button class="btn btn-icon btn-sm" data-member-action="delete" aria-label="Delete" title="Delete">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  showMemberDetails(member) {
    const formatDate = value => {
      if (!value) return '-';
      const date = value.toDate ? value.toDate() : new Date(value);
      return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    };
    const enabledPermissions = COMMITTEE_PERMISSIONS
      .filter(permission => member.permissions?.[permission.key])
      .map(permission => this.t(permission.labelKey));

    const rows = [
      ['Full Names', member.fullName],
      ['Family Names', member.familyName],
      ['School / University', member.school],
      ['Family Role', familyRoleLabel(member.familyRole, member.roleInFamily || '-')],
      ['Role Status', member.roleStatus || 'approved'],
      ['Committee Status', member.committeeStatus || (member.committeeMember ? 'active' : '-')],
      ['Gender', member.gender ? member.gender.replace('_', ' ') : '-'],
      ['Subfamily', this.formatSubfamily(member.subfamily)],
      ['Account Role', this.formatRole(member.role)],
      ['Committee', member.committeeMember ? (member.committeePosition || 'Yes') : 'No'],
      ['Permissions', enabledPermissions.length ? enabledPermissions.join(', ') : '-'],
      ['Status', member.status],
      ['Email', member.email],
      ['Phone', member.phone],
      ['Username', member.username],
      ['Profile Visibility', member.privacySettings?.profileVisibility || 'public'],
      ['Invitation Code', member.invitationCode],
      ['Joined', formatDate(member.joinedAt || member.createdAt)]
    ];

    const canManage = this.canManageMember(member, window.App?.userData?.id);
    const closePromise = window.App?.managers.modal?.open(`
      <div class="member-details">
        <div class="member-details-header">
          <img src="${this.escapeHtml(member.profilePicture || '/images/default-avatar.svg')}" alt="${this.escapeHtml(member.fullName)}" class="avatar avatar-lg">
          <div>
            <h4 class="member-details-name">${this.escapeHtml(member.fullName)}</h4>
            <p class="member-details-sub">${this.escapeHtml(this.formatSubfamily(member.subfamily))} &middot; ${this.escapeHtml(member.status)}</p>
          </div>
        </div>
        <dl class="member-details-list">
          ${rows.map(([label, value]) => `<div class="member-details-row"><dt>${label}</dt><dd>${this.escapeHtml(value || '-')}</dd></div>`).join('')}
        </dl>
      </div>
    `, {
      title: 'Member Details',
      footer: `
        ${canManage ? '<button type="button" class="btn btn-danger" data-result="delete">Delete Member</button>' : ''}
        <button type="button" class="btn btn-secondary" data-result="false">Close</button>
      `
    });

    closePromise?.then(result => {
      if (result !== 'delete') return;
      this.handleMemberAction('delete', member.id);
    });
  }

  filterMembers() {
    const search = document.getElementById('member-search')?.value.toLowerCase() || '';
    const status = document.getElementById('member-status-filter')?.value;
    const subfamily = document.getElementById('member-subfamily-filter')?.value;
    const role = document.getElementById('member-role-filter')?.value;

    let filtered = this.allMembers || [];

    if (search) {
      filtered = filtered.filter(m =>
        (m.fullName || '').toLowerCase().includes(search) ||
        (m.familyName || '').toLowerCase().includes(search) ||
        (m.roleInFamily || '').toLowerCase().includes(search) ||
        (m.email || '').toLowerCase().includes(search) ||
        (m.phone || '').includes(search)
      );
    }
    if (status !== 'all') {
      filtered = filtered.filter(m => m.status === status);
    }
    if (subfamily !== 'all') {
      filtered = filtered.filter(m => m.subfamily === subfamily);
    }
    if (role !== 'all') {
      filtered = filtered.filter(m => m.role === role);
    }

    this.renderMembers(filtered);
  }

  handleMemberAction(action, memberId, button) {
    const member = this.allMembers?.find(m => m.id === memberId);
    if (!member) return;

    if (action === 'view') {
      this.showMemberDetails(member);
      return;
    }

    if (action === 'edit') {
      this.showEditMember(member);
      return;
    }

    if (action === 'approve-role' || action === 'reject-role') {
      this.decideCommitteeRole(member, action === 'approve-role' ? 'approve' : 'reject');
      return;
    }

    const actionLabels = {
      approve: 'Approve this member?',
      reject: 'Reject this member?',
      suspend: 'Suspend this member?',
      deactivate: 'Deactivate this member?',
      activate: 'Activate this member?',
      delete: 'Delete this member permanently?'
    };

    const needsReason = ['reject', 'suspend', 'deactivate', 'delete'].includes(action);
    const modalPromise = window.App?.managers.modal?.open(`
      <p>${actionLabels[action] || 'Perform this action?'}</p>
      <div class="form-group" ${needsReason ? '' : 'style="display: none;"'}>
        <label for="member-action-reason">Reason</label>
        <textarea id="member-action-reason" name="reason" rows="3" class="form-input"></textarea>
      </div>
    `, {
      title: 'Member Action',
      footer: `
        <button type="button" class="btn btn-secondary" data-result="false">Cancel</button>
        <button type="button" class="btn btn-${action === 'delete' ? 'danger' : 'primary'}" data-result="true">Confirm</button>
      `
    });
    const modals = document.querySelectorAll('#modal-container .modal');
    const reasonInput = modals[modals.length - 1]?.querySelector('#member-action-reason');

    modalPromise?.then(async (confirmed) => {
      if (!confirmed) return;

      const reason = reasonInput?.value || '';
      const previous = {
        status: member.status,
        suspended: member.suspended,
        deactivated: member.deactivated
      };

      // Reflect the change immediately; errors roll it back below.
      const optimisticStatus = {
        approve: 'approved',
        reject: 'rejected',
        suspend: 'suspended',
        deactivate: 'deactivated',
        activate: 'approved'
      }[action];
      if (optimisticStatus) {
        member.status = optimisticStatus;
        this.refreshMemberViews();
      } else if (action === 'delete') {
        this.allMembers = (this.allMembers || []).filter(item => item.id !== memberId);
        this.refreshMemberViews();
      }

      try {
        let updates = { updatedAt: serverTimestamp() };

        switch (action) {
          case 'approve':
            updates.status = 'approved';
            break;
          case 'reject':
            updates.status = 'rejected';
            updates.rejectionReason = reason;
            break;
          case 'suspend':
            updates.status = 'suspended';
            updates.suspended = true;
            updates.suspensionReason = reason;
            break;
          case 'deactivate':
            updates.status = 'deactivated';
            updates.deactivated = true;
            updates.deactivationReason = reason;
            break;
          case 'activate':
            updates.status = 'approved';
            updates.suspended = false;
            updates.deactivated = false;
            break;
          case 'delete':
            await deleteDoc(doc(this.db, 'users', memberId));
            await this.removeDirectoryEntry(memberId);
            window.App?.managers.toast?.success('Member deleted');
            this.loadStats();
            return;
        }

        await updateDoc(doc(this.db, 'users', memberId), updates);

        if (['reject', 'suspend', 'deactivate'].includes(action)) {
          await this.removeDirectoryEntry(memberId);
        } else if (['approve', 'activate'].includes(action)) {
          await this.syncMemberDirectory(memberId, member);
        }

        window.App?.managers.toast?.success(`Member ${action}d`);
        this.loadStats();
      } catch (error) {
        Object.assign(member, previous);
        if (action === 'delete') {
          this.allMembers = [member, ...(this.allMembers || [])];
        }
        this.refreshMemberViews();
        console.error('Member action error:', error);
        window.App?.managers.toast?.error('Failed to perform action');
      }
    });
  }

  async decideCommitteeRole(member, decision) {
    const role = getFamilyRole(member.familyRole);
    if (!role) {
      window.App?.managers.toast?.error('This member has no family role to review');
      return;
    }

    const defaults = defaultPermissionsForRole(member.familyRole);
    const permissionLabels = COMMITTEE_PERMISSIONS
      .filter(permission => defaults[permission.key])
      .map(permission => this.t(permission.labelKey));

    const closePromise = window.App?.managers.modal?.open(`
      <p>${decision === 'approve'
        ? `Approve <strong>${this.escapeHtml(role.label)}</strong> for <strong>${this.escapeHtml(member.fullName)}</strong>?`
        : `Reject the <strong>${this.escapeHtml(role.label)}</strong> request from <strong>${this.escapeHtml(member.fullName)}</strong>?`}</p>
      <p class="form-hint">Requested subfamily: ${this.escapeHtml(this.formatSubfamily(member.subfamily))}</p>
      ${decision === 'approve' ? `
        <div class="committee-role-summary">
          <span class="committee-permissions-title">Responsibilities</span>
          <ul class="committee-role-list">
            ${role.responsibilities.map(item => `<li>${this.escapeHtml(item)}</li>`).join('')}
          </ul>
          <p class="form-hint">Default permissions: ${permissionLabels.length ? this.escapeHtml(permissionLabels.join(', ')) : 'none'}. You can adjust them on the Committee tab.</p>
        </div>
        ${role.key === 'grandparent' ? `
          <label class="checkbox-wrapper committee-verify">
            <input type="checkbox" id="verify-leadership-history">
            <span class="checkmark"></span>
            <span>I verified this member's leadership history as a former or current coordinator.</span>
          </label>
        ` : ''}
      ` : `
        <div class="form-group">
          <label for="role-decision-reason">Reason</label>
          <textarea id="role-decision-reason" rows="3" class="form-input"></textarea>
        </div>
      `}
    `, {
      title: decision === 'approve' ? 'Approve Committee Role' : 'Reject Committee Role',
      footer: `
        <button type="button" class="btn btn-secondary" data-result="false">Cancel</button>
        <button type="button" class="btn btn-${decision === 'approve' ? 'primary' : 'danger'}" data-result="true">${decision === 'approve' ? 'Approve Role' : 'Reject Role'}</button>
      `
    });

    const modals = document.querySelectorAll('#modal-container .modal');
    const root = modals[modals.length - 1];

    closePromise?.then(async (confirmed) => {
      if (!confirmed || !root) return;

      if (decision === 'approve' && role.key === 'grandparent' && !root.querySelector('#verify-leadership-history')?.checked) {
        window.App?.managers.toast?.error('Confirm the leadership history check before approving a grandparent');
        return;
      }

      const currentUser = window.App?.userData || {};
      const reason = root.querySelector('#role-decision-reason')?.value.trim() || '';

      const updates = decision === 'approve'
        ? {
            roleStatus: 'approved',
            committeeStatus: 'active',
            isCommitteeMember: true,
            committeeMember: true,
            committeePosition: role.label,
            roleInFamily: role.label,
            role: member.role === 'member' ? 'committee_member' : member.role,
            permissions: { ...emptyPermissions(), ...defaults, ...normalizePermissions(member.permissions) },
            approvedBy: currentUser.id || currentUser.uid || null,
            approvedAt: serverTimestamp(),
            joinedAt: member.joinedAt || member.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp()
          }
        : {
            roleStatus: 'rejected',
            committeeStatus: 'rejected',
            isCommitteeMember: false,
            committeeMember: false,
            committeePosition: '',
            permissions: emptyPermissions(),
            rejectionReason: reason,
            updatedAt: serverTimestamp()
          };

      try {
        await updateDoc(doc(this.db, 'users', member.id), updates);
        await this.syncMemberDirectory(member.id, { ...member, ...updates });
        await this.logCommitteeHistory({
          action: decision === 'approve' ? 'Role approved' : 'Role rejected',
          detail: `${member.fullName} - ${role.label}`,
          actorId: currentUser.id || currentUser.uid || '',
          actorName: currentUser.fullName || 'Administrator'
        });

        window.App?.managers.toast?.success(decision === 'approve' ? 'Committee role approved' : 'Committee role rejected');
        await this.loadMembers();
        await this.loadStats();
        await this.loadCommittee();
      } catch (error) {
        console.error('Error deciding committee role:', error);
        window.App?.managers.toast?.error('Failed to update the committee role');
      }
    });
  }

  async logCommitteeHistory(entry) {
    try {
      await addDoc(collection(this.db, 'committee_history'), {
        ...entry,
        createdAt: serverTimestamp()
      });
    } catch (error) {
      console.warn('Could not write committee history:', error);
    }
  }

  showEditMember(member) {
    const subfamilyValues = ['intwari', 'ingenzi', 'isange', 'none'];
    const subfamilyOptions = subfamilyValues
      .map(value => `<option value="${value}" ${member.subfamily === value ? 'selected' : ''}>${value === 'none' ? 'No subfamily' : this.formatSubfamily(value)}</option>`)
      .join('');
    const roleOptions = ['member', 'committee_member', 'subfamily_leader']
      .map(value => `<option value="${value}" ${member.role === value ? 'selected' : ''}>${this.formatRole(value)}</option>`)
      .join('');
    const familyRoleOptions = FAMILY_ROLES
      .map(role => `<option value="${role.key}" ${member.familyRole === role.key ? 'selected' : ''}>${role.label}${role.isCommittee ? ' (committee)' : ''}</option>`)
      .join('');

    const closePromise = window.App?.managers.modal?.open(`
      <form class="admin-edit-form" id="admin-edit-member-form">
        <div class="form-group">
          <label for="edit-member-fullname">Full Names</label>
          <input type="text" id="edit-member-fullname" class="form-input" value="${this.escapeHtml(member.fullName || '')}" required>
        </div>
        <div class="form-group">
          <label for="edit-member-family">Family Names</label>
          <input type="text" id="edit-member-family" class="form-input" value="${this.escapeHtml(member.familyName || '')}">
        </div>
        <div class="form-group">
          <label for="edit-member-school">School / University</label>
          <input type="text" id="edit-member-school" class="form-input" value="${this.escapeHtml(member.school || '')}">
        </div>
        <div class="form-group">
          <label for="edit-member-role-family">Family Role</label>
          <div class="select-wrapper"><select id="edit-member-role-family" class="form-input">${familyRoleOptions}</select></div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="edit-member-subfamily">Subfamily</label>
            <div class="select-wrapper"><select id="edit-member-subfamily" class="form-input">${subfamilyOptions}</select></div>
          </div>
          <div class="form-group">
            <label for="edit-member-role">Account Role</label>
            <div class="select-wrapper"><select id="edit-member-role" class="form-input">${roleOptions}</select></div>
          </div>
        </div>
        <div class="form-group">
          <label for="edit-member-position">Committee Position</label>
          <input type="text" id="edit-member-position" class="form-input" maxlength="60" value="${this.escapeHtml(member.committeePosition || '')}">
        </div>
        <label class="checkbox-wrapper">
          <input type="checkbox" id="edit-member-committee" ${member.committeeMember ? 'checked' : ''}>
          <span class="checkmark"></span>
          <span>Committee member</span>
        </label>
      </form>
    `, {
      title: 'Edit Member',
      footer: `
        <button type="button" class="btn btn-secondary" data-result="false">Cancel</button>
        <button type="button" class="btn btn-primary" data-result="true">Save Changes</button>
      `
    });

    const modals = document.querySelectorAll('#modal-container .modal');
    const root = modals[modals.length - 1];

    // The modal promise resolves after the modal closes; captured element references stay valid.
    closePromise?.then(async (confirmed) => {
      if (!confirmed || !root) return;

      const familyRole = root.querySelector('#edit-member-role-family')?.value || member.familyRole;
      const familyRoleDefinition = getFamilyRole(familyRole);
      const committeeMember = Boolean(root.querySelector('#edit-member-committee')?.checked);
      const subfamily = root.querySelector('#edit-member-subfamily')?.value;

      const values = {
        fullName: root.querySelector('#edit-member-fullname')?.value.trim() || '',
        familyName: root.querySelector('#edit-member-family')?.value.trim() || '',
        school: root.querySelector('#edit-member-school')?.value.trim() || '',
        familyRole,
        roleInFamily: familyRoleDefinition?.label || '',
        subfamily,
        subfamilyId: subfamily === 'none' ? null : subfamily,
        role: root.querySelector('#edit-member-role')?.value,
        committeeMember,
        committeePosition: root.querySelector('#edit-member-position')?.value.trim() || ''
      };

      if (!values.fullName) {
        window.App?.managers.toast?.error('Full names are required');
        return;
      }

      if (values.subfamily === 'none' && familyRole !== 'grandparent') {
        window.App?.managers.toast?.error('Only grandparents may have no subfamily');
        return;
      }

      if (values.committeeMember && values.role === 'member') {
        values.role = 'committee_member';
      } else if (!values.committeeMember && values.role === 'committee_member') {
        values.role = 'member';
      }

      try {
        await updateDoc(doc(this.db, 'users', member.id), {
          ...values,
          isCommitteeMember: values.committeeMember,
          roleStatus: values.committeeMember ? 'approved' : (familyRoleDefinition?.isCommittee ? member.roleStatus || 'pending' : 'approved'),
          committeeStatus: values.committeeMember ? 'active' : (familyRoleDefinition?.isCommittee ? member.committeeStatus || 'pending' : 'not_applicable'),
          permissions: values.committeeMember
            ? { ...emptyPermissions(), ...defaultPermissionsForRole(familyRole), ...normalizePermissions(member.permissions) }
            : emptyPermissions(),
          updatedAt: serverTimestamp()
        });
        await this.syncMemberDirectory(member.id, values);
        window.App?.managers.toast?.success('Member updated');
        await this.loadMembers();
        await this.loadStats();
        await this.loadCommittee();
      } catch (error) {
        console.error('Error updating member:', error);
        window.App?.managers.toast?.error('Failed to update member');
      }
    });
  }

  async rebuildMemberDirectory() {
    const confirmed = await window.App?.managers.modal?.confirm(
      'Rebuild the searchable directory for every member? This updates names, roles, subfamilies and privacy visibility.',
      { confirmText: 'Rebuild' }
    );
    if (!confirmed) return;

    const button = document.getElementById('rebuild-directory-btn');
    if (button) button.disabled = true;

    try {
      let lastDoc = null;
      let total = 0;

      while (true) {
        const constraints = [orderBy('createdAt', 'desc'), limit(200)];
        if (lastDoc) constraints.push(startAfter(lastDoc));

        const snapshot = await getDocs(query(collection(this.db, 'users'), ...constraints));
        if (!snapshot.size) break;

        const batch = writeBatch(this.db);
        snapshot.docs.forEach(userDoc => {
          const entry = buildDirectoryEntry(userDoc.data());
          batch.set(doc(this.db, 'member_directory', userDoc.id), entry, { merge: true });
        });
        await batch.commit();

        total += snapshot.size;
        lastDoc = snapshot.docs[snapshot.docs.length - 1];
        if (snapshot.size < 200) break;
      }

      window.App?.managers.toast?.success(`Rebuilt the directory for ${total} members`);
    } catch (error) {
      console.error('Error rebuilding member directory:', error);
      window.App?.managers.toast?.error('Could not rebuild the member directory');
    } finally {
      if (button) button.disabled = false;
    }
  }

  async syncMemberDirectory(memberId, values = {}) {
    let userData = values || {};
    // Some admin flows only pass the changed fields, so fall back to the full
    // user document to keep privacy settings and search tokens accurate.
    if (!userData.privacySettings) {
      try {
        const snapshot = await getDoc(doc(this.db, 'users', memberId));
        if (snapshot.exists()) userData = { ...snapshot.data(), ...userData };
      } catch (error) {
        console.warn('Could not read user before directory sync:', error);
      }
    }

    try {
      await setDoc(doc(this.db, 'member_directory', memberId), buildDirectoryEntry(userData), { merge: true });
    } catch (error) {
      console.warn('Could not update directory entry:', error);
    }
  }

  async removeDirectoryEntry(memberId) {
    try {
      await deleteDoc(doc(this.db, 'member_directory', memberId));
    } catch (error) {
      console.warn('Could not remove directory entry:', error);
    }
  }

  async loadCommittee() {
    const list = document.getElementById('committee-list');
    if (!list) return;

    this.populateCommitteeSelect();

    const committee = (this.allMembers || []).filter(member => member.committeeMember);
    if (committee.length === 0) {
      list.innerHTML = '<p class="empty-state">No committee members yet. Appoint one above.</p>';
      return;
    }

    list.innerHTML = committee.map(member => {
      const permissions = normalizePermissions(member.permissions);
      const role = getFamilyRole(member.familyRole);
      return `
        <article class="committee-card card" data-member-id="${this.escapeHtml(member.id)}">
          <div class="committee-card-head">
            <img src="${this.escapeHtml(member.profilePicture || '/images/default-avatar.svg')}" alt="${this.escapeHtml(member.fullName)}" class="table-avatar" loading="lazy" decoding="async">
            <div>
              <h4>${this.escapeHtml(member.fullName)}</h4>
              <p class="committee-card-sub">${this.escapeHtml(role ? role.label : (member.committeePosition || 'Committee'))} &middot; ${this.escapeHtml(this.formatSubfamily(member.subfamily))}</p>
            </div>
          </div>
          <div class="form-group">
            <label>Family Role</label>
            <div class="select-wrapper">
              <select class="form-input" data-committee-role>
                ${COMMITTEE_ROLES.map(item => `<option value="${item.key}" ${member.familyRole === item.key ? 'selected' : ''}>${item.label}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Committee Position</label>
            <input type="text" class="form-input" data-committee-position maxlength="60" value="${this.escapeHtml(member.committeePosition || (role ? role.label : ''))}" placeholder="e.g. Secretary">
          </div>
          <div class="committee-permissions">
            <span class="committee-permissions-title">Permissions</span>
            <div class="committee-permissions-grid">
              ${COMMITTEE_PERMISSIONS.map(permission => `
                <label class="permission-toggle">
                  <input type="checkbox" data-committee-permission="${permission.key}" ${permissions[permission.key] ? 'checked' : ''}>
                  <span>${this.escapeHtml(this.t(permission.labelKey))}</span>
                </label>
              `).join('')}
            </div>
          </div>
          <div class="committee-actions">
            <button type="button" class="btn btn-accent btn-sm" data-committee-action="save">Save</button>
            <button type="button" class="btn btn-danger btn-sm" data-committee-action="remove">Remove from Committee</button>
          </div>
        </article>
      `;
    }).join('');
  }

  populateCommitteeSelect() {
    const select = document.getElementById('committee-member-select');
    if (!select) return;

    const candidates = (this.allMembers || []).filter(member =>
      member.status === 'approved' && !member.committeeMember
    );

    select.innerHTML = `<option value="">Select a member</option>` + candidates
      .map(member => `<option value="${this.escapeHtml(member.id)}">${this.escapeHtml(member.fullName)} - ${this.escapeHtml(this.formatSubfamily(member.subfamily))}</option>`)
      .join('');
  }

  async appointCommitteeMember() {
    const select = document.getElementById('committee-member-select');
    const positionInput = document.getElementById('committee-position-input');
    const memberId = select?.value;
    const member = this.allMembers?.find(item => item.id === memberId);
    if (!member) {
      window.App?.managers.toast?.error('Select a member to appoint');
      return;
    }

    const position = positionInput?.value.trim() || '';
    const updates = {
      committeeMember: true,
      isCommitteeMember: true,
      roleStatus: 'approved',
      committeeStatus: 'active',
      committeePosition: position,
      // Committee members can add gallery media out of the box; the admin
      // can still turn this off on the committee card.
      permissions: { ...normalizePermissions(member.permissions), canUploadGallery: true },
      role: member.role === 'member' ? 'committee_member' : member.role,
      updatedAt: serverTimestamp()
    };

    const previous = {
      committeeMember: member.committeeMember,
      committeePosition: member.committeePosition,
      permissions: member.permissions,
      role: member.role
    };
    Object.assign(member, {
      committeeMember: true,
      committeePosition: position,
      permissions: updates.permissions,
      role: updates.role
    });
    this.renderMembers(this.allMembers);
    this.loadCommittee();
    if (select) select.value = '';
    if (positionInput) positionInput.value = '';

    try {
      await updateDoc(doc(this.db, 'users', member.id), updates);
      await this.syncMemberDirectory(member.id, updates);
      window.App?.managers.toast?.success(`${member.fullName} appointed to the committee`);
      await this.loadMembers();
      await this.loadStats();
      await this.loadCommittee();
    } catch (error) {
      Object.assign(member, previous);
      this.renderMembers(this.allMembers);
      this.loadCommittee();
      console.error('Error appointing committee member:', error);
      window.App?.managers.toast?.error('Failed to appoint committee member');
    }
  }

  async handleCommitteeAction(action, memberId) {
    const member = this.allMembers?.find(item => item.id === memberId);
    if (!member) return;

    if (action === 'save') {
      const card = document.querySelector(`.committee-card[data-member-id="${CSS.escape(memberId)}"]`);
      if (!card) return;

      const permissions = emptyPermissions();
      card.querySelectorAll('[data-committee-permission]').forEach(input => {
        permissions[input.dataset.committeePermission] = input.checked;
      });

      const position = card.querySelector('[data-committee-position]')?.value.trim() || '';
      const familyRole = card.querySelector('[data-committee-role]')?.value || member.familyRole;
      const roleDefinition = getFamilyRole(familyRole);
      const updates = {
        committeeMember: true,
        isCommitteeMember: true,
        roleStatus: 'approved',
        committeeStatus: 'active',
        familyRole,
        roleInFamily: roleDefinition?.label || member.roleInFamily,
        committeePosition: position || roleDefinition?.label || '',
        permissions,
        updatedAt: serverTimestamp()
      };

      const previous = {
        committeePosition: member.committeePosition,
        familyRole: member.familyRole,
        permissions: member.permissions
      };
      Object.assign(member, updates);
      this.renderMembers(this.allMembers);
      this.loadCommittee();

      try {
        await updateDoc(doc(this.db, 'users', memberId), updates);
        await this.syncMemberDirectory(memberId, updates);
        window.App?.managers.toast?.success('Committee permissions saved');
        await this.loadMembers();
      } catch (error) {
        Object.assign(member, previous);
        this.renderMembers(this.allMembers);
        this.loadCommittee();
        console.error('Error saving committee permissions:', error);
        window.App?.managers.toast?.error('Failed to save permissions');
      }
      return;
    }

    if (action === 'remove') {
      const confirmed = await window.App?.managers.modal?.confirm(
        `Remove ${member.fullName} from the committee?`,
        { danger: true, confirmText: 'Remove' }
      );
      if (!confirmed) return;

      const roleDefinition = getFamilyRole(member.familyRole);
      const updates = {
        committeeMember: false,
        isCommitteeMember: false,
        roleStatus: roleDefinition?.isCommittee ? member.roleStatus || 'pending' : 'approved',
        committeeStatus: roleDefinition?.isCommittee ? 'pending' : 'not_applicable',
        committeePosition: '',
        permissions: emptyPermissions(),
        role: member.role === 'committee_member' ? 'member' : member.role,
        updatedAt: serverTimestamp()
      };

      const previous = {
        committeeMember: member.committeeMember,
        committeePosition: member.committeePosition,
        permissions: member.permissions,
        role: member.role
      };
      Object.assign(member, {
        committeeMember: false,
        committeePosition: '',
        permissions: updates.permissions,
        role: updates.role
      });
      this.renderMembers(this.allMembers);
      this.loadCommittee();

      try {
        await updateDoc(doc(this.db, 'users', memberId), updates);
        await this.syncMemberDirectory(memberId, updates);
        window.App?.managers.toast?.success('Removed from committee');
        await this.loadMembers();
        await this.loadStats();
        await this.loadCommittee();
      } catch (error) {
        Object.assign(member, previous);
        this.renderMembers(this.allMembers);
        this.loadCommittee();
        console.error('Error removing committee member:', error);
        window.App?.managers.toast?.error('Failed to remove committee member');
      }
    }
  }

  t(key) {
    return window.App?.managers.language?.t(key) || key;
  }

  async loadInvitationCodes() {
    const list = document.getElementById('invite-codes-list');

    try {
      const [snapshot, familySnap] = await Promise.all([
        getDocs(query(
          collection(this.db, 'invitation_codes'),
          orderBy('createdAt', 'desc')
        )),
        getDoc(doc(this.db, 'invitation_codes', 'family'))
      ]);

      this.familyCode = familySnap.exists()
        ? (familySnap.data().code || '11nov2006')
        : '11nov2006';
      ['family-code-value', 'settings-family-code-value'].forEach(id => {
        const familyValue = document.getElementById(id);
        if (familyValue) familyValue.textContent = this.familyCode;
      });

      this.invitationCodes = snapshot.docs
        .filter(item => item.id !== 'family' && item.data().familyCode !== true)
        .map(item => ({ id: item.id, ...item.data() }));
      this.renderInvitationCodes(this.invitationCodes);
    } catch (error) {
      console.error('Error loading invitation codes:', error);
      if (list) list.innerHTML = '<p class="empty-state error">Failed to load invitation codes</p>';
    }
  }

  renderInvitationCodes(codes) {
    const list = document.getElementById('invite-codes-list');
    if (!list) return;

    if (!codes.length) {
      list.innerHTML = '<p class="empty-state">No invitation codes yet. Generate one above.</p>';
      return;
    }

    list.innerHTML = codes.map(item => {
      const active = item.active !== false;
      const used = item.usedCount || 0;
      const usage = item.maxUses ? `${used} / ${item.maxUses} uses` : `${used} uses (unlimited)`;
      return `
        <article class="invite-code-card${active ? '' : ' is-inactive'}" data-code-id="${this.escapeHtml(item.id)}">
          <div class="invite-code-head">
            <code class="invite-code-value">${this.escapeHtml(item.code || item.id)}</code>
            <span class="invite-status ${active ? 'is-active' : 'is-disabled'}">${active ? 'Active' : 'Disabled'}</span>
          </div>
          <div class="invite-code-meta">
            <span>${this.escapeHtml(usage)}</span>
            <span>${this.escapeHtml(this.formatInviteExpiry(item.expiresAt))}</span>
          </div>
          <div class="invite-code-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-invite-action="copy">Copy</button>
            <button type="button" class="btn btn-secondary btn-sm" data-invite-action="toggle">${active ? 'Disable' : 'Enable'}</button>
            <button type="button" class="btn btn-danger btn-sm" data-invite-action="delete">Delete</button>
          </div>
        </article>
      `;
    }).join('');
  }

  async generateInvitationCode() {
    const codeInput = document.getElementById('invite-code-input');
    const maxUsesInput = document.getElementById('invite-max-uses');
    const expiryInput = document.getElementById('invite-expiry-days');
    const submitBtn = document.getElementById('generate-invite-btn');

    let code = (codeInput?.value || '').trim().toLowerCase();
    if (code && !/^[a-z0-9-]{4,24}$/.test(code)) {
      window.App?.managers.toast?.error('Use 4-24 letters, numbers or hyphens');
      return;
    }
    if (!code) code = this.randomInviteCode();
    if (code === 'family' || code === String(this.familyCode || '').toLowerCase()) {
      window.App?.managers.toast?.error('Choose a different code; this one is the family code');
      return;
    }

    const maxUsesRaw = parseInt(maxUsesInput?.value || '0', 10);
    const maxUses = Number.isFinite(maxUsesRaw) && maxUsesRaw > 0 ? maxUsesRaw : null;
    const expiryRaw = parseInt(expiryInput?.value || '0', 10);
    const expiresAt = Number.isFinite(expiryRaw) && expiryRaw > 0
      ? Timestamp.fromDate(new Date(Date.now() + expiryRaw * 86400000))
      : null;

    submitBtn?.setAttribute('disabled', 'true');
    try {
      const inviteRef = doc(this.db, 'invitation_codes', code);
      const existing = await getDoc(inviteRef);
      if (existing.exists()) {
        window.App?.managers.toast?.error('That invitation code already exists');
        return;
      }

      await setDoc(inviteRef, {
        code,
        active: true,
        usedCount: 0,
        maxUses,
        createdBy: window.App?.currentUser?.uid || null,
        createdAt: serverTimestamp(),
        expiresAt
      });

      window.App?.managers.toast?.success('Invitation code generated');
      if (codeInput) codeInput.value = '';
      if (maxUsesInput) maxUsesInput.value = '';
      if (expiryInput) expiryInput.value = '';
      await this.loadInvitationCodes();
    } catch (error) {
      console.error('Error generating invitation code:', error);
      window.App?.managers.toast?.error('Failed to generate invitation code');
    } finally {
      submitBtn?.removeAttribute('disabled');
    }
  }

  saveFamilyCode() {
    return this.updateFamilyCode('family-code-input');
  }

  saveFamilyCodeFromSettings() {
    return this.updateFamilyCode('settings-family-code-input');
  }

  async updateFamilyCode(inputId) {
    const input = document.getElementById(inputId);
    const submitBtn = document.getElementById(inputId === 'settings-family-code-input'
      ? 'settings-family-code-save'
      : 'save-family-code-btn');
    const code = (input?.value || '').trim().toLowerCase();

    if (!/^[a-z0-9-]{4,24}$/.test(code)) {
      window.App?.managers.toast?.error('Use 4-24 letters, numbers or hyphens');
      return;
    }
    if (window.App?.userData?.role !== 'super_admin') {
      window.App?.managers.toast?.error('Only the super admin can change the family code');
      return;
    }
    if (code === String(this.familyCode || '').toLowerCase()) {
      window.App?.managers.toast?.info?.('That is already the current family code');
      return;
    }

    submitBtn?.setAttribute('disabled', 'true');
    try {
      const uid = window.App?.currentUser?.uid || null;
      const codeRef = doc(this.db, 'invitation_codes', code);
      const existing = await getDoc(codeRef);

      if (existing.exists() && existing.data().familyCode !== true) {
        window.App?.managers.toast?.error('That code is already used by another invitation');
        return;
      }

      // The users rule accepts any code that resolves to an active invitation
      // document, so the new family code needs its own document.
      await setDoc(codeRef, {
        code,
        active: true,
        familyCode: true,
        usedCount: 0,
        maxUses: null,
        createdBy: uid,
        createdAt: existing.exists() ? existing.data().createdAt || serverTimestamp() : serverTimestamp(),
        expiresAt: null
      }, { merge: true });

      const familyRef = doc(this.db, 'invitation_codes', 'family');
      const familySnap = await getDoc(familyRef);
      await setDoc(familyRef, {
        code,
        active: true,
        familyCode: true,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
        ...(familySnap.exists() ? {} : { createdAt: serverTimestamp() })
      }, { merge: true });

      // Retire the previous family code document when it belongs to the family.
      const previousCode = String(this.familyCode || '').toLowerCase();
      if (previousCode && previousCode !== code) {
        try {
          const previousRef = doc(this.db, 'invitation_codes', previousCode);
          const previousSnap = await getDoc(previousRef);
          if (previousSnap.exists() && previousSnap.data().familyCode === true) {
            await updateDoc(previousRef, { active: false });
          }
        } catch (retireError) {
          console.warn('Could not disable the previous family code:', retireError);
        }
      }

      this.familyCode = code;
      ['family-code-value', 'settings-family-code-value'].forEach(id => {
        const valueEl = document.getElementById(id);
        if (valueEl) valueEl.textContent = code;
      });
      ['family-code-input', 'settings-family-code-input'].forEach(id => {
        const field = document.getElementById(id);
        if (field) field.value = '';
      });

      window.App?.managers.toast?.success('Family invitation code updated');
      await this.loadInvitationCodes();
    } catch (error) {
      console.error('Error updating family code:', error);
      window.App?.managers.toast?.error('Failed to update the family code');
    } finally {
      submitBtn?.removeAttribute('disabled');
    }
  }

  async handleInvitationAction(action, codeId) {
    const record = this.invitationCodes?.find(item => item.id === codeId);
    if (!record) return;

    try {
      if (action === 'copy') {
        await navigator.clipboard.writeText(record.code || codeId);
        window.App?.managers.toast?.success('Invitation code copied');
        return;
      }

      if (action === 'toggle') {
        await updateDoc(doc(this.db, 'invitation_codes', codeId), {
          active: record.active === false
        });
        window.App?.managers.toast?.success(record.active === false ? 'Invitation code enabled' : 'Invitation code disabled');
        await this.loadInvitationCodes();
        return;
      }

      if (action === 'delete') {
        const confirmed = await window.App?.managers.modal?.confirm(
          `Delete invitation code "${record.code || codeId}"?`,
          { danger: true, confirmText: 'Delete' }
        );
        if (!confirmed) return;

        await deleteDoc(doc(this.db, 'invitation_codes', codeId));
        window.App?.managers.toast?.success('Invitation code deleted');
        await this.loadInvitationCodes();
      }
    } catch (error) {
      console.error('Invitation action error:', error);
      window.App?.managers.toast?.error('Failed to update invitation code');
    }
  }

  randomInviteCode() {
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    const bytes = new Uint32Array(6);
    crypto.getRandomValues(bytes);
    let suffix = '';
    for (const byte of bytes) {
      suffix += alphabet[byte % alphabet.length];
    }
    return `itetero-${suffix}`;
  }

  formatInviteExpiry(value) {
    if (!value) return 'Never expires';
    const date = value.toDate ? value.toDate() : new Date(value);
    if (Number.isNaN(date.getTime())) return 'Never expires';
    const label = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    return date < new Date() ? `Expired ${label}` : `Expires ${label}`;
  }

  escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  canManageMember(member, currentUserId) {
    const currentUser = window.App?.userData;
    if (!currentUser) return false;

    // Super admin can manage everyone
    if (currentUser.role === 'super_admin') return member.id !== currentUserId;

    // ITETERO admin can manage everyone except super admin
    if (currentUser.role === 'itetero_admin') return member.role !== 'super_admin' && member.id !== currentUserId;

    // Subfamily leader can manage members of their subfamily
    if (currentUser.role === 'subfamily_leader') {
      return member.subfamily === currentUser.subfamily && member.role === 'member' && member.id !== currentUserId;
    }

    return false;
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

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' };
    return names[subfamily] || subfamily;
  }

  getSubfamilyColor(subfamily) {
    const colors = { intwari: '#C62828', ingenzi: '#F57C00', isange: '#1976D2' };
    return colors[subfamily] || '#2E7D32';
  }

  switchTab(tab) {
    if (tab === 'invitations' && window.App?.userData?.role !== 'super_admin') {
      tab = 'members';
    }
    this.currentTab = tab;
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    document.querySelectorAll('.admin-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${tab}`));
  }
}