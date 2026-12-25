/* ==========================================================================
   Navigation Manager
   ========================================================================== */

import { hasCommitteeAccess, isCommitteePending } from '../utils/roles.js?v=47';

const PAGE_TO_MANAGER = {
  dashboard: 'dashboard',
  chats: 'chat',
  directory: 'directory',
  gallery: 'gallery',
  events: 'events',
  announcements: 'announcements',
  about: 'about',
  committee: 'committee',
  admin: 'admin',
  profile: 'profile',
  settings: 'settings',
  'family-info': 'familyInfo'
};

export class NavigationManager {
  constructor() {
    this.pages = new Map();
    this.currentPage = 'dashboard';
    this.isMobile = window.innerWidth <= 768;
    // Page markup is generated from user data only, so it can be reused for
    // instant revisits; live data is re-rendered by each manager's onPageLoad.
    this.pageCache = new Map();
    this.handlingHashChange = false;
    this.init();
  }

  init() {
    // Register page handlers
    this.registerPage('login', () => this.showAuthPage('login-page'));
    this.registerPage('register', () => this.showAuthPage('register-page'));
    this.registerPage('forgot', () => this.showAuthPage('forgot-page'));
    this.registerPage('pending', () => this.showAuthPage('pending-page'));
    Object.keys(PAGE_TO_MANAGER).forEach(pageName => {
      this.registerPage(pageName, (params) => this.loadPage(pageName, params));
    });

    // Browser back/forward navigation support
    if (!this.hashListenerBound) {
      this.hashListenerBound = true;
      window.addEventListener('hashchange', () => {
        if (this.handlingHashChange) return;
        const page = window.location.hash.slice(1);
        if (!page || page === this.currentPage) return;
        const authPages = ['login', 'register', 'forgot', 'pending'];
        if (window.App?.currentUser && authPages.includes(page)) return;
        if (!window.App?.currentUser && this.requiresAuth(page)) return;
        this.handlingHashChange = true;
        Promise.resolve(this.navigate(page, {}, { skipHash: true })).finally(() => {
          this.handlingHashChange = false;
        });
      });
    }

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

  async navigate(pageName, params = {}, options = {}) {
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

    // Focus mode belongs only to an open chat conversation; never let it leak to other pages.
    if (pageName !== 'chats') {
      document.body.classList.remove('chat-conversation-open');
      document.querySelector('.chat-container')?.classList.remove('chat-open');
    }

    // On mobile, tapping Chats while inside a conversation returns to the chat list.
    if (pageName === 'chats' && this.currentPage === 'chats' && !params.chat && !params.new) {
      const chatContainer = document.querySelector('.chat-container.chat-open');
      if (chatContainer) {
        chatContainer.classList.remove('chat-open');
        document.body.classList.remove('chat-conversation-open');
        return;
      }
    }

    // Update URL hash (for browser history)
    if (!options.skipHash && window.location.hash.slice(1) !== pageName) {
      this.handlingHashChange = true;
      window.location.hash = pageName;
      queueMicrotask(() => { this.handlingHashChange = false; });
    }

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
          const chatMgr = await window.App?.ensureManager?.('chat');
          if (params.chat === 'new') chatMgr?.showMemberPicker?.();
          else chatMgr?.openConversation?.(params.chat);
        }
      } catch (error) {
        console.error(`Error loading page ${pageName}:`, error);
        window.App?.managers.toast?.error('Failed to load page');
      }
    }

    this.currentPage = pageName;

    // Scroll to top
    window.scrollTo(0, 0);
  }

  requiresAuth(pageName) {
    const protectedPages = ['dashboard', 'chats', 'directory', 'gallery', 'events', 'announcements', 'profile', 'settings', 'admin', 'family-info', 'committee'];
    return protectedPages.includes(pageName);
  }

  cleanupCurrentPage() {
    const managers = window.App?.managers || {};
    const manager = managers[PAGE_TO_MANAGER[this.currentPage] || this.currentPage];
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

  async loadPage(pageName, params = {}) {
    const contentContainer = document.getElementById('page-content');
    if (!contentContainer) return;

    const managerKey = PAGE_TO_MANAGER[pageName] || pageName;
    const cachedHtml = this.pageCache.get(pageName);

    if (cachedHtml) {
      contentContainer.innerHTML = `
      <div class="page active" id="${pageName}-page">
        ${cachedHtml}
      </div>
    `;
      const manager = await window.App?.ensureManager?.(managerKey);
      this.initPageScripts(pageName, manager, params);
      return;
    }

    // Show loading state immediately while the module chunk downloads.
    contentContainer.innerHTML = `
      <div class="page active" id="${pageName}-page">
        <div class="loading-screen" style="position: relative; min-height: 300px;">
          <div class="loading-spinner"></div>
          <p class="loading-text" data-i18n="loading">Loading...</p>
        </div>
      </div>
    `;

    const manager = await window.App?.ensureManager?.(managerKey);
    const html = manager?.getContent
      ? await manager.getContent()
      : '<div class="card"><div class="card-body"><p>Page not found</p></div></div>';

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

    this.initPageScripts(pageName, manager, params);
  }

  clearPageCache() {
    this.pageCache.clear();
  }

  initPageScripts(pageName, manager = null, params = {}) {
    // Re-attach event listeners for dynamically loaded content
    this.attachDynamicListeners();

    const contentContainer = document.getElementById('page-content');
    window.App?.managers.language?.translatePage?.(contentContainer);

    const targetManager = manager || window.App?.managers[PAGE_TO_MANAGER[pageName] || pageName];
    if (targetManager?.onPageLoad) {
      targetManager.onPageLoad(params);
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

    const event = new CustomEvent('formSubmit', {
      detail: { form, action, data: new FormData(form) }
    });
    document.dispatchEvent(event);
  }

  handleAction(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    let params = {};
    if (btn.dataset.params) {
      try { params = JSON.parse(btn.dataset.params); } catch { params = {}; }
    }

    const event = new CustomEvent('actionClick', {
      detail: { action, params, element: btn }
    });
    document.dispatchEvent(event);
  }

  updateActiveNav(pageName) {
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.toggle('active', link.dataset.page === pageName);
    });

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
