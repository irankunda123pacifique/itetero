/* ==========================================================================
   Home Page Manager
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

export class HomeManager {
  constructor(db) {
    this.db = db;
    this.unsubscribes = [];
  }

  async getContent() {
    // Load dynamic content
    this.loadDynamicContent();

    return `
      <!-- Hero Section -->
      <section class="hero-section" aria-labelledby="hero-title">
        <div class="hero-content">
          <div class="hero-badge">
            <span class="badge-icon">🏠</span>
            <span data-i18n="welcome_to_itetero">Welcome to ITETERO</span>
          </div>
          <h1 id="hero-title" class="hero-title" data-i18n="itetero_tagline">Connecting AERG Families</h1>
          <p class="hero-description" data-i18n="about_itetero">A digital platform connecting INTWARI, INGENZI, and ISANGE families for communication, collaboration, and preserving memories.</p>
          <div class="hero-actions">
            <a href="#" class="btn btn-primary btn-lg" data-page="register" data-i18n="join_itetero">Join ITETERO</a>
            <a href="#" class="btn btn-outline btn-lg" data-page="login" data-i18n="sign_in">Sign In</a>
          </div>
        </div>
        <div class="hero-visual">
          <div class="hero-illustration">
            <svg viewBox="0 0 400 400" class="hero-svg">
              <!-- Family tree illustration -->
              <circle cx="200" cy="100" r="50" fill="var(--primary-color)" opacity="0.1"/>
              <circle cx="200" cy="100" r="40" fill="var(--primary-color)"/>
              <text x="200" y="110" text-anchor="middle" fill="white" font-size="24" font-weight="bold">👨‍👩‍👧‍👦</text>

              <!-- Three subfamilies -->
              <g transform="translate(200, 200)">
                <circle cx="-150" cy="-50" r="40" fill="#C62828" opacity="0.1"/>
                <circle cx="-150" cy="-50" r="32" fill="#C62828"/>
                <text x="-150" y="-40" text-anchor="middle" fill="white" font-size="20">⚔️</text>
                <text x="-150" y="-10" text-anchor="middle" fill="var(--text-secondary)" font-size="12" font-weight="600">INTWARI</text>

                <circle cx="150" cy="-50" r="40" fill="#F57C00" opacity="0.1"/>
                <circle cx="150" cy="-50" r="32" fill="#F57C00"/>
                <text x="150" y="-40" text-anchor="middle" fill="white" font-size="20">💎</text>
                <text x="150" y="-10" text-anchor="middle" fill="var(--text-secondary)" font-size="12" font-weight="600">INGENZI</text>

                <circle cx="0" cy="80" r="40" fill="#1976D2" opacity="0.1"/>
                <circle cx="0" cy="80" r="32" fill="#1976D2"/>
                <text x="0" y="90" text-anchor="middle" fill="white" font-size="20">🕊️</text>
                <text x="0" y="125" text-anchor="middle" fill="var(--text-secondary)" font-size="12" font-weight="600">ISANGE</text>

                <!-- Connecting lines -->
                <line x1="0" y1="60" x2="-150" y2="-18" stroke="var(--border-color)" stroke-width="2" stroke-dasharray="5,5"/>
                <line x1="0" y1="60" x2="150" y2="-18" stroke="var(--border-color)" stroke-width="2" stroke-dasharray="5,5"/>
                <line x1="-150" y1="-18" x2="150" y2="-18" stroke="var(--border-color)" stroke-width="2" stroke-dasharray="5,5"/>
              </g>
            </svg>
          </div>
        </div>
      </section>

      <!-- Subfamilies Section -->
      <section class="section subfamilies-section" aria-labelledby="subfamilies-title">
        <div class="section-header">
          <h2 id="subfamilies-title" data-i18n="our_subfamilies">Our Subfamilies</h2>
          <p class="section-subtitle">Three families, one community</p>
        </div>
        <div class="subfamilies-grid" id="subfamilies-grid">
          <!-- Populated by JS -->
        </div>
      </section>

      <!-- Latest Announcements -->
      <section class="section announcements-section" aria-labelledby="announcements-title">
        <div class="section-header">
          <h2 id="announcements-title" data-i18n="latest_announcements">Latest Announcements</h2>
          <a href="#" class="btn btn-link" data-page="announcements" data-i18n="view_all">View All</a>
        </div>
        <div class="announcements-list" id="announcements-list">
          <!-- Populated by JS -->
        </div>
      </section>

      <!-- Upcoming Events -->
      <section class="section events-section" aria-labelledby="events-title">
        <div class="section-header">
          <h2 id="events-title" data-i18n="upcoming_events">Upcoming Events</h2>
          <a href="#" class="btn btn-link" data-page="events" data-i18n="view_all">View All</a>
        </div>
        <div class="events-grid" id="events-grid">
          <!-- Populated by JS -->
        </div>
      </section>

      <!-- Recent Gallery -->
      <section class="section gallery-section" aria-labelledby="gallery-title">
        <div class="section-header">
          <h2 id="gallery-title" data-i18n="recent_gallery">Recent Gallery</h2>
          <a href="#" class="btn btn-link" data-page="gallery" data-i18n="view_all">View All</a>
        </div>
        <div class="gallery-grid" id="gallery-grid">
          <!-- Populated by JS -->
        </div>
      </section>

      <!-- Committee Section -->
      <section class="section committee-section" aria-labelledby="committee-title">
        <div class="section-header">
          <h2 id="committee-title" data-i18n="our_committee">Our Committee</h2>
        </div>
        <div class="committee-grid" id="committee-grid">
          <!-- Populated by JS -->
        </div>
      </section>

      <!-- Mission Vision Values -->
      <section class="section mvv-section" aria-labelledby="mvv-title">
        <div class="section-header">
          <h2 id="mvv-title" data-i18n="mission_vision_values">Mission, Vision & Values</h2>
        </div>
        <div class="mvv-grid">
          <article class="mvv-card">
            <div class="mvv-icon">🎯</div>
            <h3 data-i18n="mission">Mission</h3>
            <p id="mission-text">To strengthen family bonds, preserve our heritage, and foster communication among all ITETERO members across generations.</p>
          </article>
          <article class="mvv-card">
            <div class="mvv-icon">👁️</div>
            <h3 data-i18n="vision">Vision</h3>
            <p id="vision-text">A connected, informed, and united AERG family where every member feels valued, heard, and part of our shared legacy.</p>
          </article>
          <article class="mvv-card">
            <div class="mvv-icon">💚</div>
            <h3 data-i18n="core_values">Core Values</h3>
            <ul class="values-list" id="values-list">
              <li><strong>Unity:</strong> Together we are stronger</li>
              <li><strong>Respect:</strong> Honoring each voice and perspective</li>
              <li><strong>Heritage:</strong> Preserving our shared history</li>
              <li><strong>Communication:</strong> Open and honest dialogue</li>
              <li><strong>Support:</strong> Standing together in all seasons</li>
            </ul>
          </article>
        </div>
      </section>

      <!-- Contact Section -->
      <section class="section contact-section" aria-labelledby="contact-title">
        <div class="section-header">
          <h2 id="contact-title" data-i18n="contact_us">Contact Us</h2>
        </div>
        <div class="contact-grid">
          <div class="contact-info">
            <h3>ITETERO - AERG Family Connection</h3>
            <p>Connecting INTWARI, INGENZI, and ISANGE families</p>
            <div class="contact-details">
              <div class="contact-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                  <polyline points="22,6 12,13 2,6"></polyline>
                </svg>
                <span>itetero@aerg.org</span>
              </div>
              <div class="contact-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                </svg>
                <span>+250 xxx xxx xxx</span>
              </div>
            </div>
          </div>
          <form class="contact-form" id="contact-form">
            <div class="form-group">
              <label for="contact-name" data-i18n="full_name">Full Name</label>
              <input type="text" id="contact-name" name="name" required>
            </div>
            <div class="form-group">
              <label for="contact-email" data-i18n="email">Email</label>
              <input type="email" id="contact-email" name="email" required>
            </div>
            <div class="form-group">
              <label for="contact-subject" data-i18n="subject">Subject</label>
              <input type="text" id="contact-subject" name="subject" required>
            </div>
            <div class="form-group">
              <label for="contact-message" data-i18n="message">Message</label>
              <textarea id="contact-message" name="message" rows="5" required></textarea>
            </div>
            <button type="submit" class="btn btn-primary btn-full" data-i18n="send_message">Send Message</button>
          </form>
        </div>
      </section>
    `;
  }

  loadDynamicContent() {
    // Load subfamilies
    this.loadSubfamilies();

    // Load latest announcements
    this.loadAnnouncements();

    // Load upcoming events
    this.loadEvents();

    // Load recent gallery
    this.loadGallery();

    // Load committee members
    this.loadCommittee();
  }

  async loadSubfamilies() {
    const container = document.getElementById('subfamilies-grid');
    if (!container) return;

    const subfamilies = [
      { id: 'intwari', name: 'INTWARI', desc: 'The Brave Ones', icon: '⚔️', color: '#C62828', count: 0 },
      { id: 'ingenzi', name: 'INGENZI', desc: 'The Excellent Ones', icon: '💎', color: '#F57C00', count: 0 },
      { id: 'isange', name: 'ISANGE', desc: 'The Peaceful Ones', icon: '🕊️', color: '#1976D2', count: 0 }
    ];

    // Try to get member counts
    try {
      for (const subfamily of subfamilies) {
        const q = query(
          collection(this.db, 'users'),
          where('subfamily', '==', subfamily.id),
          where('status', '==', 'approved')
        );
        const snapshot = await getDocs(q);
        subfamily.count = snapshot.size;
      }
    } catch (error) {
      console.error('Error loading subfamily counts:', error);
    }

    container.innerHTML = subfamilies.map(sf => `
      <article class="subfamily-card-large" style="--subfamily-color: ${sf.color}">
        <div class="subfamily-icon-large" style="background: ${sf.color}">${sf.icon}</div>
        <h3>${sf.name}</h3>
        <p class="subfamily-desc">${sf.desc}</p>
        <div class="subfamily-stats">
          <span class="member-count">${sf.count} members</span>
        </div>
        <a href="#" class="btn btn-outline subfamily-link" data-page="subfamily" data-subfamily="${sf.id}">Learn More</a>
      </article>
    `).join('');
  }

  async loadAnnouncements() {
    const container = document.getElementById('announcements-list');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'announcements'),
        where('audience', '==', 'whole_family'),
        orderBy('createdAt', 'desc'),
        limit(3)
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        container.innerHTML = `<p class="empty-state" data-i18n="no_announcements">No announcements yet</p>`;
        return;
      }

      container.innerHTML = snapshot.docs.map(doc => {
        const data = doc.data();
        return `
          <article class="announcement-card">
            <div class="announcement-header">
              <h4>${data.title}</h4>
              <time class="announcement-date">${this.formatDate(data.createdAt)}</time>
            </div>
            <p class="announcement-excerpt">${this.truncate(data.content, 150)}</p>
            <div class="announcement-footer">
              <span class="announcement-author">By ${data.authorName || 'Admin'}</span>
              <a href="#" class="btn btn-link btn-sm" data-page="announcements" data-announcement-id="${doc.id}">Read More</a>
            </div>
          </article>
        `;
      }).join('');
    } catch (error) {
      console.error('Error loading announcements:', error);
      container.innerHTML = `<p class="empty-state error">Failed to load announcements</p>`;
    }
  }

  async loadEvents() {
    const container = document.getElementById('events-grid');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'events'),
        where('status', '==', 'upcoming'),
        orderBy('date', 'asc'),
        limit(4)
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

  async loadGallery() {
    const container = document.getElementById('gallery-grid');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'gallery_media'),
        orderBy('createdAt', 'desc'),
        limit(6)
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

  async loadCommittee() {
    const container = document.getElementById('committee-grid');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'users'),
        where('committeeMember', '==', true),
        where('status', '==', 'approved'),
        limit(6)
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        container.innerHTML = `<p class="empty-state">Committee members will appear here</p>`;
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