/* ==========================================================================
   Announcements Manager
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  arrayUnion,
  arrayRemove
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export class AnnouncementsManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
  }

  async getContent() {
    const userData = window.App?.userData;
    const canPublish = userData && ['super_admin', 'itetero_admin', 'subfamily_leader', 'committee_member'].includes(userData.role);

    return `
      <div class="announcements-container">
        <div class="announcements-header">
          <div>
            <h2 data-i18n="announcements">Announcements</h2>
            <p class="announcements-subtitle" data-i18n="latest_announcements">Official communications and updates</p>
          </div>
          ${canPublish ? `
            <button class="btn btn-primary" id="publish-announcement-btn" data-i18n="publish_announcement">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Publish
            </button>
          ` : ''}
        </div>

        <!-- Filters -->
        <div class="announcements-filters">
          <div class="filter-group">
            <select id="audience-filter" aria-label="Audience">
              <option value="all" data-i18n="all_audiences">All Announcements</option>
              <option value="whole_family" data-i18n="audience_whole_family">Whole Family</option>
              <option value="intwari" data-i18n="audience_intwari">INTWARI</option>
              <option value="ingenzi" data-i18n="audience_ingenzi">INGENZI</option>
              <option value="isange" data-i18n="audience_isange">ISANGE</option>
              <option value="committee" data-i18n="audience_committee">Committee</option>
            </select>
          </div>
          <div class="filter-group">
            <select id="status-filter" aria-label="Status">
              <option value="all" data-i18n="all_status">All</option>
              <option value="pinned" data-i18n="pinned">Pinned</option>
              <option value="recent" data-i18n="recent">Recent</option>
            </select>
          </div>
        </div>

        <!-- Announcements List -->
        <section class="announcements-section" aria-labelledby="announcements-list-title">
          <h3 id="announcements-list-title" class="sr-only" data-i18n="announcements">Announcements</h3>
          <div class="announcements-list" id="announcements-list">
            <div class="loading-placeholder">Loading announcements...</div>
          </div>
        </section>
      </div>

      <!-- Announcement Modal Template -->
      <template id="announcement-modal-template">
        <div class="modal-content announcement-modal">
          <div class="modal-header">
            <h3 id="announcement-modal-title" data-i18n="publish_announcement">Publish Announcement</h3>
            <button class="modal-close" aria-label="Close">×</button>
          </div>
          <form id="announcement-form" class="modal-body">
            <div class="form-group">
              <label for="announcement-title" data-i18n="announcement_title">Title *</label>
              <input type="text" id="announcement-title" name="title" required>
            </div>
            <div class="form-group">
              <label for="announcement-content" data-i18n="announcement_content">Content *</label>
              <textarea id="announcement-content" name="content" rows="6" required></textarea>
            </div>
            <div class="form-group">
              <label for="announcement-audience" data-i18n="announcement_audience">Audience *</label>
              <select id="announcement-audience" name="audience" required>
                <option value="whole_family" data-i18n="audience_whole_family">Whole ITETERO Family</option>
                <option value="intwari" data-i18n="audience_intwari">INTWARI Only</option>
                <option value="ingenzi" data-i18n="audience_ingenzi">INGENZI Only</option>
                <option value="isange" data-i18n="audience_isange">ISANGE Only</option>
                <option value="committee" data-i18n="audience_committee">Committee Only</option>
              </select>
            </div>
            <div class="form-group">
              <label for="announcement-attachments" data-i18n="attach_document">Attachments</label>
              <div class="file-upload">
                <input type="file" id="announcement-attachments" name="attachments" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" multiple hidden>
                <button type="button" class="btn btn-outline" id="attachments-upload-btn" data-i18n="attach_document">Attach Files</button>
                <span class="file-name" data-i18n="no_file_chosen">No files chosen</span>
              </div>
            </div>
            <div class="form-group checkbox-group">
              <label class="checkbox-wrapper">
                <input type="checkbox" name="pinned" id="announcement-pinned">
                <span class="checkmark"></span>
                <span data-i18n="pin_announcement">Pin this announcement</span>
              </label>
            </div>
            <div class="form-group checkbox-group">
              <label class="checkbox-wrapper">
                <input type="checkbox" name="sendNotifications" id="announcement-notifications" checked>
                <span class="checkmark"></span>
                <span data-i18n="send_notifications">Send Notifications</span>
              </label>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-modal-close data-i18n="cancel">Cancel</button>
              <button type="submit" class="btn btn-primary" data-i18n="publish_announcement">Publish</button>
            </div>
          </form>
        </div>
      </template>

      <!-- Announcement Detail Modal Template -->
      <template id="announcement-detail-template">
        <div class="modal-content announcement-detail-modal">
          <div class="modal-header">
            <h3 id="announcement-detail-title"></h3>
            <button class="modal-close" aria-label="Close">×</button>
          </div>
          <div class="modal-body">
            <div class="announcement-detail-content" id="announcement-detail-content"></div>
            <div class="announcement-actions" id="announcement-actions"></div>
          </div>
        </div>
      </template>
    `;
  }

  async onPageLoad() {
    this.setupEventListeners();
    await this.loadAnnouncements();
  }

  setupEventListeners() {
    // Filters
    document.getElementById('audience-filter')?.addEventListener('change', () => this.loadAnnouncements());
    document.getElementById('status-filter')?.addEventListener('change', () => this.loadAnnouncements());

    // Publish button
    document.getElementById('publish-announcement-btn')?.addEventListener('click', () => this.openAnnouncementModal());

    // Form
    document.getElementById('announcement-form')?.addEventListener('submit', (e) => this.handleAnnouncementSubmit(e));

    // Attachments
    const attachInput = document.getElementById('announcement-attachments');
    const attachBtn = document.getElementById('attachments-upload-btn');
    const attachName = document.querySelector('#announcement-form .file-name');
    if (attachBtn) attachBtn.addEventListener('click', () => attachInput?.click());
    if (attachInput) attachInput.addEventListener('change', (e) => {
      const files = Array.from(e.target.files);
      if (attachName) attachName.textContent = files.length ? `${files.length} file(s) selected` : 'No files chosen';
    });

    // List delegation
    document.getElementById('announcements-list')?.addEventListener('click', (e) => {
      const item = e.target.closest('.announcement-item');
      if (item && !e.target.closest('.announcement-action')) {
        this.openAnnouncementDetail(item.dataset.announcementId);
      }

      const actionBtn = e.target.closest('.announcement-action');
      if (actionBtn) {
        e.stopPropagation();
        const announcementId = actionBtn.closest('.announcement-item')?.dataset.announcementId;
        const action = actionBtn.dataset.action;
        this.handleAnnouncementAction(action, announcementId);
      }
    });
  }

  async loadAnnouncements() {
    const container = document.getElementById('announcements-list');
    if (!container) return;

    const audienceFilter = document.getElementById('audience-filter')?.value;
    const statusFilter = document.getElementById('status-filter')?.value;
    const userData = window.App?.userData;

    try {
      let q = query(
        collection(this.db, 'announcements'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );

      const snapshot = await getDocs(q);
      let announcements = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      // Filter by audience access
      announcements = announcements.filter(a => this.canViewAnnouncement(a, userData));

      // Apply filters
      if (audienceFilter !== 'all') {
        announcements = announcements.filter(a => a.audience === audienceFilter);
      }
      if (statusFilter === 'pinned') {
        announcements = announcements.filter(a => a.pinned);
      }

      if (announcements.length === 0) {
        container.innerHTML = '<p class="empty-state" data-i18n="no_announcements_found">No announcements found</p>';
        return;
      }

      container.innerHTML = announcements.map(a => this.renderAnnouncementItem(a, userData)).join('');
    } catch (error) {
      console.error('Error loading announcements:', error);
      container.innerHTML = '<p class="empty-state error">Failed to load announcements</p>';
    }
  }

  canViewAnnouncement(announcement, userData) {
    if (!userData) return false;
    const { audience } = announcement;
    if (audience === 'whole_family') return userData.status === 'approved';
    if (audience === 'committee') return userData.committeeMember === true;
    if (['intwari', 'ingenzi', 'isange'].includes(audience)) {
      return userData.subfamily === audience && userData.status === 'approved';
    }
    return false;
  }

  renderAnnouncementItem(announcement, userData) {
    const isAuthor = userData && announcement.authorId === userData.id;
    const isAdmin = userData && ['super_admin', 'itetero_admin'].includes(userData.role);
    const canEdit = isAuthor || isAdmin;
    const audienceLabels = {
      whole_family: 'Whole Family',
      intwari: 'INTWARI',
      ingenzi: 'INGENZI',
      isange: 'ISANGE',
      committee: 'Committee'
    };

    return `
      <article class="announcement-item ${announcement.pinned ? 'pinned' : ''}" data-announcement-id="${announcement.id}">
        <div class="announcement-header">
          ${announcement.pinned ? '<span class="pinned-badge" data-i18n="pinned">📌 Pinned</span>' : ''}
          <span class="announcement-audience">${audienceLabels[announcement.audience] || announcement.audience}</span>
          <time class="announcement-date">${this.formatDate(announcement.createdAt)}</time>
        </div>
        <h4 class="announcement-title">${announcement.title}</h4>
        <p class="announcement-excerpt">${this.truncate(announcement.content, 200)}</p>
        <div class="announcement-footer">
          <span class="announcement-author">By ${announcement.authorName || 'Admin'}</span>
          <div class="announcement-actions">
            ${canEdit ? `
              <button class="btn btn-icon announcement-action" data-action="edit" aria-label="Edit">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                </svg>
              </button>
              <button class="btn btn-icon announcement-action" data-action="${announcement.pinned ? 'unpin' : 'pin'}" aria-label="${announcement.pinned ? 'Unpin' : 'Pin'}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 17v5"></path>
                  <path d="M19 7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h2"></path>
                  <path d="M3 7v14"></path>
                </svg>
              </button>
            ` : ''}
            <button class="btn btn-icon announcement-action" data-action="delete" aria-label="Delete">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        </div>
      </article>
    `;
  }

  openAnnouncementModal(announcement = null) {
    const template = document.getElementById('announcement-modal-template');
    if (!template) return;

    const content = template.content.cloneNode(true);
    const form = content.querySelector('#announcement-form');
    const audienceSelect = content.querySelector('#announcement-audience');
    const userData = window.App?.userData;

    // Restrict audience options based on role
    if (userData?.role === 'subfamily_leader') {
      audienceSelect.innerHTML = `
        <option value="${userData.subfamily}">${this.formatSubfamily(userData.subfamily)} Only</option>
      `;
    } else if (userData?.role === 'committee_member') {
      audienceSelect.innerHTML = `
        <option value="committee">Committee Only</option>
      `;
    }

    if (announcement) {
      content.querySelector('#announcement-modal-title').textContent = 'Edit Announcement';
      form.querySelector('[name="title"]').value = announcement.title;
      form.querySelector('[name="content"]').value = announcement.content;
      form.querySelector('[name="audience"]').value = announcement.audience;
      form.querySelector('[name="pinned"]').checked = announcement.pinned || false;
      form.dataset.announcementId = announcement.id;
    }

    window.App?.managers.modal?.open(content);
  }

  async handleAnnouncementSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const userData = window.App?.userData;
    if (!userData) return;

    const announcementData = {
      title: formData.get('title'),
      content: formData.get('content'),
      audience: formData.get('audience'),
      pinned: formData.get('pinned') === 'on',
      authorId: userData.id,
      authorName: userData.fullName,
      attachments: [], // Would upload files
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    try {
      if (form.dataset.announcementId) {
        await updateDoc(doc(this.db, 'announcements', form.dataset.announcementId), announcementData);
        window.App?.managers.toast?.success('Announcement updated');
      } else {
        await addDoc(collection(this.db, 'announcements'), announcementData);
        window.App?.managers.toast?.success('Announcement published');

        // Send notifications if checked
        if (formData.get('sendNotifications') === 'on') {
          this.sendNotifications(announcementData);
        }
      }
      window.App?.managers.modal?.close();
      await this.loadAnnouncements();
    } catch (error) {
      console.error('Error saving announcement:', error);
      window.App?.managers.toast?.error('Failed to save announcement');
    }
  }

  async handleAnnouncementAction(action, announcementId) {
    try {
      switch (action) {
        case 'edit':
          const docSnap = await getDoc(doc(this.db, 'announcements', announcementId));
          if (docSnap.exists()) this.openAnnouncementModal({ id: announcementId, ...docSnap.data() });
          break;
        case 'pin':
        case 'unpin':
          await updateDoc(doc(this.db, 'announcements', announcementId), {
            pinned: action === 'pin'
          });
          window.App?.managers.toast?.success(action === 'pin' ? 'Announcement pinned' : 'Announcement unpinned');
          break;
        case 'delete':
          if (await window.App?.managers.modal?.confirm('Delete this announcement?')) {
            await deleteDoc(doc(this.db, 'announcements', announcementId));
            window.App?.managers.toast?.success('Announcement deleted');
            await this.loadAnnouncements();
          }
          break;
      }
    } catch (error) {
      console.error('Announcement action error:', error);
      window.App?.managers.toast?.error('Failed to perform action');
    }
  }

  openAnnouncementDetail(announcementId) {
    // Implementation would open detailed view
    window.App?.managers.toast?.info('Announcement detail view coming soon');
  }

  async sendNotifications(announcementData) {
    // Implementation would send push notifications to relevant users
    console.log('Sending notifications for:', announcementData.title);
  }

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE' };
    return names[subfamily] || subfamily;
  }

  formatDate(timestamp) {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  truncate(text, length) {
    if (!text) return '';
    return text.length > length ? text.substring(0, length) + '...' : text;
  }
}