/* ==========================================================================
   Gallery Manager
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
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { ref, uploadBytes, getDownloadURL, deleteObject } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';

export class GalleryManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.currentAlbum = null;
  }

  async getContent() {
    return `
      <div class="gallery-container">
        <div class="gallery-header">
          <div>
            <h2 data-i18n="gallery">Gallery</h2>
            <p class="gallery-subtitle" data-i18n="recent_gallery">Family memories and moments</p>
          </div>
          <div class="gallery-actions">
            <button class="btn btn-primary" id="create-album-btn" data-i18n="create_album">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Create Album
            </button>
            <button class="btn btn-outline" id="upload-media-btn" data-i18n="upload_photo">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
              Upload
            </button>
          </div>
        </div>

        <!-- Filters -->
        <div class="gallery-filters">
          <div class="filter-group">
            <label for="album-filter" class="sr-only" data-i18n="filter_by_album">Filter by Album</label>
            <select id="album-filter" aria-label="Filter by Album">
              <option value="all" data-i18n="all_albums">All Albums</option>
            </select>
          </div>
          <div class="filter-group">
            <label for="subfamily-filter" class="sr-only" data-i18n="subfamily_filter">Subfamily</label>
            <select id="subfamily-filter" aria-label="Subfamily">
              <option value="all" data-i18n="all_subfamilies">All Subfamilies</option>
              <option value="intwari" data-i18n="intwari">INTWARI</option>
              <option value="ingenzi" data-i18n="ingenzi">INGENZI</option>
              <option value="isange" data-i18n="isange">ISANGE</option>
            </select>
          </div>
          <div class="filter-group">
            <label for="media-type-filter" class="sr-only" data-i18n="media_type">Media Type</label>
            <select id="media-type-filter" aria-label="Media Type">
              <option value="all" data-i18n="all_media">All Media</option>
              <option value="image" data-i18n="photos">Photos</option>
              <option value="video" data-i18n="videos">Videos</option>
            </select>
          </div>
        </div>

        <!-- Albums Grid -->
        <section class="gallery-section" aria-labelledby="albums-title">
          <div class="section-header">
            <h3 id="albums-title" data-i18n="albums">Albums</h3>
          </div>
          <div class="albums-grid" id="albums-grid">
            <div class="loading-placeholder">Loading albums...</div>
          </div>
        </section>

        <!-- Media Grid -->
        <section class="gallery-section" aria-labelledby="media-title">
          <div class="section-header">
            <h3 id="media-title" data-i18n="photos_videos">Photos & Videos</h3>
          </div>
          <div class="media-grid" id="media-grid">
            <div class="loading-placeholder">Loading media...</div>
          </div>
        </section>
      </div>

      <!-- Album Modal Template -->
      <template id="album-modal-template">
        <div class="modal-content">
          <div class="modal-header">
            <h3 data-i18n="create_album">Create Album</h3>
            <button class="modal-close" aria-label="Close">×</button>
          </div>
          <form id="album-form" class="modal-body">
            <div class="form-group">
              <label for="album-name" data-i18n="album_name">Album Name *</label>
              <input type="text" id="album-name" name="name" required>
            </div>
            <div class="form-group">
              <label for="album-description" data-i18n="album_description">Description</label>
              <textarea id="album-description" name="description" rows="3"></textarea>
            </div>
            <div class="form-group">
              <label for="album-event-date" data-i18n="event_date">Event Date</label>
              <input type="date" id="album-event-date" name="eventDate">
            </div>
            <div class="form-group">
              <label for="album-subfamily" data-i18n="subfamily">Subfamily</label>
              <select id="album-subfamily" name="subfamily">
                <option value="intwari" data-i18n="intwari">INTWARI</option>
                <option value="ingenzi" data-i18n="ingenzi">INGENZI</option>
                <option value="isange" data-i18n="isange">ISANGE</option>
              </select>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-modal-close data-i18n="cancel">Cancel</button>
              <button type="submit" class="btn btn-primary" data-i18n="create_album">Create Album</button>
            </div>
          </form>
        </div>
      </template>

      <!-- Media Viewer Modal Template -->
      <template id="media-viewer-template">
        <div class="modal-content media-viewer">
          <div class="modal-header">
            <h3 id="media-viewer-title"></h3>
            <button class="modal-close" aria-label="Close">×</button>
          </div>
          <div class="modal-body">
            <div class="media-viewer-container" id="media-viewer-container"></div>
            <div class="media-info" id="media-info"></div>
            <div class="media-comments" id="media-comments">
              <h4 data-i18n="comments">Comments</h4>
              <div class="comments-list" id="comments-list"></div>
              <form class="add-comment-form" id="add-comment-form">
                <input type="text" name="comment" placeholder="Add a comment..." required>
                <button type="submit" class="btn btn-primary btn-sm" data-i18n="post_comment">Post</button>
              </form>
            </div>
          </div>
        </div>
      </template>
    `;
  }

  async onPageLoad() {
    this.setupEventListeners();
    await this.loadAlbums();
    await this.loadMedia();
  }

  setupEventListeners() {
    // Create album
    document.getElementById('create-album-btn')?.addEventListener('click', () => this.openAlbumModal());

    // Upload media
    document.getElementById('upload-media-btn')?.addEventListener('click', () => this.openUploadModal());

    // Filters
    document.getElementById('album-filter')?.addEventListener('change', () => this.loadMedia());
    document.getElementById('subfamily-filter')?.addEventListener('change', () => this.loadMedia());
    document.getElementById('media-type-filter')?.addEventListener('change', () => this.loadMedia());

    // Album form
    document.getElementById('album-form')?.addEventListener('submit', (e) => this.handleAlbumSubmit(e));

    // Media grid delegation
    document.getElementById('media-grid')?.addEventListener('click', (e) => {
      const mediaItem = e.target.closest('.media-item');
      if (mediaItem) {
        this.openMediaViewer(mediaItem.dataset.mediaId);
      }
    });

    // Album grid delegation
    document.getElementById('albums-grid')?.addEventListener('click', (e) => {
      const albumItem = e.target.closest('.album-item');
      if (albumItem) {
        if (e.target.closest('.album-action')) return;
        this.openAlbum(albumItem.dataset.albumId);
      }

      // Album actions
      const actionBtn = e.target.closest('.album-action');
      if (actionBtn) {
        e.stopPropagation();
        const albumId = actionBtn.closest('.album-item')?.dataset.albumId;
        const action = actionBtn.dataset.action;
        this.handleAlbumAction(action, albumId);
      }
    });
  }

  async loadAlbums() {
    const container = document.getElementById('albums-grid');
    const filter = document.getElementById('album-filter');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'gallery_albums'),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        container.innerHTML = '<p class="empty-state" data-i18n="no_albums">No albums yet</p>';
        return;
      }

      const albums = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      // Update filter dropdown
      if (filter) {
        const currentValue = filter.value;
        filter.innerHTML = '<option value="all" data-i18n="all_albums">All Albums</option>' +
          albums.map(a => `<option value="${a.id}">${a.name}</option>`).join('');
        filter.value = currentValue;
      }

      container.innerHTML = albums.map(album => this.renderAlbumCard(album)).join('');
    } catch (error) {
      console.error('Error loading albums:', error);
      container.innerHTML = '<p class="empty-state error">Failed to load albums</p>';
    }
  }

  renderAlbumCard(album) {
    const coverUrl = album.coverUrl || '/images/album-placeholder.svg';
    const mediaCount = album.mediaCount || 0;
    const canEdit = window.App?.managers.auth?.canEditAlbum?.(album) || false;

    return `
      <article class="album-item" data-album-id="${album.id}">
        <div class="album-cover">
          <img src="${coverUrl}" alt="${album.name}" loading="lazy">
          <div class="album-overlay">
            <button class="btn btn-icon album-action" data-action="view" aria-label="View album">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                <circle cx="12" cy="13" r="4"></circle>
              </svg>
            </button>
            ${canEdit ? `
              <button class="btn btn-icon album-action" data-action="edit" aria-label="Edit album">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                </svg>
              </button>
              <button class="btn btn-icon album-action" data-action="delete" aria-label="Delete album">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
              </button>
            ` : ''}
          </div>
        </div>
        <div class="album-info">
          <h4>${album.name}</h4>
          <p class="album-meta">
            <span>${mediaCount} items</span>
            <span>${album.subfamily ? this.formatSubfamily(album.subfamily) : ''}</span>
          </p>
          ${album.eventDate ? `<time class="album-date">${this.formatDate(album.eventDate)}</time>` : ''}
        </div>
      </article>
    `;
  }

  async loadMedia() {
    const container = document.getElementById('media-grid');
    if (!container) return;

    const albumFilter = document.getElementById('album-filter')?.value;
    const subfamilyFilter = document.getElementById('subfamily-filter')?.value;
    const typeFilter = document.getElementById('media-type-filter')?.value;

    try {
      let q = query(
        collection(this.db, 'gallery_media'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );

      // Apply filters would need composite indexes
      const snapshot = await getDocs(q);
      let media = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      // Client-side filtering
      if (albumFilter !== 'all') {
        media = media.filter(m => m.albumId === albumFilter);
      }
      if (subfamilyFilter !== 'all') {
        media = media.filter(m => m.subfamily === subfamilyFilter);
      }
      if (typeFilter !== 'all') {
        media = media.filter(m => m.type === typeFilter);
      }

      if (media.length === 0) {
        container.innerHTML = '<p class="empty-state" data-i18n="no_media">No media found</p>';
        return;
      }

      container.innerHTML = media.map(item => this.renderMediaItem(item)).join('');
    } catch (error) {
      console.error('Error loading media:', error);
      container.innerHTML = '<p class="empty-state error">Failed to load media</p>';
    }
  }

  renderMediaItem(item) {
    const isVideo = item.type === 'video';
    const url = item.thumbnailUrl || item.url;
    const canDelete = window.App?.managers.auth?.canDeleteMedia?.(item) || false;

    return `
      <div class="media-item ${isVideo ? 'video' : ''}" data-media-id="${item.id}">
        <div class="media-thumbnail">
          ${isVideo ? `<video src="${url}" muted playsinline preload="metadata"></video>` : `<img src="${url}" alt="${item.caption || 'Media'}" loading="lazy">`}
          ${isVideo ? '<div class="video-play-icon"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg></div>' : ''}
        </div>
        <div class="media-overlay">
          <button class="btn btn-icon" data-action="view" aria-label="View">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
              <circle cx="12" cy="13" r="4"></circle>
            </svg>
          </button>
          <button class="btn btn-icon" data-action="like" aria-label="Like">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
            <span class="like-count">${item.likesCount || 0}</span>
          </button>
          ${canDelete ? `
            <button class="btn btn-icon" data-action="delete" aria-label="Delete">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          ` : ''}
        </div>
        <div class="media-caption">
          <p>${item.caption || ''}</p>
          <span class="media-meta">${item.uploaderName || ''} • ${this.formatRelativeTime(item.createdAt)}</span>
        </div>
      </div>
    `;
  }

  openAlbumModal(album = null) {
    const template = document.getElementById('album-modal-template');
    if (!template) return;

    const content = template.content.cloneNode(true);
    const form = content.querySelector('#album-form');

    if (album) {
      content.querySelector('h3').textContent = 'Edit Album';
      form.querySelector('[name="name"]').value = album.name;
      form.querySelector('[name="description"]').value = album.description || '';
      form.querySelector('[name="eventDate"]').value = album.eventDate ? this.formatDateForInput(album.eventDate) : '';
      form.querySelector('[name="subfamily"]').value = album.subfamily || 'intwari';
      form.dataset.albumId = album.id;
    }

    window.App?.managers.modal?.open(content);
  }

  async handleAlbumSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const userData = window.App?.userData;
    if (!userData) return;

    const albumData = {
      name: formData.get('name'),
      description: formData.get('description'),
      eventDate: formData.get('eventDate') || null,
      subfamily: formData.get('subfamily'),
      createdBy: userData.id,
      createdAt: serverTimestamp(),
      mediaCount: 0,
      coverUrl: ''
    };

    try {
      if (form.dataset.albumId) {
        await updateDoc(doc(this.db, 'gallery_albums', form.dataset.albumId), albumData);
        window.App?.managers.toast?.success('Album updated');
      } else {
        await addDoc(collection(this.db, 'gallery_albums'), albumData);
        window.App?.managers.toast?.success('Album created');
      }
      window.App?.managers.modal?.close();
      await this.loadAlbums();
    } catch (error) {
      console.error('Error saving album:', error);
      window.App?.managers.toast?.error('Failed to save album');
    }
  }

  async handleAlbumAction(action, albumId) {
    switch (action) {
      case 'view':
        this.openAlbum(albumId);
        break;
      case 'edit':
        const albumDoc = await getDoc(doc(this.db, 'gallery_albums', albumId));
        if (albumDoc.exists()) this.openAlbumModal({ id: albumId, ...albumDoc.data() });
        break;
      case 'delete':
        if (await window.App?.managers.modal?.confirm('Delete this album and all its media?')) {
          await this.deleteAlbum(albumId);
        }
        break;
    }
  }

  async deleteAlbum(albumId) {
    try {
      // Delete all media in album first
      const mediaQ = query(collection(this.db, 'gallery_media'), where('albumId', '==', albumId));
      const mediaSnap = await getDocs(mediaQ);
      for (const mediaDoc of mediaSnap.docs) {
        await deleteDoc(mediaDoc.ref);
        // Also delete from storage
        if (mediaDoc.data().storagePath) {
          await deleteObject(ref(this.storage, mediaDoc.data().storagePath));
        }
      }
      // Delete album
      await deleteDoc(doc(this.db, 'gallery_albums', albumId));
      window.App?.managers.toast?.success('Album deleted');
      await this.loadAlbums();
      await this.loadMedia();
    } catch (error) {
      console.error('Error deleting album:', error);
      window.App?.managers.toast?.error('Failed to delete album');
    }
  }

  openAlbum(albumId) {
    this.currentAlbum = albumId;
    // Filter media by album
    const albumFilter = document.getElementById('album-filter');
    if (albumFilter) {
      albumFilter.value = albumId;
      this.loadMedia();
    }
    // Scroll to media section
    document.getElementById('media-grid')?.scrollIntoView({ behavior: 'smooth' });
  }

  openUploadModal() {
    // Implementation would open file upload modal
    window.App?.managers.toast?.info('Upload feature coming soon');
  }

  openMediaViewer(mediaId) {
    // Implementation would open full-screen media viewer with comments
    window.App?.managers.toast?.info('Media viewer coming soon');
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

  formatDateForInput(timestamp) {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toISOString().split('T')[0];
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