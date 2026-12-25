/* ==========================================================================
   Navigation Manager
   ========================================================================== */

import { hasCommitteeAccess, isCommitteePending } from '../utils/roles.js?v=46';

export class NavigationManager {
  constructor() {
    this.pages = new Map();
    this.currentPage = 'dashboard';
    this.isMobile = window.innerWidth <= 768;
    // Page markup is generated from user data only, so it can be reused for
    // instant revisits; live data is re-rendered by each manager's onPageLoad.
    this.pageCache = new Map();
    this.init();
  }

  init() {
    // Register page handlers
    this.registerPage('login', () => this.showAuthPage('login-page'));
    this.registerPage('register', () => this.showAuthPage('register-page'));
    this.registerPage('forgot', () => this.showAuthPage('forgot-page'));
    this.registerPage('pending', () => this.showAuthPage('pending-page'));
    this.registerPage('dashboard', () => this.loadPage('dashboard'));
    this.registerPage('chats', () => this.loadPage('chats'));
    this.registerPage('directory', () => this.loadPage('directory'));
    this.registerPage('gallery', () => this.loadPage('gallery'));
    this.registerPage('events', () => this.loadPage('events'));
    this.registerPage('announcements', () => this.loadPage('announcements'));
    this.registerPage('about', () => this.loadPage('about'));
    this.registerPage('committee', () => this.loadPage('committee'));
    this.registerPage('admin', () => this.loadPage('admin'));
    this.registerPage('profile', () => this.loadPage('profile'));
    this.registerPage('settings', () => this.loadPage('settings'));
    this.registerPage('family-info', () => this.loadPage('family-info'));

    // Initial resize check
    this.handleResize();
    this.applyRoleVisibility();
  }

  applyRoleVisibility() {
    const isAdmin = this.isAdmin();
    document.querySelectorAll('.admin-only').forEach(element => {
      element.style.display = isAdmin
        ? (element.tagName === 'HR' ? 'block' : 'flex')
        : 'none';
    });

    const userData = window.App?.userData;
    const canSeeCommittee = isAdmin || hasCommitteeAccess(userData) || isCommitteePending(userData);
    document.querySelectorAll('.committee-only').forEach(element => {
      element.style.display = canSeeCommittee
        ? (element.tagName === 'HR' ? 'block' : 'flex')
        : 'none';
    });
  }

  registerPage(name, handler) {
    this.pages.set(name, handler);
  }

  async navigate(pageName, params = {}) {
    // Check if page exists
    if (!this.pages.has(pageName)) {
      console.warn(`Page ${pageName} not found, redirecting to dashboard`);
      pageName = 'dashboard';
    }

    // Check permissions for protected pages
    if (this.requiresAuth(pageName) && !window.App?.currentUser) {
      this.navigate('login');
      return;
    }

    // Check admin permissions
    if (pageName === 'admin' && !this.isAdmin()) {
      window.App?.managers.toast?.error('Access denied');
      this.navigate('dashboard');
      return;
    }

    if (pageName === 'committee') {
      const userData = window.App?.userData;
      if (!this.isAdmin() && !hasCommitteeAccess(userData) && !isCommitteePending(userData)) {
        window.App?.managers.toast?.error('Committee access is limited to approved committee members');
        this.navigate('dashboard');
        return;
      }
    }

    // Update URL hash (for browser history)
    window.location.hash = pageName;

    // Let the previous page release its Firestore listeners.
    if (pageName !== this.currentPage) this.cleanupCurrentPage();

    // Hide all pages
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.auth-page').forEach(p => p.classList.remove('active'));

    // Update navigation active states
    this.applyRoleVisibility();
    this.updateActiveNav(pageName);

    // Call page handler
    const handler = this.pages.get(pageName);
    if (handler) {
      try {
        await handler(params);
        if (pageName === 'chats' && params.chat) {
          if (params.chat === 'new') window.App?.managers.chat?.showMemberPicker?.();
          else window.App?.managers.chat?.openConversation?.(params.chat);
        }
      } catch (error) {
        console.error(`Error loading page ${pageName}:`, error);
        window.App?.managers.toast?.error('Failed to load page');
      }
    }

    this.currentPage = pageName;
    const mainApp = document.getElementById('main-app');
    if (mainApp) mainApp.dataset.currentPage = pageName;

    // Scroll to top
    window.scrollTo(0, 0);
  }

  requiresAuth(pageName) {
    const protectedPages = ['dashboard', 'chats', 'directory', 'gallery', 'events', 'announcements', 'profile', 'settings', 'admin', 'family-info', 'committee'];
    return protectedPages.includes(pageName);
  }

  cleanupCurrentPage() {
    const managers = window.App?.managers || {};
    const managerNames = { chats: 'chat', 'family-info': 'familyInfo' };
    const manager = managers[managerNames[this.currentPage] || this.currentPage];
    if (manager?.cleanup) manager.cleanup();
  }

  isAdmin() {
    const userData = window.App?.userData;
    return userData && ['super_admin', 'itetero_admin'].includes(userData.role);
  }

