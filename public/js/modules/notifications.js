/* ==========================================================================
   Notification Manager
   ========================================================================== */

import {
  collection,
  query,
  where,
  limit,
  onSnapshot,
  doc,
  updateDoc,
  writeBatch,
  serverTimestamp,
  setDoc,
  arrayUnion
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { getToken, onMessage } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js';
import { sendIteteroPush } from '../utils/push-notifications.js?v=2';

export class NotificationManager {
  constructor(messaging, db) {
    this.messaging = messaging;
    this.db = db;
    this.items = [];
    this.notificationPanel = null;
    this.unsubscribes = [];
    this.ownItems = new Map();
    this.adminItems = new Map();
  }

  async init() {
    this.createNotificationPanel();
    this.bindPanelEvents();
    this.setupMessagingListener();

    const userData = window.App?.userData;
    if (userData?.id) {
      this.startTracking(userData);
      // Native APK tokens do not need a browser permission prompt. Register them
      // as soon as the signed-in member opens the app, not only after panel use.
      this.registerNativeDevice().catch(error => console.warn('Native push registration failed:', error));
    }
  }

  createNotificationPanel() {
    if (document.getElementById('notification-panel')) {
      this.notificationPanel = document.getElementById('notification-panel');
      return;
    }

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
        ${this.isAdmin() ? '<button class="btn btn-secondary btn-sm" id="send-app-update-notice" type="button">Notify all users about an app update</button>' : ''}
      </div>
    `;
    document.body.appendChild(this.notificationPanel);
  }

  bindPanelEvents() {
    if (!this.notificationPanel) return;

    this.notificationPanel.querySelector('#close-notification-panel')
      ?.addEventListener('click', () => this.closePanel());

    this.notificationPanel.querySelector('#mark-all-read')
      ?.addEventListener('click', () => this.markAllAsRead());

    this.notificationPanel.querySelector('#send-app-update-notice')
      ?.addEventListener('click', () => this.sendUpdateAnnouncement());

    this.notificationPanel.querySelector('#notification-panel-body')
      ?.addEventListener('click', (event) => {
        const button = event.target.closest('.mark-read-btn');
        if (!button) return;
        this.markAsRead(button.dataset.notificationId);
      });
  }

  async registerNativeDevice() {
    const userId = window.App?.userData?.id;
    if (!userId || !window.ITETEROAndroid?.getFcmToken) return false;

    // Android obtains its FCM token asynchronously during app startup. Keep
    // checking briefly so a slow first token fetch is not missed.
    for (let attempt = 0; attempt < 30; attempt++) {
      const token = window.ITETEROAndroid.getFcmToken() || '';
      if (token.length > 20) {
        await setDoc(doc(this.db, 'fcmTokens', userId), {
          userId,
          tokens: arrayUnion(token),
          platform: 'android',
          updatedAt: serverTimestamp()
        }, { merge: true });
        return true;
      }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    throw new Error('Android notification token is not ready. Reopen ITETERO while connected to the internet.');
  }

  async requestPermission() {
    try {
      const userId = window.App?.userData?.id;
      if (!userId) return;

      if (window.ITETEROAndroid?.getFcmToken) {
        const registered = await this.registerNativeDevice();
        if (registered) {
          window.App?.managers.toast?.success('Android notifications are enabled on this device.');
          return;
        }
      }

      // Browser/PWA permission must be requested from the member's tap on the
      // notification button; never show a surprise permission prompt at login.
      if (!this.messaging || !('Notification' in window)) {
        window.App?.managers.toast?.info('Push notifications are not supported by this browser.');
        return;
      }
      const permission = Notification.permission === 'default'
        ? await Notification.requestPermission()
        : Notification.permission;
      if (permission !== 'granted') {
        window.App?.managers.toast?.info('Allow notifications in your browser settings to receive ITETERO alerts.');
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const token = await getToken(this.messaging, {
        vapidKey: 'BEczvmR_cLw8eZXMIiDpOgH0XmPFXPzsWJHIIMTCtU-SjCmHTQxpKAuq4VtHETnpPv9x6YzYVi_FkS18oW6W0lQ',
        serviceWorkerRegistration: registration
      });
      if (!token) throw new Error('Firebase did not return a push token.');
      await setDoc(doc(this.db, 'fcmTokens', userId), {
        userId,
        tokens: arrayUnion(token),
        platform: /android/i.test(navigator.userAgent) ? 'android-web' : 'web',
        updatedAt: serverTimestamp()
      }, { merge: true });
      window.App?.managers.toast?.success('Notifications enabled on this device.');
    } catch (error) {
      console.error('Notification permission error:', error);
      window.App?.managers.toast?.error(error.message || 'Could not enable notifications.');
    }
  }

  async sendUpdateAnnouncement() {
    if (!this.isAdmin()) return;
    const confirmed = window.confirm('Send an ITETERO app update notification to all registered family devices?');
    if (!confirmed) return;
    const button = this.notificationPanel?.querySelector('#send-app-update-notice');
    if (button) button.disabled = true;
    try {
      const result = await sendIteteroPush({
        type: 'app_update',
        title: 'ITETERO FAMILY update available',
        body: 'A new version is available. Open ITETERO and follow the update prompt. APK users should install the latest APK from the app download page.'
      });
      window.App?.managers.toast?.success(`Update notice sent to ${result.sent || 0} device(s).`);
    } catch (error) {
      console.error('App update notification failed:', error);
      window.App?.managers.toast?.error(error.message || 'Could not send the update notice.');
    } finally {
      if (button) button.disabled = false;
    }
  }

  setupMessagingListener() {
    if (!this.messaging || this.foregroundListenerReady) return;
    this.foregroundListenerReady = true;
    onMessage(this.messaging, payload => {
      const title = payload.notification?.title || payload.data?.title || 'ITETERO FAMILY';
      const body = payload.notification?.body || payload.data?.body || 'You have a new notification.';
      window.App?.managers.toast?.info(`${title}: ${body}`);
    });
  }

  isAdmin() {
    const userData = window.App?.userData;
    return Boolean(userData && ['super_admin', 'itetero_admin'].includes(userData.role));
  }

  startTracking(userData) {
    this.stopTracking();
    if (!userData?.id) return;

    this.unsubscribes.push(onSnapshot(
      query(
        collection(this.db, 'notifications'),
        where('userId', '==', userData.id),
        limit(50)
      ),
      snapshot => {
        this.ownItems = this.mapSnapshot(snapshot);
        this.refresh();
      },
      error => console.error('Error loading notifications:', error)
    ));

    if (this.isAdmin()) {
      this.unsubscribes.push(onSnapshot(
        query(
          collection(this.db, 'notifications'),
          where('audience', '==', 'admins'),
          limit(50)
        ),
        snapshot => {
          this.adminItems = this.mapSnapshot(snapshot);
          this.refresh();
        },
        error => console.error('Error loading admin notifications:', error)
      ));
    }
  }

  stopTracking() {
    this.unsubscribes.forEach(unsubscribe => unsubscribe());
    this.unsubscribes = [];
    this.ownItems.clear();
    this.adminItems.clear();
    this.items = [];
    this.updateBadge(this.items);
  }

  mapSnapshot(snapshot) {
    const items = new Map();
    snapshot.docs.forEach(item => items.set(item.id, { id: item.id, ...item.data() }));
    return items;
  }

  refresh() {
    const merged = new Map([...this.ownItems, ...this.adminItems]);
    this.items = [...merged.values()].sort((a, b) => {
      const aTime = a.createdAt?.toMillis?.() || a.createdAt?.seconds * 1000 || 0;
      const bTime = b.createdAt?.toMillis?.() || b.createdAt?.seconds * 1000 || 0;
      return bTime - aTime;
    });

    this.updateBadge(this.items);
    this.renderItems();
  }

  renderItems() {
    const container = document.getElementById('notification-panel-body');
    if (!container) return;

    if (this.items.length === 0) {
      container.innerHTML = '<p class="empty-state" data-i18n="no_notifications">No notifications</p>';
      return;
    }

    container.innerHTML = this.items.map(item => this.renderNotificationItem(item.id, item)).join('');
  }

  updateBadge(items = this.items) {
    const badge = document.getElementById('notification-badge');
    if (!badge) return;
    const unread = items.filter(item => !item.read).length;
    badge.textContent = unread > 99 ? '99+' : String(unread);
    badge.classList.toggle('hidden', unread === 0);
  }

  renderNotificationItem(id, data) {
    const unread = !data.read;
    return `
      <article class="notification-item ${unread ? 'unread' : ''}" data-notification-id="${id}">
        <div class="notification-icon">
          ${this.getNotificationIcon(data.type)}
        </div>
        <div class="notification-content">
          <h4>${this.escapeHtml(data.title || '')}</h4>
          <p>${this.escapeHtml(data.message || data.body || '')}</p>
          <time>${this.formatRelativeTime(data.createdAt)}</time>
        </div>
        ${unread ? `
          <button class="btn btn-icon btn-sm mark-read-btn" data-notification-id="${id}" aria-label="Mark as read">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
          </button>
        ` : ''}
      </article>
    `;
  }

  getNotificationIcon(type) {
    const icons = {
      new_member: '👤',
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
      // Ask for push permission only when the member actually opens the panel.
      this.requestPermission().catch(() => {});
      this.refresh();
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

  async markAllAsRead() {
    try {
      const unread = this.items.filter(item => !item.read);
      if (unread.length === 0) return;

      const batch = writeBatch(this.db);
      unread.forEach(item => {
        batch.update(doc(this.db, 'notifications', item.id), {
          read: true,
          readAt: serverTimestamp()
        });
      });
      await batch.commit();
    } catch (error) {
      console.error('Error marking all as read:', error);
      window.App?.managers.toast?.error('Failed to mark notifications as read');
    }
  }

  escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }
}
