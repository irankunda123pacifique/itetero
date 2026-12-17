/* ==========================================================================
   ITETERO - Main Application Entry Point
   ========================================================================== */

import { auth, db, storage, messaging } from './firebase-config.js';
import { AuthManager } from './modules/auth.js?v=46';
import { NavigationManager } from './modules/navigation.js?v=46';
import { ThemeManager } from './modules/theme.js?v=46';
import { LanguageManager } from './modules/language.js?v=46';
import { NotificationManager } from './modules/notifications.js?v=46';
import { ChatManager } from './modules/chat.js?v=46';
import { DirectoryManager } from './modules/directory.js?v=46';
import { DashboardManager } from './modules/dashboard.js?v=46';
import { GalleryManager } from './modules/gallery.js?v=46';
import { EventsManager } from './modules/events.js?v=46';
import { AnnouncementsManager } from './modules/announcements.js?v=46';
import { AboutManager } from './modules/about.js?v=46';
import { AdminManager } from './modules/admin.js?v=46';
import { ProfileManager } from './modules/profile.js?v=46';
import { SettingsManager } from './modules/settings.js?v=46';
import { FamilyInfoManager } from './modules/family-info.js?v=46';
import { CommitteeManager } from './modules/committee.js?v=46';
import { Toast } from './utils/toast.js?v=46';
import { Modal } from './utils/modal.js?v=46';
import { i18n } from './utils/i18n.js?v=46';
import { initInstallPrompt, initAppUpdates, initOfflineStatus } from './utils/install.js?v=46';

// Global app state
const App = {
  currentUser: null,
  userData: null,
  currentPage: 'dashboard',
  managers: {},
  initialized: false
};

function openAuth(pageId = 'login-page') {
  App.managers.navigation?.showAuthPage(pageId);
}

