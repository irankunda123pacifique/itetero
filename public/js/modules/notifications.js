/* ==========================================================================
   Notification Manager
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
  updateDoc,
  serverTimestamp,
  addDoc
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export class NotificationManager {
  constructor(messaging, db) {
    this.messaging = messaging;
    this.db = db;
    this.unsubscribes = [];
    this.notificationPanel = null;
  }

  async init() {
    this.createNotificationPanel();
    await this.requestPermission();
    this.setupMessagingListener();
  }

  createNotificationPanel() {
    // Create notification panel element
    this.notificationPanel = document.createElement('div');
    this.notificationPanel.className = 'notification-panel hidden';
    this.notificationPanel.id = 'notification-panel';
    this.notificationPanel.innerHTML = `
      <div class="notification-panel-header">
        <h3 data-i18n="notifications">Notifications</h3>
        <button class="btn btn-icon" id="close-notification-panel" aria-label="Close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      <div class="notification-panel-body" id="notification-panel-body">
        <div class="loading-placeholder">Loading...</div>
      </div>
      <div class="notification-panel-footer">
        <button class="btn btn-link" id="mark-all-read" data-i18n="mark_all_read">Mark all as read</button>
      </div>
    `;
    document.body.appendChild(this.notificationPanel);
  }

  async requestPermission() {
    if (!this.messaging) return;
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        await this.messaging.getToken({ vapidKey: 'YOUR_VAPID_KEY' });
      }
    } catch (error) {
      console.log('Notification permission error:', error);
    }
  }

  setupMessagingListener() {
    if (!this.messaging) return;
    // onMessage listener for foreground messages
    // import { onMessage } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js';
    // onMessage(this.messaging, (payload) => this.showNotification(payload));
  }

  async loadNotifications(userId) {
    const container = document.getElementById('notification-panel-body');
    if (!container) return;

    try {
      const q = query(
        collection(this.db, 'notifications'),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        container.innerHTML = '<p class="empty-state" data-i18n="no_notifications">No notifications</p>';
        return;
      }

      container.innerHTML = snapshot.docs.map(doc => {
        const data = doc.data();
        return this.renderNotificationItem(doc.id, data);
      }).join('');
    } catch (error) {
      console.error('Error loading notifications:', error);
      container.innerHTML = '<p class="empty-state error">Failed to load notifications</p>';
    }
  }

  renderNotificationItem(id, data) {
    return `
      <article class="notification-item ${!data.read ? 'unread' : ''}" data-notification-id="${id}">
        <div class="notification-icon">
          ${this.getNotificationIcon(data.type)}
        </div>
        <div class="notification-content">
          <h4>${data.title}</h4>
          <p>${data.body}</p>
          <time>${this.formatRelativeTime(data.createdAt)}</time>
        </div>
        ${!data.read ? '<button class="btn btn-icon btn-sm mark-read-btn" data-notification-id="' + id + '" aria-label="Mark as read"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg></button>' : ''}
      </article>
    `;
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

  togglePanel() {
    if (!this.notificationPanel) return;
    const isHidden = this.notificationPanel.classList.toggle('hidden');
    if (!isHidden) {
      const userData = window.App?.userData;
      if (userData) this.loadNotifications(userData.id);
    }
  }

  closePanel() {
    if (this.notificationPanel) {
      this.notificationPanel.classList.add('hidden');
    }
  }

  async markAsRead(notificationId) {
    try {
      await updateDoc(doc(this.db, 'notifications', notificationId), {
        read: true,
        readAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }

  async markAllAsRead(userId) {
    try {
      const q = query(
        collection(this.db, 'notifications'),
        where('userId', '==', userId),
        where('read', '==', false)
      );
      const snapshot = await getDocs(q);
      const batch = writeBatch(this.db);
      snapshot.docs.forEach(doc => {
        batch.update(doc.ref, { read: true, readAt: serverTimestamp() });
      });
      await batch.commit();
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  }
}