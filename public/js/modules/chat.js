/* ==========================================================================
   Chat Manager - Premium Chat Interface
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getCountFromServer,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteField,
  doc,
  onSnapshot,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  increment,
  Timestamp,
  writeBatch
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { startMemberPresence, isMemberOnline } from '../utils/presence.js?v=48';
import { openImageLightbox } from '../utils/lightbox.js?v=47';
import { sendIteteroPush } from '../utils/push-notifications.js?v=1';

export class ChatManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.currentConversation = null;
    this.messagesListener = null;
    this.conversationsListener = null;
    this.unsubscribes = [];
    this.messageCache = new Map();
    this.oldestMessageDocs = new Map();
    this.hasMoreMessagesMap = new Map();
    this.loadingMoreMessages = false;
    this.sending = false;
    this.replyTarget = null;
    this.unreadCounts = new Map();
    this.latestMessageLoads = new Map();
    this.trackingUserId = null;
    this.trackingUnsubs = [];
    this.conversationTrackers = new Map();
    this.ensuredConversations = new Set();
    this.lastReadMillis = new Map();
    this.lastReadWrite = new Map();
    this.conversationCache = new Map();
    this.listSyncUnsubs = [];
    this.renderTimer = null;
    this.activeTab = 'all';
    this.searchTerm = '';
    this.members = null;
    this.membersById = new Map();
    this.membersPromise = null;
    this.presence = new Map();
    this.presenceUnsub = null;
    this.searchQueryCache = new Map();
    this.typingListener = null;
    this.typingTimer = null;
    this.typingWriteTimer = null;
    this.typingExpiryInterval = null;
    this.lastTypingWriteAt = 0;
  }

  // Mirrors firestore.rules isCommitteeMember(): admins always have access.
  hasCommitteeAccess(userData) {
    if (!userData) return false;
    return userData.committeeMember === true ||
      ['super_admin', 'itetero_admin'].includes(userData.role);
  }

  async init() {
    const userData = window.App?.userData;
    if (!userData?.id) return;
    // Start tracking immediately from cached/live conversations; default docs
    // are ensured lazily in the background without blocking startup.
    startMemberPresence(this.db, userData);
    this.presenceUnsub = onSnapshot(collection(this.db, 'presence'), snapshot => {
      this.presence = new Map(snapshot.docs.map(item => [item.id, item.data()]));
      this.renderHeaderOnlineDot();
    }, error => console.warn('Presence listener failed:', error));
    this.startUnreadTracking(userData);
    this.ensureDefaultConversations(userData).catch(() => {});
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData) return '<div class="card"><div class="card-body"><p>Please sign in</p></div></div>';

    return `
      <div class="chat-container">
        <!-- Conversations Sidebar -->
        <aside class="chat-sidebar" id="chat-sidebar">
          <div class="sidebar-header">
            <div>
              <h2 data-i18n="chats">Chats</h2>
              <p class="sidebar-subtitle" data-i18n="your_conversations">Your conversations</p>
            </div>
            <button class="btn btn-icon btn-primary" id="new-chat-btn" aria-label="New chat">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            </button>
          </div>

          <div class="chat-search-wrapper">
            <div class="search-input-wrapper">
              <svg class="search-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              <input type="search" id="chat-search" class="search-input" placeholder="Search chats or members..." aria-label="Search chats or members">
            </div>
            <div class="chat-people-results" id="chat-people-results" hidden></div>
          </div>

          <div class="chat-tabs" role="tablist">
            <button class="chat-tab active" role="tab" data-tab="all" data-i18n="all">All</button>
            <button class="chat-tab" role="tab" data-tab="whole_family" data-i18n="whole_family_chat">Family</button>
            <button class="chat-tab" role="tab" data-tab="subfamily" data-i18n="${userData.subfamily}_chat">${this.formatSubfamily(userData.subfamily)}</button>
            ${this.hasCommitteeAccess(userData) ? '<button class="chat-tab" role="tab" data-tab="committee" data-i18n="committee_chat">Committee</button>' : ''}
            <button class="chat-tab" role="tab" data-tab="private" data-i18n="private_chat">Private</button>
          </div>

          <div class="conversations-list" id="conversations-list" role="tabpanel">
            <div class="loading-conversations">
              <div class="skeleton-card">
                <div class="skeleton" style="width: 48px; height: 48px; border-radius: var(--radius-full);"></div>
                <div class="skeleton skeleton-title" style="margin-top: var(--space-3); width: 120px;"></div>
                <div class="skeleton skeleton-text" style="width: 180px;"></div>
              </div>
              <div class="skeleton-card">
                <div class="skeleton" style="width: 48px; height: 48px; border-radius: var(--radius-full);"></div>
                <div class="skeleton skeleton-title" style="margin-top: var(--space-3); width: 120px;"></div>
                <div class="skeleton skeleton-text" style="width: 180px;"></div>
              </div>
              <div class="skeleton-card">
                <div class="skeleton" style="width: 48px; height: 48px; border-radius: var(--radius-full);"></div>
                <div class="skeleton skeleton-title" style="margin-top: var(--space-3); width: 120px;"></div>
                <div class="skeleton skeleton-text" style="width: 180px;"></div>
              </div>
            </div>
          </div>
        </aside>

        <!-- Chat Area -->
        <main class="chat-main" id="chat-main">
          <!-- Empty State -->
          <div class="chat-empty" id="chat-empty">
            <div class="empty-illustration">
              <svg viewBox="0 0 200 200" width="120" height="120">
                <circle cx="100" cy="100" r="80" fill="var(--bg-tertiary)"/>
                <circle cx="100" cy="100" r="50" fill="var(--accent-gold)" opacity="0.15"/>
                <text x="100" y="115" text-anchor="middle" fill="var(--accent-gold)" font-size="50" font-family="Inter, sans-serif">💬</text>
              </svg>
            </div>
            <h3 data-i18n="select_conversation">Select a Conversation</h3>
            <p data-i18n="select_conversation_desc">Choose a chat from the list or start a new one</p>
            <button class="btn btn-accent btn-lg" id="start-new-chat" data-i18n="new_message">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="20" height="20"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span data-i18n="new_message">New Message</span>
            </button>
          </div>

          <!-- Active Conversation -->
          <div class="chat-active hidden" id="chat-active">
            <div class="chat-header" id="chat-header">
              <button class="btn btn-icon chat-back-btn" id="chat-back-btn" aria-label="Back to conversations">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
              </button>
              <div class="chat-header-avatar">
                <div class="avatar-placeholder avatar avatar-lg" id="chat-avatar">💬</div>
              </div>
              <div class="chat-header-info">
                <div class="chat-title-row">
                  <h3 id="chat-title">Conversation</h3>
                  <span id="chat-online-dot" class="chat-online-dot offline" title="Offline" aria-label="Offline"></span>
                </div>
                <p class="chat-subtitle" id="chat-subtitle"></p>
              </div>
              <div class="chat-header-actions">
                <button class="btn btn-icon" id="chat-info-btn" aria-label="Conversation info">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                </button>
              </div>
            </div>

            <div class="messages-container" id="messages-container">
              <div class="messages-list" id="messages-list">
                <div class="messages-empty">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                  <p data-i18n="no_messages">No messages yet. Start the conversation!</p>
                </div>
              </div>
              <div class="load-more-trigger" id="load-more-trigger">
                <button class="btn btn-link" id="load-more-btn" data-i18n="load_more">Load more messages</button>
              </div>
            </div>

            <!-- Reply Preview -->
            <div class="reply-preview hidden" id="reply-preview">
              <div class="reply-preview-content">
                <span class="reply-preview-label" data-i18n="replying_to">Replying to</span>
                <span class="reply-preview-author" id="reply-preview-author"></span>
                <button class="reply-preview-close" id="reply-preview-close" aria-label="Cancel reply">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              </div>
              <p class="reply-preview-text" id="reply-preview-text"></p>
            </div>

            <div class="chat-input-area">
              <div class="input-tools">
                <button class="btn btn-icon" id="attach-btn" aria-label="Attach file">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.49"></path></svg>
                </button>
                <button class="btn btn-icon" id="voice-btn" aria-label="Voice message">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line></svg>
                </button>
              </div>
              <div class="message-input-wrapper">
                <textarea
                  id="message-input"
                  placeholder="Type a message..."
                  rows="1"
                  aria-label="Message"
                  data-i18n-placeholder="type_message"
                ></textarea>
              </div>
              <button class="btn btn-accent btn-icon" id="send-btn" aria-label="Send message" disabled>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="22" height="22"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
              </button>
            </div>
          </div>
        </main>
      </div>
    `;
  }

  async onPageLoad(params = {}) {
    this.setupEventListeners();
    // Render cached conversations immediately for instant reload feel, then sync live.
    if (this.conversationCache.size > 0) {
      this.renderFromCache();
    }
    this.loadMembersForSearch();
    // Default family rooms are already prepared by init(); don't block the chat UI on extra reads.
    this.ensureDefaultConversations().catch(() => {});
    await this.loadConversations();
    this.startConversationListSync(window.App?.userData);
    if (params.chat && params.chat !== 'new') {
      this.openConversation(params.chat);
    }
  }

  async ensureDefaultConversations(userData = window.App?.userData) {
    if (!userData?.id) return;

    const targets = [{
      id: 'whole_family',
      data: {
        type: 'whole_family',
        name: 'ITETERO Family',
        description: 'Whole family chat',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    }];

    if (userData.subfamily && userData.subfamily !== 'none') {
      targets.push({
        id: `subfamily_${userData.subfamily}`,
        data: {
          type: 'subfamily',
          name: this.formatSubfamily(userData.subfamily),
          subfamilyId: userData.subfamily,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      });
    }

    if (this.hasCommitteeAccess(userData)) {
      targets.push({
        id: 'committee',
        data: {
          type: 'committee',
          name: 'Committee',
          description: 'Committee members only',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      });
    }

    const pendingTargets = targets.filter(target => {
      if (this.ensuredConversations.has(target.id)) return false;
      try {
        if (sessionStorage.getItem(`itetero:conv_ok:${target.id}`) === '1') {
          this.ensuredConversations.add(target.id);
          return false;
        }
      } catch { /* ignore */ }
      return true;
    });

    if (!pendingTargets.length) return;

    await Promise.all(pendingTargets.map(async target => {
      const conversationRef = doc(this.db, 'conversations', target.id);
      try {
        const snapshot = await getDoc(conversationRef);
        if (snapshot.exists()) {
          this.ensuredConversations.add(target.id);
          try { sessionStorage.setItem(`itetero:conv_ok:${target.id}`, '1'); } catch { /* ignore */ }
          return;
        }
      } catch (error) {
        if (error.code !== 'permission-denied') {
          console.warn(`Could not read conversation ${target.id}:`, error);
          return;
        }
      }

      try {
        await setDoc(conversationRef, target.data);
        this.ensuredConversations.add(target.id);
        try { sessionStorage.setItem(`itetero:conv_ok:${target.id}`, '1'); } catch { /* ignore */ }
      } catch (error) {
        console.warn(`Could not prepare conversation ${target.id}:`, error);
      }
    }));
  }

  setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.chat-tab').forEach(tab => {
      tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
    });

    // Search: filters the chat list and surfaces family members to chat with.
    const searchInput = document.getElementById('chat-search');
    if (searchInput) {
      let searchTimeout;
      searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => this.filterConversations(searchInput.value), 180);
      });
    }

    // Start a chat from a member search result
    document.getElementById('chat-people-results')?.addEventListener('click', async (e) => {
      const person = e.target.closest('[data-chat-uid]');
      if (!person) return;
      const member = this.membersById.get(person.dataset.chatUid);
      if (!member) return;
      await this.startPrivateChat(member);
      if (searchInput) searchInput.value = '';
      this.searchTerm = '';
      this.searchPeople('');
      this.renderFromCache();
    });

    // New chat button
    document.getElementById('new-chat-btn')?.addEventListener('click', () => this.openNewChatModal());
    document.getElementById('start-new-chat')?.addEventListener('click', () => this.openNewChatModal());

    // Send message
    document.getElementById('send-btn')?.addEventListener('click', () => this.sendMessage());
    document.getElementById('message-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });

    // Auto-resize textarea and publish live typing presence.
    const messageInput = document.getElementById('message-input');
    if (messageInput) {
      messageInput.addEventListener('input', () => {
        messageInput.style.height = 'auto';
        messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + 'px';
        this.updateSendButtonState();
        this.handleTypingInput(messageInput.value);
      });
    }

    // Load more messages
    document.getElementById('load-more-btn')?.addEventListener('click', () => this.loadMoreMessages());

    // Attach file
    document.getElementById('attach-btn')?.addEventListener('click', () => this.openAttachModal());

    // Voice message
    document.getElementById('voice-btn')?.addEventListener('click', () => this.startVoiceRecording());

    // Chat info
    document.getElementById('chat-info-btn')?.addEventListener('click', () => this.openChatInfo());

    // Mobile back to conversation list
    document.getElementById('chat-back-btn')?.addEventListener('click', () => {
      document.querySelector('.chat-container')?.classList.remove('chat-open');
      document.body.classList.remove('chat-conversation-open');
    });

    // Reply preview close
    document.getElementById('reply-preview-close')?.addEventListener('click', () => this.cancelReply());

    // Conversation list delegation
    document.getElementById('conversations-list')?.addEventListener('click', (e) => {
      const convItem = e.target.closest('.conversation-item');
      if (convItem) {
        this.openConversation(convItem.dataset.conversationId);
      }
    });

    // Message actions delegation
    document.getElementById('messages-list')?.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-message-action]');
      if (actionBtn) {
        const action = actionBtn.dataset.messageAction;
        const messageId = actionBtn.closest('.message')?.dataset.messageId;
        this.handleMessageAction(action, messageId, actionBtn);
        return;
      }

      const messageEl = e.target.closest('.message');

      const replyBlock = e.target.closest('.message-reply[data-reply-id]');
      if (replyBlock?.dataset.replyId) {
        const target = document.querySelector(`.message[data-message-id="${CSS.escape(replyBlock.dataset.replyId)}"]`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.classList.add('message-highlight');
          setTimeout(() => target.classList.remove('message-highlight'), 1400);
        }
        return;
      }

      const reactionBtn = e.target.closest('.reaction-btn[data-reaction]');
      if (reactionBtn) {
        this.addReaction(reactionBtn.dataset.messageId, reactionBtn.dataset.reaction);
        return;
      }

      const addReaction = e.target.closest('.add-reaction');
      if (addReaction) {
        this.showReactionPicker(addReaction.dataset.messageId, addReaction);
        return;
      }

      const voiceBtn = e.target.closest('.voice-play-btn');
      if (voiceBtn) {
        this.playVoiceMessage(voiceBtn);
        return;
      }

      const image = e.target.closest('.message-image');
      if (image) {
        openImageLightbox(image.src, image.alt);
        return;
      }

      document.querySelectorAll('.message.actions-open').forEach(item => {
        if (item !== messageEl) item.classList.remove('actions-open');
      });
      if (messageEl) messageEl.classList.toggle('actions-open');
    });

    // Message long press for mobile context menu
    document.getElementById('messages-list')?.addEventListener('contextmenu', (e) => {
      const messageEl = e.target.closest('.message');
      if (messageEl) {
        e.preventDefault();
        this.showMessageContextMenu(messageEl, e.clientX, e.clientY);
      }
    });
  }

  handleTypingInput(value) {
    if (!this.currentConversation) return;
    if (!String(value || '').trim()) { this.stopTypingPresence(); return; }
    if (this.typingTimer) clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => this.stopTypingPresence(), 2500);
    if (Date.now() - this.lastTypingWriteAt < 2000 || this.typingWriteTimer) return;
    this.typingWriteTimer = setTimeout(async () => {
      this.typingWriteTimer = null;
      const conversationId = this.currentConversation?.id;
      const user = window.App?.userData;
      if (!conversationId || !user?.id || !document.getElementById('message-input')?.value.trim()) return;
      this.lastTypingWriteAt = Date.now();
      try {
        await setDoc(doc(this.db, 'conversations', conversationId, 'typing', user.id), {
          userId: user.id, displayName: user.familyName || user.fullName || 'A member',
          isTyping: true, expiresAt: Date.now() + 6000, updatedAt: serverTimestamp()
        });
      } catch (error) { console.debug('Typing presence unavailable:', error); }
    }, 250);
  }

  async stopTypingPresence() {
    if (this.typingTimer) clearTimeout(this.typingTimer);
    if (this.typingWriteTimer) clearTimeout(this.typingWriteTimer);
    this.typingTimer = null; this.typingWriteTimer = null;
    const conversationId = this.currentConversation?.id;
    const user = window.App?.userData;
    if (!conversationId || !user?.id) return;
    try {
      await setDoc(doc(this.db, 'conversations', conversationId, 'typing', user.id), {
        userId: user.id, isTyping: false, expiresAt: 0, updatedAt: serverTimestamp()
      });
    } catch (error) { console.debug('Could not clear typing presence:', error); }
  }

  renderHeaderOnlineDot() {
    const dot = document.getElementById('chat-online-dot');
    if (!dot || !this.currentConversation) return;
    const conv = this.conversationCache.get(this.currentConversation.id) || {};
    const me = window.App?.userData?.id;
    const otherId = (conv.participants || []).find(id => id !== me);
    const online = Boolean(otherId && isMemberOnline(this.presence, otherId));
    dot.classList.toggle('online', online);
    dot.classList.toggle('offline', !online);
    dot.title = online ? 'Online' : 'Offline';
    dot.setAttribute('aria-label', online ? 'Online' : 'Offline');
  }

  renderTypingAvatars(snapshot) {
    const list = document.getElementById('messages-list');
    if (!list) return;
    list.querySelector('.chat-typing-avatars')?.remove();
    const me = window.App?.userData?.id;
    const typing = (snapshot?.docs || []).map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(item => item.userId !== me && item.isTyping === true && Number(item.expiresAt || 0) > Date.now());
    if (!typing.length) return;
    const row = document.createElement('div');
    row.className = 'chat-typing-avatars';
    typing.forEach(item => {
      const member = this.membersById.get(item.userId);
      const person = document.createElement('div');
      person.className = 'chat-typing-person';
      const avatar = document.createElement('div');
      avatar.className = 'chat-typing-avatar';
      const photo = member?.profilePicture || '';
      if (photo) {
        const img = document.createElement('img');
        img.src = photo; img.alt = ''; img.loading = 'lazy';
        avatar.appendChild(img);
      } else {
        avatar.textContent = (member?.familyName || member?.fullName || item.displayName || 'M').charAt(0).toUpperCase();
      }
      const dots = document.createElement('span');
      dots.className = 'typing-dots';
      dots.innerHTML = '<i></i><i></i><i></i>';
      person.append(avatar, dots);
      row.appendChild(person);
    });
    list.appendChild(row);
    list.scrollTop = list.scrollHeight;
  }

  startTypingListener(conversationId) {
    if (this.typingListener) this.typingListener();
    if (this.typingExpiryInterval) clearInterval(this.typingExpiryInterval);
    let latestSnapshot = null;
    const render = snapshot => {
      if (this.currentConversation?.id !== conversationId) return;
      latestSnapshot = snapshot;
      this.renderTypingAvatars(snapshot);
    };
    this.typingListener = onSnapshot(
      collection(this.db, 'conversations', conversationId, 'typing'),
      snapshot => render(snapshot),
      error => console.debug('Typing listener unavailable:', error)
    );
    this.typingExpiryInterval = setInterval(() => {
      if (latestSnapshot) render(latestSnapshot);
    }, 1500);
  }

  updateSendButtonState() {
    const input = document.getElementById('message-input');
    const sendBtn = document.getElementById('send-btn');
    if (input && sendBtn) {
      const hasContent = input.value.trim().length > 0;
      sendBtn.disabled = !hasContent;
      sendBtn.style.opacity = hasContent ? '1' : '0.5';
    }
  }

  async loadConversations() {
    const userData = window.App?.userData;
    if (!userData) return;

    const container = document.getElementById('conversations-list');
    if (!container) return;

    try {
      const conversations = await this.fetchUserConversations(userData);
      this.renderConversations(conversations, userData);
    } catch (error) {
      console.error('Error loading conversations:', error);
      container.innerHTML = '<p class="empty-state error" style="padding: var(--space-6);">Failed to load conversations</p>';
    }
  }

  async fetchUserConversations(userData) {
    // Default conversations use deterministic IDs so every member reaches the same chat.
    const defaultIds = ['whole_family'];
    if (userData.subfamily && userData.subfamily !== 'none') defaultIds.push(`subfamily_${userData.subfamily}`);
    if (this.hasCommitteeAccess(userData)) defaultIds.push('committee');

    const defaultsPromise = Promise.all(defaultIds.map(async conversationId => {
      try {
        const snapshot = await getDoc(doc(this.db, 'conversations', conversationId));
        return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
      } catch (error) {
        console.warn(`Could not load conversation ${conversationId}:`, error);
        return null;
      }
    }));

    const privatePromise = (async () => {
      try {
        const privateSnap = await getDocs(query(
          collection(this.db, 'conversations'),
          where('participants', 'array-contains', userData.id),
          limit(20)
        ));
        return privateSnap.docs
          .filter(item => item.data().type === 'private')
          .map(item => ({ id: item.id, ...item.data() }));
      } catch (error) {
        console.warn('Could not load private conversations:', error);
        return [];
      }
    })();

    const [defaults, privates] = await Promise.all([defaultsPromise, privatePromise]);
    const conversations = defaults.filter(Boolean).concat(privates);

    this.conversationCache = new Map(conversations.map(conversation => [conversation.id, conversation]));

    // Sort by updatedAt
    return conversations.sort((a, b) => this.conversationTime(b) - this.conversationTime(a));
  }

  conversationTime(conversation) {
    return conversation?.updatedAt?.toMillis?.() || conversation?.updatedAt?.seconds * 1000 || 0;
  }

  renderConversations(conversations, userData) {
    const container = document.getElementById('conversations-list');
    if (!container) return;

    const all = [...conversations].sort((a, b) => this.conversationTime(b) - this.conversationTime(a));

    if (all.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: var(--space-12) var(--space-6);">
          <div class="empty-state-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="32" height="32"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg></div>
          <h4 class="empty-state-title" data-i18n="no_chats">No chats yet</h4>
          <p class="empty-state-description" data-i18n="start_first_conversation">Start your first conversation with family</p>
          <button class="btn btn-accent empty-state-action" id="start-first-chat" data-i18n="new_message">New Message</button>
        </div>
      `;
      document.getElementById('start-first-chat')?.addEventListener('click', () => this.openNewChatModal());
      return;
    }

    const visible = this.applyConversationFilters(all, userData);

    if (visible.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: var(--space-10) var(--space-4);">
          <h4 class="empty-state-title">No chats match</h4>
          <p class="empty-state-description">Try another name or switch tabs.</p>
        </div>
      `;
      return;
    }

    const groups = [
      { id: 'family', title: 'ITETERO Family', items: visible.filter(conv => ['whole_family', 'subfamily', 'committee'].includes(conv.type)) },
      { id: 'groups', title: 'Group chats', items: visible.filter(conv => conv.type === 'group') },
      { id: 'private', title: 'Private messages', items: visible.filter(conv => conv.type === 'private') }
    ].filter(group => group.items.length);

    container.innerHTML = groups.map(group => `
      <section class="conv-group" data-group="${group.id}">
        <h5 class="conv-group-title">${group.title}</h5>
        ${group.items.map(conv => this.renderConversationItem(conv, userData)).join('')}
      </section>
    `).join('');
  }

  applyConversationFilters(conversations, userData) {
    const tab = this.activeTab;
    const term = String(this.searchTerm || '').trim().toLowerCase();

    return conversations.filter(conv => {
      if (tab === 'whole_family' && conv.type !== 'whole_family') return false;
      if (tab === 'subfamily' && conv.type !== 'subfamily') return false;
      if (tab === 'committee' && conv.type !== 'committee') return false;
      if (tab === 'private' && conv.type !== 'private') return false;
      if (!term) return true;

      const display = this.getConversationDisplay(conv, userData);
      const preview = conv.lastMessage?.content || '';
      return `${display.title} ${display.subtitle} ${preview}`.toLowerCase().includes(term);
    });
  }

  renderFromCache() {
    const userData = window.App?.userData;
    if (!userData || !document.getElementById('conversations-list')) return;
    this.renderConversations([...this.conversationCache.values()], userData);
  }

  startConversationListSync(userData) {
    if (!userData?.id) return;
    this.stopConversationListSync();

    const defaultIds = ['whole_family'];
    if (userData.subfamily && userData.subfamily !== 'none') defaultIds.push(`subfamily_${userData.subfamily}`);
    if (this.hasCommitteeAccess(userData)) defaultIds.push('committee');

    defaultIds.forEach(conversationId => {
      const unsubscribe = onSnapshot(
        doc(this.db, 'conversations', conversationId),
        snapshot => {
          if (!snapshot.exists()) return;
          this.conversationCache.set(snapshot.id, { id: snapshot.id, ...snapshot.data() });
          this.scheduleConversationRender();
        },
        error => console.warn(`Conversation sync error for ${conversationId}:`, error)
      );
      this.listSyncUnsubs.push(unsubscribe);
    });

    const privateUnsubscribe = onSnapshot(
      query(
        collection(this.db, 'conversations'),
        where('participants', 'array-contains', userData.id),
        limit(80)
      ),
      snapshot => {
        snapshot.docChanges().forEach(change => {
          if (change.type === 'removed') {
            this.conversationCache.delete(change.doc.id);
          } else {
            this.conversationCache.set(change.doc.id, { id: change.doc.id, ...change.doc.data() });
          }
        });
        this.scheduleConversationRender();
      },
      error => console.warn('Conversation list sync error:', error)
    );
    this.listSyncUnsubs.push(privateUnsubscribe);
  }

  stopConversationListSync() {
    this.listSyncUnsubs.forEach(unsubscribe => unsubscribe());
    this.listSyncUnsubs = [];
    clearTimeout(this.renderTimer);
    this.renderTimer = null;
  }

  scheduleConversationRender() {
    clearTimeout(this.renderTimer);
    this.renderTimer = setTimeout(() => {
      this.renderTimer = null;
      this.renderFromCache();
    }, 150);
  }

  getConversationDisplay(conv, userData) {
    let title, avatar, subtitle, avatarBg, avatarColor, avatarUrl = '';
    switch (conv.type) {
      case 'whole_family':
        title = 'ITETERO Family';
        avatar = '👨‍👩‍👧‍👦';
        subtitle = 'Whole family chat';
        avatarBg = 'var(--accent-gold-bg)';
        avatarColor = 'var(--accent-gold)';
        break;
      case 'subfamily':
        title = this.formatSubfamily(conv.subfamilyId);
        avatar = this.getSubfamilyIcon(conv.subfamilyId);
        subtitle = `${this.formatSubfamily(conv.subfamilyId)} subfamily chat`;
        avatarBg = `var(--${conv.subfamilyId}-bg)`;
        avatarColor = `var(--${conv.subfamilyId}-light)`;
        break;
      case 'committee':
        title = 'Committee';
        avatar = '👥';
        subtitle = 'Committee members only';
        avatarBg = 'var(--ingenzi-bg)';
        avatarColor = 'var(--ingenzi-light)';
        break;
      case 'group': {
        title = conv.name || 'Group chat'; avatar = '👥';
        avatarUrl = conv.photoURL || conv.groupPhoto || '';
        subtitle = `${(conv.participants || []).length} members • Group chat`;
        avatarBg = 'var(--accent-gold-bg)'; avatarColor = 'var(--accent-gold)';
        break;
      }
      case 'private': {
        const otherId = (conv.participants || []).find(id => id !== userData.id);
        const otherMember = this.membersById.get(otherId);
        const otherName = conv.participantNames?.[otherId] || otherMember?.fullName || conv.name || 'Private Chat';
        const subfamily = otherMember?.subfamily;
        title = otherName;
        avatar = this.getInitials(otherName);
        avatarUrl = conv.participantPhotos?.[otherId] || otherMember?.profilePicture || '';
        subtitle = subfamily ? `${this.formatSubfamily(subfamily)} • Private chat` : 'Private conversation';
        avatarBg = 'var(--bg-tertiary)';
        avatarColor = 'var(--text-secondary)';
        break;
      }
      default:
        title = conv.name || 'Chat';
        avatar = '💬';
        subtitle = '';
        avatarBg = 'var(--bg-tertiary)';
        avatarColor = 'var(--text-tertiary)';
    }
    return { title, avatar, avatarUrl, subtitle, avatarBg, avatarColor };
  }

  renderConversationItem(conv, userData) {
    const lastMessage = conv.lastMessage || {};
    const time = lastMessage.createdAt ? this.formatMessageTime(lastMessage.createdAt) : '';
    const unreadCount = this.calculateUnreadCount(conv, userData.id);
    const isActive = this.currentConversation?.id === conv.id;
    const { title, avatar, avatarUrl, avatarBg, avatarColor } = this.getConversationDisplay(conv, userData);

    let messagePreview = '';
    const hasLastMessage = Boolean(lastMessage.createdAt || lastMessage.senderId || lastMessage.messageType || lastMessage.deleted);
    if (hasLastMessage) {
      const senderName = lastMessage.senderId === userData.id ? 'You' : (lastMessage.senderName || 'Someone');
      messagePreview = `${senderName}: ${this.getMessagePreview(lastMessage)}`;
    }

    const previewText = this.escapeHtml(messagePreview || 'No messages yet');
    const previewMarkup = unreadCount > 0
      ? `<strong class="conv-preview-text conv-preview-unread">${previewText}</strong>`
      : `<span class="conv-preview-text">${previewText}</span>`;

    return `
      <article class="conversation-item ${isActive ? 'active' : ''} ${unreadCount > 0 ? 'has-unread' : ''}" data-conversation-id="${conv.id}" data-type="${conv.type}" style="${isActive ? 'background: var(--accent-gold-bg); border-left: 3px solid var(--accent-gold);' : ''}">
        <div class="conv-avatar" style="background: ${avatarBg}; color: ${avatarColor};">${avatarUrl
          ? `<img src="${this.escapeHtml(avatarUrl)}" alt="" class="conv-avatar-img" loading="lazy">`
          : this.escapeHtml(avatar)}</div>
        <div class="conv-content">
          <div class="conv-header">
            <h4>${this.escapeHtml(title)}</h4>
            <time>${time}</time>
          </div>
          <div class="conv-preview">
            <p>${previewMarkup}</p>
          </div>
        </div>
        ${unreadCount > 0 ? `<span class="unread-badge">${unreadCount > 99 ? '99+' : unreadCount}</span>` : ''}
      </article>
    `;
  }

  calculateUnreadCount(conv, userId) {
    return this.unreadCounts.get(conv.id) || 0;
  }

  loadCachedReadMillis(userId) {
    try {
      const raw = localStorage.getItem(`itetero:chatReads:${userId}`);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([convId, millis]) => {
          if (typeof millis === 'number' && millis > 0) {
            this.lastReadMillis.set(convId, millis);
          }
        });
      }
    } catch { /* ignore */ }
  }

  persistReadMillis(userId) {
    if (!userId) return;
    try {
      const obj = {};
      this.lastReadMillis.forEach((millis, convId) => {
        obj[convId] = millis;
      });
      localStorage.setItem(`itetero:chatReads:${userId}`, JSON.stringify(obj));
    } catch { /* ignore */ }
  }

  startUnreadTracking(userData) {
    if (!userData?.id) return;
    if (this.trackingUserId === userData.id && this.trackingUnsubs.length) return;

    this.stopUnreadTracking();
    this.trackingUserId = userData.id;
    this.loadCachedReadMillis(userData.id);

    const defaultIds = ['whole_family'];
    if (userData.subfamily && userData.subfamily !== 'none') defaultIds.push(`subfamily_${userData.subfamily}`);
    if (this.hasCommitteeAccess(userData)) defaultIds.push('committee');

    defaultIds.forEach(conversationId => {
      const convUnsub = onSnapshot(
        doc(this.db, 'conversations', conversationId),
        snapshot => {
          if (!snapshot.exists()) return;
          const conv = { id: snapshot.id, ...snapshot.data() };
          this.conversationCache.set(conv.id, conv);
          this.evaluateConversationUnread(conv, userData.id);
        },
        error => console.warn(`Unread conversation sync error for ${conversationId}:`, error)
      );
      this.trackingUnsubs.push(convUnsub);

      // Watch read marker for the 2-3 shared family chats so multi-device
      // read state stays synchronized without opening message listeners.
      const readsUnsub = onSnapshot(
        doc(this.db, 'conversations', conversationId, 'reads', userData.id),
        snapshot => {
          if (snapshot.exists()) {
            const millis = snapshot.data().lastReadAt?.toMillis?.() || 0;
            if (millis > (this.lastReadMillis.get(conversationId) || 0)) {
              this.lastReadMillis.set(conversationId, millis);
              this.persistReadMillis(userData.id);
            }
          }
          const conv = this.conversationCache.get(conversationId);
          if (conv) this.evaluateConversationUnread(conv, userData.id);
        },
        () => {}
      );
      this.trackingUnsubs.push(readsUnsub);
    });

    // One bounded listener for private conversations instead of 2*N per-chat listeners.
    try {
      const privateUnsub = onSnapshot(
        query(
          collection(this.db, 'conversations'),
          where('participants', 'array-contains', userData.id),
          where('type', '==', 'private'),
          limit(30)
        ),
        snapshot => {
          snapshot.docChanges().forEach(change => {
            if (change.type === 'removed') {
              this.conversationCache.delete(change.doc.id);
              this.setUnreadCount(change.doc.id, 0);
              return;
            }
            const conv = { id: change.doc.id, ...change.doc.data() };
            this.conversationCache.set(conv.id, conv);
            this.evaluateConversationUnread(conv, userData.id);
          });
        },
        error => console.warn('Private conversation tracking error:', error)
      );
      this.trackingUnsubs.push(privateUnsub);
    } catch (error) {
      console.warn('Could not start private conversation tracking:', error);
    }
  }

  async evaluateConversationUnread(conv, userId) {
    if (!conv?.id || !userId) return;

    // Older conversations may contain messages in the subcollection while
    // their parent document has no lastMessage summary. Load the real latest
    // message so the conversation preview and unread badge use the same data.
    if (!conv.lastMessage) {
      let load = this.latestMessageLoads.get(conv.id);
      if (!load) {
        load = getDocs(query(
          collection(this.db, 'conversations', conv.id, 'messages'),
          orderBy('createdAt', 'desc'),
          limit(1)
        )).then(snapshot => {
          if (snapshot.empty) return false;
          const latestDoc = snapshot.docs[0];
          conv.lastMessage = { id: latestDoc.id, ...latestDoc.data() };
          this.conversationCache.set(conv.id, conv);
          this.scheduleConversationRender();
          return true;
        }).catch(error => {
          console.warn(`Could not load latest message for ${conv.id}:`, error);
          return false;
        }).finally(() => this.latestMessageLoads.delete(conv.id));
        this.latestMessageLoads.set(conv.id, load);
      }
      const found = await load;
      if (!found) {
        this.setUnreadCount(conv.id, 0);
        return;
      }
    }

    const lastMsg = conv.lastMessage;
    const lastMsgMillis =
      lastMsg?.createdAt?.toMillis?.() ||
      (lastMsg?.createdAt?.seconds ? lastMsg.createdAt.seconds * 1000 : 0) ||
      (lastMsg?.createdAt ? new Date(lastMsg.createdAt).getTime() || 0 : 0) ||
      conv.updatedAt?.toMillis?.() ||
      (conv.updatedAt?.seconds ? conv.updatedAt.seconds * 1000 : 0);

    if (!lastMsgMillis || lastMsg?.senderId === userId) {
      this.setUnreadCount(conv.id, 0);
      return;
    }

    if (this.isViewingConversation(conv.id)) {
      this.markConversationRead(conv.id);
      return;
    }

    let lastRead = this.lastReadMillis.get(conv.id);
    if (lastRead === undefined) {
      const readsRef = doc(this.db, 'conversations', conv.id, 'reads', userId);
      try {
        const readSnap = await getDoc(readsRef);
        if (readSnap.exists()) {
          lastRead = readSnap.data().lastReadAt?.toMillis?.() || 0;
        } else {
          // First visit: start from now so a member is not greeted by old history.
          lastRead = Date.now();
          setDoc(readsRef, { userId, lastReadAt: serverTimestamp() }, { merge: true }).catch(() => {});
        }
      } catch {
        lastRead = Date.now();
      }
      this.lastReadMillis.set(conv.id, lastRead);
      this.persistReadMillis(userId);
    }

    if (lastMsgMillis <= lastRead) {
      this.setUnreadCount(conv.id, 0);
      return;
    }

    // Fetch exact unread count cheaply via aggregation query (no open listener).
    try {
      const q = query(
        collection(this.db, 'conversations', conv.id, 'messages'),
        where('createdAt', '>', Timestamp.fromMillis(lastRead))
      );
      const countSnap = await getCountFromServer(q);
      const deletedCountSnap = await getCountFromServer(query(
        collection(this.db, 'conversations', conv.id, 'messages'),
        where('createdAt', '>', Timestamp.fromMillis(lastRead)),
        where('deleted', '==', true)
      ));
      const count = Math.max(countSnap.data().count - deletedCountSnap.data().count, 0);
      this.setUnreadCount(conv.id, count);
    } catch {
      this.setUnreadCount(conv.id, Math.max(this.unreadCounts.get(conv.id) || 0, 1));
    }
  }

  isViewingConversation(conversationId) {
    if (this.currentConversation?.id !== conversationId) return false;
    if (document.visibilityState === 'hidden') return false;
    return Boolean(document.querySelector('.chat-container.chat-open'));
  }

  markConversationRead(conversationId) {
    const userId = this.trackingUserId || window.App?.userData?.id;
    if (!userId || !conversationId) return;

    const writeAt = Date.now();
    this.lastReadMillis.set(conversationId, writeAt);
    this.persistReadMillis(userId);
    this.setUnreadCount(conversationId, 0);

    if (writeAt - (this.lastReadWrite.get(conversationId) || 0) < 1500) {
      return;
    }
    this.lastReadWrite.set(conversationId, writeAt);

    setDoc(
      doc(this.db, 'conversations', conversationId, 'reads', userId),
      { userId, lastReadAt: serverTimestamp() },
      { merge: true }
    ).catch(error => console.warn('Could not mark conversation as read:', error));
  }

  setUnreadCount(conversationId, count) {
    if (count > 0) this.unreadCounts.set(conversationId, count);
    else this.unreadCounts.delete(conversationId);
    this.updateUnreadBadges();
    this.updateConversationBadge(conversationId, count);
  }

  updateUnreadBadges() {
    let total = 0;
    this.unreadCounts.forEach(value => { total += value; });
    const label = total > 99 ? '99+' : String(total);

    ['bottom-chat-badge', 'desktop-chat-badge'].forEach(id => {
      const badge = document.getElementById(id);
      if (!badge) return;
      badge.textContent = total > 0 ? label : '';
      badge.classList.toggle('hidden', total === 0);
    });
  }

  updateConversationBadge(conversationId, count) {
    const item = document.querySelector(`.conversation-item[data-conversation-id="${CSS.escape(conversationId)}"]`);
    if (!item) return;
    let badge = item.querySelector('.unread-badge');
    if (count > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'unread-badge';
        item.appendChild(badge);
      }
      badge.textContent = count > 99 ? '99+' : String(count);
    } else if (badge) {
      badge.remove();
    }
  }

  stopUnreadTracking() {
    this.trackingUnsubs.forEach(unsub => unsub());
    this.trackingUnsubs = [];
    this.conversationTrackers.forEach(tracker => {
      tracker.readsUnsub?.();
      tracker.stopMessages?.();
    });
    this.conversationTrackers.clear();
    this.unreadCounts.clear();
    this.lastReadMillis.clear();
    this.lastReadWrite.clear();
    this.trackingUserId = null;
    this.updateUnreadBadges();
  }

  getMessagePreview(message) {
    if (!message) return '';
    if (message.deleted) return 'This message was deleted';
    switch (message.messageType) {
      case 'image': return '📷 Photo';
      case 'video': return '🎥 Video';
      case 'voice': return '🎤 Voice message';
      case 'document': return '📄 Document';
      default: return this.truncate(message.content || '', 50);
    }
  }

  async openConversation(conversationId) {
    if (this.currentConversation?.id && this.currentConversation.id !== conversationId) this.stopTypingPresence();
    this.currentConversation = { id: conversationId };
    this.startTypingListener(conversationId);
    this.renderHeaderOnlineDot();

    // Update UI
    document.querySelectorAll('.conversation-item').forEach(item => {
      item.classList.toggle('active', item.dataset.conversationId === conversationId);
      item.style.background = '';
      item.style.borderLeft = '';
      if (item.dataset.conversationId === conversationId) {
        item.style.background = 'var(--accent-gold-bg)';
        item.style.borderLeft = '3px solid var(--accent-gold)';
      }
    });

    // Show chat area (mobile uses .chat-open to swap list for the conversation)
    document.querySelector('.chat-container')?.classList.add('chat-open');
    document.body.classList.add('chat-conversation-open');
    document.getElementById('chat-empty')?.classList.add('hidden');
    document.getElementById('chat-active')?.classList.remove('hidden');

    // Render cached conversation header & messages immediately so switching
    // chats feels instantaneous, then sync live via a single snapshot listener.
    const cachedConv = this.conversationCache.get(conversationId);
    if (cachedConv) {
      this.applyConversationHeader(cachedConv);
    } else {
      this.loadConversationDetails(conversationId);
    }

    const container = document.getElementById('messages-list');
    const cachedMessages = this.messageCache.get(conversationId);
    if (container) {
      if (cachedMessages?.length) {
        container.innerHTML = cachedMessages.map(msg => this.renderMessage(msg)).join('');
        this.refreshMessageAvatars();
        container.scrollTop = container.scrollHeight;
      } else {
        container.innerHTML = '<div class="messages-loading"><div class="skeleton skeleton-text" style="width:60%"></div><div class="skeleton skeleton-text" style="width:40%"></div><div class="skeleton skeleton-text" style="width:72%"></div></div>';
      }
    }

    // Start single real-time listener (handles initial 30 messages + live updates).
    this.startMessagesListener(conversationId);

    // Opening a conversation clears its unread counter.
    this.markConversationRead(conversationId);

    // Restore a draft that survived an app update reload.
    const draft = sessionStorage.getItem('itetero_chat_draft');
    if (draft && sessionStorage.getItem('itetero_chat_draft_conv') === conversationId) {
      const input = document.getElementById('message-input');
      if (input && !input.value) {
        input.value = draft;
        this.updateSendButtonState();
      }
      sessionStorage.removeItem('itetero_chat_draft');
      sessionStorage.removeItem('itetero_chat_draft_conv');
    }
  }

  applyConversationHeader(data) {
    const titleEl = document.getElementById('chat-title');
    const subtitleEl = document.getElementById('chat-subtitle');
    this.renderHeaderOnlineDot();
    const avatarEl = document.getElementById('chat-avatar');

    if (titleEl) {
      let title = data.name || data.type;
      if (data.type === 'subfamily') title = this.formatSubfamily(data.subfamilyId);
      if (data.type === 'whole_family') title = 'ITETERO Family';
      if (data.type === 'committee') title = 'Committee';
      if (data.type === 'group') title = data.name || 'Group chat';
      if (data.type === 'private') {
        const otherId = (data.participants || []).find(id => id !== window.App?.userData?.id);
        title = data.participantNames?.[otherId] || data.name || 'Private Chat';
      }
      titleEl.textContent = title;
    }

    if (subtitleEl) {
      let subtitle = '';
      if (data.type === 'private') subtitle = 'Private conversation';
      else if (data.type === 'group') subtitle = `${(data.participants || []).length} members • Group chat`;
      else if (data.type === 'subfamily') subtitle = `${this.formatSubfamily(data.subfamilyId)} subfamily chat`;
      else if (data.type === 'committee') subtitle = 'Committee members only';
      else if (data.type === 'whole_family') subtitle = 'Whole family chat';
      subtitleEl.textContent = subtitle;
    }

    if (avatarEl) {
      const otherId = data.type === 'private'
        ? (data.participants || []).find(id => id !== window.App?.userData?.id)
        : null;
      const otherMember = otherId ? this.membersById.get(otherId) : null;
      const photo = data.type === 'private'
        ? (data.participantPhotos?.[otherId] || otherMember?.profilePicture || '')
        : (data.type === 'group' ? (data.photoURL || data.groupPhoto || '') : '');

      if (photo) {
        avatarEl.innerHTML = `<img src="${this.escapeHtml(photo)}" alt="" class="chat-header-avatar-img">`;
      } else {
        avatarEl.textContent = '';
        if (data.type === 'subfamily') avatarEl.textContent = this.getSubfamilyIcon(data.subfamilyId);
        else if (data.type === 'whole_family') avatarEl.textContent = '👨‍👩‍👧‍👦';
        else if (data.type === 'committee' || data.type === 'group') avatarEl.textContent = '👥';
        else if (data.type === 'private') {
          avatarEl.textContent = this.getInitials(data.participantNames?.[otherId] || 'Private');
        } else avatarEl.textContent = '💬';
      }
    }
  }

  async loadConversationDetails(conversationId) {
    try {
      const docSnap = await getDoc(doc(this.db, 'conversations', conversationId));
      if (!docSnap.exists()) return;
      const data = { id: docSnap.id, ...docSnap.data() };
      this.conversationCache.set(conversationId, data);
      this.applyConversationHeader(data);
    } catch (error) {
      console.error('Error loading conversation details:', error);
    }
  }

  async loadMessages(conversationId, lastMessageId = null) {
    const container = document.getElementById('messages-list');
    if (!container) return;

    try {
      let q = query(
        collection(this.db, 'conversations', conversationId, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(30)
      );

      const snapshot = await getDocs(q);
      const messages = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).reverse();

      if (messages.length === 0) {
        container.innerHTML = `
          <div class="messages-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
            <p data-i18n="no_messages">No messages yet. Start the conversation!</p>
          </div>
        `;
        return;
      }

      container.innerHTML = messages.map(msg => this.renderMessage(msg)).join('');
      this.refreshMessageAvatars();

      // Scroll to bottom
      container.scrollTop = container.scrollHeight;
    } catch (error) {
      console.error('Error loading messages:', error);
      container.innerHTML = '<p class="empty-state error">Failed to load messages</p>';
    }
  }

  renderMessage(message) {
    const userData = window.App?.userData;
    const isOwn = message.senderId === userData?.id;
    const time = message.createdAt ? this.formatMessageTime(message.createdAt) : '';
    const createdMillis = message.createdAt?.toMillis?.() || (message.createdAt ? new Date(message.createdAt).getTime() : 0);
    const canEdit = isOwn && !message.deleted && (!createdMillis || Date.now() - createdMillis < 120000);
    const canDelete = isOwn && !message.deleted;
    const senderPhoto = this.membersById.get(message.senderId)?.profilePicture ||
      (isOwn ? userData?.profilePicture : '') || '';
    const reactions = message.reactions || {};
    const replyTo = message.replyTo;

    let content = '';
    if (message.deleted) {
      content = '<p class="message-deleted" data-i18n="message_deleted">This message was deleted</p>';
    } else switch (message.messageType) {
      case 'image':
        content = `<img src="${message.mediaUrl}" alt="${message.content || 'Image'}" class="message-image" loading="lazy">`;
        if (message.content) content += `<p class="message-caption">${message.content}</p>`;
        break;
      case 'video':
        content = `<video src="${message.mediaUrl}" controls class="message-video"></video>`;
        if (message.content) content += `<p class="message-caption">${message.content}</p>`;
        break;
      case 'voice':
        content = `
          <div class="message-voice">
            <button class="voice-play-btn" data-audio-url="${message.mediaUrl}" aria-label="Play voice message">
              <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
              <span class="voice-duration">${message.duration || ''}</span>
            </button>
          </div>
        `;
        break;
      case 'document':
        content = `
          <a href="${message.mediaUrl}" target="_blank" download="${this.escapeHtml(message.fileName || message.content || 'file')}" class="message-document" rel="noopener">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
            <span>${this.escapeHtml(message.fileName || message.content || 'Document')}</span>
          </a>
        `;
        break;
      default:
        content = `<p class="message-text">${this.escapeHtml(message.content || '')}</p>`;
    }

    // Reply preview
    let replyHtml = '';
    if (replyTo) {
      const replyDeleted = replyTo.messageType === 'deleted';
      const replyPreview = replyDeleted
        ? (replyTo.content || 'Original message unavailable')
        : (this.getMessagePreview(replyTo) || 'Original message');
      const repliedToCurrentUser = !replyDeleted && replyTo.senderId === userData?.id;
      replyHtml = `
        <div class="message-reply" data-reply-id="${this.escapeHtml(replyTo.messageId || '')}" title="Replying to ${this.escapeHtml(replyTo.senderName || 'someone')}">
          <span class="reply-label">${repliedToCurrentUser ? 'Replied to you' : 'Replying to'}</span>
          ${repliedToCurrentUser || replyDeleted ? '' : `<span class="reply-author">${this.escapeHtml(replyTo.senderName || 'Someone')}</span>`}
          <span class="reply-content">${this.escapeHtml(this.truncate(replyPreview, 60))}</span>
        </div>
      `;
    }

    // Reactions
    let reactionsHtml = '';
    if (!message.deleted && Object.keys(reactions).length > 0) {
      reactionsHtml = `
        <div class="message-reactions">
          ${Object.entries(reactions).map(([emoji, users]) => `
            <button class="reaction-btn ${users.includes(userData?.id) ? 'reacted' : ''}" data-reaction="${emoji}" data-message-id="${message.id}">
              ${emoji} <span>${users.length}</span>
            </button>
          `).join('')}
          <button class="reaction-btn add-reaction" data-message-id="${message.id}" aria-label="Add reaction">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          </button>
        </div>
      `;
    }

    // Message status for own messages
    let statusHtml = '';
    if (isOwn) {
      statusHtml = `
        <div class="message-status">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </div>
      `;
    }

    return `
      <article class="message ${isOwn ? 'own' : ''} ${message.edited ? 'edited' : ''}" data-message-id="${this.escapeHtml(message.id)}" data-sender-id="${this.escapeHtml(message.senderId || '')}" data-sender-name="${this.escapeHtml(message.senderName || '')}" data-message-type="${this.escapeHtml(message.messageType || 'text')}" data-created-at="${createdMillis}">
        ${!isOwn ? `<div class="message-avatar" aria-label="${this.escapeHtml(message.senderName || 'Message author')}">${senderPhoto ? `<img src="${this.escapeHtml(senderPhoto)}" alt="" class="message-avatar-img" loading="lazy">` : this.escapeHtml(message.senderName?.charAt(0) || '?')}</div>` : ''}
        <div class="message-content">
          <div class="message-header">
            ${!isOwn ? `<span class="message-sender">${this.escapeHtml(message.senderName || 'Unknown')}</span>` : ''}
            <time class="message-time">${time}</time>
          </div>
          ${replyHtml}
          <div class="message-body">
            ${content}
          </div>
          ${reactionsHtml}
          ${message.deleted ? '' : `<div class="message-actions">
            <button class="action-btn" data-message-action="reply" aria-label="Reply">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path></svg>
            </button>
            <button class="action-btn" data-message-action="react" aria-label="React">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
            </button>
            ${canEdit ? `
              <button class="action-btn" data-message-action="edit" aria-label="Edit">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              </button>
            ` : ''}
            ${canDelete ? `
              <button class="action-btn" data-message-action="delete" aria-label="Delete">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              </button>
            ` : ''}
          </div>`}
        </div>
        ${statusHtml}
        ${isOwn ? `<div class="message-avatar message-avatar-own" aria-label="You">${senderPhoto ? `<img src="${this.escapeHtml(senderPhoto)}" alt="" class="message-avatar-img" loading="lazy">` : this.escapeHtml(userData?.fullName?.charAt(0) || '?')}</div>` : ''}
      </article>
    `;
  }

  startMessagesListener(conversationId) {
    if (this.messagesListener) {
      this.messagesListener();
      this.messagesListener = null;
    }

    let initialized = false;

    this.messagesListener = onSnapshot(
      query(
        collection(this.db, 'conversations', conversationId, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(30)
      ),
      (snapshot) => {
        if (this.currentConversation?.id !== conversationId) return;

        const container = document.getElementById('messages-list');
        if (!container) return;

        if (!initialized) {
          initialized = true;
          const docs = snapshot.docs;
          const messages = docs.map(d => ({ id: d.id, ...d.data() })).reverse();
          this.messageCache.set(conversationId, messages);
          if (docs.length) {
            this.oldestMessageDocs.set(conversationId, docs[docs.length - 1]);
          } else {
            this.oldestMessageDocs.delete(conversationId);
          }
          this.hasMoreMessagesMap.set(conversationId, docs.length === 30);
          this.updateLoadMoreTrigger(conversationId);

          if (messages.length === 0) {
            container.innerHTML = `
              <div class="messages-empty">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                <p data-i18n="no_messages">No messages yet. Start the conversation!</p>
              </div>
            `;
            return;
          }

          container.innerHTML = messages.map(msg => this.renderMessage(msg)).join('');
          this.refreshMessageAvatars();
          container.scrollTop = container.scrollHeight;
          return;
        }

        snapshot.docChanges().forEach(change => {
          if (change.type === 'added') {
            const message = { id: change.doc.id, ...change.doc.data() };
            this.appendMessage(message);
            const cached = this.messageCache.get(conversationId) || [];
            if (!cached.some(m => m.id === message.id)) {
              cached.push(message);
              if (cached.length > 60) cached.shift();
              this.messageCache.set(conversationId, cached);
            }
          } else if (change.type === 'modified') {
            this.updateMessage(change.doc.id, change.doc.data());
          } else if (change.type === 'removed') {
            this.removeMessage(change.doc.id);
          }
        });
      },
      (error) => {
        console.error('Messages listener error:', error);
        const container = document.getElementById('messages-list');
        if (container && !this.messageCache.get(conversationId)?.length) {
          container.innerHTML = '<p class="empty-state error">Failed to load messages</p>';
        }
      }
    );
  }

  updateLoadMoreTrigger(conversationId) {
    const trigger = document.getElementById('load-more-trigger');
    const btn = document.getElementById('load-more-btn');
    const hasMore = Boolean(this.hasMoreMessagesMap.get(conversationId));
    if (trigger) trigger.classList.toggle('hidden', !hasMore);
    if (btn) btn.disabled = false;
  }

  appendMessage(message) {
    const container = document.getElementById('messages-list');
    if (!container) return;

    if (container.querySelector(`.message[data-message-id="${CSS.escape(message.id)}"]`)) return;

    const emptyState = container.querySelector('.messages-empty');
    if (emptyState) emptyState.remove();

    const messageHtml = this.renderMessage(message);
    container.insertAdjacentHTML('beforeend', messageHtml);

    // Auto-scroll if near bottom
    const shouldScroll = container.scrollHeight - container.scrollTop - container.clientHeight < 120;
    if (shouldScroll) {
      container.scrollTop = container.scrollHeight;
    }

    // Reading a chat while it is on screen clears its unread counter.
    const userData = window.App?.userData;
    if (message.senderId !== userData?.id && this.isViewingConversation(message.conversationId)) {
      this.markConversationRead(message.conversationId);
    }
  }

  updateMessage(messageId, data) {
    const cachedMessages = this.messageCache.get(this.currentConversation?.id) || [];
    const cachedMessage = cachedMessages.find(message => message.id === messageId);
    if (cachedMessage) Object.assign(cachedMessage, data);

    const messageEl = document.querySelector(`.message[data-message-id="${CSS.escape(messageId)}"]`);
    if (!messageEl) return;

    if (data.deleted || data.replyTo?.messageType === 'deleted') {
      messageEl.outerHTML = this.renderMessage({ id: messageId, ...(cachedMessage || {}), ...data });
      return;
    }

    if (data.content !== undefined) {
      const textEl = messageEl.querySelector('.message-text');
      if (textEl) textEl.textContent = data.content;
      messageEl.classList.add('edited');
    }

    if (data.reactions) {
      let reactionsEl = messageEl.querySelector('.message-reactions');
      const hasReactions = Object.keys(data.reactions).length > 0;
      if (!reactionsEl && hasReactions) {
        reactionsEl = document.createElement('div');
        reactionsEl.className = 'message-reactions';
        messageEl.querySelector('.message-body')?.after(reactionsEl);
      }
      if (reactionsEl) {
        const userData = window.App?.userData;
        reactionsEl.innerHTML = Object.entries(data.reactions).map(([emoji, users]) => `
          <button class="reaction-btn ${users.includes(userData?.id) ? 'reacted' : ''}" data-reaction="${this.escapeHtml(emoji)}" data-message-id="${this.escapeHtml(messageId)}">
            ${this.escapeHtml(emoji)} <span>${users.length}</span>
          </button>
        `).join('') + `<button class="reaction-btn add-reaction" data-message-id="${this.escapeHtml(messageId)}" aria-label="Add reaction"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg></button>`;
      }
    }
  }

  removeMessage(messageId) {
    const messageEl = document.querySelector(`.message[data-message-id="${CSS.escape(messageId)}"]`);
    if (messageEl) {
      messageEl.innerHTML = '<p class="message-deleted" data-i18n="message_deleted">This message was deleted</p>';
      messageEl.classList.add('deleted');
    }
  }

  async sendMessage() {
    const input = document.getElementById('message-input');
    if (!input || !this.currentConversation || this.sending) return;

    const content = input.value.trim();
    if (!content) return;

    const userData = window.App?.userData;
    if (!userData) return;

    if (!navigator.onLine) {
      window.App?.managers?.toast?.error('You are offline. This message was not sent.');
      return;
    }

    this.sending = true;
    const sendBtn = document.getElementById('send-btn');
    if (sendBtn) sendBtn.disabled = true;

    const replyTo = this.replyTarget;
    const conversationId = this.currentConversation.id;
    this.stopTypingPresence();

    try {
      const messageData = {
        senderId: userData.id,
        senderName: userData.fullName,
        conversationId,
        messageType: 'text',
        content,
        createdAt: serverTimestamp(),
        readBy: [userData.id],
        reactions: {},
        replyTo: replyTo ? {
          messageId: replyTo.id,
          senderId: replyTo.senderId,
          senderName: replyTo.senderName,
          content: replyTo.content,
          messageType: replyTo.messageType
        } : null
      };

      const messageRef = await addDoc(collection(this.db, 'conversations', conversationId, 'messages'), messageData);
      sendIteteroPush({
        type: 'message',
        conversationId,
        messageId: messageRef.id,
        title: userData.fullName || 'New ITETERO message',
        body: content
      }).catch(error => console.warn('Message push notification could not be sent:', error));

      await updateDoc(doc(this.db, 'conversations', conversationId), {
        lastMessage: {
          ...messageData,
          createdAt: new Date()
        },
        updatedAt: serverTimestamp()
      });

      this.replyTarget = null;
      this.hideReplyPreview();
      input.value = '';
      input.style.height = 'auto';
      this.markConversationRead(conversationId);
    } catch (error) {
      console.error('Error sending message:', error);
      window.App?.managers.toast?.error('Failed to send message');
    } finally {
      this.sending = false;
      this.updateSendButtonState();
    }
  }

  async loadMoreMessages() {
    const conversationId = this.currentConversation?.id;
    const container = document.getElementById('messages-list');
    const cursor = this.oldestMessageDocs.get(conversationId);
    if (!conversationId || !container || !cursor || this.loadingMoreMessages) return;

    this.loadingMoreMessages = true;
    const btn = document.getElementById('load-more-btn');
    if (btn) btn.disabled = true;

    try {
      const snapshot = await getDocs(query(
        collection(this.db, 'conversations', conversationId, 'messages'),
        orderBy('createdAt', 'desc'),
        startAfter(cursor),
        limit(30)
      ));

      const docs = snapshot.docs;
      if (docs.length) {
        this.oldestMessageDocs.set(conversationId, docs[docs.length - 1]);
        const olderMessages = docs.map(d => ({ id: d.id, ...d.data() })).reverse();
        const prevScrollHeight = container.scrollHeight;
        const html = olderMessages
          .filter(msg => !container.querySelector(`.message[data-message-id="${CSS.escape(msg.id)}"]`))
          .map(msg => this.renderMessage(msg))
          .join('');
        if (html) {
          container.insertAdjacentHTML('afterbegin', html);
          this.refreshMessageAvatars();
          container.scrollTop = container.scrollHeight - prevScrollHeight;
        }
      }

      this.hasMoreMessagesMap.set(conversationId, docs.length === 30);
      this.updateLoadMoreTrigger(conversationId);
    } catch (error) {
      console.error('Error loading older messages:', error);
      window.App?.managers.toast?.error('Could not load older messages');
    } finally {
      this.loadingMoreMessages = false;
      if (btn) btn.disabled = false;
    }
  }

  canModifyWithinWindow(messageId) {
    const messageEl = document.querySelector(`.message[data-message-id="${messageId}"]`);
    if (!messageEl) return false;
    if (messageEl.dataset.senderId !== window.App?.userData?.id) return false;
    const createdMillis = Number(messageEl.dataset.createdAt || 0);
    return !createdMillis || Date.now() - createdMillis < 120000;
  }

  async handleMessageAction(action, messageId, button) {
    const userData = window.App?.userData;
    if (!userData || !messageId) return;

    if (action === 'edit' && !this.canModifyWithinWindow(messageId)) {
      window.App?.managers.toast?.error('Messages can only be edited within 2 minutes');
      return;
    }

    try {
      switch (action) {
        case 'reply':
          this.startReply(messageId);
          break;
        case 'react':
          this.showReactionPicker(messageId, button);
          break;
        case 'edit':
          this.editMessage(messageId);
          break;
        case 'delete':
          await this.deleteOwnMessage(messageId, userData.id);
          break;
      }
    } catch (error) {
      console.error('Message action error:', error);
      if (action === 'delete') {
        window.App?.managers.toast?.error('Failed to delete message');
      }
    }
  }

  async deleteOwnMessage(messageId, userId) {
    if (!this.currentConversation) return;

    const conversationId = this.currentConversation.id;
    const messageRef = doc(this.db, 'conversations', conversationId, 'messages', messageId);
    const messageSnapshot = await getDoc(messageRef);
    if (!messageSnapshot.exists()) {
      window.App?.managers.toast?.error('This message is no longer available');
      return;
    }

    const message = messageSnapshot.data();
    if (message.senderId !== userId) {
      window.App?.managers.toast?.error('You can only delete messages you sent');
      return;
    }
    if (message.deleted) return;

    const summary = this.escapeHtml(this.getMessagePreview(message) || 'Message');
    const confirmed = await window.App?.managers.modal?.confirm(
      `<p>Delete this message for everyone in the conversation?</p><blockquote>${summary}</blockquote>`,
      { title: 'Delete message', cancelText: 'Cancel', confirmText: 'Delete', danger: true }
    );
    if (!confirmed) return;

    await updateDoc(messageRef, {
      deleted: true,
      deletedAt: serverTimestamp(),
      content: '',
      mediaUrl: deleteField(),
      fileName: deleteField(),
      fileSize: deleteField(),
      duration: deleteField()
    });

    this.updateMessage(messageId, {
      ...message,
      deleted: true,
      content: '',
      mediaUrl: undefined,
      fileName: undefined,
      fileSize: undefined,
      duration: undefined
    });

    try {
      await Promise.all([
        this.scrubDeletedMessageReplies(conversationId, messageId, message),
        this.updateDeletedConversationPreview(conversationId, messageId, message)
      ]);
      window.App?.managers.toast?.success('Message deleted');
    } catch (error) {
      console.error('Message deleted, but related previews could not all be updated:', error);
      window.App?.managers.toast?.error('Message deleted, but some previews could not be updated');
    }
  }

  async scrubDeletedMessageReplies(conversationId, messageId, message) {
    const messagesRef = collection(this.db, 'conversations', conversationId, 'messages');
    while (true) {
      const snapshot = await getDocs(query(
        messagesRef,
        where('replyTo.messageId', '==', messageId),
        limit(10)
      ));
      const replies = snapshot.docs.filter(reply => reply.id !== messageId);
      if (!replies.length) return;

      const batch = writeBatch(this.db);
      const sanitizedReplies = [];
      replies.forEach(reply => {
        const replyData = reply.data();
        const replyTo = {
          messageId,
          senderId: message.senderId || null,
          senderName: 'Unavailable',
          content: 'Original message unavailable',
          messageType: 'deleted'
        };
        batch.update(reply.ref, {
          replyTo
        });
        sanitizedReplies.push({ id: reply.id, data: { ...replyData, replyTo } });
      });
      await batch.commit();
      sanitizedReplies.forEach(reply => this.updateMessage(reply.id, reply.data));
    }
  }

  async updateDeletedConversationPreview(conversationId, messageId, message) {
    const latestMessage = await getDocs(query(
      collection(this.db, 'conversations', conversationId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(1)
    ));

    const conversationUpdate = { messageDeletedAt: serverTimestamp() };
    if (latestMessage.docs[0]?.id === messageId) {
      conversationUpdate.lastMessage = {
        messageId,
        conversationId,
        senderId: message.senderId,
        senderName: message.senderName || '',
        messageType: message.messageType || 'text',
        content: '',
        createdAt: message.createdAt,
        deleted: true
      };
    }

    await updateDoc(doc(this.db, 'conversations', conversationId), conversationUpdate);
  }

  startReply(messageId) {
    const messageEl = document.querySelector(`.message[data-message-id="${messageId}"]`);
    if (!messageEl) return;

    const messageType = messageEl.dataset.messageType || 'text';
    const preview = messageEl.querySelector('.message-text')?.textContent ||
      messageEl.querySelector('.message-caption')?.textContent ||
      messageEl.querySelector('.message-document span')?.textContent ||
      this.getMessagePreview({ messageType });

    const messageData = {
      id: messageId,
      senderId: messageEl.dataset.senderId,
      senderName: messageEl.dataset.senderName || messageEl.querySelector('.message-sender')?.textContent || 'Someone',
      content: preview,
      messageType
    };

    this.replyTarget = messageData;
    this.showReplyPreview(messageData);

    if (window.matchMedia('(hover: none)').matches) {
      window.App?.managers.toast?.info?.(`Replying to ${messageData.senderName}`);
    }

    const composer = document.getElementById('reply-preview');
    composer?.scrollIntoView({ block: 'nearest' });

    const input = document.getElementById('message-input');
    if (input) {
      input.focus();
    }
  }

  showReplyPreview(messageData) {
    const preview = document.getElementById('reply-preview');
    const author = document.getElementById('reply-preview-author');
    const text = document.getElementById('reply-preview-text');

    if (preview && author && text) {
      author.textContent = messageData.senderName;
      text.textContent = this.truncate(messageData.content, 60);
      preview.classList.remove('hidden');
    }
  }

  hideReplyPreview() {
    const preview = document.getElementById('reply-preview');
    if (preview) preview.classList.add('hidden');
  }

  cancelReply() {
    this.replyTarget = null;
    this.hideReplyPreview();
  }

  showReactionPicker(messageId, button) {
    const emojis = ['👍', '❤️', '😂', '😮', '😢', '😡', '🙏', '🎉'];
    const picker = document.createElement('div');
    picker.className = 'reaction-picker';
    picker.innerHTML = emojis.map(emoji => `
      <button class="reaction-emoji" data-emoji="${emoji}">${emoji}</button>
    `).join('');

    document.body.appendChild(picker);

    const rect = button.getBoundingClientRect();
    picker.style.position = 'fixed';
    picker.style.left = `${rect.left}px`;
    picker.style.top = `${rect.top - picker.offsetHeight - 8}px`;
    picker.style.zIndex = '1000';

    const handleClick = (e) => {
      const emojiBtn = e.target.closest('.reaction-emoji');
      if (emojiBtn) {
        this.addReaction(messageId, emojiBtn.dataset.emoji);
      }
      document.body.removeChild(picker);
      document.removeEventListener('click', handleClick);
    };

    setTimeout(() => document.addEventListener('click', handleClick), 0);
  }

  async addReaction(messageId, emoji) {
    if (!this.currentConversation) return;

    const userData = window.App?.userData;
    const messageRef = doc(this.db, 'conversations', this.currentConversation.id, 'messages', messageId);

    try {
      await updateDoc(messageRef, {
        [`reactions.${emoji}`]: arrayUnion(userData.id)
      });
    } catch (error) {
      console.error('Error adding reaction:', error);
    }
  }

  async editMessage(messageId) {
    const messageEl = document.querySelector(`.message[data-message-id="${messageId}"]`);
    const textEl = messageEl?.querySelector('.message-text');
    if (!textEl) return;

    const currentContent = textEl.textContent;
    const newContent = await window.App?.managers.modal?.prompt('Edit your message:', {
      title: 'Edit message',
      defaultValue: currentContent,
      confirmText: 'Save'
    });
    if (newContent === null || newContent === undefined) return;
    const trimmed = String(newContent).trim();
    if (!trimmed || trimmed === currentContent) return;

    if (!this.currentConversation) return;

    try {
      await updateDoc(doc(this.db, 'conversations', this.currentConversation.id, 'messages', messageId), {
        content: trimmed,
        edited: true,
        editedAt: serverTimestamp()
      });
      window.App?.managers.toast?.success('Message updated');
    } catch (error) {
      console.error('Error editing message:', error);
      window.App?.managers.toast?.error('Failed to edit message');
    }
  }

  switchTab(tab) {
    document.querySelectorAll('.chat-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    this.filterConversationsByType(tab);
  }

  filterConversationsByType(type) {
    this.activeTab = type;
    this.renderFromCache();
  }

  filterConversations(searchTerm) {
    this.searchTerm = searchTerm;
    this.renderFromCache();
    this.searchPeople(searchTerm);
  }

  async searchDirectoryMembers(needle, maxResults = 20) {
    const userData = window.App?.userData;
    if (!userData?.id) return [];

    const normalized = String(needle || '').trim().toLowerCase();
    const cachedMembers = await this.loadMembersForSearch();
    if (!normalized) {
      return cachedMembers
        .filter(member => member.id !== userData.id && member.fullName)
        .sort((a, b) => a.fullName.localeCompare(b.fullName));
    }

    const tokens = normalized.split(/\s+/).filter(Boolean);
    const primaryToken = tokens[0];
    let remoteMembers = [];

    if (primaryToken && primaryToken.length >= 2) {
      if (this.searchQueryCache.has(primaryToken)) {
        remoteMembers = this.searchQueryCache.get(primaryToken);
      } else {
        try {
          const visibilities = ['public'];
          if (this.hasCommitteeAccess(userData)) visibilities.push('committee');
          const snapshots = await Promise.all(visibilities.map(visibility => getDocs(query(
            collection(this.db, 'member_directory'),
            where('profileVisibility', '==', visibility),
            where('directoryVisible', '==', true),
            where('searchTokens', 'array-contains', primaryToken),
            limit(20)
          ))));
          const found = [];
          snapshots.forEach(snap => {
            snap.docs.forEach(item => {
              const member = { id: item.id, ...item.data() };
              if (member.fullName) {
                found.push(member);
                this.membersById.set(member.id, member);
              }
            });
          });
          this.searchQueryCache.set(primaryToken, found);
          remoteMembers = found;
        } catch {
          remoteMembers = [];
        }
      }
    }

    const combined = new Map();
    cachedMembers.forEach(m => combined.set(m.id, m));
    remoteMembers.forEach(m => combined.set(m.id, m));

    return [...combined.values()]
      .filter(member => member.id !== userData.id &&
        tokens.every(token => [member.fullName, member.familyName, member.subfamily, member.school]
          .filter(Boolean).join(' ').toLowerCase().includes(token)))
      .sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''))
      .slice(0, maxResults);
  }

  async searchPeople(term) {
    const container = document.getElementById('chat-people-results');
    if (!container) return;

    const needle = String(term || '').trim().toLowerCase();
    if (needle.length < 2) {
      container.hidden = true;
      container.innerHTML = '';
      return;
    }

    const matches = await this.searchDirectoryMembers(needle, 6);
    if (String(this.searchTerm || '').trim().toLowerCase() !== needle) return;

    if (!matches.length) {
      container.hidden = true;
      container.innerHTML = '';
      return;
    }

    container.hidden = false;
    container.innerHTML = `
      <p class="chat-people-title">Family members</p>
      ${matches.map(member => `
        <button type="button" class="chat-person" data-chat-uid="${member.id}">
          <span class="chat-person-avatar">${this.escapeHtml(this.getInitials(member.fullName))}</span>
          <span class="chat-person-info">
            <span class="chat-person-name">${this.escapeHtml(member.fullName)}</span>
            <span class="chat-person-meta">${this.escapeHtml([this.formatSubfamily(member.subfamily), 'Start chat'].filter(Boolean).join(' • '))}</span>
          </span>
          <svg class="chat-person-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
        </button>
      `).join('')}
    `;
  }

  async loadMembersForSearch() {
    if (this.membersPromise) return this.membersPromise;
    this.membersPromise = (async () => {
      const userData = window.App?.userData || {};
      const visibilities = ['public'];
      if (this.hasCommitteeAccess(userData)) visibilities.push('committee');

      try {
        const snapshots = await Promise.all(visibilities.map(visibility => getDocs(query(
          collection(this.db, 'member_directory'),
          where('profileVisibility', '==', visibility),
          where('directoryVisible', '==', true),
          orderBy('fullName'),
          limit(60)
        ))));

        const seen = new Set();
        this.members = [];
        snapshots.forEach(snapshot => {
          snapshot.docs.forEach(item => {
            if (seen.has(item.id)) return;
            seen.add(item.id);
            const member = { id: item.id, ...item.data() };
            if (member.fullName) this.members.push(member);
          });
        });
        this.membersById = new Map(this.members.map(member => [member.id, member]));
        this.refreshMessageAvatars();
        this.renderFromCache();
      } catch (error) {
        console.warn('Could not load members for chat search:', error);
        this.members = [];
      }
      return this.members || [];
    })();
    return this.membersPromise;
  }

  refreshMessageAvatars() {
    document.querySelectorAll('.message[data-sender-id]').forEach(messageEl => {
      const photo = this.membersById.get(messageEl.dataset.senderId)?.profilePicture;
      if (!photo) return;
      const avatar = messageEl.querySelector('.message-avatar');
      if (!avatar || avatar.querySelector('img')) return;
      avatar.innerHTML = `<img src="${this.escapeHtml(photo)}" alt="" class="message-avatar-img" loading="lazy">`;
    });
  }

  openNewChatModal() {
    return this.showMemberPicker();
  }

  async showMemberPicker() {
    const user=window.App?.userData, modal=window.App?.managers.modal;
    if(!user?.id||!modal)return;
    let members=[];
    try{members=(await this.loadMembersForSearch()).filter(m=>m.id!==user.id&&m.fullName).sort((a,b)=>a.fullName.localeCompare(b.fullName));}
    catch(error){console.error(error);window.App?.managers.toast?.error('Could not load family members');return;}
    modal.open(`<div class="new-chat-picker">
      <div class="new-chat-mode"><button type="button" class="btn btn-secondary btn-sm" id="new-group-mode">Create group</button><span class="form-hint" id="new-chat-mode-hint">Choose a member to start a private chat.</span></div>
      <input type="search" class="search-input new-chat-search" id="new-chat-search" placeholder="Search members...">
      <input type="text" class="form-input new-group-name" id="new-group-name" maxlength="60" placeholder="Group name" hidden>
      <div class="new-chat-list" id="new-chat-list"></div>
      <div class="new-group-footer" id="new-group-footer" hidden><span id="new-group-selected">0 members selected</span><button type="button" class="btn btn-accent" id="create-group-btn" disabled>Create group</button></div>
    </div>`,{title:'New message'});
    const root=modal.currentModal,list=root?.querySelector('#new-chat-list'),search=root?.querySelector('#new-chat-search');
    const modeBtn=root?.querySelector('#new-group-mode'),name=root?.querySelector('#new-group-name'),footer=root?.querySelector('#new-group-footer'),count=root?.querySelector('#new-group-selected'),create=root?.querySelector('#create-group-btn'),hint=root?.querySelector('#new-chat-mode-hint');
    if(!list)return;
    let groupMode=false,term='',timer;const selected=new Set();
    const sync=()=>{count.textContent=`${selected.size} members selected`;create.disabled=selected.size<2||!name.value.trim();list.querySelectorAll('[data-chat-uid]').forEach(row=>{const yes=selected.has(row.dataset.chatUid);row.classList.toggle('is-selected',yes);const box=row.querySelector('input');if(box)box.checked=yes;});};
    const draw=items=>{list.innerHTML=items.length?items.map(m=>`<button type="button" class="new-chat-item ${selected.has(m.id)?'is-selected':''}" data-chat-uid="${this.escapeHtml(m.id)}">${groupMode?`<input type="checkbox" tabindex="-1" ${selected.has(m.id)?'checked':''}>`:''}<span class="new-chat-avatar">${this.escapeHtml(this.getInitials(m.fullName))}</span><span class="new-chat-info"><span class="new-chat-name">${this.escapeHtml(m.fullName)}</span><span class="new-chat-meta">${this.escapeHtml([this.formatSubfamily(m.subfamily),m.school].filter(Boolean).join(' • '))}</span></span></button>`).join(''):'<div class="new-chat-empty">No family members match your search.</div>';};
    const render=async value=>{term=value;const q=value.toLowerCase();if(q.length>=2){const found=await this.searchDirectoryMembers(q,30);if(term.toLowerCase()===q)draw(found);}else draw(members.filter(m=>!q||[m.fullName,m.familyName,m.school].filter(Boolean).join(' ').toLowerCase().includes(q)));};
    modeBtn.addEventListener('click',()=>{groupMode=!groupMode;selected.clear();modeBtn.textContent=groupMode?'Cancel group':'Create group';name.hidden=!groupMode;footer.hidden=!groupMode;hint.textContent=groupMode?'Select at least two members for your group.':'Choose a member to start a private chat.';render(search.value.trim());sync();});
    name.addEventListener('input',sync);search.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>render(search.value.trim()),180);});
    list.addEventListener('click',async event=>{const row=event.target.closest('[data-chat-uid]');if(!row)return;const member=this.membersById.get(row.dataset.chatUid)||members.find(m=>m.id===row.dataset.chatUid);if(!member)return;if(groupMode){selected.has(member.id)?selected.delete(member.id):selected.add(member.id);sync();}else{modal.close();await this.startPrivateChat(member);}});
    create.addEventListener('click',async()=>{if(selected.size<2||!name.value.trim())return;const chosen=[...selected].map(id=>this.membersById.get(id)||members.find(m=>m.id===id)).filter(Boolean);modal.close();await this.startGroupChat(chosen,name.value.trim());});
    render('');
  }

  async startGroupChat(chosen,groupName) {
    const user=window.App?.userData;if(!user?.id||chosen.length<2)return null;
    const participants=[...new Set([user.id,...chosen.map(m=>m.id)])].sort();
    const participantNames={[user.id]:user.fullName||'Member'},participantPhotos={[user.id]:user.profilePicture||''};
    chosen.forEach(m=>{participantNames[m.id]=m.fullName||'Member';participantPhotos[m.id]=m.profilePicture||'';});
    const ref=doc(collection(this.db,'conversations'));
    try{await setDoc(ref,{type:'group',name:groupName.slice(0,60),participants,participantNames,participantPhotos,createdBy:user.id,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
      const conv={id:ref.id,type:'group',name:groupName,participants,participantNames,participantPhotos};this.conversationCache.set(ref.id,conv);this.renderFromCache();await this.openConversation(ref.id);return ref.id;
    }catch(error){console.error('Error creating group chat:',error);window.App?.managers.toast?.error('Could not create group chat. Please try again.');return null;}
  }

  async startPrivateChat(member) {
    const userData = window.App?.userData;
    if (!userData?.id || !member?.id) return null;

    if (member.id === userData.id) {
      window.App?.managers.toast?.error('Choose another family member to chat with');
      return null;
    }

    const participants = [userData.id, member.id].sort();
    const conversationId = `private_${participants.join('_')}`;
    const conversationRef = doc(this.db, 'conversations', conversationId);

    try {
      let exists = false;
      try {
        exists = (await getDoc(conversationRef)).exists();
      } catch (error) {
        // Rules deny reads of missing docs, so a denial means "not created yet".
        exists = false;
      }

      if (!exists) {
        await setDoc(conversationRef, {
          type: 'private',
          participants,
          participantNames: {
            [userData.id]: userData.fullName || 'Member',
            [member.id]: member.fullName || 'Member'
          },
          participantPhotos: {
            [userData.id]: userData.profilePicture || '',
            [member.id]: member.profilePicture || ''
          },
          createdBy: userData.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }

      if (document.getElementById('conversations-list')) {
        await this.loadConversations();
        // Make sure the new chat is visible under the ITETERO Family list.
        this.activeTab = 'all';
        document.querySelectorAll('.chat-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'all'));
        this.renderFromCache();
      }
      await this.openConversation(conversationId);
      return conversationId;
    } catch (error) {
      console.error('Error starting private chat:', error);
      window.App?.managers.toast?.error('Could not start this conversation');
      return null;
    }
  }

  getInitials(name) {
    return String(name || '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join('') || '?';
  }

  async sendMediaMessage({ messageType, content = '', mediaUrl = '', fileName = '', fileSize = 0, duration = '' }) {
    if (!this.currentConversation || !mediaUrl) return;
    const userData = window.App?.userData;
    if (!userData?.id) return;
    const replyTo = this.replyTarget;

    const messageData = {
      senderId: userData.id,
      senderName: userData.fullName,
      conversationId: this.currentConversation.id,
      messageType,
      content,
      mediaUrl,
      fileName,
      fileSize,
      duration,
      createdAt: serverTimestamp(),
      readBy: [userData.id],
      reactions: {},
      replyTo: replyTo ? {
        messageId: replyTo.id,
        senderId: replyTo.senderId,
        senderName: replyTo.senderName,
        content: replyTo.content,
        messageType: replyTo.messageType
      } : null
    };

    try {
      const messageRef = await addDoc(collection(this.db, 'conversations', this.currentConversation.id, 'messages'), messageData);
      sendIteteroPush({
        type: 'message',
        conversationId: this.currentConversation.id,
        messageId: messageRef.id,
        title: userData.fullName || 'New ITETERO message',
        body: messageType === 'image' ? 'Sent a photo' : (fileName ? 'Sent an attachment' : 'New message')
      }).catch(error => console.warn('Attachment push notification could not be sent:', error));
      await updateDoc(doc(this.db, 'conversations', this.currentConversation.id), {
        lastMessage: { ...messageData, createdAt: new Date() },
        updatedAt: serverTimestamp()
      });
      this.replyTarget = null;
      this.hideReplyPreview();
    } catch (error) {
      console.error('Error sending media message:', error);
      window.App?.managers.toast?.error('Failed to send attachment');
    }
  }

  openAttachModal() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,.pdf,.doc,.docx,.txt,.xls,.xlsx,.ppt,.pptx';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (file) await this.sendAttachment(file);
    });
    input.click();
  }

  async sendAttachment(file) {
    const toast = window.App?.managers.toast;
    try {
      if (String(file.type || '').startsWith('image/')) {
        toast?.info?.('Preparing photo...');
        const { fileToCompressedDataUrl } = await import('../utils/image.js?v=47');
        const url = await fileToCompressedDataUrl(file, {
          maxSize: 1000,
          quality: 0.7,
          maxLength: 140000
        });
        await this.sendMediaMessage({
          messageType: 'image',
          content: '',
          mediaUrl: url,
          fileName: file.name,
          fileSize: url.length
        });
        toast?.success?.('Photo sent');
        return;
      }

      if (file.size > 700000) {
        toast?.error?.('This file is too large. Please choose a file under 700 KB.');
        return;
      }

      toast?.info?.('Preparing file...');
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });

      if (!dataUrl) {
        toast?.error?.('Could not read that file');
        return;
      }

      await this.sendMediaMessage({
        messageType: 'document',
        content: file.name,
        mediaUrl: dataUrl,
        fileName: file.name,
        fileSize: file.size
      });
      toast?.success?.('File sent');
    } catch (error) {
      console.error('Attachment error:', error);
      toast?.error?.('Could not send that file');
    }
  }

  async startVoiceRecording() {
    const toast = window.App?.managers.toast;

    if (this.mediaRecorder) {
      this.mediaRecorder.stop();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      toast?.info?.('Voice recording is not supported on this device');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const recorder = new MediaRecorder(stream);

      this.mediaRecorder = recorder;
      this.voiceStartedAt = Date.now();

      recorder.ondataavailable = event => {
        if (event.data && event.data.size) chunks.push(event.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        const seconds = Math.max(1, Math.round((Date.now() - this.voiceStartedAt) / 1000));
        this.mediaRecorder = null;
        this.toggleVoiceButton(false);

        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (!blob.size) return;
        await this.sendVoiceBlob(blob, seconds);
      };

      recorder.start();
      this.toggleVoiceButton(true);
      toast?.info?.('Recording... tap the microphone again to send');
    } catch (error) {
      console.warn('Could not start recording:', error);
      toast?.error?.('Microphone permission is required for voice messages');
    }
  }

  toggleVoiceButton(recording) {
    const button = document.getElementById('voice-btn');
    if (!button) return;
    button.classList.toggle('recording', recording);
    button.setAttribute('aria-label', recording ? 'Stop and send voice message' : 'Voice message');
  }

  async sendVoiceBlob(blob, seconds) {
    const toast = window.App?.managers.toast;
    if (blob.size > 700000) {
      toast?.error?.('Voice message is too long. Keep it under about 30 seconds.');
      return;
    }

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });

    if (!dataUrl) return;

    await this.sendMediaMessage({
      messageType: 'voice',
      content: '',
      mediaUrl: dataUrl,
      duration: `${seconds}s`,
      fileSize: blob.size
    });
    toast?.success?.('Voice message sent');
  }

  playVoiceMessage(button) {
    const url = button.dataset.audioUrl;
    if (!url) return;

    if (this.voiceAudio) {
      this.voiceAudio.pause();
      this.voiceAudio = null;
    }

    const audio = new Audio(url);
    this.voiceAudio = audio;
    button.classList.add('playing');
    audio.addEventListener('ended', () => button.classList.remove('playing'));
    audio.play().catch(() => {
      button.classList.remove('playing');
      window.App?.managers.toast?.error('Could not play this voice message');
    });
  }

  async openChatInfo() {
    const conversationId = this.currentConversation?.id;
    if (!conversationId) return;
    try {
      const snap = await getDoc(doc(this.db, 'conversations', conversationId));
      if (!snap.exists()) return;
      const data = snap.data();
      const userData = window.App?.userData;
      const labels = { whole_family: 'Whole family chat', subfamily: this.formatSubfamily(data.subfamilyId) + ' subfamily chat', committee: 'Committee members only', private: 'Private conversation', group: 'Group conversation' };
      let title = data.name || labels[data.type] || 'Conversation';
      if (data.type === 'whole_family') title = 'ITETERO Family';
      if (data.type === 'subfamily') title = this.formatSubfamily(data.subfamilyId);
      if (data.type === 'committee') title = 'Committee';
      let people = [];
      if (['private', 'group'].includes(data.type)) {
        people = (data.participants || []).map(id => { const m = this.membersById.get(id) || {}; return { id, name: data.participantNames?.[id] || m.fullName || 'Member', photo: data.participantPhotos?.[id] || m.profilePicture || '', role: m.familyRole || '' }; });
      } else {
        const snapPeople = await getDocs(query(collection(this.db, 'member_directory'), where('directoryVisible', '==', true), where('profileVisibility', '==', 'public'), limit(300)));
        people = snapPeople.docs.map(item => ({ id: item.id, ...item.data() })).filter(m => data.type === 'whole_family' || (data.type === 'subfamily' && (m.subfamily || m.subfamilyId) === data.subfamilyId) || (data.type === 'committee' && m.committeeMember === true)).map(m => ({ id: m.id, name: m.fullName || m.familyName || 'Member', photo: m.profilePicture || '', role: m.familyRole || m.roleInFamily || '' }));
      }
      people.sort((a,b) => a.name.localeCompare(b.name));
      const rows = people.map(person => {
        const online = isMemberOnline(this.presence, person.id);
        const avatar = person.photo ? '<img src="' + this.escapeHtml(person.photo) + '" alt="">' : this.escapeHtml(this.getInitials(person.name));
        return '<li class="chat-info-person"><span class="chat-info-avatar">' + avatar + '</span><span class="chat-info-person-name">' + this.escapeHtml(person.name) + (person.id === userData?.id ? ' (you)' : '') + '<small style="display:flex;align-items:center;gap:5px;color:var(--text-secondary);font-size:11px;margin-top:3px;"><i style="width:7px;height:7px;border-radius:50%;background:' + (online ? '#22c55e' : '#9ca3af') + ';display:inline-block;"></i>' + (online ? 'Online' : 'Offline') + (person.role ? ' · ' + this.escapeHtml(person.role) : '') + '</small></span></li>';
      }).join('');
      window.App?.managers.modal?.open('<div class="chat-info"><div class="chat-info-head"><h3>' + this.escapeHtml(title) + '</h3><p>' + this.escapeHtml(labels[data.type] || 'Conversation') + '</p></div><p class="form-hint">' + people.length + ' ' + (people.length === 1 ? 'member' : 'members') + '</p>' + (rows ? '<ul class="chat-info-people">' + rows + '</ul>' : '<p class="form-hint">No members found.</p>') + '<p class="form-hint">Online status updates while members use ITETERO.</p></div>', { title: 'Conversation info' });
    } catch (error) { console.warn('Could not open chat info:', error); window.App?.managers.toast?.error('Could not load chat members'); }
  }
  showMessageContextMenu(messageEl, x, y) {
    if (!messageEl) return;
    document.querySelectorAll('.message.actions-open').forEach(item => item.classList.remove('actions-open'));
    messageEl.classList.add('actions-open');
  }

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' };
    return names[subfamily] || subfamily;
  }

  getSubfamilyIcon(subfamily) {
    const icons = { intwari: '⚔️', ingenzi: '💎', isange: '🕊️' };
    return icons[subfamily] || '👥';
  }

  formatMessageTime(timestamp) {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const today = now.toDateString() === date.toDateString();

    if (today) {
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  }

  truncate(text, length) {
    if (!text) return '';
    return text.length > length ? text.substring(0, length) + '...' : text;
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  reconnect() {
    const userData = window.App?.userData;
    if (!userData?.id) return;
    if (document.getElementById('conversations-list')) {
      this.loadConversations();
      this.startConversationListSync(userData);
      if (this.currentConversation?.id) {
        this.startMessagesListener(this.currentConversation.id);
      }
    }
  }

  cleanup() {
    if (this.mediaRecorder) {
      try { this.mediaRecorder.stop(); } catch { /* already stopped */ }
      this.mediaRecorder = null;
    }
    this.presenceUnsub?.();
    this.presenceUnsub = null;
    this.stopTypingPresence();
    if (this.typingListener) { this.typingListener(); this.typingListener = null; }
    if (this.typingExpiryInterval) { clearInterval(this.typingExpiryInterval); this.typingExpiryInterval = null; }
    this.stopConversationListSync();
    this.unsubscribes.forEach(unsub => unsub());
    this.unsubscribes = [];
    if (this.messagesListener) {
      this.messagesListener();
      this.messagesListener = null;
    }
    this.currentConversation = null;
  }
}