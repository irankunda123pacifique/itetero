/* ==========================================================================
   Committee Manager
   ========================================================================== */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  addDoc,
  updateDoc,
  setDoc,
  serverTimestamp,
  Timestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import {
  getFamilyRole,
  hasCommitteeAccess,
  isCommitteePending,
  canAccessCommitteeModule,
  familyRoleLabel
} from '../utils/roles.js?v=46';

export class CommitteeManager {
  constructor(db) {
    this.db = db;
    this.roster = [];
    this.meetings = [];
    this.proposals = [];
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData) {
      return this.wrap('<div class="card"><div class="card-body"><p>Please sign in to view the committee.</p></div></div>');
    }

    if (!hasCommitteeAccess(userData) && !isCommitteePending(userData)) {
      return this.wrap(`
        <div class="card committee-denied">
          <div class="card-body">
            <h2>Committee access</h2>
            <p>The committee dashboard is for approved committee members. Your current role is <strong>${this.escapeHtml(familyRoleLabel(userData.familyRole, userData.roleInFamily || 'Member'))}</strong>.</p>
            <a href="#" class="btn btn-accent" data-page="dashboard">Back to dashboard</a>
          </div>
        </div>
      `);
    }

    if (isCommitteePending(userData)) {
      return this.wrap(this.renderPending(userData));
    }

    const role = getFamilyRole(userData.familyRole);
    const roleLabel = role?.label || userData.committeePosition || 'Committee Member';