function updateUserChrome() {
  const userData = App.userData;
  if (!userData) return;

  App.managers.auth?.cacheUserData?.(userData);

  const avatar = userData.profilePicture || '/images/default-avatar.svg';
  const fullName = userData.fullName || '';
  const subfamily = userData.subfamily
    ? userData.subfamily.charAt(0).toUpperCase() + userData.subfamily.slice(1)
    : '';

  document.querySelectorAll('#nav-user-avatar, #dropdown-avatar, #dashboard-avatar').forEach(img => {
    img.src = avatar;
    img.alt = fullName;
  });

  const navName = document.getElementById('nav-user-name');
  if (navName) navName.textContent = fullName.split(' ')[0] || '';

  const dropdownName = document.getElementById('dropdown-name');
  if (dropdownName) dropdownName.textContent = fullName;

  const dropdownSubfamily = document.getElementById('dropdown-subfamily');
  if (dropdownSubfamily) dropdownSubfamily.textContent = subfamily;
}
App.updateUserChrome = updateUserChrome;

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
    App.managers.auth = new AuthManager(auth, db, storage);
    App.managers.navigation = new NavigationManager();
    App.managers.notifications = new NotificationManager(messaging, db);
    App.managers.chat = new ChatManager(db, storage);
    App.managers.directory = new DirectoryManager(db);
    App.managers.dashboard = new DashboardManager(db, storage);
    App.managers.gallery = new GalleryManager(db, storage);
    App.managers.events = new EventsManager(db, storage);
    App.managers.announcements = new AnnouncementsManager(db, storage);
    App.managers.about = new AboutManager(db, storage);
    App.managers.admin = new AdminManager(db, storage);
    App.managers.profile = new ProfileManager(db, storage);
    App.managers.settings = new SettingsManager(db, storage);
    App.managers.familyInfo = new FamilyInfoManager(db, auth);
    App.managers.committee = new CommitteeManager(db);

    // Single entry path for both the auth listener and the login/registration
    // forms. Waiting for onAuthStateChanged can take several seconds after a
    // successful sign-in, so the form calls this directly with the credential.
    App.enteredUid = null;
    App.enterPromise = null;

    App.enterApp = async (user, preloadedData = null) => {
      if (!user?.uid) return false;

      if (App.enteredUid === user.uid) {
        loadingScreen.classList.add('hidden');
        return true;
      }

      if (App.enterPromise) {
        await App.enterPromise;
        return App.enteredUid === user.uid;
      }

      App.enterPromise = (async () => {
        try {
          App.currentUser = user;

          if (preloadedData) {
            App.managers.auth.userData = { id: user.uid, ...preloadedData };
            App.managers.auth.cacheUserData?.(App.managers.auth.userData);
          }

          await App.managers.auth.loadUserData(user.uid);
          App.userData = App.managers.auth.userData;

          // Registration writes the profile document just after the auth user is
          // created, so give that write a moment to land before rendering.
          for (let attempt = 0; attempt < 10 && !App.userData; attempt++) {
            await new Promise(resolve => setTimeout(resolve, 300));
            await App.managers.auth.loadUserData(user.uid);
            App.userData = App.managers.auth.userData;
          }

          if (!App.userData) {
            console.error('No profile document found for signed-in user');
            App.managers.toast?.error('Your profile could not be loaded. Please contact an administrator.');
            await App.managers.auth.signOut();
            return false;
          }

          // Hide auth view, show main app
          document.getElementById('auth-container').classList.add('hidden');
          document.getElementById('main-app').classList.remove('hidden');

          // Render the shell first so members get into the app immediately.
          await App.managers.navigation.init();
          await App.managers.dashboard.init();
          updateUserChrome();

          // Navigate to the requested page (default dashboard)
          const requestedPage = window.location.hash.slice(1);
          const appPages = ['dashboard', 'chats', 'directory', 'gallery', 'events', 'announcements', 'about', 'admin', 'profile', 'settings', 'family-info', 'committee'];
          const targetPage = App.userData?.status === 'pending'
            ? 'pending'
            : (appPages.includes(requestedPage) ? requestedPage : 'dashboard');

          App.managers.navigation.navigate(targetPage);

          // Notification and chat listeners are needed for badges right away.
          // Everything else is deferred to idle time so it never competes with
          // the first page render for bandwidth.
          Promise.allSettled([
            App.managers.notifications.init(),
            App.managers.chat.init()
          ]);

          const idle = window.requestIdleCallback
            ? (fn) => window.requestIdleCallback(fn, { timeout: 2000 })
            : (fn) => setTimeout(fn, 300);
          const deferredInits = [
            () => App.managers.gallery.init?.(),
            () => App.managers.events.init?.(),
            () => App.managers.announcements.init?.(),
            () => App.managers.about.init?.(),
            () => App.managers.admin.init?.(),
            () => App.managers.profile.init?.(),
            () => App.managers.settings.init?.(),
            () => App.managers.familyInfo.init?.()
          ];
          deferredInits.forEach(run => {
            idle(() => Promise.resolve().then(run).catch(() => {}));
          });

          App.enteredUid = user.uid;
          return true;
        } catch (error) {
          console.error('Failed to resolve signed-in user:', error);
          App.managers.toast?.error('Could not finish loading your account. Please refresh the page.');
          return false;
        } finally {
          loadingScreen.classList.add('hidden');
        }
      })();

      try {
        return await App.enterPromise;
      } finally {
        App.enterPromise = null;
      }
    };

    // Set up auth state listener
    auth.onAuthStateChanged(async (user) => {
      if (user) {
        await App.enterApp(user);
        return;
      }

      App.currentUser = null;
      App.userData = null;
      App.enteredUid = null;

      // Stop real-time listeners that belong to the signed-out account.
      App.managers.navigation?.clearPageCache?.();
      App.managers.chat?.stopUnreadTracking?.();
      App.managers.dashboard?.cleanup?.();
      App.managers.notifications?.stopTracking?.();
      App.managers.announcements?.cleanup?.();
      App.managers.events?.cleanup?.();
      App.managers.directory?.cleanup?.();

      // Deep link straight to an auth page when requested, otherwise show login
      const hashPage = window.location.hash.slice(1);
      const authPages = ['login', 'register', 'forgot', 'pending'];
      if (hashPage && !authPages.includes(hashPage)) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      openAuth(authPages.includes(hashPage) ? `${hashPage}-page` : 'login-page');
      document.getElementById('main-app').classList.add('hidden');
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
  // Auth utility bar
  document.getElementById('auth-language-toggle')?.addEventListener('click', () => {
    App.managers.language.toggle();
  });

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
    App.managers.auth.signOut({ redirect: true });
  });

  // Logout buttons
  document.getElementById('logout-btn')?.addEventListener('click', () => {
    App.managers.navigation.closeUserMenu();
    App.managers.auth.signOut({ redirect: true });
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
      App.managers.navigation.closeUserMenu();
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    // Escape to close modals/dropdowns
    if (e.key === 'Escape') {
      App.managers.modal.close();
      App.managers.navigation.closeUserMenu();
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
  initInstallPrompt();
  initOfflineStatus();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/service-worker.js', { updateViaCache: 'none' })
        .then(reg => {
          console.log('Service Worker registered:', reg.scope);
          initAppUpdates(reg);
        })
        .catch(err => console.log('Service Worker registration failed:', err));
    });

    // When a new worker takes over, reload once so no page keeps running
    // modules from the previous cache.
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadingForUpdate = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloadingForUpdate) {
        reloadingForUpdate = true;
        window.location.reload();
      }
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