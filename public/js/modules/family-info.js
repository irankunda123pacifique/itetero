/* ==========================================================================
   Family Information Manager (Private - Requires Authentication)
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getCountFromServer,
  onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { fetchVisibleAnnouncements } from '../utils/announcements-query.js?v=47';
import { hasCommitteeAccess } from '../utils/roles.js?v=47';

export class FamilyInfoManager {
  constructor(db, auth) {
    this.db = db;
    this.auth = auth;
    this.unsubscribes = [];
  }

  async countQuery(q) {
    try {
      const snap = await getCountFromServer(q);
      return snap.data().count;
    } catch {
      const snap = await getDocs(q);
      return snap.size;
    }
  }

  async getContent() {
    return `
      <!-- Family Overview -->
      <section class="section family-overview" aria-labelledby="family-overview-title">
        <div class="section-header">
          <h2 id="family-overview-title" data-i18n="family_overview">Family Overview</h2>
        </div>
        <div class="family-stats-grid" id="family-stats-grid">
          <!-- Populated by JS -->
        </div>
      </section>

      <!-- Subfamilies Detail -->
      <section class="section subfamilies-detail" aria-labelledby="subfamilies-detail-title">
        <div class="section-header">
          <h2 id="subfamilies-detail-title" data-i18n="subfamilies_detail">Subfamilies</h2>
        </div>
        <div class="subfamilies-detail-grid" id="subfamilies-detail-grid">
          <!-- Populated by JS -->
        </div>
      </section>

      <!-- Committee Members -->
      <section class="section committee-section" aria-labelledby="committee-title">
        <div class="section-header">
          <h2 id="committee-title" data-i18n="our_committee">Our Committee</h2>
          <a href="#" class="btn btn-link" data-page="admin" data-action="manageCommittee" data-i18n="manage_committee">Manage Committee</a>
        </div>
        <div class="committee-grid" id="committee-grid">
          <!-- Populated by JS -->
        </div>
      </section>

      <!-- Recent Announcements -->
      <section class="section announcements-section" aria-labelledby="announcements-title">
        <div class="section-header">
          <h2 id="announcements-title" data-i18n="latest_announcements">Latest Announcements</h2>
          <a href="#" class="btn btn-link" data-page="announcements" data-i18n="view_all">View All</a>
        </div>
        <div class="announcements-list" id="family-announcements-list">
          <!-- Populated by JS -->
        </div>
      </section>

      <!-- Upcoming Events -->
      <section class="section events-section" aria-labelledby="family-events-title">
        <div class="section-header">
          <h2 id="family-events-title" data-i18n="upcoming_events">Upcoming Events</h2>
          <a href="#" class="btn btn-link" data-page="events" data-i18n="view_all">View All</a>
        </div>
        <div class="events-grid" id="family-events-grid">
          <!-- Populated by JS -->
        </div>
      </section>

      <!-- Recent Gallery -->
      <section class="section gallery-section" aria-labelledby="family-gallery-title">
        <div class="section-header">
          <h2 id="family-gallery-title" data-i18n="recent_gallery">Recent Gallery</h2>
          <a href="#" class="btn btn-link" data-page="gallery" data-i18n="view_all">View All</a>
        </div>
        <div class="gallery-grid" id="family-gallery-grid">
          <!-- Populated by JS -->
        </div>
      </section>
    `;
  }

  loadFamilyContent() {
    Promise.allSettled([
      this.loadFamilyStats(),
      this.loadSubfamiliesDetail(),
      this.loadCommittee(),
      this.loadFamilyAnnouncements(),
      this.loadFamilyEvents(),
      this.loadFamilyGallery()
    ]);
  }

  async loadFamilyStats() {
    const container = document.getElementById('family-stats-grid');
    if (!container) return;

    const currentUser = this.auth.currentUser;
    if (!currentUser) return;

    try {
      const isCommittee = hasCommitteeAccess(window.App?.userData);

      // Use server-side aggregation counts instead of downloading full documents
      // (especially gallery_media which may contain compressed base64 images).
      const countVisibilities = async (extra = []) => {
        const visibilities = isCommittee ? ['public', 'committee'] : ['public'];
        const counts = await Promise.all(visibilities.map(v =>
          this.countQuery(query(
            collection(this.db, 'member_directory'),
            where('profileVisibility', '==', v),
            where('directoryVisible', '==', true),
            ...extra
          ))
        ));
        return counts.reduce((sum, n) => sum + n, 0);
      };

      const [totalMembers, intwariCount, ingenziCount, isangeCount, committeeCount, upcomingEvents, totalPhotos] = await Promise.all([
        countVisibilities(),
        countVisibilities([where('subfamily', '==', 'intwari')]),
        countVisibilities([where('subfamily', '==', 'ingenzi')]),
        countVisibilities([where('subfamily', '==', 'isange')]),
        countVisibilities([where('committeeMember', '==', true)]),
        this.countQuery(query(collection(this.db, 'events'), where('status', '==', 'upcoming'))),
        this.countQuery(collection(this.db, 'gallery_media'))
      ]);

      const subfamilyCounts = { intwari: intwariCount, ingenzi: ingenziCount, isange: isangeCount };

      container.innerHTML = `
        <div class="stat-card">
          <div class="stat-icon">👥</div>
          <div class="stat-value">${totalMembers}</div>
          <div class="stat-label" data-i18n="total_members">Total Members</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">⚔️</div>
          <div class="stat-value">${subfamilyCounts.intwari || 0}</div>
          <div class="stat-label" data-i18n="intwari_members">INTWARI Members</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">💎</div>
          <div class="stat-value">${subfamilyCounts.ingenzi || 0}</div>
          <div class="stat-label" data-i18n="ingenzi_members">INGENZI Members</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">🕊️</div>
          <div class="stat-value">${subfamilyCounts.isange || 0}</div>
          <div class="stat-label" data-i18n="isange_members">ISANGE Members</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">⭐</div>
          <div class="stat-value">${committeeCount}</div>
          <div class="stat-label" data-i18n="committee_members">Committee Members</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">📅</div>
          <div class="stat-value">${upcomingEvents}</div>
          <div class="stat-label" data-i18n="upcoming_events_count">Upcoming Events</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">📸</div>
          <div class="stat-value">${totalPhotos}</div>
          <div class="stat-label">Gallery Photos</div>
        </div>
      `;
    } catch (error) {
      console.error('Error loading family stats:', error);
      container.innerHTML = '<p class="empty-state error">Failed to load family statistics</p>';
    }
  }

  async loadSubfamiliesDetail() {
    const container = document.getElementById('subfamilies-detail-grid');
    if (!container) return;

    const subfamilies = [
      { id: 'intwari', name: 'INTWARI', desc: 'The Brave Ones', icon: '⚔️', color: '#C62828' },
      { id: 'ingenzi', name: 'INGENZI', desc: 'The Excellent Ones', icon: '💎', color: '#F57C00' },
      { id: 'isange', name: 'ISANGE', desc: 'The Peaceful Ones', icon: '🕊️', color: '#1976D2' }
    ];

    const visibilities = hasCommitteeAccess(window.App?.userData) ? ['public', 'committee'] : ['public'];

    try {
      await Promise.all(subfamilies.map(async subfamily => {
        const counts = await Promise.all(visibilities.map(v =>
          this.countQuery(query(
            collection(this.db, 'member_directory'),
            where('profileVisibility', '==', v),
            where('directoryVisible', '==', true),
            where('subfamily', '==', subfamily.id)
          ))
        ));
        subfamily.count = counts.reduce((sum, n) => sum + n, 0);

        const snap = await getDocs(query(
          collection(this.db, 'member_directory'),
          where('profileVisibility', '==', 'public'),
          where('directoryVisible', '==', true),
          where('subfamily', '==', subfamily.id),
          limit(5)
        ));
        subfamily.members = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      }));
    } catch (error) {
      console.error('Error loading subfamily details:', error);
    }

    container.innerHTML = subfamilies.map(sf => `
      <article class="subfamily-detail-card" style="--subfamily-color: ${sf.color}">
        <div class="subfamily-header">
          <div class="subfamily-icon-large" style="background: ${sf.color}">${sf.icon}</div>
          <div>
            <h3>${sf.name}</h3>
            <p class="subfamily-desc">${sf.desc}</p>
          </div>
        </div>
        <div class="subfamily-stats">
          <span class="member-count">${sf.count || 0} ${sf.count === 1 ? 'member' : 'members'}</span>
        </div>
        ${sf.members && sf.members.length > 0 ? `
          <div class="subfamily-members-preview">
            <h4>Members</h4>
            <div class="member-avatars">
              ${sf.members.map(m => `
                <div class="member-avatar-wrapper" title="${this.escapeHtml(m.fullName)}">
                  <img src="${m.profilePicture || '/images/default-avatar.svg'}" alt="${this.escapeHtml(m.fullName)}" class="member-avatar-sm" loading="lazy" decoding="async">
                </div>
              `).join('')}
              ${sf.count > 5 ? `<span class="member-count-more">+${sf.count - 5} more</span>` : ''}
            </div>
          </div>
        ` : ''}
        <a href="#" class="btn btn-outline subfamily-link" data-page="directory" data-subfamily="${sf.id}">View All Members</a>
      </article>
    `).join('');
  }

  async loadCommittee() {
    const container = document.getElementById('committee-grid');
    if (!container) return;

    try {
      const visibilities = hasCommitteeAccess(window.App?.userData) ? ['public', 'committee'] : ['public'];
      const snapshots = await Promise.all(visibilities.map(v => getDocs(query(
        collection(this.db, 'member_directory'),
        where('profileVisibility', '==', v),
        where('directoryVisible', '==', true),
        where('committeeMember', '==', true),
        limit(50)
      ))));

      const seen = new Set();
      const docs = [];
      snapshots.forEach(s => s.docs.forEach(d => {
        if (!seen.has(d.id)) {
          seen.add(d.id);
          docs.push(d);
        }
      }));

      if (!docs.length) {
        container.innerHTML = `<p class="empty-state">No committee members yet</p>`;
        return;
      }

      container.innerHTML = docs.map(doc => {
        const data = doc.data();
        return `
          <div class="committee-member">
            <img src="${data.profilePicture || '/images/default-avatar.svg'}" alt="${this.escapeHtml(data.fullName)}" class="member-avatar" loading="lazy" decoding="async">
            <h4>${this.escapeHtml(data.fullName)}</h4>
            <p class="member-role">${this.escapeHtml(data.committeePosition || 'Committee Member')}</p>
            <p class="member-subfamily">${this.escapeHtml(this.formatSubfamily(data.subfamily))}</p>
          </div>
        `;
      }).join('');
    } catch (error) {
      console.error('Error loading committee:', error);
      container.innerHTML = `<p class="empty-state error">Failed to load committee</p>`;
    }
  }

  async loadFamilyAnnouncements() {
    const container = document.getElementById('family-announcements-list');
    if (!container) return;

    const currentUser = this.auth.currentUser;
    if (!currentUser) return;

    try {
      const userData = window.App?.userData;

      const announcements = await fetchVisibleAnnouncements(this.db, userData, 5);

      if (!announcements.length) {
        container.innerHTML = `<p class="empty-state" data-i18n="no_announcements">No announcements yet</p>`;
        return;
      }

      container.innerHTML = announcements.map(data => {
        const audienceLabels = {
          whole_family: '🌐 Whole Family',
          intwari: '⚔️ INTWARI',
          ingenzi: '💎 INGENZI',
          isange: '🕊️ ISANGE',
          committee: '👥 Committee'
        };
        return `
          <article class="announcement-card">
            <div class="announcement-header">
              <h4>${data.title}</h4>
              <time class="announcement-date">${this.formatDate(data.createdAt)}</time>
            </div>
            <p class="announcement-excerpt">${this.truncate(data.content, 200)}</p>
            <div class="announcement-footer">
              <span class="announcement-author">By ${data.authorName || 'Admin'}</span>
              <span class="announcement-audience">${audienceLabels[data.audience] || data.audience}</span>
              <a href="#" class="btn btn-link btn-sm" data-page="announcements" data-announcement-id="${data.id}" data-i18n="view_all">Read More</a>
            </div>
          </article>
        `;
      }).join('');
    } catch (error) {
      console.error('Error loading announcements:', error);
      container.innerHTML = `<p class="empty-state error">Failed to load announcements</p>`;
    }
  }

  async loadFamilyEvents() {
    const container = document.getElementById('family-events-grid');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'events'),
        where('status', '==', 'upcoming'),
        orderBy('date', 'asc'),
        limit(6)
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        container.innerHTML = `<p class="empty-state" data-i18n="no_events">No upcoming events</p>`;
        return;
      }

      container.innerHTML = snapshot.docs.map(doc => {
        const data = doc.data();
        return `
          <article class="event-card">
            ${data.posterUrl ? `<img src="${data.posterUrl}" alt="${data.title}" class="event-poster" loading="lazy" decoding="async">` : ''}
            <div class="event-content">
              <div class="event-date">
                <span class="event-day">${this.getDay(data.date)}</span>
                <span class="event-month">${this.getMonth(data.date)}</span>
              </div>
              <h4>${data.title}</h4>
              <p class="event-location">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                  <circle cx="12" cy="10" r="3"></circle>
                </svg>
                ${data.location}
              </p>
              <div class="event-meta">
                <span class="event-status status-${data.status}">${data.status}</span>
              </div>
            </div>
          </article>
        `;
      }).join('');
    } catch (error) {
      console.error('Error loading events:', error);
      container.innerHTML = `<p class="empty-state error">Failed to load events</p>`;
    }
  }

  async loadFamilyGallery() {
    const container = document.getElementById('family-gallery-grid');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'gallery_media'),
        orderBy('createdAt', 'desc'),
        limit(8)
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        container.innerHTML = `<p class="empty-state" data-i18n="no_photos">No photos yet</p>`;
        return;
      }

      container.innerHTML = snapshot.docs.map(doc => {
        const data = doc.data();
        return `
          <div class="gallery-item" data-media-id="${doc.id}">
            <img src="${data.thumbnailUrl || data.url}" alt="${data.caption || 'Gallery photo'}" loading="lazy">
            <div class="gallery-overlay">
              <button class="btn btn-icon" data-action="viewMedia" data-params='{"id": "${doc.id}"}' aria-label="View">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                  <circle cx="12" cy="13" r="4"></circle>
                </svg>
              </button>
            </div>
          </div>
        `;
      }).join('');
    } catch (error) {
      console.error('Error loading gallery:', error);
      container.innerHTML = `<p class="empty-state error">Failed to load gallery</p>`;
    }
  }

  formatDate(timestamp) {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  getDay(dateValue) {
    const date = dateValue?.toDate ? dateValue.toDate() : new Date(dateValue);
    return date.getDate();
  }

  getMonth(dateValue) {
    const date = dateValue?.toDate ? dateValue.toDate() : new Date(dateValue);
    return date.toLocaleDateString('en-US', { month: 'short' });
  }

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' };
    return names[subfamily] || subfamily;
  }

  truncate(text, length) {
    if (!text) return '';
    return text.length > length ? text.substring(0, length) + '...' : text;
  }

  escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  onPageLoad() {
    this.loadFamilyContent();
  }

  cleanup() {
    this.unsubscribes.forEach(unsub => unsub());
    this.unsubscribes = [];
  }
}