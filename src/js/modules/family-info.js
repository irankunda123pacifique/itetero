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
  onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export class FamilyInfoManager {
  constructor(db, auth) {
    this.db = db;
    this.auth = auth;
    this.unsubscribes = [];
  }

  async getContent() {
    // Load dynamic family content for authenticated users
    this.loadFamilyContent();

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
    this.loadFamilyStats();
    this.loadSubfamiliesDetail();
    this.loadCommittee();
    this.loadFamilyAnnouncements();
    this.loadFamilyEvents();
    this.loadFamilyGallery();
  }

  async loadFamilyStats() {
    const container = document.getElementById('family-stats-grid');
    if (!container) return;

    const currentUser = this.auth.currentUser;
    if (!currentUser) return;

    try {
      // Get total approved members
      const usersQuery = query(
        collection(this.db, 'users'),
        where('status', '==', 'approved')
      );
      const usersSnapshot = await getDocs(usersQuery);
      const totalMembers = usersSnapshot.size;

      // Get subfamily counts
      const subfamilyCounts = {};
      usersSnapshot.docs.forEach(doc => {
        const data = doc.data();
        const subfamily = data.subfamily;
        if (subfamily) {
          subfamilyCounts[subfamily] = (subfamilyCounts[subfamily] || 0) + 1;
        }
      });

      // Get pending registrations
      const pendingQuery = query(
        collection(this.db, 'users'),
        where('status', '==', 'pending')
      );
      const pendingSnapshot = await getDocs(pendingQuery);
      const pendingCount = pendingSnapshot.size;

      // Get upcoming events
      const eventsQuery = query(
        collection(this.db, 'events'),
        where('status', '==', 'upcoming')
      );
      const eventsSnapshot = await getDocs(eventsQuery);
      const upcomingEvents = eventsSnapshot.size;

      // Get gallery albums
      const albumsQuery = query(
        collection(this.db, 'gallery_albums')
      );
      const albumsSnapshot = await getDocs(albumsQuery);
      const totalAlbums = albumsSnapshot.size;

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
          <div class="stat-icon">⏳</div>
          <div class="stat-value">${pendingCount}</div>
          <div class="stat-label" data-i18n="pending_registrations">Pending Registrations</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">📅</div>
          <div class="stat-value">${upcomingEvents}</div>
          <div class="stat-label" data-i18n="upcoming_events_count">Upcoming Events</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">📸</div>
          <div class="stat-value">${totalAlbums}</div>
          <div class="stat-label" data-i18n="gallery_albums_count">Gallery Albums</div>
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

    try {
      for (const subfamily of subfamilies) {
        const q = query(
          collection(this.db, 'users'),
          where('subfamily', '==', subfamily.id),
          where('status', '==', 'approved')
        );
        const snapshot = await getDocs(q);
        subfamily.count = snapshot.size;
        subfamily.members = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).slice(0, 5);
      }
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
          <span class="member-count">${sf.count} ${sf.count === 1 ? 'member' : 'members'}</span>
        </div>
        ${sf.members && sf.members.length > 0 ? `
          <div class="subfamily-members-preview">
            <h4>Members</h4>
            <div class="member-avatars">
              ${sf.members.map(m => `
                <div class="member-avatar-wrapper" title="${m.fullName}">
                  <img src="${m.profilePicture || '/images/default-avatar.svg'}" alt="${m.fullName}" class="member-avatar-sm">
                </div>
              `).join('')}
              ${sf.count > 5 ? `<span class="member-count-more">+${sf.count - 5} more</span>` : ''}
            </div>
          </div>
        ` : ''}
        <a href="#" class="btn btn-outline subfamily-link" data-page="member-directory" data-subfamily="${sf.id}">View All Members</a>
      </article>
    `).join('');
  }

  async loadCommittee() {
    const container = document.getElementById('committee-grid');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'users'),
        where('committeeMember', '==', true),
        where('status', '==', 'approved')
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        container.innerHTML = `<p class="empty-state">No committee members yet</p>`;
        return;
      }

      container.innerHTML = snapshot.docs.map(doc => {
        const data = doc.data();
        return `
          <div class="committee-member">
            <img src="${data.profilePicture || '/images/default-avatar.svg'}" alt="${data.fullName}" class="member-avatar">
            <h4>${data.fullName}</h4>
            <p class="member-role">${data.positionInItetero || 'Committee Member'}</p>
            <p class="member-subfamily">${this.formatSubfamily(data.subfamily)}</p>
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
      // Get user's subfamily to filter announcements
      const userDoc = await getDocs(query(
        collection(this.db, 'users'),
        where('id', '==', currentUser.uid) // This won't work, need different approach
      ));
      
      // Better: load user data from AuthManager or cache
      const userData = window.App?.managers.auth?.userData;
      const userSubfamily = userData?.subfamily;
      const isCommittee = userData?.committeeMember;

      // Build query based on user's access
      let announcementsQuery;
      const conditions = [
        orderBy('createdAt', 'desc'),
        limit(5)
      ];

      if (isCommittee) {
        // Committee can see all announcements
        announcementsQuery = query(
          collection(this.db, 'announcements'),
          ...conditions
        );
      } else if (userSubfamily) {
        // Regular members see whole_family + their subfamily
        announcementsQuery = query(
          collection(this.db, 'announcements'),
          where('audience', 'in', ['whole_family', userSubfamily]),
          ...conditions
        );
      } else {
        announcementsQuery = query(
          collection(this.db, 'announcements'),
          where('audience', '==', 'whole_family'),
          ...conditions
        );
      }

      const snapshot = await getDocs(announcementsQuery);

      if (snapshot.empty) {
        container.innerHTML = `<p class="empty-state" data-i18n="no_announcements">No announcements yet</p>`;
        return;
      }

      container.innerHTML = snapshot.docs.map(doc => {
        const data = doc.data();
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
              <a href="#" class="btn btn-link btn-sm" data-page="announcements" data-announcement-id="${doc.id}" data-i18n="view_all">Read More</a>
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
            ${data.posterUrl ? `<img src="${data.posterUrl}" alt="${data.title}" class="event-poster">` : ''}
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
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE' };
    return names[subfamily] || subfamily;
  }

  truncate(text, length) {
    if (!text) return '';
    return text.length > length ? text.substring(0, length) + '...' : text;
  }

  onPageLoad() {
    // Re-attach listeners for dynamically loaded content
    document.querySelectorAll('[data-page]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const page = e.currentTarget.dataset.page;
        window.App?.managers.navigation?.navigate(page);
      });
    });
  }

  cleanup() {
    this.unsubscribes.forEach(unsub => unsub());
    this.unsubscribes = [];
  }
}