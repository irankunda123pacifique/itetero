/* ==========================================================================
   ITETERO - Main Application Entry Point
   ========================================================================== */

import { auth, db, storage, messaging } from './firebase-config.js';
import { AuthManager } from './modules/auth.js';
import { NavigationManager } from './modules/navigation.js';
import { ThemeManager } from './modules/theme.js';
import { LanguageManager } from './modules/language.js';
import { NotificationManager } from './modules/notifications.js';
import { ChatManager } from './modules/chat.js';
import { DashboardManager } from './modules/dashboard.js';
import { GalleryManager } from './modules/gallery.js';
import { EventsManager } from './modules/events.js';
import { AnnouncementsManager } from './modules/announcements.js';
import { AboutManager } from './modules/about.js';
import { AdminManager } from './modules/admin.js';
import { ProfileManager } from './modules/profile.js';
import { SettingsManager } from './modules/settings.js';
import { FamilyInfoManager } from './modules/family-info.js';
import { HomeManager } from './modules/home.js';
import { Toast } from './utils/toast.js';
import { Modal } from './utils/modal.js';
import { i18n } from './utils/i18n.js';

// Global app state
const App = {
  currentUser: null,
  userData: null,
  currentPage: 'home',
  managers: {},
  initialized: false
};

// Initialize application
async function initApp() {
  if (App.initialized) return;

  try {
    // Show loading screen
    const loadingScreen = document.getElementById('loading-screen');

    // Initialize managers
    App.managers.theme = new ThemeManager();
    App.managers.language = new LanguageManager();
    App.managers.toast = new Toast();
    App.managers.modal = new Modal();
    App.managers.auth = new AuthManager(auth, db);
    App.managers.navigation = new NavigationManager();
    App.managers.notifications = new NotificationManager(messaging, db);
    App.managers.chat = new ChatManager(db, storage);
    App.managers.dashboard = new DashboardManager(db, storage);
    App.managers.gallery = new GalleryManager(db, storage);
    App.managers.events = new EventsManager(db, storage);
    App.managers.announcements = new AnnouncementsManager(db, storage);
    App.managers.about = new AboutManager(db, storage);
    App.managers.admin = new AdminManager(db, storage);
    App.managers.profile = new ProfileManager(db, storage);
    App.managers.settings = new SettingsManager(db, storage);
    App.managers.familyInfo = new FamilyInfoManager(db, auth);
    App.managers.home = new HomeManager();

    // Set up auth state listener
    auth.onAuthStateChanged(async (user) => {
      if (user) {
        App.currentUser = user;
        await App.managers.auth.loadUserData(user.uid);
        App.userData = App.managers.auth.userData;

        // Hide auth container, show main app
        document.getElementById('auth-container').classList.add('hidden');
        document.getElementById('main-app').classList.remove('hidden');

// Initialize managers that need user data
        await Promise.all([
          App.managers.navigation.init(),
          App.managers.notifications.init(),
          App.managers.chat.init(),
          App.managers.dashboard.init(),
          App.managers.gallery.init(),
          App.managers.events.init(),
          App.managers.announcements.init(),
          App.managers.about.init(),
          App.managers.admin.init(),
          App.managers.profile.init(),
          App.managers.settings.init(),
          App.managers.familyInfo.init(),
          App.managers.home.init()
        ]);

        // Navigate to default page
        if (App.userData?.status === 'pending') {
          App.managers.navigation.navigate('pending');
        } else {
          App.managers.navigation.navigate('dashboard');
        }
      } else {
        App.currentUser = null;
        App.userData = null;

        // Show auth container, hide main app
        document.getElementById('auth-container').classList.remove('hidden');
        document.getElementById('main-app').classList.add('hidden');

        // Navigate to login
        App.managers.navigation.navigate('login');
      }

      // Hide loading screen
      loadingScreen.classList.add('hidden');
    });

    // Set up global event listeners
    setupGlobalListeners();

    App.initialized = true;
    console.log('ITETERO app initialized');

  } catch (error) {
    console.error('Failed to initialize app:', error);
    App.managers.toast?.error(i18n.t('init_error') || 'Failed to initialize application');
  }
}

