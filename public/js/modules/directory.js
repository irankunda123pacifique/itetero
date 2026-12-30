/* ==========================================================================
   Member Directory - searchable, paginated member profiles
   ========================================================================== */

import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  writeBatch,
  onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { startMemberPresence, isMemberOnline } from '../utils/presence.js?v=48';
import { openImageLightbox } from '../utils/lightbox.js?v=46';
import { startChatWithMember } from '../utils/start-chat.js?v=46';
import { buildDirectoryEntry } from '../utils/directory-entry.js?v=46';
import {
  FAMILY_ROLES,
  familyRoleLabel,
  hasCommitteeAccess
} from '../utils/roles.js?v=46';

const PAGE_SIZE = 24;
const SEARCH_LIMIT = 40;

export class DirectoryManager {
  constructor(db) {
    this.db = db;
    this.members = [];
    this.seen = new Set();
    this.cursors = {};
    this.exhausted = {};
    this.filter = 'all';
    this.roleFilter = 'all';
    this.committeeOnly = false;
    this.searchTerm = '';
    this.searchTimer = null;
    this.loading = false;
    this.directoryBackfillDone = false;
    this.presence = new Map();
    this.presenceUnsub = null;
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData) {
      return '<div class="card"><div class="card-body"><p>Please sign in</p></div></div>';
    }

    const roleOptions = FAMILY_ROLES
      .map(role => `<option value="${role.key}">${role.label}</option>`)
      .join('');

