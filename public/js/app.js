
/* ==========================================================================
   ITETERO - Main Application Entry Point
   ========================================================================== */

import { auth, db, getStorageInstance, getMessagingInstance } from './firebase-config.js?v=47';
import { AuthManager } from './modules/auth.js?v=49';
import { NavigationManager } from './modules/navigation.js?v=47';
import { ThemeManager } from './modules/theme.js?v=47';
import { Toast } from './utils/toast.js?v=47';
import { Modal } from './utils/modal.js?v=47';
import { LanguageManager, initI18n, i18n } from './utils/i18n.js?v=47';
import { initInstallPrompt, initAppUpdates, initOfflineStatus } from './utils/install.js?v=52';
import { mountHeaderSlogans } from './modules/slogans.js?v=60';

// Global app state
const App = {
  currentUser: null,
  userData: null,
  currentPage: 'dashboard',
  managers: {},
  managerPromises: new Map(),
  initialized: false
};

let stopHeaderSlogans = null;

const MANAGER_LOADERS = {
  dashboard: async () => {
    const { DashboardManager } = await import('./modules/dashboard.js?v=61');
    return new DashboardManager(db, null);
  },
  chat: async () => {
    const { ChatManager } = await import('./modules/chat.js?v=55');
    return new ChatManager(db, null);
  },
  notifications: async () => {
    const [{ NotificationManager }, messaging] = await Promise.all([
      import('./modules/notifications.js?v=47'),
      getMessagingInstance()
    ]);
    return new NotificationManager(messaging, db);
  },
  directory: async () => {
    const { DirectoryManager } = await import('./modules/directory.js?v=54');
    return new DirectoryManager(db);
  },
  gallery: async () => {
    const [{ GalleryManager }, storage] = await Promise.all([
      import('./modules/gallery.js?v=64'),
      getStorageInstance()
    ]);
    return new GalleryManager(db, storage);
  },
  events: async () => {
    const { EventsManager } = await import('./modules/events.js?v=47');
    return new EventsManager(db, null);
  },
  announcements: async () => {
    const { AnnouncementsManager } = await import('./modules/announcements.js?v=47');
    return new AnnouncementsManager(db, null);
  },
  about: async () => {
    const { AboutManager } = await import('./modules/about.js?v=47');
    return new AboutManager(db, null);
  },
  admin: async () => {
    const { AdminManager } = await import('./modules/admin.js?v=47');
    return new AdminManager(db, null);
  },
  profile: async () => {
    const { ProfileManager } = await import('./modules/profile.js?v=47');
    return new ProfileManager(db, null);
  },
  settings: async () => {
    const { SettingsManager } = await import('./modules/settings.js?v=47');
    return new SettingsManager(db, null);
  },
  familyInfo: async () => {
    const { FamilyInfoManager } = await import('./modules/family-info.js?v=47');
    return new FamilyInfoManager(db, auth);
  },
  committee: async () => {
    const { CommitteeManager } = await import('./modules/committee.js?v=47');
    return new CommitteeManager(db);
  }
};

async function ensureManager(name) {
  if (App.managers[name]) return App.managers[name];
  if (App.managerPromises.has(name)) return App.managerPromises.get(name);

  const loader = MANAGER_LOADERS[name];
  if (!loader) return null;

  const promise = loader()
    .then(instance => {
      App.managers[name] = instance;
      App.managerPromises.delete(name);
      return instance;
    })
    .catch(error => {
      App.managerPromises.delete(name);
      throw error;
    });

  App.managerPromises.set(name, promise);
  return promise;
}
App.ensureManager = ensureManager;

function openAuth(pageId = 'login-page') {
  App.managers.navigation?.showAuthPage(pageId);
}