// Global event listeners
function setupGlobalListeners() {
  // Auth form switching
  document.getElementById('switch-to-register')?.addEventListener('click', (e) => {
    e.preventDefault();
    App.managers.navigation.navigate('register');
  });

  document.getElementById('switch-to-login')?.addEventListener('click', (e) => {
    e.preventDefault();
    App.managers.navigation.navigate('login');
  });

  document.getElementById('forgot-password-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    App.managers.navigation.navigate('forgot');
  });

  document.getElementById('back-to-login')?.addEventListener('click', (e) => {
    e.preventDefault();
    App.managers.navigation.navigate('login');
  });

  document.getElementById('pending-logout')?.addEventListener('click', () => {
    App.managers.auth.signOut();
  });

  // Logout buttons
  document.getElementById('logout-btn')?.addEventListener('click', () => {
    App.managers.auth.signOut();
    App.managers.navigation.closeUserMenu();
  });

  document.getElementById('more-logout-btn')?.addEventListener('click', () => {
    App.managers.auth.signOut();
    App.managers.navigation.closeMoreMenu();
  });

  // Theme toggle
  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    App.managers.theme.toggle();
  });

  // Language toggle
  document.getElementById('language-toggle')?.addEventListener('click', () => {
    App.managers.language.toggle();
  });

  // Notifications button
  document.getElementById('notifications-btn')?.addEventListener('click', () => {
    App.managers.notifications.togglePanel();
  });

  // User menu
  document.getElementById('user-menu-btn')?.addEventListener('click', () => {
    App.managers.navigation.toggleUserMenu();
  });

  // More menu (mobile)
  document.querySelector('.more-nav')?.addEventListener('click', (e) => {
    e.preventDefault();
    App.managers.navigation.openMoreMenu();
  });

  document.getElementById('close-more-menu')?.addEventListener('click', () => {
    App.managers.navigation.closeMoreMenu();
  });

  document.querySelector('.more-menu-backdrop')?.addEventListener('click', () => {
    App.managers.navigation.closeMoreMenu();
  });

  // Close dropdowns when clicking outside
  document.addEventListener('click', (e) => {
    const userMenu = document.getElementById('user-menu-wrapper');
    const userDropdown = document.getElementById('user-dropdown');
    const userMenuBtn = document.getElementById('user-menu-btn');

    if (userMenu && userDropdown && !userMenu.contains(e.target)) {
      userDropdown.classList.add('hidden');
      userMenuBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  // Handle navigation links
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-page]');
    if (link) {
      e.preventDefault();
      const page = link.dataset.page;
      App.managers.navigation.navigate(page);

      // Close mobile menus
      App.managers.navigation.closeMoreMenu();
      App.managers.navigation.closeUserMenu();
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    // Escape to close modals/dropdowns
    if (e.key === 'Escape') {
      App.managers.modal.close();
      App.managers.navigation.closeUserMenu();
      App.managers.navigation.closeMoreMenu();
      App.managers.notifications.closePanel();
    }

    // Ctrl/Cmd + K for search (future)
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      // TODO: Open global search
    }
  });

  // Window resize handler
  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      App.managers.navigation.handleResize();
    }, 100);
  });

  // Online/offline detection
  window.addEventListener('online', () => {
    App.managers.toast.success(i18n.t('back_online') || 'You are back online');
    App.managers.chat?.reconnect();
  });

  window.addEventListener('offline', () => {
    App.managers.toast.warning(i18n.t('gone_offline') || 'You are offline. Some features may be limited.');
  });

  // Service Worker registration for PWA
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/service-worker.js')
        .then(reg => console.log('Service Worker registered:', reg.scope))
        .catch(err => console.log('Service Worker registration failed:', err));
    });
  }
}

// Make App globally accessible for debugging
window.App = App;

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

export { App };