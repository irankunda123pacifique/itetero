/* ==========================================================================
   Dashboard Manager
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  doc,
  getDoc
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export class DashboardManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.unsubscribes = [];
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData) return '<div class="card"><div class="card-body"><p>Please sign in</p></div></div>';

    // Load dynamic content
    setTimeout(() => this.loadDynamicContent(userData), 0);

    return `
      <div class="dashboard">
        <!-- Welcome Header -->
        <section class="dashboard-header">
          <div class="welcome-content">
            <h1 data-i18n="welcome">Welcome</h1>
            <h2 id="welcome-name">${userData.fullName}</h2>
            <div class="welcome-meta">
              <span class="subfamily-badge" style="--badge-color: ${this.getSubfamilyColor(userData.subfamily)}">
                ${this.formatSubfamily(userData.subfamily)}
              </span>
              <span class="role-badge">${this.formatRole(userData.role)}</span>
            </div>
          </div>
          <div class="welcome-avatar">
            <img id="dashboard-avatar" src="${userData.profilePicture || '/images/default-avatar.svg'}" alt="${userData.fullName}">
          </div>
        </section>

        <!-- Quick Stats -->
        <section class="dashboard-stats" aria-labelledby="stats-title">
          <h3 id="stats-title" class="sr-only" data-i18n="quick_access">Quick Access</h3>
          <div class="stats-grid">
            <article class="stat-card" data-page="chats" data-chat="whole_family">
              <div class="stat-icon" style="background: var(--primary-gradient)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="unread-messages">0</span>
                <span class="stat-label" data-i18n="chats">Messages</span>
              </div>
            </article>
            <article class="stat-card" data-page="events">
              <div class="stat-icon" style="background: linear-gradient(135deg, #FF9800, #FFB74D)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                  <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="upcoming-events-count">0</span>
                <span class="stat-label" data-i18n="events">Events</span>
              </div>
            </article>
            <article class="stat-card" data-page="announcements">
              <div class="stat-icon" style="background: linear-gradient(135deg, #E91E63, #F06292)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path>
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="unread-announcements">0</span>
                <span class="stat-label" data-i18n="announcements">Announcements</span>
              </div>
            </article>
            <article class="stat-card" data-page="gallery">
              <div class="stat-icon" style="background: linear-gradient(135deg, #9C27B0, #BA68C8)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                  <circle cx="8.5" cy="8.5" r="1.5"></circle>
                  <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
              </div>
              <div class="stat-info">
                <span class="stat-value" id="recent-photos-count">0</span>
                <span class="stat-label" data-i18n="gallery">Photos</span>
              </div>
            </article>
          </div>
        </section>

        <!-- Main Content Grid -->
        <div class="dashboard-grid">
          <!-- Left Column -->
          <div class="dashboard-main">
            <!-- Recent Messages -->
            <section class="dashboard-section" aria-labelledby="messages-title">
              <div class="section-header">
                <h3 id="messages-title" data-i18n="recent_messages">Recent Messages</h3>
                <a href="#" class="btn btn-link btn-sm" data-page="chats" data-i18n="view_all">View All</a>
              </div>
              <div class="messages-list" id="recent-messages">
                <div class="loading-placeholder">Loading messages...</div>
              </div>
            </section>

            <!-- Upcoming Events -->
            <section class="dashboard-section" aria-labelledby="events-title">
              <div class="section-header">
                <h3 id="events-title" data-i18n="upcoming_events_dash">Upcoming Events</h3>
                <a href="#" class="btn btn-link btn-sm" data-page="events" data-i18n="view_all">View All</a>
              </div>
              <div class="events-list" id="dashboard-events">
                <div class="loading-placeholder">Loading events...</div>
              </div>
            </section>

            <!-- Recent Photos -->
            <section class="dashboard-section" aria-labelledby="photos-title">
              <div class="section-header">
                <h3 id="photos-title" data-i18n="recent_photos">Recent Photos</h3>
                <a href="#" class="btn btn-link btn-sm" data-page="gallery" data-i18n="view_all">View All</a>
              </div>
              <div class="photos-grid" id="dashboard-photos">
                <div class="loading-placeholder">Loading photos...</div>
              </div>
            </section>
          </div>

          <!-- Right Column -->
          <aside class="dashboard-sidebar">
            <!-- Unread Notifications -->
            <section class="dashboard-section" aria-labelledby="notifications-title">
              <div class="section-header">
                <h3 id="notifications-title" data-i18n="unread_notifications">Notifications</h3>
                <button class="btn btn-link btn-sm" id="mark-all-read" data-i18n="mark_all_read">Mark all read</button>
              </div>
              <div class="notifications-list" id="dashboard-notifications">
                <div class="loading-placeholder">Loading...</div>
              </div>
            </section>

            <!-- Member Directory Quick Access -->
            <section class="dashboard-section" aria-labelledby="directory-title">
              <div class="section-header">
                <h3 id="directory-title" data-i18n="member_directory">Member Directory</h3>
                <a href="#" class="btn btn-link btn-sm" data-page="directory" data-i18n="view_all">View All</a>
              </div>
              <div class="member-quick-list" id="quick-member-list">
                <div class="loading-placeholder">Loading...</div>
              </div>
            </section>

            <!-- Quick Actions -->
            <section class="dashboard-section" aria-labelledby="actions-title">
              <h3 id="actions-title" class="sr-only" data-i18n="quick_access">Quick Actions</h3>
              <div class="quick-actions">
                <button class="action-btn" data-page="chats" data-chat="new">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                  </svg>
                  <span data-i18n="new_message">New Message</span>
                </button>
                <button class="action-btn" data-page="events" data-action="create">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="12" y1="4" x2="12" y2="22"></line>
                    <line x1="4" y1="12" x2="20" y2="12"></line>
                  </svg>
                  <span data-i18n="create_event">Create Event</span>
                </button>
                <button class="action-btn" data-page="gallery" data-action="upload">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="17 8 12 3 7 8"></polyline>
                    <line x1="12" y1="3" x2="12" y2="15"></line>
                  </svg>
                  <span data-i18n="upload_photo">Upload Photo</span>
                </button>
                <button class="action-btn" data-page="profile">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                  </svg>
                  <span data-i18n="my_profile">My Profile</span>
                </button>
              </div>
            </section>
          </aside>
        </div>
      </div>
    `;
  }

  async loadDynamicContent(userData) {
    await Promise.all([
      this.loadRecentMessages(userData),
      this.loadUpcomingEvents(userData),
      this.loadRecentPhotos(userData),
      this.loadNotifications(userData),
      this.loadQuickMembers(userData),
      this.loadStats(userData)
    ]);
  }

  async loadRecentMessages(userData) {
    const container = document.getElementById('recent-messages');
    if (!container) return;

    try {
      // Get user's conversations
      const conversationsRef = collection(this.db, 'conversations');
      let q;

      if (userData.role === 'super_admin' || userData.role === 'itetero_admin') {
        q = query(conversationsRef, where('type', 'in', ['whole_family', 'committee']), orderBy('updatedAt', 'desc'), limit(5));
      } else {
        const userConvs = query(
          conversationsRef,
          where('participants', 'array-contains', userData.id),
          orderBy('updatedAt', 'desc'),
          limit(5)
        );
        // For simplicity, we'll fetch whole_family and subfamily separately
        const wholeFamilyQ = query(conversationsRef, where('type', '==', 'whole_family'), orderBy('updatedAt', 'desc'), limit(1));
        const subfamilyQ = query(conversationsRef, where('type', '==', 'subfamily'), where('subfamilyId', '==', userData.subfamily), orderBy('updatedAt', 'desc'), limit(1));
        const privateQ = query(conversationsRef, where('type', '==', 'private'), where('participants', 'array-contains', userData.id), orderBy('updatedAt', 'desc'), limit(3));

        const [wholeFamily, subfamily, privateConvs] = await Promise.all([
          getDocs(wholeFamilyQ),
          getDocs(subfamilyQ),
          getDocs(privateQ)
        ]);

        const conversations = [
          ...wholeFamily.docs.map(d => ({ id: d.id, ...d.data() })),
          ...subfamily.docs.map(d => ({ id: d.id, ...d.data() })),
          ...privateConvs.docs.map(d => ({ id: d.id, ...d.data() }))
        ];

        if (conversations.length === 0) {
          container.innerHTML = `<p class="empty-state" data-i18n="no_messages">No messages yet. Start the conversation!</p>`;
          return;
        }

        container.innerHTML = conversations.slice(0, 5).map(conv => this.renderMessagePreview(conv, userData)).join('');
        return;
      }

      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        container.innerHTML = `<p class="empty-state" data-i18n="no_messages">No messages yet</p>`;
        return;
      }

      container.innerHTML = snapshot.docs.slice(0, 5).map(doc => this.renderMessagePreview({ id: doc.id, ...doc.data() }, userData)).join('');
    } catch (error) {
      console.error('Error loading messages:', error);
      container.innerHTML = `<p class="empty-state error">Failed to load messages</p>`;
    }
  }

  renderMessagePreview(conv, userData) {
    const lastMessage = conv.lastMessage || {};
    const time = lastMessage.createdAt ? this.formatRelativeTime(lastMessage.createdAt) : '';
    const senderName = lastMessage.senderName || 'Unknown';
    const isOwn = lastMessage.senderId === userData.id;

    let title = conv.name || conv.type;
    if (conv.type === 'private') {
      const otherParticipant = conv.participants?.find(p => p !== userData.id);
      // Would need to fetch other user's name
      title = 'Private Chat';
    }

    return `
      <article class="message-preview" data-conversation-id="${conv.id}">
        <div class="message-preview-avatar">
          ${conv.type === 'whole_family' ? '👨‍👩‍👧‍👦' : conv.type === 'subfamily' ? this.getSubfamilyIcon(conv.subfamilyId) : '💬'}
        </div>
        <div class="message-preview-content">
          <div class="message-preview-header">
            <h4>${title}</h4>
            <time>${time}</time>
          </div>
          <p class="message-preview-text">
            ${isOwn ? '<span class="own-message">You: </span>' : `<span class="sender-name">${senderName}: </span>`}
            ${this.getMessagePreview(lastMessage)}
          </p>
        </div>
        ${lastMessage.unreadCount ? `<span class="unread-badge">${lastMessage.unreadCount}</span>` : ''}
      </article>
    `;
  }

  getMessagePreview(message) {
    if (!message) return '';
    switch (message.messageType) {
      case 'image': return '📷 Photo';
      case 'video': return '🎥 Video';
      case 'voice': return '🎤 Voice message';
      case 'document': return '📄 Document';
      default: return this.truncate(message.content || '', 50);
    }
  }

  getSubfamilyIcon(subfamily) {
    const icons = { intwari: '⚔️', ingenzi: '💎', isange: '🕊️' };
    return icons[subfamily] || '👥';
  }

  async loadUpcomingEvents(userData) {
    const container = document.getElementById('dashboard-events');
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
          <article class="event-item">
            <div class="event-item-date">
              <span class="day">${this.getDay(data.date)}</span>
              <span class="month">${this.getMonth(data.date)}</span>
            </div>
            <div class="event-item-content">
              <h4>${data.title}</h4>
              <p class="event-item-location">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                  <circle cx="12" cy="10" r="3"></circle>
                </svg>
                ${data.location}
              </p>
              <span class="event-status status-${data.status}">${data.status}</span>
            </div>
          </article>
        `;
      }).join('');
    } catch (error) {
      console.error('Error loading events:', error);
      container.innerHTML = `<p class="empty-state error">Failed to load events</p>`;
    }
  }

  async loadRecentPhotos(userData) {
    const container = document.getElementById('dashboard-photos');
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
          <div class="photo-item" data-media-id="${doc.id}">
            <img src="${data.thumbnailUrl || data.url}" alt="${data.caption || 'Photo'}" loading="lazy">
          </div>
        `;
      }).join('');
    } catch (error) {
      console.error('Error loading photos:', error);
      container.innerHTML = `<p class="empty-state error">Failed to load photos</p>`;
    }
  }

  async loadNotifications(userData) {
    const container = document.getElementById('dashboard-notifications');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'notifications'),
        where('userId', '==', userData.id),
        where('read', '==', false),
        orderBy('createdAt', 'desc'),
        limit(10)
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        container.innerHTML = `<p class="empty-state" data-i18n="no_notifications">No notifications</p>`;
        return;
      }

      container.innerHTML = snapshot.docs.map(doc => {
        const data = doc.data();
        return `
          <article class="notification-item ${!data.read ? 'unread' : ''}" data-notification-id="${doc.id}">
            <div class="notification-icon">
              ${this.getNotificationIcon(data.type)}
            </div>
            <div class="notification-content">
              <p>${data.title}</p>
              <time>${this.formatRelativeTime(data.createdAt)}</time>
            </div>
          </article>
        `;
      }).join('');
    } catch (error) {
      console.error('Error loading notifications:', error);
      container.innerHTML = `<p class="empty-state error">Failed to load notifications</p>`;
    }
  }

  getNotificationIcon(type) {
    const icons = {
      message: '💬',
      announcement: '📢',
      event: '📅',
      mention: '@',
      system: '⚙️'
    };
    return icons[type] || '🔔';
  }

  async loadQuickMembers(userData) {
    const container = document.getElementById('quick-member-list');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'users'),
        where('subfamily', '==', userData.subfamily),
        where('status', '==', 'approved'),
        limit(8)
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        container.innerHTML = `<p class="empty-state">No members found</p>`;
        return;
      }

      container.innerHTML = snapshot.docs.map(doc => {
        const data = doc.data();
        return `
          <div class="member-quick-item" data-user-id="${doc.id}">
            <img src="${data.profilePicture || '/images/default-avatar.svg'}" alt="${data.fullName}" class="member-quick-avatar">
            <div class="member-quick-info">
              <span class="member-quick-name">${data.fullName}</span>
              <span class="member-quick-role">${this.formatRole(data.roleInFamily)}</span>
            </div>
            <button class="btn btn-icon" data-action="chatWith" data-params='{"userId": "${doc.id}"}' aria-label="Message ${data.fullName}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
            </button>
          </div>
        `;
      }).join('');
    } catch (error) {
      console.error('Error loading members:', error);
      container.innerHTML = `<p class="empty-state error">Failed to load members</p>`;
    }
  }

  async loadStats(userData) {
    try {
      // Unread messages count
      const unreadMessagesEl = document.getElementById('unread-messages');
      if (unreadMessagesEl) {
        // Simplified - would need actual unread count logic
        unreadMessagesEl.textContent = '0';
      }

      // Upcoming events count
      const eventsCountEl = document.getElementById('upcoming-events-count');
      if (eventsCountEl) {
        const q = query(collection(this.db, 'events'), where('status', '==', 'upcoming'));
        const snapshot = await getDocs(q);
        eventsCountEl.textContent = snapshot.size;
      }

      // Recent photos count
      const photosCountEl = document.getElementById('recent-photos-count');
      if (photosCountEl) {
        const q = query(collection(this.db, 'gallery_media'), orderBy('createdAt', 'desc'), limit(100));
        const snapshot = await getDocs(q);
        photosCountEl.textContent = snapshot.size;
      }
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  }

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE' };
    return names[subfamily] || subfamily;
  }

  getSubfamilyColor(subfamily) {
    const colors = { intwari: '#C62828', ingenzi: '#F57C00', isange: '#1976D2' };
    return colors[subfamily] || '#2E7D32';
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

  getDay(dateValue) {
    const date = dateValue?.toDate ? dateValue.toDate() : new Date(dateValue);
    return date.getDate();
  }

  getMonth(dateValue) {
    const date = dateValue?.toDate ? dateValue.toDate() : new Date(dateValue);
    return date.toLocaleDateString('en-US', { month: 'short' });
  }

  formatRelativeTime(timestamp) {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diff = now - date;

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  truncate(text, length) {
    if (!text) return '';
    return text.length > length ? text.substring(0, length) + '...' : text;
  }

  onPageLoad() {
    // Attach listeners
    document.querySelectorAll('[data-page]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const page = e.currentTarget.dataset.page;
        const chat = e.currentTarget.dataset.chat;
        if (chat) {
          window.App?.managers.navigation?.navigate(page, { chat });
        } else {
          window.App?.managers.navigation?.navigate(page);
        }
      });
    });

    // Mark all read
    document.getElementById('mark-all-read')?.addEventListener('click', () => {
      // Implementation would mark notifications as read
    });
  }

  cleanup() {
    this.unsubscribes.forEach(unsub => unsub());
    this.unsubscribes = [];
  }
}