function updateUserChrome() {
  const userData = App.userData;
  if (!userData) return;

  App.managers.auth?.cacheUserData?.(userData);

  const avatar = userData.profilePicture || '/images/default-avatar.svg';
  const fullName = userData.fullName || '';\n  const familyName = String(userData.familyName || '').trim();\n  const displayName = familyName && !fullName.toLowerCase().startsWith(familyName.toLowerCase())\n    ? `${familyName} ${fullName}`.trim()\n    : (fullName || familyName);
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
    const loadingScreen = document.getElementById('loading-screen');

    // Only initialize core shell managers synchronously so startup stays fast.
    App.managers.theme = new ThemeManager();
    App.managers.language = new LanguageManager();
    initI18n(App.managers.language);
    App.managers.toast = new Toast();
    App.managers.modal = new Modal();
    App.managers.auth = new AuthManager(auth, db, null);
    App.managers.navigation = new NavigationManager();

    // Single entry path for both the auth listener and the login/registration
    // forms. Waiting for onAuthStateChanged can take several seconds after a
    // successful sign-in, so the form calls this directly with the credential.
    App.enteredUid = null;
    App.enterPromise = null;

    App.enterApp = async (user, preloadedData = null) => {
      if (!user?.uid) return false;

      if (App.enteredUid === user.uid) {
        loadingScreen?.classList.add('hidden');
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

          // Download the dashboard shell while the user profile is being
          // resolved, so the first page does not wait for two network tasks
          // one after the other. The role-specific dashboard stays lazy-loaded.
          const dashboardWarmup = ensureManager('dashboard').catch(error => {
            console.warn('Dashboard preload will retry during navigation:', error);
            return null;
          });

          await App.managers.auth.loadUserData(user.uid);
          App.userData = App.managers.auth.userData;

          // Registration writes the profile document just after the auth user is
          // created, so give that write a moment to land before rendering.
          for (let attempt = 0; attempt < 10 && !App.userData; attempt++) {
            await new Promise(resolve => setTimeout(resolve, 250));
            await App.managers.auth.loadUserData(user.uid);
            App.userData = App.managers.auth.userData;
          }

          if (!App.userData) {
            console.error('No profile document found for signed-in user');
            App.managers.toast?.error('Your profile could not be loaded. Please contact an administrator.');
            await App.managers.auth.signOut();
            return false;
          }

          // Keep the header ticker synchronized with the admin-managed slogans.
          stopHeaderSlogans?.();
          stopHeaderSlogans = mountHeaderSlogans(db);

          // Determine the initial target page and start preloading its chunk
          // right away while we render the shell.
          const requestedPage = window.location.hash.slice(1);
          const appPages = ['dashboard', 'chats', 'directory', 'gallery', 'events', 'announcements', 'about', 'admin', 'profile', 'settings', 'family-info', 'committee'];
          // Ordinary membership is automatic; legacy `pending` status values
          // must not send signed-in members to an approval-only holding page.
          // Suspended/deactivated accounts are rejected by Firestore security rules.
          const targetPage = appPages.includes(requestedPage) ? requestedPage : 'dashboard';

          // Hide auth view & splash immediately so the shell paints right away.
          document.getElementById('auth-container')?.classList.add('hidden');
          document.getElementById('main-app')?.classList.remove('hidden');
          loadingScreen?.classList.add('hidden');

          App.managers.navigation.init();
          updateUserChrome();

          await App.managers.navigation.navigate(targetPage);

          // Notification and chat badge listeners are deferred just past first
          // render so they never block page interactivity or reload speed.
          const scheduleBg = window.requestIdleCallback
            ? (fn) => window.requestIdleCallback(fn, { timeout: 1200 })
            : (fn) => setTimeout(fn, 50);

          scheduleBg(() => {
            ensureManager('notifications').then(m => m?.init?.()).catch(() => {});
            ensureManager('chat').then(m => m?.init?.()).catch(() => {});
          });

          App.enteredUid = user.uid;
          return true;
        } catch (error) {
          console.error('Failed to resolve signed-in user:', error);
          App.managers.toast?.error('Could not finish loading your account. Please refresh the page.');
          return false;
        } finally {
          loadingScreen?.classList.add('hidden');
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
      // Firebase may deliver its initial signed-out snapshot just as a login
      // or registration succeeds. Prefer the current authenticated user so a
      // stale null event cannot send a newly signed-in member back to login.
      const activeUser = user || auth.currentUser;
      if (activeUser) {
        await App.enterApp(activeUser);
        return;
      }

      App.currentUser = null;
      App.userData = null;
      App.enteredUid = null;
      stopHeaderSlogans?.();
      stopHeaderSlogans = null;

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
      document.getElementById('main-app')?.classList.add('hidden');
      loadingScreen?.classList.add('hidden');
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

  // Notifications button (lazy-load notifications manager if tapped immediately)
  document.getElementById('notifications-btn')?.addEventListener('click', async () => {
    const notifications = await ensureManager('notifications');
    if (notifications && !notifications.notificationPanel) {
      await notifications.init();
    }
    notifications?.togglePanel();
  });

  // User menu
  document.getElementById('user-menu-btn')?.addEventListener('click', () => {
    App.managers.navigation.toggleUserMenu();
  });

  // Global member search reuses the privacy-aware, paginated Directory search.
  const globalMemberSearch = document.getElementById('global-member-search');
  globalMemberSearch?.addEventListener('keydown', async (event) => {
    if (event.key !== 'Enter') return;
    const term = globalMemberSearch.value.trim();
    if (!term) return;
    event.preventDefault();
    await App.managers.navigation.navigate('directory');
    const directorySearch = document.getElementById('directory-search');
    if (directorySearch) {
      directorySearch.value = term;
      directorySearch.dispatchEvent(new Event('input', { bubbles: true }));
      directorySearch.focus();
    }
  });

  // Keyboard focus shortcut also opens the global search field.
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && App.currentUser) {
      const globalSearch = document.getElementById('global-member-search');
      if (globalSearch) {
        event.preventDefault();
        globalSearch.focus();
        return;
      }
    }
  });

  // Close dropdowns when clicking outside
  document.addEventListener('click', (e) => {
    const userMenu = document.querySelector('.user-menu-wrapper');
    const userDropdown = document.getElementById('user-dropdown');
    const userMenuBtn = document.getElementById('user-menu-btn');

    if (userMenu && userDropdown && !userMenu.contains(e.target)) {
      userDropdown.classList.add('hidden');
      userMenuBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  // Handle navigation links across the whole app (forwarding tab/subfamily/chat/id/action)
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-page]');
    if (!link) return;
    e.preventDefault();
    const page = link.dataset.page;
    const params = {};
    if (link.dataset.tab) params.tab = link.dataset.tab;
    if (link.dataset.subfamily) params.subfamily = link.dataset.subfamily;
    if (link.dataset.chat) params.chat = link.dataset.chat;
    if (link.dataset.id) params.id = link.dataset.id;
    if (link.dataset.action) params.action = link.dataset.action;

    App.managers.navigation.navigate(page, params);
    App.managers.navigation.closeUserMenu();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      App.managers.modal.close();
      App.managers.navigation.closeUserMenu();
      App.managers.notifications?.closePanel?.();
    }

    // Ctrl/Cmd + K jumps to Member Directory search
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && App.currentUser) {
      e.preventDefault();
      App.managers.navigation.navigate('directory').then(() => {
        document.getElementById('directory-search')?.focus();
      });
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
    App.managers.chat?.reconnect?.();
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

window.App = App;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

export { App };
