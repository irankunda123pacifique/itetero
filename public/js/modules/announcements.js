/* ==========================================================================
   Announcements Manager - Premium Announcements Interface
   ========================================================================== */

import { auth } from '../firebase-config.js';

import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { subscribeVisibleAnnouncements } from '../utils/announcements-query.js?v=46';
import { hasPermission } from '../utils/permissions.js?v=46';
import { fileToCompressedDataUrl } from '../utils/image.js?v=46';
import { openImageLightbox } from '../utils/lightbox.js?v=46';

export class AnnouncementsManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.announcements = [];
    this.unsubscribe = null;
  }

  async getContent() {
    const userData = window.App?.userData;
    const canPublish = hasPermission(userData, 'canPublishNews');

    return `
      <div class="announcements-container">
        <div class="announcements-header">
          <div>
            <h2 data-i18n="announcements">Announcements</h2>
            <p class="announcements-subtitle" data-i18n="latest_announcements">Official communications and updates</p>
          </div>
          ${canPublish ? `
            <button class="btn btn-accent" id="publish-announcement-btn" data-i18n="publish_announcement">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="20" height="20"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span data-i18n="publish_announcement">Publish</span>
            </button>
          ` : ''}
        </div>

        <!-- Filters -->
        <div class="announcements-filters card card-elevated">
          <div class="announcements-filter-lead">
            <span class="announcements-filter-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
            </span>
            <div>
              <h3 class="announcements-filter-title">Filter news</h3>
              <p class="announcements-filter-subtitle">Narrow by audience or status</p>
            </div>
          </div>
          <div class="announcements-filter-controls">
            <div class="filter-group">
              <label class="filter-label" for="audience-filter" data-i18n="audience">Audience</label>
              <div class="select-wrapper">
                <select id="audience-filter" class="form-input filter-select" aria-label="Audience">
                  <option value="all" data-i18n="all_audiences">All Announcements</option>
                  <option value="whole_family" data-i18n="audience_whole_family">Whole Family</option>
                  <option value="intwari" data-i18n="audience_intwari">INTWARI</option>
                  <option value="ingenzi" data-i18n="audience_ingenzi">INGENZI</option>
                  <option value="isange" data-i18n="audience_isange">ISANGE</option>
                  <option value="committee" data-i18n="audience_committee">Committee</option>
                </select>
              </div>
            </div>
            <div class="filter-group">
              <label class="filter-label" for="status-filter" data-i18n="status">Status</label>
              <div class="select-wrapper">
                <select id="status-filter" class="form-input filter-select" aria-label="Status">
                  <option value="all" data-i18n="all_status">All</option>
                  <option value="pinned" data-i18n="pinned">Pinned</option>
                  <option value="recent" data-i18n="recent">Recent</option>
                </select>
              </div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm announcements-filter-reset" id="announcements-filter-reset">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
              Reset
            </button>
          </div>
        </div>

        <!-- Announcements List -->
        <section class="announcements-section" aria-labelledby="announcements-list-title">
          <h3 id="announcements-list-title" class="sr-only" data-i18n="announcements">Announcements</h3>
          <div class="announcements-list" id="announcements-list">
            <div class="skeleton-card announcement-skeleton">
              <div class="skeleton skeleton-title" style="width: 40%;"></div>
              <div class="skeleton skeleton-text"></div>
              <div class="skeleton skeleton-text" style="width: 80%;"></div>
            </div>
            <div class="skeleton-card announcement-skeleton">
              <div class="skeleton skeleton-title" style="width: 40%;"></div>
              <div class="skeleton skeleton-text"></div>
              <div class="skeleton skeleton-text" style="width: 80%;"></div>
            </div>
            <div class="skeleton-card announcement-skeleton">
              <div class="skeleton skeleton-title" style="width: 40%;"></div>
              <div class="skeleton skeleton-text"></div>
              <div class="skeleton skeleton-text" style="width: 80%;"></div>
            </div>
          </div>
        </section>
      </div>

      <!-- Announcement Modal Template -->
      <template id="announcement-modal-template">
        <div class="modal-content announcement-modal">
          <div class="modal-header">
            <h3 id="announcement-modal-title" data-i18n="publish_announcement">Publish Announcement</h3>
            <button class="modal-close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
          </div>
          <form id="announcement-form" class="modal-body">
            <div class="form-group">
              <label for="announcement-title" data-i18n="announcement_title">Title *</label>
              <input type="text" id="announcement-title" name="title" required class="form-input">
            </div>
            <div class="form-group">
              <label for="announcement-content" data-i18n="announcement_content">Content *</label>
              <textarea id="announcement-content" name="content" rows="6" required class="form-input"></textarea>
            </div>
            <div class="form-group">
              <label for="announcement-audience" data-i18n="announcement_audience">Audience *</label>
              <div class="select-wrapper">
                <select id="announcement-audience" name="audience" required class="form-input">
                  <option value="whole_family" data-i18n="audience_whole_family">Whole ITETERO Family</option>
                  <option value="intwari" data-i18n="audience_intwari">INTWARI Only</option>
                  <option value="ingenzi" data-i18n="audience_ingenzi">INGENZI Only</option>
                  <option value="isange" data-i18n="audience_isange">ISANGE Only</option>
                  <option value="committee" data-i18n="audience_committee">Committee Only</option>
                </select>
              </div>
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
              <button type="submit" class="btn btn-accent" data-i18n="publish_announcement">Publish</button>
            </div>
          </form>
        </div>
      </template>
    `;
  }

  async onPageLoad() {
    this.setupEventListeners();
    this.loadAnnouncements();
  }

  cleanup() {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  setupEventListeners() {
    // Filters re-render the cached live list; the listener stays subscribed.
    document.getElementById('audience-filter')?.addEventListener('change', () => this.renderAnnouncements());
    document.getElementById('status-filter')?.addEventListener('change', () => this.renderAnnouncements());
    document.getElementById('announcements-filter-reset')?.addEventListener('click', () => {
      const audience = document.getElementById('audience-filter');
      const status = document.getElementById('status-filter');
      if (audience) audience.value = 'all';
      if (status) status.value = 'all';
      this.renderAnnouncements();
    });

    // Publish button
    document.getElementById('publish-announcement-btn')?.addEventListener('click', () => this.openAnnouncementModal());

    // List delegation: actions first so edit/pin/delete never open the reader.
    document.getElementById('announcements-list')?.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('.announcement-action');
      if (actionBtn) {
        e.stopPropagation();
        const announcementId = actionBtn.closest('.announcement-item')?.dataset.announcementId;
        this.handleAnnouncementAction(actionBtn.dataset.action, announcementId);
        return;
      }

      const item = e.target.closest('.announcement-item');
      if (item) this.openAnnouncementDetail(item.dataset.announcementId);
    });

    document.getElementById('announcements-list')?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const item = e.target.closest('.announcement-item');
      if (!item || e.target.closest('.announcement-action')) return;
      e.preventDefault();
      this.openAnnouncementDetail(item.dataset.announcementId);
    });
  }

  loadAnnouncements() {
    const container = document.getElementById('announcements-list');
    if (!container) return;

    this.unsubscribe?.();
    const userData = window.App?.userData;

    this.unsubscribe = subscribeVisibleAnnouncements(
      this.db,
      userData,
      announcements => {
        this.announcements = announcements;
        this.renderAnnouncements();
      },
      error => {
        console.error('Error loading announcements:', error);
        const list = document.getElementById('announcements-list');
        if (list) list.innerHTML = '<p class="empty-state error" style="padding: var(--space-6);">Failed to load announcements</p>';
      },
      16
    );
  }

  renderAnnouncements() {
    const container = document.getElementById('announcements-list');
    if (!container) return;

    const audienceFilter = document.getElementById('audience-filter')?.value;
    const statusFilter = document.getElementById('status-filter')?.value;
    const userData = window.App?.userData;

    // Filter by audience access
    let announcements = (this.announcements || []).filter(a => this.canViewAnnouncement(a, userData));

    // Apply filters
    if (audienceFilter !== 'all') {
      announcements = announcements.filter(a => a.audience === audienceFilter);
    }
    if (statusFilter === 'pinned') {
      announcements = announcements.filter(a => a.pinned);
    }

    if (announcements.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: var(--space-16);">
          <div class="empty-state-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="32" height="32"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg></div>
          <h4 class="empty-state-title" data-i18n="no_announcements_found">No announcements found</h4>
          <p class="empty-state-description" data-i18n="try_different_filter">Try adjusting your filters</p>
        </div>
      `;
      return;
    }

    container.innerHTML = announcements.map(a => this.renderAnnouncementItem(a, userData)).join('');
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
    const canManage = hasPermission(userData, 'canManageNews');
    const canEdit = isAuthor || canManage;
    const canDelete = isAuthor || canManage;
    const audienceLabels = {
      whole_family: 'Whole Family',
      intwari: 'INTWARI',
      ingenzi: 'INGENZI',
      isange: 'ISANGE',
      committee: 'Committee'
    };
    const audienceColors = {
      whole_family: 'var(--accent-gold)',
      intwari: 'var(--intwari)',
      ingenzi: 'var(--ingenzi)',
      isange: 'var(--isange)',
      committee: 'var(--text-tertiary)'
    };
    const images = (announcement.attachments || [])
      .filter(attachment => attachment && attachment.url && String(attachment.type || '').startsWith('image/'));
    const title = this.escapeHtml(announcement.title || 'Announcement');
    const excerpt = this.escapeHtml(this.truncate(announcement.content || '', 160));

    return `
      <article class="announcement-item announcement-card card card-interactive ${announcement.pinned ? 'pinned' : ''}" data-announcement-id="${announcement.id}" tabindex="0" role="button" aria-label="Open: ${title}">
        ${images.length ? `
          <div class="announcement-card-media">
            <img src="${images[0].url}" alt="${this.escapeAttr(images[0].name || 'Announcement image')}" loading="lazy" decoding="async">
            ${images.length > 1 ? `<span class="announcement-media-count">+${images.length - 1} photo${images.length - 1 !== 1 ? 's' : ''}</span>` : ''}
          </div>
        ` : ''}
        <div class="announcement-card-body">
          <div class="announcement-meta-row">
            ${announcement.pinned ? `<span class="badge badge-primary"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12"><path d="M12 17v5"></path><path d="M19 7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h2"></path><path d="M3 7v14"></path></svg> Pinned</span>` : ''}
            <span class="announcement-audience-badge" style="background: ${audienceColors[announcement.audience] || 'var(--bg-tertiary)'}20; color: ${audienceColors[announcement.audience] || 'var(--text-tertiary)'}; border-color: ${audienceColors[announcement.audience] || 'var(--text-tertiary)'}40;">
              ${audienceLabels[announcement.audience] || announcement.audience}
            </span>
            <time class="announcement-date">${this.formatDate(announcement.createdAt)}</time>
          </div>
          <h4 class="announcement-title">${title}</h4>
          <p class="announcement-excerpt">${excerpt}</p>
          <div class="announcement-footer">
            <span class="announcement-author">By ${this.escapeHtml(announcement.authorName || 'Admin')}</span>
            <div class="announcement-actions">
              ${canEdit ? `
                <button class="btn btn-icon announcement-action" data-action="edit" aria-label="Edit">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                </button>
                <button class="btn btn-icon announcement-action" data-action="${announcement.pinned ? 'unpin' : 'pin'}" aria-label="${announcement.pinned ? 'Unpin' : 'Pin'}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M12 17v5"></path><path d="M19 7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h2"></path><path d="M3 7v14"></path></svg>
                </button>
              ` : ''}
              ${canDelete ? `
                <button class="btn btn-icon announcement-action" data-action="delete" aria-label="Delete">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
              ` : ''}
            </div>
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

    // The form lives in a <template>, so it is only in the document after the
    // modal opens. Bind its handlers here, not in setupEventListeners().
    form.addEventListener('submit', (e) => this.handleAnnouncementSubmit(e));

    const attachInput = content.querySelector('#announcement-attachments');
    const attachBtn = content.querySelector('#attachments-upload-btn');
    const attachName = content.querySelector('.file-name');
    if (attachBtn) attachBtn.addEventListener('click', () => attachInput?.click());
    if (attachInput) attachInput.addEventListener('change', (e) => {
      const files = Array.from(e.target.files);
      if (attachName) attachName.textContent = files.length ? `${files.length} file(s) selected` : 'No files chosen';
    });

    // Committee publishers may address the whole family, their own subfamily,
    // or the committee; only admins can address every audience.
    if (userData && !['super_admin', 'itetero_admin'].includes(userData.role)) {
      audienceSelect.innerHTML = `
        <option value="whole_family">Whole ITETERO Family</option>
        <option value="${userData.subfamily}">${this.formatSubfamily(userData.subfamily)} Only</option>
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

    // Attach images as compressed data URLs so they work without a Storage bucket.
    const attachmentInput = form.querySelector('#announcement-attachments');
    const attachmentFiles = attachmentInput ? Array.from(attachmentInput.files || []) : [];
    const attachments = [];
    let attachmentSize = 0;
    for (const file of attachmentFiles) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const url = await fileToCompressedDataUrl(file, {
          maxSize: 1000,
          quality: 0.7,
          maxLength: 150000
        });
        if (attachmentSize + url.length > 800000) {
          window.App?.managers.toast?.warning?.('Some images were skipped because of the size limit');
          break;
        }
        attachmentSize += url.length;
        attachments.push({ name: file.name, type: file.type, url });
      } catch (error) {
        console.warn('Could not attach image:', error);
      }
    }

    const announcementData = {
      title: formData.get('title'),
      content: formData.get('content'),
      audience: formData.get('audience'),
      pinned: formData.get('pinned') === 'on',
      authorId: userData.id,
      authorName: userData.fullName,
      attachments,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    try {
      if (form.dataset.announcementId) {
        const updates = {
          title: announcementData.title,
          content: announcementData.content,
          pinned: announcementData.pinned,
          updatedAt: serverTimestamp()
        };
        if (attachments.length) {
          const existingSnap = await getDoc(doc(this.db, 'announcements', form.dataset.announcementId));
          const existing = existingSnap.exists() ? (existingSnap.data().attachments || []) : [];
          updates.attachments = existing.concat(attachments);
        }
        if (hasPermission(userData, 'canManageNews')) {
          updates.audience = announcementData.audience;
        }
        await updateDoc(doc(this.db, 'announcements', form.dataset.announcementId), updates);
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
          }
          break;
      }
    } catch (error) {
      console.error('Announcement action error:', error);
      window.App?.managers.toast?.error('Failed to perform action');
    }
  }

  async openAnnouncementDetail(announcementId) {
    try {
      // Prefer the already-subscribed list so opening a card is instant.
      // Only fall back to a network read when the item is not cached.
      let announcement = (this.announcements || []).find(item => item.id === announcementId);
      if (!announcement) {
        const snap = await getDoc(doc(this.db, 'announcements', announcementId));
        if (!snap.exists()) {
          window.App?.managers.toast?.error('This announcement is no longer available');
          return;
        }
        announcement = { id: snap.id, ...snap.data() };
      }
      const userData = window.App?.userData;
      const isAuthor = announcement.authorId === userData?.id;
      const canManage = hasPermission(userData, 'canManageNews');
      const images = (announcement.attachments || [])
        .filter(attachment => attachment && attachment.url && String(attachment.type || '').startsWith('image/'));
      const audienceLabels = {
        whole_family: 'Whole Family',
        intwari: 'INTWARI',
        ingenzi: 'INGENZI',
        isange: 'ISANGE',
        committee: 'Committee'
      };
      const contentHtml = this.escapeHtml(announcement.content || '').replace(/\n/g, '<br>');

      const html = `
        <div class="announcement-detail">
          <div class="announcement-detail-meta">
            <span class="announcement-audience-badge">${audienceLabels[announcement.audience] || announcement.audience}</span>
            <span>By ${this.escapeHtml(announcement.authorName || 'Admin')}</span>
            <time>${this.formatDate(announcement.createdAt)}</time>
          </div>
          ${images.length ? `
            <div class="announcement-detail-images">
              ${images.map(image => `
                <button type="button" class="announcement-detail-image" aria-label="Open photo">
                  <img src="${image.url}" alt="${this.escapeAttr(image.name || 'Announcement image')}" loading="lazy">
                </button>
              `).join('')}
            </div>
          ` : ''}
          <div class="announcement-detail-text">${contentHtml}</div>
          ${(isAuthor || canManage) ? `
            <div class="announcement-detail-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-detail-action="edit">Edit</button>
              <button type="button" class="btn btn-secondary btn-sm" data-detail-action="${announcement.pinned ? 'unpin' : 'pin'}">${announcement.pinned ? 'Unpin' : 'Pin'}</button>
              <button type="button" class="btn btn-danger btn-sm" data-detail-action="delete">Delete</button>
            </div>
          ` : ''}
        </div>
      `;

      window.App?.managers.modal?.open(html, { title: announcement.title || 'Announcement' });

      const modal = window.App?.managers.modal?.currentModal;
      modal?.querySelectorAll('.announcement-detail-image img').forEach(img => {
        img.addEventListener('click', () => openImageLightbox(img.src, img.alt));
      });
      modal?.querySelectorAll('[data-detail-action]').forEach(button => {
        button.addEventListener('click', async () => {
          const action = button.dataset.detailAction;
          window.App?.managers.modal?.close();
          await this.handleAnnouncementAction(action, announcement.id);
        });
      });
    } catch (error) {
      console.error('Error opening announcement:', error);
      window.App?.managers.toast?.error('Could not open this announcement');
    }
  }

  async sendNotifications(announcementData) {
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Please sign in again to send notifications.');

      const idToken = await user.getIdToken();
      const response = await fetch('https://itetero-notifications.paccy322.workers.dev/', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${idToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: announcementData.title,
          body: announcementData.content,
          audience: announcementData.audience
        })
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Notification delivery failed.');
      }

      window.App?.managers.toast?.success(`Push notifications sent to ${result.sent} device(s).`);
    } catch (error) {
      console.error('Announcement push notification error:', error);
      window.App?.managers.toast?.error(error.message || 'Announcement published, but push notifications could not be sent.');
    }
  }

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' };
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

  escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[character]));
  }

  escapeAttr(value) {
    return this.escapeHtml(value);
  }
}