/* ==========================================================================
   Gallery Manager - Premium Gallery Interface
   ========================================================================== */

import {
  collection,
  query,
  orderBy,
  limit,
  startAfter,
  where,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  writeBatch,
  arrayUnion,
  arrayRemove
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { ref, uploadBytes, getDownloadURL, deleteObject } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';
import { hasPermission } from '../utils/permissions.js?v=47';
import { fileToCompressedDataUrl } from '../utils/image.js?v=47';
import { sendIteteroPush } from '../utils/push-notifications.js?v=2';

const GALLERY_PAGE_SIZE = 24;

export class GalleryManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.media = [];
    this.lastDoc = null;
    this.hasMore = false;
    this.loadingMore = false;
    this.usernameCache = new Map();
  }

  async getContent() {
    const userData = window.App?.userData;
    const canUpload = hasPermission(userData, 'canUploadGallery');

    return `
      <div class="gallery-container">
        <div class="gallery-header">
          <div>
            <h2 data-i18n="gallery">Gallery</h2>
            <p class="gallery-subtitle" data-i18n="recent_gallery">Family memories and moments</p>
          </div>
          <div class="gallery-actions">
            ${canUpload ? `
              <button class="btn btn-accent" id="upload-media-btn" data-i18n="upload_photo">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                <span data-i18n="upload_photo">Upload</span>
              </button>
            ` : ''}
          </div>
        </div>

        <!-- Filters -->
        <div class="gallery-filters card card-elevated">
          <div class="filter-group">
            <label for="subfamily-filter" class="sr-only" data-i18n="subfamily_filter">Subfamily</label>
            <div class="select-wrapper">
              <select id="subfamily-filter" aria-label="Subfamily">
                <option value="all" data-i18n="all_subfamilies">All Subfamilies</option>
                <option value="intwari" data-i18n="intwari">INTWARI</option>
                <option value="ingenzi" data-i18n="ingenzi">INGENZI</option>
                <option value="isange" data-i18n="isange">ISANGE</option>
              </select>
            </div>
          </div>
          <div class="filter-group">
            <label for="media-type-filter" class="sr-only" data-i18n="media_type">Media Type</label>
            <div class="select-wrapper">
              <select id="media-type-filter" aria-label="Media Type">
                <option value="all" data-i18n="all_media">All Media</option>
                <option value="image" data-i18n="photos">Photos</option>
                <option value="video" data-i18n="videos">Videos</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Media Grid -->
        <section class="gallery-section" aria-labelledby="media-title">
          <div class="section-header">
            <h3 id="media-title" class="section-title" data-i18n="photos_videos">Photos & Videos</h3>
            <span class="section-count" id="media-count">0</span>
          </div>
          <div class="grid grid-auto media-grid" id="media-grid">
            ${Array(8).fill('<div class="skeleton-card media-skeleton"><div class="skeleton" style="height: 200px; border-radius: var(--radius-lg) var(--radius-lg) 0 0;"></div></div>').join('')}
          </div>
          <div class="directory-more" style="margin-top: var(--space-6); text-align: center;">
            <button type="button" class="btn btn-secondary hidden" id="gallery-load-more">Load more photos</button>
          </div>
        </section>
      </div>

      <!-- Media Viewer Modal Template -->
      <template id="media-viewer-template">
        <div class="modal-content media-viewer">
          <div class="modal-header">
            <h3 id="media-viewer-title"></h3>
            <button class="modal-close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
          </div>
          <div class="modal-body">
            <div class="media-viewer-container" id="media-viewer-container"></div>
            <div class="media-info" id="media-info"></div>
            <div class="media-comments" id="media-comments">
              <h4 data-i18n="comments">Comments</h4>
              <div class="comments-list" id="comments-list"></div>
              <form class="add-comment-form" id="add-comment-form">
                <input type="text" name="comment" placeholder="Add a comment..." required class="form-input">
                <button type="submit" class="btn btn-accent btn-sm" data-i18n="post_comment">Post</button>
              </form>
            </div>
          </div>
        </div>
      </template>
    `;
  }

  async onPageLoad() {
    this.setupEventListeners();
    await this.loadMedia();
  }

  setupEventListeners() {
    // Upload media
    document.getElementById('upload-media-btn')?.addEventListener('click', () => this.openUploadModal());

    // Filters
    document.getElementById('subfamily-filter')?.addEventListener('change', () => this.loadMedia(true));
    document.getElementById('media-type-filter')?.addEventListener('change', () => this.loadMedia(true));
    document.getElementById('gallery-load-more')?.addEventListener('click', () => this.loadMedia(false));

    // Media grid delegation
    document.getElementById('media-grid')?.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-action]');

      if (actionBtn?.dataset.action === 'like') {
        e.stopPropagation();
        this.toggleLike(actionBtn.dataset.likeMediaId, actionBtn);
        return;
      }

      const post = e.target.closest('.media-post');
      if (post) {
        if (actionBtn?.dataset.action === 'delete') {
          e.stopPropagation();
          this.deleteMediaPost(post.dataset.postId);
          return;
        }
        if (actionBtn?.dataset.action === 'edit') {
          e.stopPropagation();
          this.editMediaPost(post.dataset.postId);
          return;
        }
        const slide = e.target.closest('[data-media-id]');
        this.openMediaViewer(slide?.dataset.mediaId || post.dataset.mediaId);
        return;
      }

      const mediaItem = e.target.closest('.media-item');
      if (!mediaItem) return;

      if (actionBtn?.dataset.action === 'delete') {
        e.stopPropagation();
        this.deleteMedia(mediaItem.dataset.mediaId);
        return;
      }
      if (actionBtn?.dataset.action === 'edit') {
        e.stopPropagation();
        this.editMedia(mediaItem.dataset.mediaId);
        return;
      }
      this.openMediaViewer(mediaItem.dataset.mediaId);
    });
  }

  async loadMedia(reset = true) {
    const container = document.getElementById('media-grid');
    const moreBtn = document.getElementById('gallery-load-more');
    if (!container || (this.loadingMore && !reset)) return;

    const subfamilyFilter = document.getElementById('subfamily-filter')?.value || 'all';
    const typeFilter = document.getElementById('media-type-filter')?.value || 'all';

    if (reset) {
      this.media = [];
      this.lastDoc = null;
      this.hasMore = false;
    }

    this.loadingMore = true;
    if (moreBtn) moreBtn.disabled = true;

    try {
      const constraints = [orderBy('createdAt', 'desc')];
      if (this.lastDoc) constraints.push(startAfter(this.lastDoc));
      constraints.push(limit(GALLERY_PAGE_SIZE + 1));

      let snapshot;
      try {
        snapshot = await getDocs(query(collection(this.db, 'gallery_media'), ...constraints));
      } catch (err) {
        if (err.code === 'failed-precondition') {
          snapshot = await getDocs(query(collection(this.db, 'gallery_media'), limit(GALLERY_PAGE_SIZE)));
        } else {
          throw err;
        }
      }

      const docs = snapshot.docs;
      this.hasMore = docs.length > GALLERY_PAGE_SIZE;
      const page = this.hasMore ? docs.slice(0, GALLERY_PAGE_SIZE) : docs;
      this.lastDoc = page.length ? page[page.length - 1] : this.lastDoc;

      const batch = page.map(d => ({ id: d.id, ...d.data() }));
      await this.resolveUploaderUsernames(batch);
      const existingIds = new Set(this.media.map(m => m.id));
      batch.forEach(item => {
        if (!existingIds.has(item.id)) this.media.push(item);
      });

      const timeOf = item => {
        const value = item.createdAt;
        if (!value) return Date.now();
        if (typeof value.toMillis === 'function') return value.toMillis();
        if (typeof value.seconds === 'number') return value.seconds * 1000;
        return 0;
      };
      this.media.sort((a, b) => timeOf(b) - timeOf(a));

      let media = this.media;
      if (subfamilyFilter !== 'all') {
        media = media.filter(m => m.subfamily === subfamilyFilter);
      }
      if (typeFilter !== 'all') {
        media = media.filter(m => m.type === typeFilter);
      }

      if (moreBtn) {
        moreBtn.classList.toggle('hidden', !this.hasMore);
      }

      if (media.length === 0) {
        container.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1; padding: var(--space-12);">
            <div class="empty-state-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="32" height="32"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg></div>
            <h4 class="empty-state-title" data-i18n="no_media_found">No media found</h4>
            <p class="empty-state-description" data-i18n="try_different_filter">Try adjusting your filters</p>
          </div>
        `;
        const emptyCountEl = document.getElementById('media-count');
        if (emptyCountEl) emptyCountEl.textContent = '0 items';
        return;
      }

      container.innerHTML = this.groupMedia(media)
        .map(group => group.length > 1 ? this.renderMediaPost(group) : this.renderMediaItem(group[0]))
        .join('');
      const mediaCountEl = document.getElementById('media-count');
      if (mediaCountEl) mediaCountEl.textContent = `${media.length} item${media.length !== 1 ? 's' : ''}`;
    } catch (error) {
      console.error('Error loading media:', error);
      if (reset) {
        container.innerHTML = '<p class="empty-state error" style="grid-column: 1 / -1; padding: var(--space-6);">Failed to load media</p>';
      }
    } finally {
      this.loadingMore = false;
      if (moreBtn) moreBtn.disabled = false;
    }
  }

  async resolveUploaderUsernames(items) {
    const currentUser = window.App?.userData;
    const validUsername = value => typeof value === 'string' && /^[a-z0-9._-]{3,20}$/.test(value.trim());
    items.forEach(item => {
      if (!item.uploadedBy) return;
      if (currentUser?.id === item.uploadedBy && validUsername(currentUser.username)) {
        item.uploaderUsername = currentUser.username.trim().toLowerCase();
      } else if (validUsername(item.uploaderUsername)) {
        item.uploaderUsername = item.uploaderUsername.trim().toLowerCase();
      } else {
        // Never expose legacy real-name publisher fields.
        item.uploaderUsername = 'ITETERO member';
      }
    });

    // Admins can safely migrate legacy gallery posts once, replacing old
    // real-name labels with the usernames from the protected users records.
    if (['super_admin', 'itetero_admin'].includes(currentUser?.role) &&
        !this.usernameMigrationDone && hasPermission(currentUser, 'canManageGallery')) {
      this.usernameMigrationDone = true;
      try {
        const users = await getDocs(query(collection(this.db, 'users'), limit(200)));
        const usernames = new Map(users.docs.map(profile => [
          profile.id,
          String(profile.data().username || '').trim().toLowerCase()
        ]));
        const updates = items.filter(item => {
          const username = usernames.get(item.uploadedBy);
          return validUsername(username) && item.uploaderUsername !== username;
        });
        for (let i = 0; i < updates.length; i += 400) {
          const batch = writeBatch(this.db);
          updates.slice(i, i + 400).forEach(item => {
            const username = usernames.get(item.uploadedBy);
            item.uploaderUsername = username;
            batch.update(doc(this.db, 'gallery_media', item.id), { uploaderUsername: username });
          });
          await batch.commit();
        }
      } catch (error) {
        console.warn('Could not migrate gallery usernames:', error);
        this.usernameMigrationDone = false;
      }
    }
  }

  groupMedia(media) {
    const groups = [];
    const byPost = new Map();
    (media || []).forEach(item => {
      if (!item.postId) {
        groups.push([item]);
        return;
      }
      if (byPost.has(item.postId)) {
        byPost.get(item.postId).push(item);
        return;
      }
      const group = [item];
      byPost.set(item.postId, group);
      groups.push(group);
    });
    return groups;
  }

  renderMediaPost(group) {
    const userData = window.App?.userData;
    const first = group[0];
    const canDelete = hasPermission(userData, 'canManageGallery') ||
      (userData && group.some(item => item.uploadedBy === userData.id));
    const slides = group
      .map((item, index) => `
        <div class="media-slide" data-media-id="${item.id}" data-index="${index}">
          ${item.type === 'video'
            ? `<video src="${item.url}" muted playsinline preload="metadata" class="media-video"></video>`
            : `<img src="${item.thumbnailUrl || item.url}" alt="${this.escapeHtml(item.caption || 'Photo')}" loading="lazy" decoding="async" class="media-image">`}
          ${this.renderLikeButton(item, 'btn btn-icon media-slide-like')}
        </div>
      `)
      .join('');

    return `
      <div class="media-item media-post card card-elevated" data-post-id="${this.escapeHtml(first.postId)}" data-media-id="${first.id}">
        <div class="media-carousel" aria-label="Photo post">
          ${slides}
        </div>
        <span class="media-post-count">${group.length} photos</span>
        <div class="media-overlay">
          ${canDelete ? `
            <button class="btn btn-icon" data-action="edit" aria-label="Edit caption">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            </button>
            <button class="btn btn-icon" data-action="delete" aria-label="Delete post">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
          ` : ''}
        </div>
        <div class="media-caption">
          <p>${first.caption ? this.escapeHtml(first.caption) : ''}</p>
          <span class="media-meta">${this.escapeHtml(first.uploaderUsername || 'ITETERO member')} • ${this.formatRelativeTime(first.createdAt)}</span>
        </div>
        <div class="media-footer">
          ${this.renderLikeButton(first, 'btn btn-ghost media-like media-like-inline')}
        </div>
      </div>
    `;
  }

  renderMediaItem(item) {
    const isVideo = item.type === 'video';
    const url = item.thumbnailUrl || item.url;
    const userData = window.App?.userData;
    const canDelete = hasPermission(userData, 'canManageGallery') ||
      (userData && item.uploadedBy === userData.id);

    return `
      <div class="media-item card card-elevated card-interactive ${isVideo ? 'video' : ''}" data-media-id="${item.id}">
        <div class="media-thumbnail">
          ${isVideo ? `<video src="${url}" muted playsinline preload="metadata" class="media-video"></video>` : `<img src="${url}" alt="${this.escapeHtml(item.caption || 'Media')}" loading="lazy" decoding="async" class="media-image">`}
          ${isVideo ? '<div class="video-play-icon"><svg viewBox="0 0 24 24" fill="currentColor" width="48" height="48"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg></div>' : ''}
        </div>
        <div class="media-overlay">
          <button class="btn btn-icon" data-action="view" aria-label="View">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
          </button>
          ${this.renderLikeButton(item)}
          ${canDelete ? `
            <button class="btn btn-icon" data-action="edit" aria-label="Edit caption">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            </button>
            <button class="btn btn-icon" data-action="delete" aria-label="Delete">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
          ` : ''}
        </div>
        <div class="media-caption">
          <p>${this.escapeHtml(item.caption || '')}</p>
          <span class="media-meta">${this.escapeHtml(item.uploaderUsername || 'ITETERO member')} • ${this.formatRelativeTime(item.createdAt)}</span>
        </div>
        <div class="media-footer">
          ${this.renderLikeButton(item, 'btn btn-ghost media-like media-like-inline')}
        </div>
      </div>
    `;
  }

  renderLikeButton(item, className = 'btn btn-icon') {
    const uid = window.App?.userData?.id;
    const likes = Array.isArray(item.likes) ? item.likes : [];
    const liked = Boolean(uid && likes.includes(uid));

    return `
      <button type="button" class="${className} media-like${liked ? ' liked' : ''}" data-action="like" data-like-media-id="${item.id}" aria-label="${liked ? 'Unlike' : 'Like'}" aria-pressed="${liked}">
        <svg viewBox="0 0 24 24" fill="${liked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
        <span class="like-count">${likes.length}</span>
      </button>
    `;
  }

  async toggleLike(mediaId) {
    const userData = window.App?.userData;
    if (!userData?.id || !mediaId) return;

    const media = this.media.find(item => item.id === mediaId);
    if (!media) return;

    const current = Array.isArray(media.likes) ? media.likes : [];
    const liked = current.includes(userData.id);
    const next = liked ? current.filter(id => id !== userData.id) : [...current, userData.id];

    media.likes = next;
    this.applyLikeState(mediaId, next);

    try {
      await updateDoc(doc(this.db, 'gallery_media', mediaId), {
        likes: liked ? arrayRemove(userData.id) : arrayUnion(userData.id)
      });
    } catch (error) {
      console.error('Error updating like:', error);
      media.likes = current;
      this.applyLikeState(mediaId, current);
      window.App?.managers.toast?.error('Could not update like');
    }
  }

  applyLikeState(mediaId, likes) {
    const uid = window.App?.userData?.id;
    const liked = Boolean(uid && likes.includes(uid));

    document.querySelectorAll('[data-like-media-id]').forEach(button => {
      if (button.dataset.likeMediaId !== mediaId) return;
      button.classList.toggle('liked', liked);
      button.setAttribute('aria-pressed', String(liked));
      button.setAttribute('aria-label', liked ? 'Unlike' : 'Like');
      button.querySelector('svg')?.setAttribute('fill', liked ? 'currentColor' : 'none');
      const count = button.querySelector('.like-count');
      if (count) count.textContent = likes.length;
    });
  }

  openUploadModal() {
    const userData = window.App?.userData;
    if (!hasPermission(userData, 'canUploadGallery')) {
      window.App?.managers.toast?.error('You do not have permission to upload media');
      return;
    }

    window.App?.managers.modal?.open(`
      <form id="gallery-upload-form">
        <div class="form-group">
          <label for="gallery-file">Photos or video *</label>
          <input type="file" id="gallery-file" accept="image/*,video/*" multiple required class="form-input">
          <small class="form-hint">Choose up to 3 photos to publish them as one post you can swipe through. Images are compressed automatically.</small>
        </div>
        <div class="form-group">
          <label for="gallery-caption">Caption</label>
          <input type="text" id="gallery-caption" maxlength="160" class="form-input" placeholder="Describe this memory">
        </div>
        <div class="form-group">
          <label for="gallery-subfamily">Subfamily</label>
          <div class="select-wrapper">
            <select id="gallery-subfamily" class="form-input">
              <option value="">All</option>
              <option value="intwari">INTWARI</option>
              <option value="ingenzi">INGENZI</option>
              <option value="isange">ISANGE</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-accent btn-full" id="gallery-upload-submit">Upload</button>
      </form>
    `, { title: 'Upload Photo' });

    const uploadForm = document.getElementById('gallery-upload-form');
    uploadForm?.addEventListener('submit', (e) => this.handleUploadSubmit(e));

    uploadForm?.querySelector('#gallery-file')?.addEventListener('change', (e) => {
      const count = e.target.files?.length || 0;
      if (count > 3) window.App?.managers.toast?.error('Choose up to 3 photos per post');
    });
  }

  async handleUploadSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const userData = window.App?.userData;
    const files = Array.from(form.querySelector('#gallery-file')?.files || []);
    const submitBtn = form.querySelector('#gallery-upload-submit');

    if (!userData || !files.length) return;

    const allImages = files.every(file => file.type.startsWith('image/'));
    const allVideos = files.every(file => file.type.startsWith('video/'));
    if (!allImages && !allVideos) {
      window.App?.managers.toast?.error('Publish photos together, or upload one video');
      return;
    }
    if (allImages && files.length > 3) {
      window.App?.managers.toast?.error('Choose up to 3 photos per post');
      return;
    }
    if (allVideos && files.length > 1) {
      window.App?.managers.toast?.error('Please upload videos one at a time');
      return;
    }
    if (files.some(file => file.size > 50 * 1024 * 1024)) {
      window.App?.managers.toast?.error('File must be smaller than 50MB');
      return;
    }

    const subfamily = form.querySelector('#gallery-subfamily')?.value || '';
    const caption = form.querySelector('#gallery-caption')?.value.trim() || '';

    try {
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Uploading...'; }

      // Several photos at once become a single post the reader can swipe.
      const postId = allImages && files.length > 1
        ? `post_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
        : '';

      let uploaded = 0;

      for (const file of files) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `gallery/general/${userData.id}-${Date.now()}-${safeName}`;

        let url;
        if (file.type.startsWith('image/')) {
          // Stored as a compressed data URL so photos work without a Storage bucket.
          // Keep the payload small: every doc is downloaded with the gallery list.
          url = await fileToCompressedDataUrl(file, {
            maxSize: 1000,
            quality: 0.7,
            maxLength: 150000
          });
        } else {
          const storageRef = ref(this.storage, storagePath);
          await uploadBytes(storageRef, file, { contentType: file.type });
          url = await getDownloadURL(storageRef);
        }

        const mediaRef = await addDoc(collection(this.db, 'gallery_media'), {
          url,
          thumbnailUrl: url,
          type: file.type.startsWith('video/') ? 'video' : 'image',
          caption,
          subfamily,
          uploadedBy: userData.id,
          uploaderUsername: String(userData.username || '').trim().toLowerCase(),
          storagePath: file.type.startsWith('image/') ? '' : storagePath,
          ...(postId ? { postId, postIndex: uploaded, postSize: files.length } : {}),
          createdAt: serverTimestamp()
        });

        if (uploaded === 0) {
          sendIteteroPush({ type: 'gallery', galleryId: mediaRef.id }).catch(error => console.warn('Gallery push notification could not be sent:', error));
        }
        uploaded += 1;
        if (submitBtn && files.length > 1) {
          submitBtn.textContent = `Uploading ${uploaded}/${files.length}...`;
        }
      }

      window.App?.managers.modal?.close();
      window.App?.managers.toast?.success(files.length > 1
        ? `${files.length} photos posted`
        : 'Photo uploaded');
      await this.loadMedia();
    } catch (error) {
      console.error('Error uploading media:', error);
      window.App?.managers.toast?.error('Failed to upload photo');
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Upload'; }
    }
  }

  mediaPostItems(postId) {
    return this.media.filter(item => item.postId === postId);
  }

  async editMediaPost(postId) {
    const items = this.mediaPostItems(postId);
    if (!items.length) return;
    const canEdit = hasPermission(window.App?.userData, 'canManageGallery') ||
      items.some(item => item.uploadedBy === window.App?.userData?.id);
    if (!canEdit) return;

    const caption = await window.App?.managers.modal?.prompt('Post caption:', {
      title: 'Edit post',
      defaultValue: items[0].caption || '',
      confirmText: 'Save'
    });
    if (caption === null || caption === undefined) return;

    try {
      const batch = writeBatch(this.db);
      items.forEach(item => {
        batch.update(doc(this.db, 'gallery_media', item.id), { caption: caption.trim() });
      });
      await batch.commit();
      window.App?.managers.toast?.success('Caption updated');
      await this.loadMedia();
    } catch (error) {
      console.error('Error updating post:', error);
      window.App?.managers.toast?.error('Failed to update post');
    }
  }

  async deleteMediaPost(postId) {
    const items = this.mediaPostItems(postId);
    if (!items.length) return;
    const canDelete = hasPermission(window.App?.userData, 'canManageGallery') ||
      items.some(item => item.uploadedBy === window.App?.userData?.id);
    if (!canDelete) return;

    const confirmed = await window.App?.managers.modal?.confirm(`Delete this post and its ${items.length} photos?`);
    if (!confirmed) return;

    try {
      const batch = writeBatch(this.db);
      items.forEach(item => batch.delete(doc(this.db, 'gallery_media', item.id)));
      await batch.commit();

      window.App?.managers.toast?.success('Post deleted');
      await this.loadMedia();
    } catch (error) {
      console.error('Error deleting post:', error);
      window.App?.managers.toast?.error('Failed to delete post');
    }
  }

  async editMedia(mediaId) {
    const media = this.media.find(item => item.id === mediaId);
    if (!media) return;

    const canEdit = hasPermission(window.App?.userData, 'canManageGallery') ||
      media.uploadedBy === window.App?.userData?.id;
    if (!canEdit) return;

    const caption = await window.App?.managers.modal?.prompt('Photo caption:', {
      title: 'Edit media',
      defaultValue: media.caption || '',
      confirmText: 'Save'
    });
    if (caption === null || caption === undefined) return;

    try {
      await updateDoc(doc(this.db, 'gallery_media', mediaId), { caption: caption.trim() });
      window.App?.managers.toast?.success('Caption updated');
      await this.loadMedia();
    } catch (error) {
      console.error('Error updating media:', error);
      window.App?.managers.toast?.error('Failed to update media');
    }
  }

  async deleteMedia(mediaId) {
    const media = this.media.find(item => item.id === mediaId);
    if (!media) return;

    const canDelete = hasPermission(window.App?.userData, 'canManageGallery') ||
      media.uploadedBy === window.App?.userData?.id;
    if (!canDelete) return;

    const confirmed = await window.App?.managers.modal?.confirm('Delete this media?');
    if (!confirmed) return;

    try {
      await deleteDoc(doc(this.db, 'gallery_media', mediaId));
      if (media.storagePath) {
        // Storage cleanup is best-effort: a missing bucket must not block deletion.
        await deleteObject(ref(this.storage, media.storagePath)).catch(() => {});
      }
      window.App?.managers.toast?.success('Media deleted');
      await this.loadMedia();
    } catch (error) {
      console.error('Error deleting media:', error);
      window.App?.managers.toast?.error('Failed to delete media');
    }
  }

  openMediaViewer(mediaId) {
    const media = this.media.find(item => item.id === mediaId);
    if (!media) return;

    const content = media.type === 'video'
      ? `<video src="${media.url}" controls playsinline style="width: 100%; border-radius: var(--radius-lg);"></video>`
      : `<img src="${media.url}" alt="${this.escapeHtml(media.caption || 'Media')}" style="width: 100%; height: auto; border-radius: var(--radius-lg);">`;

    window.App?.managers.modal?.open(`
      <div class="media-viewer-container">${content}</div>
      <div class="media-info">
        ${media.caption ? `<p>${this.escapeHtml(media.caption)}</p>` : ''}
        <div class="media-viewer-meta">
          <span class="media-meta">${this.escapeHtml(media.uploaderUsername || 'ITETERO member')} • ${this.formatRelativeTime(media.createdAt)}</span>
          ${this.renderLikeButton(media)}
        </div>
      </div>
    `, { title: 'Gallery' });

    const modal = window.App?.managers.modal?.currentModal;
    modal?.querySelector(`[data-like-media-id="${mediaId}"]`)?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.toggleLike(mediaId);
    });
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

  formatDate(timestamp) {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  formatRelativeTime(timestamp) {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const days = Math.floor(diff / 86400000);
    if (days < 1) return 'Today';
    if (days < 7) return `${days}d ago`;
    if (days < 30) return `${Math.floor(days/7)}w ago`;
    return this.formatDate(date);
  }
}