/* ==========================================================================
   Admin Manager
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  writeBatch
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export class AdminManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.currentTab = 'members';
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData || !['super_admin', 'itetero_admin'].includes(userData.role)) {
      return '<div class="card"><div class="card-body"><p data-i18n="permission_denied">Access denied</p></div></div>';
    }

    return `
      <div class="admin-container">
        <div class="admin-header">
          <h2 data-i18n="admin_dashboard">Administration Dashboard</h2>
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
                <span class="stat-value" id="stat-pending">0</span>
                <span class="stat-label" data-i18n="pending_registrations">Pending</span>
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
                <span class="stat-label" data-i18n="gallery_albums_count">Albums</span>
              </div>
            </article>
          </div>
        </section>

        <!-- Admin Tabs -->
        <div class="admin-tabs" role="tablist">
          <button class="admin-tab active" role="tab" data-tab="members" data-i18n="member_management">Members</button>
          <button class="admin-tab" role="tab" data-tab="chats" data-i18n="chat_management">Chats</button>
          <button class="admin-tab" role="tab" data-tab="content" data-i18n="content_management">Content</button>
          <button class="admin-tab" role="tab" data-tab="reports" data-i18n="reports">Reports</button>
          <button class="admin-tab" role="tab" data-tab="settings" data-i18n="settings">Settings</button>
        </div>

        <!-- Tab Panels -->
        <div class="admin-panel active" id="panel-members" role="tabpanel">
          <div class="panel-header">
            <h3 data-i18n="member_management">Member Management</h3>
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
                  <th data-i18n="full_name">Name</th>
                  <th data-i18n="subfamily">Subfamily</th>
                  <th data-i18n="role">Role</th>
                  <th data-i18n="status">Status</th>
                  <th data-i18n="email">Email</th>
                  <th data-i18n="phone">Phone</th>
                  <th data-i18n="actions">Actions</th>
                </tr>
              </thead>
              <tbody id="members-tbody">
                <tr><td colspan="8" class="loading-placeholder">Loading members...</td></tr>
              </tbody>
            </table>
          </div>
        </div>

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
            <h3 data-i18n="settings">System Settings</h3>
          </div>
          <div class="settings-management" id="settings-management">
            <p class="empty-state">System settings coming soon</p>
          </div>
        </div>
      </div>

      <!-- Member Action Modal Template -->
      <template id="member-action-template">
        <div class="modal-content member-action-modal">
          <div class="modal-header">
            <h3 id="member-action-title">Member Action</h3>
            <button class="modal-close" aria-label="Close">×</button>
          </div>
          <div class="modal-body">
            <p id="member-action-message"></p>
            <div class="form-group" id="member-action-reason-group" style="display: none;">
              <label for="member-action-reason" data-i18n="reason">Reason</label>
              <textarea id="member-action-reason" name="reason" rows="3"></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-modal-close data-i18n="cancel">Cancel</button>
            <button type="button" class="btn btn-primary" id="confirm-member-action" data-i18n="confirm">Confirm</button>
          </div>
        </div>
      </template>
    `;
  }

  async onPageLoad() {
    this.setupEventListeners();
    await this.loadStats();
    await this.loadMembers();
  }

  setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.admin-tab').forEach(tab => {
      tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
    });

    // Member filters
    document.getElementById('member-search')?.addEventListener('input', () => this.filterMembers());
    document.getElementById('member-status-filter')?.addEventListener('change', () => this.filterMembers());
    document.getElementById('member-subfamily-filter')?.addEventListener('change', () => this.filterMembers());
    document.getElementById('member-role-filter')?.addEventListener('change', () => this.filterMembers());

    // Member actions delegation
    document.getElementById('members-tbody')?.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-member-action]');
      if (actionBtn) {
        const memberId = actionBtn.closest('tr')?.dataset.memberId;
        const action = actionBtn.dataset.memberAction;
        this.handleMemberAction(action, memberId, actionBtn);
      }
    });
  }

  async loadStats() {
    try {
      const usersRef = collection(this.db, 'users');

      // Total members
      const totalSnap = await getDocs(query(usersRef, where('status', '==', 'approved')));
      document.getElementById('stat-total-members').textContent = totalSnap.size;

      // Subfamily counts
      const subfamilies = ['intwari', 'ingenzi', 'isange'];
      for (const sf of subfamilies) {
        const snap = await getDocs(query(usersRef, where('subfamily', '==', sf), where('status', '==', 'approved')));
        document.getElementById(`stat-${sf}`).textContent = snap.size;
      }

      // Pending
      const pendingSnap = await getDocs(query(usersRef, where('status', '==', 'pending')));
      document.getElementById('stat-pending').textContent = pendingSnap.size;

      // Events
      const eventsSnap = await getDocs(query(collection(this.db, 'events'), where('status', '==', 'upcoming')));
      document.getElementById('stat-events').textContent = eventsSnap.size;

      // Albums
      const albumsSnap = await getDocs(collection(this.db, 'gallery_albums'));
      document.getElementById('stat-albums').textContent = albumsSnap.size;

    } catch (error) {
      console.error('Error loading admin stats:', error);
    }
  }

  async loadMembers() {
    const tbody = document.getElementById('members-tbody');
    if (!tbody) return;

    try {
      const q = query(
        collection(this.db, 'users'),
        orderBy('createdAt', 'desc'),
        limit(100)
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-state">No members found</td></tr>';
        return;
      }

      this.allMembers = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      this.renderMembers(this.allMembers);
    } catch (error) {
      console.error('Error loading members:', error);
      tbody.innerHTML = '<tr><td colspan="8" class="empty-state error">Failed to load members</td></tr>';
    }
  }

  renderMembers(members) {
    const tbody = document.getElementById('members-tbody');
    if (!tbody) return;

    const currentUserId = window.App?.userData?.id;

    tbody.innerHTML = members.map(member => {
      const statusClass = `status-${member.status}`;
      const roleLabel = this.formatRole(member.role);
      const subfamilyLabel = this.formatSubfamily(member.subfamily);
      const canManage = this.canManageMember(member, currentUserId);

      return `
        <tr data-member-id="${member.id}">
          <td>
            <img src="${member.profilePicture || '/images/default-avatar.svg'}" alt="${member.fullName}" class="table-avatar">
          </td>
          <td>
            <div class="member-name-cell">
              <span class="member-name">${member.fullName}</span>
              <span class="member-id">#${member.id.slice(0, 8)}</span>
            </div>
          </td>
          <td><span class="subfamily-badge" style="--badge-color: ${this.getSubfamilyColor(member.subfamily)}">${subfamilyLabel}</span></td>
          <td><span class="role-badge">${roleLabel}</span></td>
          <td><span class="status-badge ${statusClass}">${member.status}</span></td>
          <td>${member.email}</td>
          <td>${member.phone || '-'}</td>
          <td>
            <div class="action-buttons">
              ${canManage && member.status === 'pending' ? `
                <button class="btn btn-icon btn-sm" data-member-action="approve" aria-label="Approve" title="Approve">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                </button>
                <button class="btn btn-icon btn-sm" data-member-action="reject" aria-label="Reject" title="Reject">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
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

  filterMembers() {
    const search = document.getElementById('member-search')?.value.toLowerCase() || '';
    const status = document.getElementById('member-status-filter')?.value;
    const subfamily = document.getElementById('member-subfamily-filter')?.value;
    const role = document.getElementById('member-role-filter')?.value;

    let filtered = this.allMembers || [];

    if (search) {
      filtered = filtered.filter(m =>
        m.fullName.toLowerCase().includes(search) ||
        m.email.toLowerCase().includes(search) ||
        m.phone.includes(search)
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

    const template = document.getElementById('member-action-template');
    if (!template) return;

    const content = template.content.cloneNode(true);
    const message = content.querySelector('#member-action-message');
    const reasonGroup = content.querySelector('#member-action-reason-group');
    const confirmBtn = content.querySelector('#confirm-member-action');

    const actionLabels = {
      approve: 'Approve this member?',
      reject: 'Reject this member?',
      suspend: 'Suspend this member?',
      deactivate: 'Deactivate this member?',
      activate: 'Activate this member?',
      delete: 'Delete this member permanently?'
    };

    message.textContent = actionLabels[action] || 'Perform this action?';
    reasonGroup.style.display = ['reject', 'suspend', 'deactivate', 'delete'].includes(action) ? 'block' : 'none';

    window.App?.managers.modal?.open(content).then(async (confirmed) => {
      if (!confirmed) return;

      const reason = content.querySelector('#member-action-reason')?.value || '';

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
            // Delete user document and auth account (would need admin SDK)
            await deleteDoc(doc(this.db, 'users', memberId));
            window.App?.managers.toast?.success('Member deleted');
            await this.loadMembers();
            await this.loadStats();
            return;
        }

        await updateDoc(doc(this.db, 'users', memberId), updates);
        window.App?.managers.toast?.success(`Member ${action}d`);
        await this.loadMembers();
        await this.loadStats();
      } catch (error) {
        console.error('Member action error:', error);
        window.App?.managers.toast?.error('Failed to perform action');
      }
    });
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
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE' };
    return names[subfamily] || subfamily;
  }

  getSubfamilyColor(subfamily) {
    const colors = { intwari: '#C62828', ingenzi: '#F57C00', isange: '#1976D2' };
    return colors[subfamily] || '#2E7D32';
  }

  switchTab(tab) {
    this.currentTab = tab;
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    document.querySelectorAll('.admin-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${tab}`));
  }
}