    return this.wrap(`
      <div class="committee-dashboard">
        <header class="committee-hero">
          <div>
            <span class="committee-eyebrow">ITETERO Committee</span>
            <h1>Committee Dashboard</h1>
            <p class="committee-hero-sub">${this.escapeHtml(roleLabel)} &middot; ${this.escapeHtml(this.formatSubfamily(userData.subfamily))}</p>
          </div>
          <span class="badge badge-approved">Approved</span>
        </header>

        <section class="committee-stats" id="committee-stats">
          ${this.statCard('Committee members', 'committee-stat-total')}
          ${this.statCard('Grandparents', 'committee-stat-grandparents')}
          ${this.statCard('Subfamily parents', 'committee-stat-parents')}
          ${this.statCard('Open proposals', 'committee-stat-proposals')}
        </section>

        <div class="committee-layout">
          <div class="committee-main">
            <section class="card committee-section">
              <div class="committee-section-head">
                <div>
                  <h2>Committee announcements</h2>
                  <p>Official updates shared with the committee.</p>
                </div>
              </div>
              <div id="committee-announcements" class="committee-list-compact">
                <div class="skeleton skeleton-text"></div>
              </div>
            </section>

            <section class="card committee-section">
              <div class="committee-section-head">
                <div>
                  <h2>Meetings &amp; minutes</h2>
                  <p>Secretary keeps the minutes; every committee member can read them.</p>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" id="committee-toggle-meeting">Schedule meeting</button>
              </div>
              <form class="committee-inline-form hidden" id="committee-meeting-form">
                <div class="form-row">
                  <div class="form-group">
                    <label for="meeting-title">Title</label>
                    <input type="text" id="meeting-title" class="form-input" required placeholder="Committee meeting">
                  </div>
                  <div class="form-group">
                    <label for="meeting-date">Date</label>
                    <input type="date" id="meeting-date" class="form-input" required>
                  </div>
                </div>
                <div class="form-group">
                  <label for="meeting-location">Place</label>
                  <input type="text" id="meeting-location" class="form-input" placeholder="Family home or online">
                </div>
                <div class="form-group">
                  <label for="meeting-agenda">Agenda</label>
                  <textarea id="meeting-agenda" rows="3" class="form-input"></textarea>
                </div>
                <button type="submit" class="btn btn-accent btn-sm">Save meeting</button>
              </form>
              <div id="committee-meetings" class="committee-list-compact">
                <div class="skeleton skeleton-text"></div>
              </div>
            </section>

            <section class="card committee-section">
              <div class="committee-section-head">
                <div>
                  <h2>Proposals &amp; voting</h2>
                  <p>Grandparents may propose amendments; every committee member votes.</p>
                </div>
              </div>
              <form class="committee-inline-form" id="committee-proposal-form">
                <div class="form-group">
                  <label for="proposal-title">Proposal title</label>
                  <input type="text" id="proposal-title" class="form-input" required placeholder="e.g. Add a family savings rule">
                </div>
                <div class="form-group">
                  <label for="proposal-description">Description</label>
                  <textarea id="proposal-description" rows="3" class="form-input" required></textarea>
                </div>
                <button type="submit" class="btn btn-accent btn-sm">Submit proposal</button>
              </form>
              <div id="committee-proposals" class="committee-list-compact">
                <div class="skeleton skeleton-text"></div>
              </div>
            </section>

            <section class="card committee-section">
              <div class="committee-section-head">
                <div>
                  <h2>Committee discussion</h2>
                  <p>A private space for committee business.</p>
                </div>
              </div>
              <form class="committee-inline-form" id="committee-discussion-form">
                <div class="form-group">
                  <label for="discussion-content">Message</label>
                  <textarea id="discussion-content" rows="3" class="form-input" required placeholder="Share an update with the committee"></textarea>
                </div>
                <button type="submit" class="btn btn-accent btn-sm">Post message</button>
              </form>
              <div id="committee-discussions" class="committee-list-compact">
                <div class="skeleton skeleton-text"></div>
              </div>
            </section>
          </div>

          <aside class="committee-sidebar">
            <section class="card committee-section">
              <div class="committee-section-head">
                <div>
                  <h2>Committee roster</h2>
                  <p>Positions and responsibilities.</p>
                </div>
              </div>
              <div id="committee-role-breakdown" class="committee-role-breakdown"></div>
              <div id="committee-roster" class="committee-roster">
                <div class="skeleton skeleton-text"></div>
              </div>
            </section>

            <section class="card committee-section">
              <div class="committee-section-head">
                <div>
                  <h2>Family values &amp; constitution</h2>
                  <p>Shared principles for every subfamily.</p>
                </div>
              </div>
              <div id="committee-constitution" class="committee-constitution">
                <div class="skeleton skeleton-text"></div>
              </div>
            </section>

            <section class="card committee-section" id="committee-finance-section">
              <div class="committee-section-head">
                <div>
                  <h2>Contributions &amp; finance</h2>
                  <p>Private to the treasurer and administrators.</p>
                </div>
              </div>
              <div id="committee-finance" class="committee-list-compact"></div>
            </section>

            <section class="card committee-section" id="committee-discipline-section">
              <div class="committee-section-head">
                <div>
                  <h2>Discipline cases</h2>
                  <p>Private to the disciplinary and administrators.</p>
                </div>
              </div>
              <div id="committee-discipline" class="committee-list-compact"></div>
            </section>

            <section class="card committee-section">
              <div class="committee-section-head">
                <div>
                  <h2>Committee history</h2>
                  <p>Decisions and appointments.</p>
                </div>
              </div>
              <div id="committee-history" class="committee-history"></div>
            </section>
          </aside>
        </div>
      </div>
    `);
  }

  renderPending(userData) {
    const role = getFamilyRole(userData.familyRole);
    return `
      <div class="committee-dashboard">
        <header class="committee-hero committee-hero-pending">
          <div>
            <span class="committee-eyebrow">ITETERO Committee</span>
            <h1>Committee role pending</h1>
            <p class="committee-hero-sub">${this.escapeHtml(role?.label || 'Committee role')} &middot; ${this.escapeHtml(this.formatSubfamily(userData.subfamily))}</p>
          </div>
          <span class="badge badge-pending">Awaiting approval</span>
        </header>

        <section class="card committee-section">
          <div class="committee-pending-copy">
            <h2>Your responsible work</h2>
            <ul class="committee-role-list">
              ${(role?.responsibilities || []).map(item => `<li>${this.escapeHtml(item)}</li>`).join('')}
            </ul>
            <p class="form-hint">An administrator must approve committee roles. Until then you keep normal member access and this dashboard stays read-only.</p>
          </div>
        </section>

        <section class="card committee-section">
          <div class="committee-section-head"><div><h2>Committee work in progress</h2><p>Once approved you will see meetings, proposals, discussions and the roster here.</p></div></div>
          <div class="committee-pending-steps">
            <span>1. Request submitted</span>
            <span>2. Administrator review</span>
            <span>3. Committee access activated</span>
          </div>
        </section>
      </div>
    `;
  }

  onPageLoad() {
    const userData = window.App?.userData;
    if (!userData || !hasCommitteeAccess(userData)) return;

    this.bindEvents(userData);
    this.loadAll(userData);
  }

  bindEvents(userData) {
    const toggleMeeting = document.getElementById('committee-toggle-meeting');
    const meetingForm = document.getElementById('committee-meeting-form');
    toggleMeeting?.addEventListener('click', () => meetingForm?.classList.toggle('hidden'));

    meetingForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      await this.createMeeting(userData);
    });

    document.getElementById('committee-proposal-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      await this.createProposal(userData);
    });

    document.getElementById('committee-discussion-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      await this.postDiscussion(userData);
    });

    document.getElementById('committee-meetings')?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-meeting-minutes]');
      if (button) this.openMinutesModal(button.dataset.meetingMinutes, userData);
    });

    document.getElementById('committee-proposals')?.addEventListener('click', (event) => {
      const voteButton = event.target.closest('[data-proposal-vote]');
      if (voteButton) {
        this.voteProposal(voteButton.dataset.proposalId, voteButton.dataset.proposalVote, userData);
        return;
      }
      const closeButton = event.target.closest('[data-proposal-close]');
      if (closeButton) this.closeProposal(closeButton.dataset.proposalClose, userData);
    });

    const financeSection = document.getElementById('committee-finance-section');
    if (financeSection && !canAccessCommitteeModule(userData, 'finance')) {
      financeSection.classList.add('hidden');
    }
    const disciplineSection = document.getElementById('committee-discipline-section');
    if (disciplineSection && !canAccessCommitteeModule(userData, 'discipline')) {
      disciplineSection.classList.add('hidden');
    }

    if (!canAccessCommitteeModule(userData, 'minutes')) {
      document.getElementById('committee-toggle-meeting')?.classList.add('hidden');
      document.getElementById('committee-meeting-form')?.classList.add('hidden');
    }
  }

  async loadAll(userData) {
    await Promise.allSettled([
      this.loadRoster(),
      this.loadAnnouncements(),
      this.loadMeetings(userData),
      this.loadProposals(userData),
      this.loadDiscussions(),
      this.loadConstitution(userData),
      this.loadHistory(),
      this.loadFinance(userData),
      this.loadDiscipline(userData)
    ]);
  }

  async loadRoster() {
    const container = document.getElementById('committee-roster');
    if (!container) return;

    try {
      const visibilityQueries = ['public', 'committee'].map(visibility => getDocs(query(
        collection(this.db, 'member_directory'),
        where('profileVisibility', '==', visibility),
        where('directoryVisible', '==', true),
        where('committeeMember', '==', true),
        orderBy('fullName'),
        limit(200)
      )));
      const snapshots = await Promise.all(visibilityQueries);
      const seen = new Set();
      const members = [];
      snapshots.forEach(snapshot => {
        snapshot.docs.forEach(docItem => {
          if (seen.has(docItem.id)) return;
          seen.add(docItem.id);
          const member = { id: docItem.id, ...docItem.data() };
          if (member.committeeMember === true || member.isCommitteeMember === true) members.push(member);
        });
      });

      this.roster = members.sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''));

      const grandparents = members.filter(member => member.familyRole === 'grandparent');
      const parents = members.filter(member => member.familyRole === 'subfamily_parent');
      this.setStat('committee-stat-total', members.length);
      this.setStat('committee-stat-grandparents', grandparents.length);
      this.setStat('committee-stat-parents', parents.length);

      const breakdown = document.getElementById('committee-role-breakdown');
      if (breakdown) {
        const counts = members.reduce((map, member) => {
          const key = member.familyRole || 'other';
          map[key] = (map[key] || 0) + 1;
          return map;
        }, {});
        breakdown.innerHTML = Object.entries(counts).map(([key, count]) => `
          <span class="committee-role-chip">${this.escapeHtml(familyRoleLabel(key, 'Other'))} <strong>${count}</strong></span>
        `).join('');
      }

      if (!members.length) {
        container.innerHTML = '<p class="empty-state">No approved committee members yet.</p>';
        return;
      }

      container.innerHTML = members.map(member => {
        const role = getFamilyRole(member.familyRole);
        const roleLabel = role?.label || member.committeePosition || 'Committee';
        return `
          <article class="committee-person">
            <img src="${this.escapeHtml(member.profilePicture || '/images/default-avatar.svg')}" alt="" class="committee-person-avatar" loading="lazy" decoding="async">
            <div class="committee-person-info">
              <strong>${this.escapeHtml(member.fullName || 'Committee member')}</strong>
              <span>${this.escapeHtml(roleLabel)} &middot; ${this.escapeHtml(this.formatSubfamily(member.subfamily))}</span>
              ${role ? `<small>${this.escapeHtml(role.summary)}</small>` : ''}
            </div>
            <span class="committee-person-icon" aria-hidden="true">${role?.icon || '👥'}</span>
          </article>
        `;
      }).join('');
    } catch (error) {
      console.warn('Could not load committee roster:', error);
      container.innerHTML = '<p class="empty-state">The roster is not available right now.</p>';
    }
  }

  async loadAnnouncements() {
    const container = document.getElementById('committee-announcements');
    if (!container) return;

    try {
      const snapshot = await getDocs(query(
        collection(this.db, 'announcements'),
        where('audience', '==', 'committee'),
        limit(20)
      ));
      const items = snapshot.docs
        .map(docItem => ({ id: docItem.id, ...docItem.data() }))
        .sort((a, b) => this.timeOf(b.createdAt) - this.timeOf(a.createdAt))
        .slice(0, 6);

      container.innerHTML = items.length ? items.map(item => `
        <article class="committee-note">
          <div class="committee-note-head">
            <h3>${this.escapeHtml(item.title || 'Committee update')}</h3>
            <time>${this.formatDate(item.createdAt)}</time>
          </div>
          <p>${this.escapeHtml(this.truncate(item.content || '', 220))}</p>
          <a href="#" class="committee-link" data-page="announcements">Open in News</a>
        </article>
      `).join('') : '<p class="empty-state">No committee announcements yet.</p>';
    } catch (error) {
      console.warn('Could not load committee announcements:', error);
      container.innerHTML = '<p class="empty-state">No committee announcements available.</p>';
    }
  }

  async loadMeetings(userData) {
    const container = document.getElementById('committee-meetings');
    if (!container) return;

    try {
      const snapshot = await getDocs(query(collection(this.db, 'committee_meetings'), limit(100)));
      this.meetings = snapshot.docs
        .map(docItem => ({ id: docItem.id, ...docItem.data() }))
        .sort((a, b) => this.timeOf(b.date) - this.timeOf(a.date));

      if (!this.meetings.length) {
        container.innerHTML = '<p class="empty-state">No meetings recorded yet.</p>';
        return;
      }

      const canWriteMinutes = canAccessCommitteeModule(userData, 'minutes');
      container.innerHTML = this.meetings.map(meeting => `
        <article class="committee-meeting">
          <div class="committee-note-head">
            <h3>${this.escapeHtml(meeting.title || 'Committee meeting')}</h3>
            <span class="committee-meeting-status">${this.escapeHtml(meeting.status || 'scheduled')}</span>
          </div>
          <p class="committee-meta">${this.formatDate(meeting.date)}${meeting.location ? ` &middot; ${this.escapeHtml(meeting.location)}` : ''}</p>
          ${meeting.agenda ? `<p>${this.escapeHtml(this.truncate(meeting.agenda, 200))}</p>` : ''}
          <div class="committee-minutes">
            <strong>Minutes</strong>
            <p>${meeting.minutes ? this.escapeHtml(this.truncate(meeting.minutes, 400)) : 'Minutes are not recorded yet.'}</p>
          </div>
          ${canWriteMinutes ? `<button type="button" class="btn btn-secondary btn-sm" data-meeting-minutes="${this.escapeHtml(meeting.id)}">${meeting.minutes ? 'Edit minutes' : 'Write minutes'}</button>` : ''}
        </article>
      `).join('');
    } catch (error) {
      console.warn('Could not load meetings:', error);
      container.innerHTML = '<p class="empty-state">Meetings are not available right now.</p>';
    }
  }

  async loadProposals(userData) {
    const container = document.getElementById('committee-proposals');
    if (!container) return;

    try {
      const snapshot = await getDocs(query(collection(this.db, 'committee_proposals'), limit(100)));
      this.proposals = snapshot.docs
        .map(docItem => ({ id: docItem.id, ...docItem.data() }))
        .sort((a, b) => this.timeOf(b.createdAt) - this.timeOf(a.createdAt));

      this.setStat('committee-stat-proposals', this.proposals.filter(item => item.status !== 'closed').length);

      if (!this.proposals.length) {
        container.innerHTML = '<p class="empty-state">No proposals yet. Grandparents can start a constitutional amendment.</p>';
        return;
      }

      const isAdmin = ['super_admin', 'itetero_admin'].includes(userData.role);
      container.innerHTML = this.proposals.map(proposal => {
        const votes = proposal.votes || {};
        const forVotes = Object.values(votes).filter(value => value === 'for').length;
        const againstVotes = Object.values(votes).filter(value => value === 'against').length;
        const myVote = votes[userData.id];
        const closed = proposal.status === 'closed';
        return `
          <article class="committee-proposal ${closed ? 'is-closed' : ''}">
            <div class="committee-note-head">
              <h3>${this.escapeHtml(proposal.title || 'Proposal')}</h3>
              <span class="committee-meeting-status">${closed ? 'closed' : 'open'}</span>
            </div>
            <p class="committee-meta">Proposed by ${this.escapeHtml(proposal.proposedByName || 'Committee member')} &middot; ${this.formatDate(proposal.createdAt)}</p>
            <p>${this.escapeHtml(proposal.description || '')}</p>
            <div class="committee-vote-counts">
              <span class="vote-for">${forVotes} for</span>
              <span class="vote-against">${againstVotes} against</span>
            </div>
            ${closed ? '' : `
              <div class="committee-vote-actions">
                <button type="button" class="btn btn-sm ${myVote === 'for' ? 'btn-accent' : 'btn-secondary'}" data-proposal-vote="for" data-proposal-id="${this.escapeHtml(proposal.id)}">Vote for</button>
                <button type="button" class="btn btn-sm ${myVote === 'against' ? 'btn-danger' : 'btn-secondary'}" data-proposal-vote="against" data-proposal-id="${this.escapeHtml(proposal.id)}">Vote against</button>
                ${isAdmin ? `<button type="button" class="btn btn-secondary btn-sm" data-proposal-close="${this.escapeHtml(proposal.id)}">Close</button>` : ''}
              </div>
            `}
          </article>
        `;
      }).join('');
    } catch (error) {
      console.warn('Could not load proposals:', error);
      container.innerHTML = '<p class="empty-state">Proposals are not available right now.</p>';
    }
  }

  async loadDiscussions() {
    const container = document.getElementById('committee-discussions');
    if (!container) return;

    try {
      const snapshot = await getDocs(query(collection(this.db, 'committee_discussions'), limit(60)));
      const items = snapshot.docs
        .map(docItem => ({ id: docItem.id, ...docItem.data() }))
        .sort((a, b) => this.timeOf(b.createdAt) - this.timeOf(a.createdAt))
        .slice(0, 12);

      container.innerHTML = items.length ? items.map(item => `
        <article class="committee-discussion">
          <div class="committee-discussion-head">
            <strong>${this.escapeHtml(item.authorName || 'Committee member')}</strong>
            <span>${this.escapeHtml(familyRoleLabel(item.familyRole, 'Committee'))} &middot; ${this.formatDate(item.createdAt)}</span>
          </div>
          <p>${this.escapeHtml(item.content || '')}</p>
        </article>
      `).join('') : '<p class="empty-state">No committee messages yet.</p>';
    } catch (error) {
      console.warn('Could not load discussions:', error);
      container.innerHTML = '<p class="empty-state">Discussion is not available right now.</p>';
    }
  }

  async loadConstitution(userData) {
    const container = document.getElementById('committee-constitution');
    if (!container) return;

    const isAdmin = ['super_admin', 'itetero_admin'].includes(userData.role);

    try {
      const snapshot = await getDoc(doc(this.db, 'family_documents', 'constitution'));
      const data = snapshot.exists() ? snapshot.data() : null;
      const content = data?.content || 'The family constitution has not been published yet.';
      container.innerHTML = `
        <h3>${this.escapeHtml(data?.title || 'ITETERO Family Constitution')}</h3>
        <p class="committee-constitution-text">${this.escapeHtml(content)}</p>
        ${isAdmin ? `
          <form id="committee-constitution-form" class="committee-inline-form">
            <div class="form-group">
              <label for="constitution-content">Update constitution</label>
              <textarea id="constitution-content" rows="5" class="form-input">${this.escapeHtml(data?.content || '')}</textarea>
            </div>
            <button type="submit" class="btn btn-accent btn-sm">Save constitution</button>
          </form>
        ` : ''}
      `;

      document.getElementById('committee-constitution-form')?.addEventListener('submit', async (event) => {
        event.preventDefault();
        await this.saveConstitution(userData);
      });
    } catch (error) {
      console.warn('Could not load constitution:', error);
      container.innerHTML = '<p class="empty-state">The constitution is not available right now.</p>';
    }
  }

  async loadHistory() {
    const container = document.getElementById('committee-history');
    if (!container) return;

    try {
      const snapshot = await getDocs(query(collection(this.db, 'committee_history'), limit(60)));
      const items = snapshot.docs
        .map(docItem => ({ id: docItem.id, ...docItem.data() }))
        .sort((a, b) => this.timeOf(b.createdAt) - this.timeOf(a.createdAt))
        .slice(0, 15);

      container.innerHTML = items.length ? items.map(item => `
        <article class="committee-history-item">
          <span class="committee-history-action">${this.escapeHtml(item.action || 'Committee activity')}</span>
          <p>${this.escapeHtml(item.detail || '')}</p>
          <time>${this.formatDate(item.createdAt)}${item.actorName ? ` &middot; ${this.escapeHtml(item.actorName)}` : ''}</time>
        </article>
      `).join('') : '<p class="empty-state">No committee history yet.</p>';
    } catch (error) {
      console.warn('Could not load committee history:', error);
      container.innerHTML = '<p class="empty-state">History is not available right now.</p>';
    }
  }

  async loadFinance(userData) {
    const container = document.getElementById('committee-finance');
    if (!container || !canAccessCommitteeModule(userData, 'finance')) return;

    try {
      const snapshot = await getDocs(query(collection(this.db, 'committee_finance'), limit(300)));
      const items = snapshot.docs
        .map(docItem => ({ id: docItem.id, ...docItem.data() }))
        .sort((a, b) => this.timeOf(b.createdAt) - this.timeOf(a.createdAt));
      const income = items.filter(item => item.type === 'income').reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const expense = items.filter(item => item.type === 'expense').reduce((sum, item) => sum + Number(item.amount || 0), 0);

      container.innerHTML = `
        <div class="committee-finance-totals">
          <span>Income <strong>${this.formatMoney(income)}</strong></span>
          <span>Expenses <strong>${this.formatMoney(expense)}</strong></span>
          <span>Balance <strong>${this.formatMoney(income - expense)}</strong></span>
        </div>
        <form class="committee-inline-form" id="committee-finance-form">
          <div class="form-row">
            <div class="form-group">
              <label for="finance-type">Type</label>
              <div class="select-wrapper"><select id="finance-type" class="form-input"><option value="income">Income</option><option value="expense">Expense</option></select></div>
            </div>
            <div class="form-group">
              <label for="finance-amount">Amount (RWF)</label>
              <input type="number" min="0" step="1" id="finance-amount" class="form-input" required>
            </div>
          </div>
          <div class="form-group">
            <label for="finance-purpose">Purpose</label>
            <input type="text" id="finance-purpose" class="form-input" required placeholder="e.g. Monthly contribution">
          </div>
          <button type="submit" class="btn btn-accent btn-sm">Record</button>
        </form>
        <div class="committee-finance-list">
          ${items.length ? items.slice(0, 12).map(item => `
            <div class="committee-finance-row">
              <span class="${item.type === 'income' ? 'vote-for' : 'vote-against'}">${this.escapeHtml(item.type || 'record')}</span>
              <span>${this.escapeHtml(item.purpose || '')}</span>
              <strong>${this.formatMoney(Number(item.amount || 0))}</strong>
            </div>
          `).join('') : '<p class="empty-state">No finance records yet.</p>'}
        </div>
      `;

      document.getElementById('committee-finance-form')?.addEventListener('submit', async (event) => {
        event.preventDefault();
        await this.addFinanceRecord(userData);
      });
    } catch (error) {
      console.warn('Could not load finance:', error);
      container.innerHTML = '<p class="empty-state">Finance records are not available right now.</p>';
    }
  }

  async loadDiscipline(userData) {
    const container = document.getElementById('committee-discipline');
    if (!container || !canAccessCommitteeModule(userData, 'discipline')) return;

    try {
      const snapshot = await getDocs(query(collection(this.db, 'committee_discipline'), limit(200)));
      const items = snapshot.docs
        .map(docItem => ({ id: docItem.id, ...docItem.data() }))
        .sort((a, b) => this.timeOf(b.createdAt) - this.timeOf(a.createdAt));

      container.innerHTML = `
        <form class="committee-inline-form" id="committee-discipline-form">
          <div class="form-group">
            <label for="discipline-title">Case title</label>
            <input type="text" id="discipline-title" class="form-input" required placeholder="Confidential reference">
          </div>
          <div class="form-group">
            <label for="discipline-description">Details</label>
            <textarea id="discipline-description" rows="3" class="form-input" required></textarea>
          </div>
          <button type="submit" class="btn btn-accent btn-sm">Record case</button>
        </form>
        <div class="committee-discipline-list">
          ${items.length ? items.slice(0, 12).map(item => `
            <article class="committee-discipline-item">
              <div class="committee-note-head">
                <h4>${this.escapeHtml(item.title || 'Case')}</h4>
                <span class="committee-meeting-status">${this.escapeHtml(item.status || 'open')}</span>
              </div>
              <p>${this.escapeHtml(this.truncate(item.description || '', 180))}</p>
              <time>${this.formatDate(item.createdAt)}</time>
            </article>
          `).join('') : '<p class="empty-state">No discipline cases recorded.</p>'}
        </div>
      `;

      document.getElementById('committee-discipline-form')?.addEventListener('submit', async (event) => {
        event.preventDefault();
        await this.addDisciplineCase(userData);
      });
    } catch (error) {
      console.warn('Could not load discipline cases:', error);
      container.innerHTML = '<p class="empty-state">Discipline records are not available right now.</p>';
    }
  }

  async createMeeting(userData) {
    const form = document.getElementById('committee-meeting-form');
    const title = document.getElementById('meeting-title')?.value.trim();
    const dateValue = document.getElementById('meeting-date')?.value;
    const location = document.getElementById('meeting-location')?.value.trim() || '';
    const agenda = document.getElementById('meeting-agenda')?.value.trim() || '';
    if (!title || !dateValue) return;

    try {
      await addDoc(collection(this.db, 'committee_meetings'), {
        title,
        date: Timestamp.fromDate(new Date(dateValue)),
        location,
        agenda,
        minutes: '',
        status: 'scheduled',
        createdBy: userData.id,
        createdByName: userData.fullName || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await this.logHistory('Meeting scheduled', title, userData);
      form?.reset();
      form?.classList.add('hidden');
      window.App?.managers.toast?.success('Meeting scheduled');
      await this.loadMeetings(userData);
      await this.loadHistory();
    } catch (error) {
      console.error('Could not schedule meeting:', error);
      window.App?.managers.toast?.error('Failed to schedule the meeting');
    }
  }

  openMinutesModal(meetingId, userData) {
    const meeting = this.meetings.find(item => item.id === meetingId);
    if (!meeting) return;

    const closePromise = window.App?.managers.modal?.open(`
      <form id="committee-minutes-form">
        <div class="form-group">
          <label for="meeting-minutes-text">Minutes for ${this.escapeHtml(meeting.title || 'meeting')}</label>
          <textarea id="meeting-minutes-text" rows="8" class="form-input">${this.escapeHtml(meeting.minutes || '')}</textarea>
        </div>
      </form>
    `, {
      title: 'Meeting minutes',
      footer: `
        <button type="button" class="btn btn-secondary" data-result="false">Cancel</button>
        <button type="button" class="btn btn-primary" data-result="true">Save minutes</button>
      `
    });

    const modals = document.querySelectorAll('#modal-container .modal');
    const root = modals[modals.length - 1];

    closePromise?.then(async (confirmed) => {
      if (!confirmed || !root) return;
      const minutes = root.querySelector('#meeting-minutes-text')?.value.trim() || '';
      try {
        await updateDoc(doc(this.db, 'committee_meetings', meetingId), {
          minutes,
          status: minutes ? 'completed' : meeting.status || 'scheduled',
          updatedAt: serverTimestamp()
        });
        await this.logHistory('Minutes saved', meeting.title || 'Committee meeting', userData);
        window.App?.managers.toast?.success('Minutes saved');
        await this.loadMeetings(userData);
        await this.loadHistory();
      } catch (error) {
        console.error('Could not save minutes:', error);
        window.App?.managers.toast?.error('Failed to save the minutes');
      }
    });
  }

  async createProposal(userData) {
    const title = document.getElementById('proposal-title')?.value.trim();
    const description = document.getElementById('proposal-description')?.value.trim();
    if (!title || !description) return;

    try {
      await addDoc(collection(this.db, 'committee_proposals'), {
        title,
        description,
        proposedBy: userData.id,
        proposedByName: userData.fullName || '',
        familyRole: userData.familyRole || '',
        status: 'open',
        votes: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await this.logHistory('Proposal submitted', title, userData);
      document.getElementById('proposal-title').value = '';
      document.getElementById('proposal-description').value = '';
      window.App?.managers.toast?.success('Proposal submitted');
      await this.loadProposals(userData);
      await this.loadHistory();
    } catch (error) {
      console.error('Could not submit proposal:', error);
      window.App?.managers.toast?.error('Failed to submit the proposal');
    }
  }

  async voteProposal(proposalId, vote, userData) {
    if (!['for', 'against'].includes(vote)) return;
    try {
      await updateDoc(doc(this.db, 'committee_proposals', proposalId), {
        [`votes.${userData.id}`]: vote,
        updatedAt: serverTimestamp()
      });
      await this.loadProposals(userData);
    } catch (error) {
      console.error('Could not record vote:', error);
      window.App?.managers.toast?.error('Failed to record your vote');
    }
  }

  async closeProposal(proposalId, userData) {
    try {
      await updateDoc(doc(this.db, 'committee_proposals', proposalId), {
        status: 'closed',
        closedBy: userData.id,
        closedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await this.logHistory('Proposal closed', proposalId, userData);
      await this.loadProposals(userData);
      await this.loadHistory();
    } catch (error) {
      console.error('Could not close proposal:', error);
      window.App?.managers.toast?.error('Failed to close the proposal');
    }
  }

  async postDiscussion(userData) {
    const input = document.getElementById('discussion-content');
    const content = input?.value.trim();
    if (!content) return;

    try {
      await addDoc(collection(this.db, 'committee_discussions'), {
        authorId: userData.id,
        authorName: userData.fullName || '',
        familyRole: userData.familyRole || '',
        content,
        createdAt: serverTimestamp()
      });
      input.value = '';
      await this.loadDiscussions();
    } catch (error) {
      console.error('Could not post discussion:', error);
      window.App?.managers.toast?.error('Failed to post your message');
    }
  }

  async saveConstitution(userData) {
    const content = document.getElementById('constitution-content')?.value.trim();
    if (!content) return;

    try {
      await setDoc(doc(this.db, 'family_documents', 'constitution'), {
        title: 'ITETERO Family Constitution',
        content,
        updatedBy: userData.id,
        updatedByName: userData.fullName || '',
        updatedAt: serverTimestamp()
      }, { merge: true });
      await this.logHistory('Constitution updated', 'Family constitution', userData);
      window.App?.managers.toast?.success('Constitution saved');
      await this.loadConstitution(userData);
      await this.loadHistory();
    } catch (error) {
      console.error('Could not save constitution:', error);
      window.App?.managers.toast?.error('Failed to save the constitution');
    }
  }

  async addFinanceRecord(userData) {
    const type = document.getElementById('finance-type')?.value || 'income';
    const amount = Number(document.getElementById('finance-amount')?.value || 0);
    const purpose = document.getElementById('finance-purpose')?.value.trim();
    if (!amount || !purpose) return;

    try {
      await addDoc(collection(this.db, 'committee_finance'), {
        type,
        amount,
        purpose,
        recordedBy: userData.id,
        recordedByName: userData.fullName || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await this.logHistory(`Finance ${type} recorded`, `${purpose} - ${this.formatMoney(amount)}`, userData);
      window.App?.managers.toast?.success('Finance record saved');
      await this.loadFinance(userData);
      await this.loadHistory();
    } catch (error) {
      console.error('Could not save finance record:', error);
      window.App?.managers.toast?.error('Failed to save the finance record');
    }
  }

  async addDisciplineCase(userData) {
    const title = document.getElementById('discipline-title')?.value.trim();
    const description = document.getElementById('discipline-description')?.value.trim();
    if (!title || !description) return;

    try {
      await addDoc(collection(this.db, 'committee_discipline'), {
        title,
        description,
        status: 'open',
        handledBy: userData.id,
        handledByName: userData.fullName || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await this.logHistory('Discipline case opened', title, userData);
      window.App?.managers.toast?.success('Case recorded');
      await this.loadDiscipline(userData);
      await this.loadHistory();
    } catch (error) {
      console.error('Could not save discipline case:', error);
      window.App?.managers.toast?.error('Failed to save the case');
    }
  }

  async logHistory(action, detail, userData) {
    try {
      await addDoc(collection(this.db, 'committee_history'), {
        action,
        detail,
        actorId: userData.id || '',
        actorName: userData.fullName || '',
        createdAt: serverTimestamp()
      });
    } catch (error) {
      console.warn('Could not write committee history:', error);
    }
  }

  setStat(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  }

  statCard(label, valueId) {
    return `
      <article class="committee-stat-card">
        <span class="committee-stat-value" id="${valueId}">0</span>
        <span class="committee-stat-label">${label}</span>
      </article>
    `;
  }

  wrap(content) {
    return `<div class="page-shell committee-page">${content}</div>`;
  }

  timeOf(value) {
    if (!value) return 0;
    if (value.toMillis) return value.toMillis();
    if (value.seconds) return value.seconds * 1000;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 0 : date.getTime();
  }

  formatDate(value) {
    const time = this.timeOf(value);
    if (!time) return 'Date not set';
    return new Date(time).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  formatMoney(amount) {
    return `${Number(amount || 0).toLocaleString('en-US')} RWF`;
  }

  formatSubfamily(value) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' };
    return names[value] || value || 'No subfamily';
  }

  truncate(value, max) {
    const text = String(value || '');
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  }

  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