  showAuthPage(pageId) {
    document.querySelectorAll('.auth-page').forEach(page => page.classList.remove('active'));
    document.getElementById(pageId)?.classList.add('active');
    document.getElementById('auth-container')?.classList.remove('hidden');
    document.getElementById('main-app')?.classList.add('hidden');
  }

  async loadPage(pageName) {
    const contentContainer = document.getElementById('page-content');
    if (!contentContainer) return;

    const cachedHtml = this.pageCache.get(pageName);
    if (cachedHtml) {
      contentContainer.innerHTML = `
      <div class="page active" id="${pageName}-page">
        ${cachedHtml}
      </div>
    `;
      this.initPageScripts(pageName);
      return;
    }

    // Show loading state
    contentContainer.innerHTML = `
      <div class="page active" id="${pageName}-page">
        <div class="loading-screen" style="position: relative; min-height: 300px;">
          <div class="loading-spinner"></div>
          <p class="loading-text" data-i18n="loading">Loading...</p>
        </div>
      </div>
    `;

    // Get page content from manager
    let html = '';
    switch (pageName) {
      case 'dashboard':
        html = await window.App?.managers.dashboard?.getContent();
        break;
      case 'chats':
        html = await window.App?.managers.chat?.getContent();
        break;
      case 'directory':
        html = await window.App?.managers.directory?.getContent();
        break;
      case 'gallery':
        html = await window.App?.managers.gallery?.getContent();
        break;
      case 'events':
        html = await window.App?.managers.events?.getContent();
        break;
      case 'announcements':
        html = await window.App?.managers.announcements?.getContent();
        break;
      case 'about':
        html = await window.App?.managers.about?.getContent();
        break;
      case 'admin':
        html = await window.App?.managers.admin?.getContent();
        break;
      case 'committee':
        html = await window.App?.managers.committee?.getContent();
        break;
      case 'profile':
        html = await window.App?.managers.profile?.getContent();
        break;
      case 'settings':
        html = await window.App?.managers.settings?.getContent();
        break;
      case 'family-info':
        html = await window.App?.managers.familyInfo?.getContent();
        break;
      default:
        html = '<div class="card"><div class="card-body"><p>Page not found</p></div></div>';
    }

    contentContainer.innerHTML = `
      <div class="page active" id="${pageName}-page">
        ${html}
      </div>
    `;

    // Dashboard and profile markup embed live account details, so they are
    // always regenerated.
    if (!['dashboard', 'profile'].includes(pageName) && html) {
      this.pageCache.set(pageName, html);
    }

    // Initialize page-specific functionality
    this.initPageScripts(pageName);
  }

  clearPageCache() {
    this.pageCache.clear();
  }

  initPageScripts(pageName) {
    // Re-attach event listeners for dynamically loaded content
    this.attachDynamicListeners();

    // Call page-specific init. Some page keys differ from their manager key.
    const managerNames = { chats: 'chat', 'family-info': 'familyInfo' };
    const manager = window.App?.managers[managerNames[pageName] || pageName];
    if (manager?.onPageLoad) {
      manager.onPageLoad();
    }
  }

  attachDynamicListeners() {
    // Form submissions
    document.querySelectorAll('form[data-form]').forEach(form => {
      if (!form.dataset.listenerAttached) {
        form.dataset.listenerAttached = 'true';
        form.addEventListener('submit', (e) => this.handleFormSubmit(e));
      }
    });

    // Button clicks with data-action
    document.querySelectorAll('[data-action]').forEach(btn => {
      if (!btn.dataset.listenerAttached) {
        btn.dataset.listenerAttached = 'true';
        btn.addEventListener('click', (e) => this.handleAction(e));
      }
    });
  }

  handleFormSubmit(e) {
    const form = e.target;
    const action = form.dataset.form;
    e.preventDefault();

    // Dispatch custom event for form handling
    const event = new CustomEvent('formSubmit', {
      detail: { form, action, data: new FormData(form) }
    });
    document.dispatchEvent(event);
  }

  handleAction(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    const params = btn.dataset.params ? JSON.parse(btn.dataset.params) : {};

    // Dispatch custom event for action handling
    const event = new CustomEvent('actionClick', {
      detail: { action, params, element: btn }
    });
    document.dispatchEvent(event);
  }

  updateActiveNav(pageName) {
    // Desktop nav
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.toggle('active', link.dataset.page === pageName);
    });

    // Mobile bottom nav
    document.querySelectorAll('.bottom-nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.page === pageName);
    });
  }

  toggleUserMenu() {
    const dropdown = document.getElementById('user-dropdown');
    const btn = document.getElementById('user-menu-btn');

    if (dropdown && btn) {
      const isHidden = dropdown.classList.toggle('hidden');
      btn.setAttribute('aria-expanded', !isHidden);
    }
  }

  closeUserMenu() {
    const dropdown = document.getElementById('user-dropdown');
    const btn = document.getElementById('user-menu-btn');

    if (dropdown && btn) {
      dropdown.classList.add('hidden');
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  handleResize() {
    this.isMobile = window.innerWidth <= 768;
  }

  getCurrentPage() {
    return this.currentPage;
  }
}