    return `
      <div class="directory-page">
        <section class="directory-hero card card-elevated">
          <div class="directory-hero-text">
            <h1 data-i18n="member_directory">Member Directory</h1>
            <p data-i18n="directory_desc">Find members across the ITETERO family</p>
          </div>
          <div class="directory-search-wrapper">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="search" id="directory-search" class="search-input" placeholder="Search by first name, surname, role or subfamily" aria-label="Search members" data-i18n-placeholder="search_directory" autocomplete="off">
            <button type="button" class="directory-search-clear hidden" id="directory-search-clear" aria-label="Clear search">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </section>

        <div class="directory-filters" role="tablist" aria-label="Filter by subfamily">
          <button type="button" class="directory-filter active" role="tab" data-directory-filter="all" data-i18n="all_members">All Members</button>
          <button type="button" class="directory-filter" role="tab" data-directory-filter="intwari" data-i18n="intwari">INTWARI</button>
          <button type="button" class="directory-filter" role="tab" data-directory-filter="ingenzi" data-i18n="ingenzi">INGENZI</button>
          <button type="button" class="directory-filter" role="tab" data-directory-filter="isange" data-i18n="isange">ISANGE</button>
          <button type="button" class="directory-filter" role="tab" data-directory-filter="committee" data-i18n="committee_members">Committee</button>
        </div>

        <div class="directory-toolbar">
          <label class="directory-select">
            <span>Role</span>
            <select id="directory-role-filter" aria-label="Filter by role">
              <option value="all">All roles</option>
              ${roleOptions}
            </select>
          </label>
          <span class="directory-result-count" id="directory-count" aria-live="polite"></span>
        </div>

        <div class="directory-grid" id="directory-grid" aria-live="polite">
          ${Array(6).fill(`
            <div class="directory-card card">
              <div class="skeleton directory-avatar"></div>
              <div class="directory-card-body">
                <div class="skeleton skeleton-title" style="width: 70%;"></div>
                <div class="skeleton skeleton-text" style="width: 50%;"></div>
                <div class="skeleton skeleton-text" style="width: 85%;"></div>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="directory-more">
          <button type="button" class="btn btn-secondary hidden" id="directory-load-more">Load more members</button>
        </div>
      </div>
    `;
  }

  async onPageLoad(params = {}) {
    if (params.subfamily && ['all', 'intwari', 'ingenzi', 'isange', 'committee'].includes(params.subfamily)) {
      this.filter = params.subfamily;
      document.querySelectorAll('[data-directory-filter]').forEach(item => {
        item.classList.toggle('active', item.dataset.directoryFilter === this.filter);
      });
    }

    const search = document.getElementById('directory-search');
    const clear = document.getElementById('directory-search-clear');

    search?.addEventListener('input', () => {
      this.searchTerm = search.value.trim().toLowerCase();
      clear?.classList.toggle('hidden', !search.value);
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => this.reload(), 260);
    });

    clear?.addEventListener('click', () => {
      if (search) search.value = '';
      this.searchTerm = '';
      clear.classList.add('hidden');
      search?.focus();
      this.reload();
    });

    document.querySelectorAll('[data-directory-filter]').forEach(button => {
      button.addEventListener('click', () => {
        this.filter = button.dataset.directoryFilter;
        document.querySelectorAll('[data-directory-filter]').forEach(item => {
          item.classList.toggle('active', item === button);
        });
        this.reload();
      });
    });

    document.getElementById('directory-role-filter')?.addEventListener('change', (event) => {
      this.roleFilter = event.target.value;
      this.applyFilters();
    });

    document.getElementById('directory-load-more')?.addEventListener('click', () => this.loadMore());

    document.getElementById('directory-grid')?.addEventListener('click', (event) => {
      if (event.target.closest('#directory-rebuild-btn')) {
        window.App?.managers.admin?.rebuildMemberDirectory()
          .then(() => this.reload());
        return;
      }

      const chatBtn = event.target.closest('.directory-chat-btn');
      if (chatBtn) {
        event.stopPropagation();
        const member = this.members.find(item => item.id === chatBtn.dataset.chatUid);
        if (member) startChatWithMember(member);
        return;
      }

      const avatar = event.target.closest('.directory-avatar');
      if (avatar) {
        event.stopPropagation();
        openImageLightbox(avatar.src, avatar.alt);
        return;
      }

      const card = event.target.closest('[data-directory-member]');
      if (!card) return;
      const member = this.members.find(item => item.id === card.dataset.directoryMember);
      if (member) this.showMember(member);
    });

    document.getElementById('directory-grid')?.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const card = event.target.closest('[data-directory-member]');
      if (!card) return;
      event.preventDefault();
      const member = this.members.find(item => item.id === card.dataset.directoryMember);
      if (member) this.showMember(member);
    });

    startMemberPresence(this.db, window.App?.userData);
    this.presenceUnsub = onSnapshot(collection(this.db, 'presence'), snapshot => {
      this.presence = new Map(snapshot.docs.map(item => [item.id, item.data()]));
      this.applyFilters();
    }, error => console.warn('Presence listener failed:', error));
    await this.reload();
  }

  cleanup() {
    clearTimeout(this.searchTimer);
    this.presenceUnsub?.();
    this.presenceUnsub = null;
  }

  allowedVisibilities() {
    const user = window.App?.userData;
    return hasCommitteeAccess(user) ? ['public', 'committee'] : ['public'];
  }

  searchTokens() {
    return this.searchTerm
      .split(/\s+/)
      .map(token => token.trim())
      .filter(Boolean);
  }

  async reload() {
    this.members = [];
    this.seen.clear();
    this.cursors = {};
    this.exhausted = {};
    await this.loadMore();

    // Admins refresh the safe directory projection once per app session.
    // This migrates older entries to include usernames and correct visibility.
    if (!this.directoryBackfillDone && !this.searchTokens().length && this.isAdminUser()) {
      await this.backfillDirectoryFromUsers();
      this.directoryBackfillDone = true;
      this.members = [];
      this.seen.clear();
      this.cursors = {};
      this.exhausted = {};
      await this.loadMore();
    }
  }

  isAdminUser() {
    return ['super_admin', 'itetero_admin'].includes(window.App?.userData?.role);
  }

  async backfillDirectoryFromUsers() {
    try {
      const snapshot = await getDocs(query(collection(this.db, 'users'), limit(300)));
      const users = snapshot.docs.filter(docSnap => docSnap.data().status === 'approved');
      if (!users.length) return;

      const entries = users.map(docSnap => ({ id: docSnap.id, entry: buildDirectoryEntry(docSnap.data()) }));
      this.members = entries.map(({ id, entry }) => ({ id, ...entry }));
      this.seen = new Set(this.members.map(member => member.id));
      this.applyFilters();

      // Persist quietly in small batches so every member sees the same
      // directory next time (and the write payload stays within limits).
      for (let i = 0; i < entries.length; i += 100) {
        const batch = writeBatch(this.db);
        entries.slice(i, i + 100).forEach(({ id, entry }) => {
          batch.set(doc(this.db, 'member_directory', id), entry, { merge: true });
        });
        await batch.commit();
      }
    } catch (error) {
      console.warn('Could not backfill the directory:', error);
    }
  }

  async loadMore() {
    if (this.loading) return;
    this.loading = true;

    const grid = document.getElementById('directory-grid');
    const moreBtn = document.getElementById('directory-load-more');
    if (moreBtn) moreBtn.disabled = true;

    const tokens = this.searchTokens();

    try {
      if (tokens.length) {
        await this.fetchSearch(tokens);
      } else {
        await this.fetchPage();
      }
      this.applyFilters();
    } catch (error) {
      console.error('Error loading directory:', error);
      if (grid && !this.members.length) {
        grid.innerHTML = `
          <div class="empty-state directory-empty">
            <h4 class="empty-state-title">Failed to load members</h4>
            <p class="empty-state-description">Please try again later</p>
          </div>
        `;
      }
      window.App?.managers.toast?.error('Could not load members');
    } finally {
      this.loading = false;
      if (moreBtn) moreBtn.disabled = false;
      this.updateLoadMore();
    }
  }

  async fetchPage() {
    const buildFilterConstraints = () => {
      const extra = [];
      if (this.filter === 'committee') {
        extra.push(where('committeeMember', '==', true));
      } else if (['intwari', 'ingenzi', 'isange'].includes(this.filter)) {
        extra.push(where('subfamily', '==', this.filter));
      }
      return extra;
    };

    if (this.isAdminUser()) {
      if (this.exhausted.admin) return;
      const runAdminQuery = async (withFilters) => {
        const constraints = [
          ...(withFilters ? buildFilterConstraints() : []),
          orderBy('fullName'),
          limit(PAGE_SIZE + 1)
        ];
        if (this.cursors.admin) constraints.push(startAfter(this.cursors.admin));
        return getDocs(query(collection(this.db, 'member_directory'), ...constraints));
      };

      let snapshot;
      try {
        snapshot = await runAdminQuery(true);
      } catch (error) {
        if (error.code === 'failed-precondition' && this.filter !== 'all') {
          snapshot = await runAdminQuery(false);
        } else if (error.code === 'failed-precondition') {
          snapshot = await getDocs(query(collection(this.db, 'member_directory'), limit(200)));
          snapshot.docs.forEach(docSnap => {
            if (this.seen.has(docSnap.id)) return;
            this.seen.add(docSnap.id);
            this.members.push({ id: docSnap.id, ...docSnap.data() });
          });
          this.exhausted.admin = true;
          return;
        } else {
          throw error;
        }
      }

      const docs = snapshot.docs;
      const hasMore = docs.length > PAGE_SIZE;
      const page = hasMore ? docs.slice(0, PAGE_SIZE) : docs;
      page.forEach(docSnap => {
        if (this.seen.has(docSnap.id)) return;
        this.seen.add(docSnap.id);
        this.members.push({ id: docSnap.id, ...docSnap.data() });
      });
      this.cursors.admin = page.length ? page[page.length - 1] : this.cursors.admin;
      this.exhausted.admin = !hasMore;
      return;
    }

    await Promise.all(this.allowedVisibilities().map(async visibility => {
      if (this.exhausted[visibility]) return;

      const runVisibilityQuery = async (withFilter, ordered = true) => {
        const constraints = [
          where('profileVisibility', '==', visibility),
          where('directoryVisible', '==', true),
          ...(withFilter ? buildFilterConstraints() : []),
          ...(ordered ? [orderBy('fullName')] : []),
          limit(PAGE_SIZE + 1)
        ];
        if (this.cursors[visibility]) constraints.push(startAfter(this.cursors[visibility]));
        return getDocs(query(collection(this.db, 'member_directory'), ...constraints));
      };

      let snapshot;
      try {
        snapshot = await runVisibilityQuery(true);
      } catch (error) {
        if (error.code !== 'failed-precondition') throw error;
        // Avoid hiding the entire directory when an optional composite index
        // has not finished deploying. Firestore still enforces visibility rules.
        try {
          snapshot = await runVisibilityQuery(true, false);
        } catch (fallbackError) {
          if (this.filter === 'all' || fallbackError.code !== 'failed-precondition') throw fallbackError;
          snapshot = await runVisibilityQuery(false, false);
        }
      }

      const docs = snapshot.docs;
      const hasMore = docs.length > PAGE_SIZE;
      const page = hasMore ? docs.slice(0, PAGE_SIZE) : docs;

      page.forEach(docSnap => {
        if (this.seen.has(docSnap.id)) return;
        this.seen.add(docSnap.id);
        this.members.push({ id: docSnap.id, ...docSnap.data() });
      });

      this.cursors[visibility] = page.length ? page[page.length - 1] : this.cursors[visibility];
      this.exhausted[visibility] = !hasMore;
    }));
  }

  async fetchSearch(tokens) {
    const primary = tokens[0];
    const requests = [];

    if (this.isAdminUser()) {
      tokens.forEach(token => {
        requests.push(getDocs(query(
          collection(this.db, 'member_directory'),
          where('searchTokens', 'array-contains', token),
          limit(SEARCH_LIMIT)
        )));
      });
    } else {
      this.allowedVisibilities().forEach(visibility => {
        tokens.forEach(token => {
          const baseConstraints = [
            where('profileVisibility', '==', visibility),
            where('directoryVisible', '==', true),
            where('searchTokens', 'array-contains', token)
          ];
          requests.push((async () => {
            try {
              return await getDocs(query(
                collection(this.db, 'member_directory'),
                ...baseConstraints,
                orderBy('fullName'),
                limit(SEARCH_LIMIT)
              ));
            } catch (error) {
              if (error.code !== 'failed-precondition') throw error;
              return getDocs(query(
                collection(this.db, 'member_directory'),
                ...baseConstraints,
                limit(SEARCH_LIMIT)
              ));
            }
          })());
        });
      });
    }

    const snapshots = await Promise.all(requests);
    snapshots.forEach(snapshot => {
      snapshot.docs.forEach(docSnap => {
        if (this.seen.has(docSnap.id)) return;
        this.seen.add(docSnap.id);
        this.members.push({ id: docSnap.id, ...docSnap.data() });
      });
    });

    // Token queries already narrowed the set; keep only docs matching every
    // token so "aline family" does not return every "aline".
    if (tokens.length > 1 || primary !== tokens.join(' ')) {
      this.members = this.members.filter(member => {
        const haystack = `${member.fullName || ''} ${member.familyName || ''} ${member.username || ''} ${member.roleInFamily || ''} ${member.school || ''} ${member.subfamily || ''}`.toLowerCase();
        return tokens.every(token => haystack.includes(token));
      });
      this.seen = new Set(this.members.map(member => member.id));
    }

    this.exhausted.admin = true;
    this.allowedVisibilities().forEach(visibility => {
      this.exhausted[visibility] = true;
    });
  }

  applyFilters() {
    const grid = document.getElementById('directory-grid');
    if (!grid) return;

    const tokens = this.searchTokens();
    const visible = this.members
      .filter(member => {
        if (this.filter === 'committee') {
          if (member.committeeMember !== true) return false;
        } else if (this.filter !== 'all') {
          if (member.subfamily !== this.filter) return false;
        }

        if (this.roleFilter !== 'all' && member.familyRole !== this.roleFilter) return false;

        if (!tokens.length) return true;
        const haystack = `${member.fullName || ''} ${member.familyName || ''} ${member.username || ''} ${member.roleInFamily || ''} ${member.school || ''} ${member.subfamily || ''}`.toLowerCase();
        return tokens.every(token => haystack.includes(token));
      })
      .sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''));

    const count = document.getElementById('directory-count');
    if (count) {
      count.textContent = visible.length === 1 ? '1 member' : `${visible.length} members`;
    }

    if (visible.length === 0) {
      const isAdmin = ['super_admin', 'itetero_admin'].includes(window.App?.userData?.role);
      const canRebuild = isAdmin && this.members.length === 0 && !tokens.length;
      grid.innerHTML = `
        <div class="empty-state directory-empty">
          <h4 class="empty-state-title" data-i18n="no_members_found">No members match your search</h4>
          <p class="empty-state-description">${canRebuild ? 'Existing members have not been added to the searchable directory yet.' : 'Try another name, role or subfamily.'}</p>
          ${canRebuild ? '<button type="button" class="btn btn-primary btn-sm" id="directory-rebuild-btn">Build member directory</button>' : ''}
        </div>
      `;
      return;
    }

    grid.innerHTML = visible.map(member => this.renderCard(member)).join('');
  }

  updateLoadMore() {
    const moreBtn = document.getElementById('directory-load-more');
    if (!moreBtn) return;

    const searching = this.searchTokens().length > 0;
    const hasMore = this.isAdminUser()
      ? !this.exhausted.admin
      : this.allowedVisibilities().some(visibility => !this.exhausted[visibility]);
    moreBtn.classList.toggle('hidden', searching || !hasMore || this.members.length === 0);
  }

  formatMemberName(member) {
    const family = String(member?.familyName || '').trim();
    const full = String(member?.fullName || '').trim();
    if (!family) return full || 'Member';
    if (!full) return family;
    return full.toLowerCase().startsWith(family.toLowerCase()) ? full : `${family} ${full}`;
  }

  renderCard(member) {
    const subfamily = this.formatSubfamily(member.subfamily);
    const role = familyRoleLabel(member.familyRole, member.roleInFamily || 'Member');
    const committee = member.committeeMember === true;
    const position = member.committeePosition || (committee ? 'Committee member' : '');
    const picture = member.profilePicture || '/images/default-avatar.svg';
    const online = isMemberOnline(this.presence, member.id);

    return `
      <article class="directory-card card card-interactive" data-directory-member="${this.escapeHtml(member.id)}" tabindex="0" role="button" aria-label="View ${this.escapeHtml(this.formatMemberName(member))}">
        <div class="directory-card-head">
          <img src="${this.escapeHtml(picture)}" alt="${this.escapeHtml(this.formatMemberName(member))}" class="directory-avatar" loading="lazy">
          <button type="button" class="btn btn-icon directory-chat-btn" data-chat-uid="${this.escapeHtml(member.id)}" aria-label="Message ${this.escapeHtml(this.formatMemberName(member))}" title="Message">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
          </button>
        </div>
        <div class="directory-card-body">
          <h3 class="directory-name">${this.escapeHtml(this.formatMemberName(member))}</h3>
          <p class="directory-role">${this.escapeHtml(role)}</p>
          <p style="display:flex;align-items:center;gap:6px;font-size:12px;margin:4px 0 8px;color:var(--text-secondary);"><span title="${online ? 'Online' : 'Offline'}" style="width:8px;height:8px;border-radius:50%;background:${online ? '#22c55e' : '#9ca3af'};display:inline-block;flex:0 0 8px;"></span>${online ? 'Online' : 'Offline'}</p>
          <div class="directory-badges">
            <span class="subfamily-badge ${this.escapeHtml(member.subfamily || '')}">${this.escapeHtml(subfamily || 'No subfamily')}</span>
            ${committee ? `<span class="directory-position">${this.escapeHtml(position)}</span>` : `<span class="directory-status">Approved member</span>`}
          </div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm directory-view-btn">View Profile</button>
      </article>
    `;
  }

  showMember(member) {
    const modal = window.App?.managers.modal;
    if (!modal) return;

    const role = familyRoleLabel(member.familyRole, member.roleInFamily || 'Member');
    const committee = member.committeeMember === true;
    const rows = [
      ['Role', role],
      ['Committee position', committee ? (member.committeePosition || 'Committee member') : 'Not a committee member'],
      ['Subfamily', this.formatSubfamily(member.subfamily) || 'No subfamily'],
      ['Membership status', member.committeeMember ? 'Active committee member' : 'Approved member']
    ];

    if (member.joinedAt) rows.push(['Member since', this.formatJoined(member.joinedAt)]);
    if (member.email) rows.push(['Email', member.email]);
    if (member.phone) rows.push(['Phone', member.phone]);

    const bio = member.bio
      ? `<div class="directory-profile-bio"><h4>About</h4><p>${this.escapeHtml(member.bio)}</p></div>`
      : '';

    const picture = member.profilePicture || '/images/default-avatar.svg';

    modal.open(`
      <div class="directory-profile">
        <div class="directory-profile-head">
          <img src="${this.escapeHtml(picture)}" alt="${this.escapeHtml(this.formatMemberName(member))}" class="directory-profile-avatar">
          <div class="directory-profile-title">
            <h2>${this.escapeHtml(this.formatMemberName(member))}</h2>
            <p>${this.escapeHtml(role)}</p>
            <div class="directory-badges">
              <span class="subfamily-badge ${this.escapeHtml(member.subfamily || '')}">${this.escapeHtml(this.formatSubfamily(member.subfamily) || 'No subfamily')}</span>
              ${committee ? `<span class="directory-position">${this.escapeHtml(member.committeePosition || 'Committee member')}</span>` : ''}
            </div>
          </div>
        </div>
        ${bio}
        <dl class="member-details-list">
          ${rows.map(([label, value]) => `<div class="member-details-row"><dt>${this.escapeHtml(label)}</dt><dd>${this.escapeHtml(value)}</dd></div>`).join('')}
        </dl>
      </div>
    `, {
      title: 'Member Profile',
      footer: `
        <button type="button" class="btn btn-secondary" data-result="false">Close</button>
        <button type="button" class="btn btn-primary directory-message-btn">Message</button>
      `
    });

    document.querySelector('.modal .modal-content')?.classList.add('modal-md');
    const avatarEl = modal.currentModal?.querySelector('.directory-profile-avatar');
    avatarEl?.addEventListener('click', () => openImageLightbox(avatarEl.src, avatarEl.alt));

    modal.currentModal?.querySelector('.directory-message-btn')?.addEventListener('click', async () => {
      modal.close();
      await startChatWithMember(member);
    });
  }

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' };
    return names[subfamily] || subfamily || '';
  }

  formatJoined(value) {
    const date = value?.toDate ? value.toDate() : (value ? new Date(value) : null);
    if (!date || Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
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
