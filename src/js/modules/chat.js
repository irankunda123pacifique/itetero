/* ==========================================================================
   Chat Manager - Premium Chat Interface
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  increment,
  Timestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { ref, uploadBytes, getDownloadURL, deleteObject } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';
import { fileToCompressedDataUrl } from '../utils/image.js?v=46';
import { openImageLightbox } from '../utils/lightbox.js?v=46';

export class ChatManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.currentConversation = null;
    this.messagesListener = null;
    this.conversationsListener = null;
    this.unsubscribes = [];
    this.messageCache = new Map();
    this.replyTarget = null;
    this.unreadCounts = new Map();
    this.trackingUserId = null;
    this.trackingUnsubs = [];
    this.conversationTrackers = new Map();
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
    this.typingListener = null;
    this.typingTimer = null;
    this.typingStopTimer = null;
    this.presenceHeartbeat = null;
    this.typingState = new Map();
  }

  // Mirrors firestore.rules isCommitteeMember(): admins always have access.
  hasCommitteeAccess(userData) {
    if (!userData) return false;
    return userData.committeeMember === true ||
      ['super_admin', 'itetero_admin'].includes(userData.role);
  }

  async init() {
    const userData = window.App?.userData;
    // Make sure the shared chats exist before listening to their messages;
    // rules resolve conversation access through the parent document.
    await this.ensureDefaultConversations(userData);
    this.startUnreadTracking(userData);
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
                <h3 id="chat-title">Conversation</h3>
                <p class="chat-subtitle" id="chat-subtitle"></p>
                <p class="chat-presence" id="chat-presence" aria-live="polite"></p>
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

  async onPageLoad() {
    this.setupEventListeners();
    // Avatars and the conversation list are independent reads, so run them
    // together instead of stacking round trips.
    this.loadMembersForSearch();
    await this.ensureDefaultConversations();
    await this.loadConversations();
    this.startConversationListSync(window.App?.userData);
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

    for (const target of targets) {
      const conversationRef = doc(this.db, 'conversations', target.id);
      try {
        const snapshot = await getDoc(conversationRef);
        if (snapshot.exists()) continue;
      } catch (error) {
        // Rules inspect resource.data, so reading a missing doc is denied
        // rather than returning exists=false. Fall through and create it;
        // setDoc on an existing doc is rejected by the update rules.
        if (error.code !== 'permission-denied') {
          console.warn(`Could not read conversation ${target.id}:`, error);
          continue;
        }
      }

      try {
        await setDoc(conversationRef, target.data);
      } catch (error) {
        console.warn(`Could not prepare conversation ${target.id}:`, error);
      }
    }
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

    // Auto-resize textarea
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

    // Keep every conversation in one globally sorted list. This lets the
    // most recently active private, family, subfamily or committee chat move
    // above older conversations instead of being trapped in a separate group.
    container.innerHTML = visible
      .map(conv => this.renderConversationItem(conv, userData))
      .join('');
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
        where('type', '==', 'private')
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
    if (lastMessage.content) {
      const senderName = lastMessage.senderId === userData.id ? 'You' : (lastMessage.senderName || 'Someone');
      messagePreview = `${senderName}: ${this.getMessagePreview(lastMessage)}`;
    }

    return `
      <article class="conversation-item ${isActive ? 'active' : ''}" data-conversation-id="${conv.id}" data-type="${conv.type}" style="${isActive ? 'background: var(--accent-gold-bg); border-left: 3px solid var(--accent-gold);' : ''}">
        <div class="conv-avatar" style="background: ${avatarBg}; color: ${avatarColor};">${avatarUrl
          ? `<img src="${this.escapeHtml(avatarUrl)}" alt="" class="conv-avatar-img" loading="lazy">`
          : this.escapeHtml(avatar)}</div>
        <div class="conv-content">
          <div class="conv-header">
            <h4>${this.escapeHtml(title)}</h4>
            <time>${time}</time>
          </div>
          <div class="conv-preview">
            <p>${this.escapeHtml(messagePreview || 'No messages yet')}</p>
          </div>
        </div>
        ${unreadCount > 0 ? `<span class="unread-badge">${unreadCount > 99 ? '99+' : unreadCount}</span>` : ''}
      </article>
    `;
  }

  calculateUnreadCount(conv, userId) {
    return this.unreadCounts.get(conv.id) || 0;
  }

  startUnreadTracking(userData) {
    if (!userData?.id) return;
    if (this.trackingUserId === userData.id && this.conversationTrackers.size) return;

    this.stopUnreadTracking();
    this.trackingUserId = userData.id;

    const conversationIds = ['whole_family'];
    if (userData.subfamily && userData.subfamily !== 'none') conversationIds.push(`subfamily_${userData.subfamily}`);
    if (this.hasCommitteeAccess(userData)) conversationIds.push('committee');
    conversationIds.forEach(id => this.trackConversationUnread(id));

    // Private conversations can appear at any time (someone starts a chat),
    // so keep one lightweight listener for them.
    try {
      const privateUnsub = onSnapshot(
        query(
          collection(this.db, 'conversations'),
          where('participants', 'array-contains', userData.id),
          where('type', '==', 'private')
        ),
        snapshot => {
          snapshot.docs.forEach(item => this.trackConversationUnread(item.id));
        },
        error => console.warn('Private conversation tracking error:', error)
      );
      this.trackingUnsubs.push(privateUnsub);
    } catch (error) {
      console.warn('Could not start private conversation tracking:', error);
    }
  }

  trackConversationUnread(conversationId) {
    if (this.conversationTrackers.has(conversationId)) return;
    const userId = this.trackingUserId;
    if (!userId) return;

    const messagesRef = collection(this.db, 'conversations', conversationId, 'messages');
    const readsRef = doc(this.db, 'conversations', conversationId, 'reads', userId);
    let messagesUnsub = null;

    const stopMessages = () => {
      if (messagesUnsub) {
        messagesUnsub();
        messagesUnsub = null;
      }
    };

    const startMessages = (lastReadAt) => {
      stopMessages();
      const constraints = lastReadAt
        ? [where('createdAt', '>', lastReadAt), orderBy('createdAt', 'desc'), limit(99)]
        : [orderBy('createdAt', 'desc'), limit(99)];

      messagesUnsub = onSnapshot(
        query(messagesRef, ...constraints),
        snapshot => {
          const unread = snapshot.docs.filter(item => item.data().senderId !== userId).length;
          this.setUnreadCount(conversationId, unread);
          if (unread > 0 && this.isViewingConversation(conversationId)) {
            this.markConversationRead(conversationId);
          }
        },
        error => console.warn(`Unread counter error for ${conversationId}:`, error)
      );
    };

    const readsUnsub = onSnapshot(
      readsRef,
      snapshot => {
        if (!snapshot.exists()) {
          // First visit: start from now so a member is not greeted by a
          // counter made of old history.
          this.lastReadMillis.set(conversationId, Date.now());
          startMessages(Timestamp.now());
          setDoc(readsRef, { userId, lastReadAt: serverTimestamp() }, { merge: true })
            .catch(error => console.warn('Could not initialize read state:', error));
          return;
        }

        const lastReadAt = snapshot.data().lastReadAt;
        const millis = lastReadAt?.toMillis?.() || 0;
        if (millis === this.lastReadMillis.get(conversationId)) return;
        this.lastReadMillis.set(conversationId, millis);
        startMessages(lastReadAt || null);
      },
      error => console.warn(`Read state error for ${conversationId}:`, error)
    );

    this.conversationTrackers.set(conversationId, { readsUnsub, stopMessages });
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
    if (writeAt - (this.lastReadWrite.get(conversationId) || 0) < 1500) {
      this.setUnreadCount(conversationId, 0);
      return;
    }
    this.lastReadWrite.set(conversationId, writeAt);
    this.setUnreadCount(conversationId, 0);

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
    const item = document.querySelector(`.conversation-item[data-conversation-id="${conversationId}"]`);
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
    switch (message.messageType) {
      case 'image': return '📷 Photo';
      case 'video': return '🎥 Video';
      case 'voice': return '🎤 Voice message';
      case 'document': return '📄 Document';
      default: return this.truncate(message.content || '', 50);
    }
  }

  async openConversation(conversationId) {
    // Switch the active conversation and attach its live listener immediately.
    this.stopTypingTracking();
    // Do not wait for a separate getDocs() request before receiving new messages.
    this.currentConversation = { id: conversationId };
    this.stopMessagesListener();

    document.querySelectorAll('.conversation-item').forEach(item => {
      const active = item.dataset.conversationId === conversationId;
      item.classList.toggle('active', active);
      item.style.background = active ? 'var(--accent-gold-bg)' : '';
      item.style.borderLeft = active ? '3px solid var(--accent-gold)' : '';
    });

    document.querySelector('.chat-container')?.classList.add('chat-open');
    document.getElementById('chat-empty')?.classList.add('hidden');
    document.getElementById('chat-active')?.classList.remove('hidden');

    const container = document.getElementById('messages-list');
    if (container) {
      container.innerHTML = '<div class="messages-loading"><div class="skeleton skeleton-text" style="width:60%"></div><div class="skeleton skeleton-text" style="width:40%"></div><div class="skeleton skeleton-text" style="width:72%"></div></div>';
    }

    // Start Firestore realtime delivery first. Its first snapshot supplies the
    // initial history, so there is no getDocs()/listener gap and no duplicate
    // rendering when a message arrives while the conversation is opening.
    this.startMessagesListener(conversationId);
    this.loadConversationDetails(conversationId);
    this.startTypingTracking(conversationId);

    this.markConversationRead(conversationId);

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

  handleTypingInput(value) {
    if (!this.currentConversation?.id) return;
    const active = Boolean(String(value || '').trim());
    this.setTypingState(active);
    clearTimeout(this.typingStopTimer);
    if (active) {
      this.typingStopTimer = setTimeout(() => this.setTypingState(false), 2200);
    }
  }

  async setTypingState(isTyping) {
    const conversationId = this.currentConversation?.id;
    const user = window.App?.userData;
    if (!conversationId || !user?.id) return;
    try {
      await setDoc(doc(this.db, 'conversations', conversationId, 'typing', user.id), {
        userId: user.id,
        displayName: user.fullName || user.username || 'A member',
        profilePicture: user.profilePicture || '',
        isTyping: Boolean(isTyping),
        isOnline: true,
        expiresAt: Date.now() + 60000,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      console.warn('Could not update chat typing status:', error);
    }
  }

  startTypingTracking(conversationId) {
    const user = window.App?.userData;
    if (!user?.id) return;
    const statusRef = doc(this.db, 'conversations', conversationId, 'typing', user.id);
    const publishPresence = async () => {
      try {
        await setDoc(statusRef, {
          userId: user.id,
          displayName: user.fullName || user.username || 'A member',
          profilePicture: user.profilePicture || '',
          isTyping: false,
          isOnline: true,
          expiresAt: Date.now() + 60000,
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch (error) {
        console.warn('Could not update chat presence:', error);
      }
    };
    publishPresence();
    this.presenceHeartbeat = setInterval(publishPresence, 25000);
    this.typingListener = onSnapshot(
      collection(this.db, 'conversations', conversationId, 'typing'),
      snapshot => {
        const now = Date.now();
        this.typingState.clear();
        snapshot.forEach(item => {
          const data = item.data();
          if (item.id !== user.id && Number(data.expiresAt || 0) > now) {
            this.typingState.set(item.id, data);
          }
        });
        this.renderChatPresence();
        this.renderTypingAvatars();
      },
      error => console.warn('Chat presence listener error:', error)
    );
    this.renderChatPresence();
  }

  renderChatPresence() {
    const el = document.getElementById('chat-presence');
    if (!el || !this.currentConversation) return;
    const user = window.App?.userData;
    const active = [...this.typingState.values()];
    const conversation = this.conversationCache.get(this.currentConversation.id) || {};
    const isPrivate = conversation.type === 'private';
    let online = false;
    if (isPrivate) {
      const otherId = (conversation.participants || []).find(id => id !== user?.id);
      const other = otherId ? this.typingState.get(otherId) : null;
      online = Boolean(other?.isOnline && Number(other.expiresAt || 0) > Date.now());
    } else {
      online = active.some(item => item.isOnline && Number(item.expiresAt || 0) > Date.now());
    }
    el.innerHTML = `<span class="presence-dot ${online ? 'online' : 'offline'}" title="${online ? 'Online' : 'Offline'}" aria-label="${online ? 'Online' : 'Offline'}"></span>`;
    el.classList.toggle('is-online', online);
    el.classList.remove('is-typing');
  }

  renderTypingAvatars() {
    const list = document.getElementById('messages-list');
    if (!list) return;
    list.querySelector('.chat-typing-avatars')?.remove();
    const typing = [...this.typingState.entries()].filter(([, item]) => item.isTyping);
    if (!typing.length) return;
    const row = document.createElement('div');
    row.className = 'chat-typing-avatars';
    row.setAttribute('aria-label', 'Someone is typing');
    typing.forEach(([userId, item]) => {
      const member = this.membersById.get(userId);
      const photo = item.profilePicture || member?.profilePicture || '';
      const person = document.createElement('div');
      person.className = 'chat-typing-person';
      const avatar = document.createElement('div');
      avatar.className = 'chat-typing-avatar';
      if (photo) {
        const img = document.createElement('img');
        img.src = photo;
        img.alt = '';
        img.loading = 'lazy';
        avatar.appendChild(img);
      } else {
        avatar.textContent = (item.displayName || 'M').charAt(0).toUpperCase();
      }
      const dots = document.createElement('span');
      dots.className = 'typing-dots';
      dots.setAttribute('aria-hidden', 'true');
      dots.innerHTML = '<i></i><i></i><i></i>';
      person.append(avatar, dots);
      row.appendChild(person);
    });
    list.appendChild(row);
    list.scrollTop = list.scrollHeight;
  }

  stopTypingTracking() {
    clearInterval(this.presenceHeartbeat);
    this.presenceHeartbeat = null;
    clearTimeout(this.typingStopTimer);
    this.typingStopTimer = null;
    if (this.typingListener) {
      this.typingListener();
      this.typingListener = null;
    }
    const conversationId = this.currentConversation?.id;
    const userId = window.App?.userData?.id;
    if (conversationId && userId) {
      setDoc(doc(this.db, 'conversations', conversationId, 'typing', userId), {
        userId,
        isTyping: false,
        isOnline: false,
        expiresAt: Date.now(),
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(() => {});
    }
    this.typingState.clear();
    const el = document.getElementById('chat-presence');
    if (el) el.textContent = '';
  }

  stopMessagesListener() {
    if (this.messagesListener) {
      this.messagesListener();
      this.messagesListener = null;
    }
  }

  async loadConversationDetails(conversationId) {
    try {
      const docSnap = await getDoc(doc(this.db, 'conversations', conversationId));
      if (!docSnap.exists()) return;

      const data = docSnap.data();
      this.conversationCache.set(conversationId, { id: conversationId, ...data });
      const titleEl = document.getElementById('chat-title');
      const subtitleEl = document.getElementById('chat-subtitle');
      const avatarEl = document.getElementById('chat-avatar');

      if (titleEl) {
        let title = data.name || data.type;
        if (data.type === 'subfamily') title = this.formatSubfamily(data.subfamilyId);
        if (data.type === 'whole_family') title = 'ITETERO Family';
        if (data.type === 'committee') title = 'Committee';
        if (data.type === 'private') {
          const otherId = (data.participants || []).find(id => id !== window.App?.userData?.id);
          title = data.participantNames?.[otherId] || data.name || 'Private Chat';
        }
        titleEl.textContent = title;
      }

      if (subtitleEl) {
        let subtitle = '';
        if (data.type === 'private') subtitle = 'Private conversation';
        else if (data.type === 'subfamily') subtitle = `${this.formatSubfamily(data.subfamilyId)} subfamily chat`;
        else if (data.type === 'committee') subtitle = 'Committee members only';
        else if (data.type === 'whole_family') subtitle = 'Whole family chat';
        subtitleEl.textContent = subtitle;
      }

      this.renderChatPresence();

      if (avatarEl) {
        const otherId = data.type === 'private'
          ? (data.participants || []).find(id => id !== window.App?.userData?.id)
          : null;
        const otherMember = otherId ? this.membersById.get(otherId) : null;
        const photo = data.type === 'private'
          ? (data.participantPhotos?.[otherId] || otherMember?.profilePicture || '')
          : '';

        if (photo) {
          avatarEl.innerHTML = `<img src="${this.escapeHtml(photo)}" alt="" class="chat-header-avatar-img">`;
        } else {
          avatarEl.textContent = '';
          if (data.type === 'subfamily') avatarEl.textContent = this.getSubfamilyIcon(data.subfamilyId);
          else if (data.type === 'whole_family') avatarEl.textContent = '👨‍👩‍👧‍👦';
          else if (data.type === 'committee') avatarEl.textContent = '👥';
          else if (data.type === 'private') {
            avatarEl.textContent = this.getInitials(data.participantNames?.[otherId] || 'Private');
          } else avatarEl.textContent = '💬';
        }
      }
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
    const canModify = isOwn && (!createdMillis || Date.now() - createdMillis < 120000);
    const senderPhoto = this.membersById.get(message.senderId)?.profilePicture || (isOwn ? userData?.profilePicture : '') || '';
    const reactions = message.reactions || {};
    const replyTo = message.replyTo;

    let content = '';
    switch (message.messageType) {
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
      const replyPreview = this.getMessagePreview(replyTo) || 'Original message';
      const repliedToCurrentUser = replyTo.senderId === userData?.id;
      replyHtml = `
        <div class="message-reply" data-reply-id="${this.escapeHtml(replyTo.messageId || '')}" title="Replying to ${this.escapeHtml(replyTo.senderName || 'someone')}">
          <span class="reply-label">${repliedToCurrentUser ? 'Replied to you' : 'Replying to'}</span>
          ${repliedToCurrentUser ? '' : `<span class="reply-author">${this.escapeHtml(replyTo.senderName || 'Someone')}</span>`}
          <span class="reply-content">${this.escapeHtml(this.truncate(replyPreview, 60))}</span>
        </div>
      `;
    }

    // Reactions
    let reactionsHtml = '';
    if (Object.keys(reactions).length > 0) {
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
      <article class="message ${isOwn ? 'own' : ''} ${message.edited ? 'edited' : ''}" data-message-id="${message.id}" data-sender-id="${message.senderId}" data-message-type="${message.messageType || 'text'}" data-created-at="${createdMillis}">
        <div class="message-avatar">${senderPhoto
          ? `<img src="${this.escapeHtml(senderPhoto)}" alt="${this.escapeHtml(message.senderName || 'Member')}" class="message-avatar-img" loading="lazy">`
          : this.escapeHtml(message.senderName?.charAt(0) || '?')}</div>
        <div class="message-content">
          <div class="message-header">
            ${!isOwn ? `<span class="message-sender">${message.senderName || 'Unknown'}</span>` : ''}
            <time class="message-time">${time}</time>
          </div>
          ${replyHtml}
          <div class="message-body">
            ${content}
          </div>
          ${reactionsHtml}
          <div class="message-actions">
            <button class="action-btn" data-message-action="reply" aria-label="Reply">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path></svg>
            </button>
            <button class="action-btn" data-message-action="react" aria-label="React">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
            </button>
            ${canModify ? `
              <button class="action-btn" data-message-action="edit" aria-label="Edit">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              </button>
              <button class="action-btn" data-message-action="delete" aria-label="Delete">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              </button>
            ` : ''}
          </div>
        </div>
        ${statusHtml}
      </article>
    `;
  }

  startMessagesListener(conversationId) {
    this.stopMessagesListener();
    let receivedInitialSnapshot = false;

    this.messagesListener = onSnapshot(
      query(
        collection(this.db, 'conversations', conversationId, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(30)
      ),
      (snapshot) => {
        // Ignore late callbacks from a conversation the user has already left.
        if (this.currentConversation?.id !== conversationId) return;

        const container = document.getElementById('messages-list');
        if (!container) return;
        const wasNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 120;

        // Use each snapshot as the authoritative visible window. This keeps
        // messages in chronological order and avoids duplicate/out-of-order
        // inserts when several writes arrive close together.
        const messages = snapshot.docs
          .map(item => ({ id: item.id, ...item.data() }))
          .reverse();

        if (messages.length) {
          container.innerHTML = messages.map(message => this.renderMessage(message)).join('');
          this.refreshMessageAvatars();
        } else {
          container.innerHTML = `
            <div class="messages-empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              <p data-i18n="no_messages">No messages yet. Start the conversation!</p>
            </div>
          `;
        }

        if (!receivedInitialSnapshot || wasNearBottom) {
          container.scrollTop = container.scrollHeight;
        }
        receivedInitialSnapshot = true;

        const userId = window.App?.userData?.id;
        const hasIncoming = messages.some(message => message.senderId !== userId);
        if (hasIncoming && this.isViewingConversation(conversationId)) {
          this.markConversationRead(conversationId);
        }
      },
      (error) => {
        console.error('Messages listener error:', error);
        if (this.currentConversation?.id === conversationId) {
          const container = document.getElementById('messages-list');
          if (container && !container.querySelector('.message')) {
            container.innerHTML = '<p class="empty-state error">Could not load messages. Check your connection and try again.</p>';
          }
        }
      }
    );
  }

  appendMessage(message) {
    const container = document.getElementById('messages-list');
    if (!container) return;

    // The listener's first snapshot replays documents that loadMessages()
    // already rendered; skip them so each message appears once.
    if (container.querySelector(`.message[data-message-id="${CSS.escape(message.id)}"]`)) return;

    const emptyState = container.querySelector('.messages-empty');
    if (emptyState) emptyState.remove();

    const messageHtml = this.renderMessage(message);
    container.insertAdjacentHTML('beforeend', messageHtml);

    // Auto-scroll if near bottom
    const shouldScroll = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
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
    const messageEl = document.querySelector(`.message[data-message-id="${messageId}"]`);
    if (!messageEl) return;

    // Update specific parts
    if (data.content !== undefined) {
      const textEl = messageEl.querySelector('.message-text');
      if (textEl) textEl.textContent = data.content;
      messageEl.classList.add('edited');
    }

    if (data.reactions) {
      const reactionsEl = messageEl.querySelector('.message-reactions');
      if (reactionsEl) {
        const userData = window.App?.userData;
        reactionsEl.innerHTML = Object.entries(data.reactions).map(([emoji, users]) => `
          <button class="reaction-btn ${users.includes(userData?.id) ? 'reacted' : ''}" data-reaction="${emoji}" data-message-id="${messageId}">
            ${emoji} <span>${users.length}</span>
          </button>
        `).join('') + '<button class="reaction-btn add-reaction" data-message-id="${messageId}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg></button>';
      }
    }
  }

  removeMessage(messageId) {
    const messageEl = document.querySelector(`.message[data-message-id="${messageId}"]`);
    if (messageEl) {
      messageEl.innerHTML = '<p class="message-deleted" data-i18n="message_deleted">This message was deleted</p>';
      messageEl.classList.add('deleted');
    }
  }

  async sendMessage() {
    const input = document.getElementById('message-input');
    if (!input || !this.currentConversation) return;

    const content = input.value.trim();
    if (!content) return;

    const userData = window.App?.userData;
    if (!userData) return;

    if (!navigator.onLine) {
      window.App?.managers?.toast?.error('You are offline. This message was not sent.');
      return;
    }

    const replyTo = this.replyTarget;

    try {
      const messageData = {
        senderId: userData.id,
        senderName: userData.fullName,
        conversationId: this.currentConversation.id,
        messageType: 'text',
        content: content,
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

      await addDoc(collection(this.db, 'conversations', this.currentConversation.id, 'messages'), messageData);

      // Update conversation lastMessage
      await updateDoc(doc(this.db, 'conversations', this.currentConversation.id), {
        lastMessage: {
          ...messageData,
          createdAt: new Date() // Temporary for UI
        },
        updatedAt: serverTimestamp()
      });

      this.replyTarget = null;
      this.hideReplyPreview();
      clearTimeout(this.typingStopTimer);
      this.setTypingState(false);
      input.value = '';
      input.style.height = 'auto';
      this.updateSendButtonState();
    } catch (error) {
      console.error('Error sending message:', error);
      window.App?.managers.toast?.error('Failed to send message');
    }
  }

  async loadMoreMessages() {
    const container = document.getElementById('messages-list');
    const firstMessage = container?.querySelector('.message');
    if (!firstMessage || !this.currentConversation) return;

    const firstMessageId = firstMessage.dataset.messageId;
    await this.loadMessages(this.currentConversation.id, firstMessageId);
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

    if ((action === 'edit' || action === 'delete') && !this.canModifyWithinWindow(messageId)) {
      window.App?.managers.toast?.error('Messages can only be edited or deleted within 2 minutes');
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
          if (await window.App?.managers.modal?.confirm('Delete this message?')) {
            await deleteDoc(doc(this.db, 'conversations', this.currentConversation.id, 'messages', messageId));
            window.App?.managers.toast?.success('Message deleted');
          }
          break;
      }
    } catch (error) {
      console.error('Message action error:', error);
    }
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
      senderName: messageEl.querySelector('.message-sender')?.textContent || 'Someone',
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

  async searchPeople(term) {
    const container = document.getElementById('chat-people-results');
    if (!container) return;

    const needle = String(term || '').trim().toLowerCase();
    if (needle.length < 2) {
      container.hidden = true;
      container.innerHTML = '';
      return;
    }

    const userData = window.App?.userData;
    if (!userData?.id) return;

    const members = await this.loadMembersForSearch();
    if (String(this.searchTerm || '').trim().toLowerCase() !== needle) return;

    const matches = members
      .filter(member => member.id !== userData.id &&
        [member.fullName, member.familyName, member.subfamily, member.school]
          .filter(Boolean).join(' ').toLowerCase().includes(needle))
      .slice(0, 6);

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
          limit(200)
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
      const photo = this.membersById.get(messageEl.dataset.senderId)?.profilePicture || (messageEl.dataset.senderId === window.App?.userData?.id ? window.App?.userData?.profilePicture : '');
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
    const userData = window.App?.userData;
    const modal = window.App?.managers.modal;
    if (!userData?.id || !modal) return;

    let members = [];
    try {
      members = (await this.loadMembersForSearch())
        .filter(member => member.id !== userData.id && member.fullName)
        .sort((a, b) => a.fullName.localeCompare(b.fullName));
    } catch (error) {
      console.error('Error loading members for chat:', error);
      window.App?.managers.toast?.error('Could not load family members');
      return;
    }

    modal.open(`
      <div class="new-chat-picker">
        <input type="search" class="search-input new-chat-search" id="new-chat-search" placeholder="Search members..." aria-label="Search members">
        <div class="new-chat-list" id="new-chat-list"></div>
      </div>
    `, { title: 'New Message' });

    const modalEl = modal.currentModal;
    const list = modalEl?.querySelector('#new-chat-list');
    const search = modalEl?.querySelector('#new-chat-search');
    if (!list) return;

    const render = (term = '') => {
      const needle = term.toLowerCase();
      const visible = members.filter(member => {
        if (!needle) return true;
        const haystack = [member.fullName, member.familyName, member.school].filter(Boolean).join(' ').toLowerCase();
        return haystack.includes(needle);
      });

      if (!visible.length) {
        list.innerHTML = `<div class="new-chat-empty">${members.length ? 'No members match your search' : 'No family members found yet'}</div>`;
        return;
      }

      list.innerHTML = visible.map(member => `
        <button type="button" class="new-chat-item" data-chat-uid="${member.id}">
          <span class="new-chat-avatar">${this.getInitials(member.fullName)}</span>
          <span class="new-chat-info">
            <span class="new-chat-name">${this.escapeHtml(member.fullName)}</span>
            <span class="new-chat-meta">${this.escapeHtml([this.formatSubfamily(member.subfamily), member.school].filter(Boolean).join(' • '))}</span>
          </span>
        </button>
      `).join('');
    };

    render();
    search?.addEventListener('input', () => render(search.value.trim()));
    list.addEventListener('click', async (event) => {
      const item = event.target.closest('[data-chat-uid]');
      if (!item) return;
      const member = members.find(entry => entry.id === item.dataset.chatUid);
      if (!member) return;
      modal.close();
      await this.startPrivateChat(member);
    });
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
      await addDoc(collection(this.db, 'conversations', this.currentConversation.id, 'messages'), messageData);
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
      const typeLabels = {
        whole_family: 'Whole family chat',
        subfamily: `${this.formatSubfamily(data.subfamilyId)} subfamily chat`,
        committee: 'Committee members only',
        private: 'Private conversation'
      };

      let title = data.name || typeLabels[data.type] || 'Conversation';
      if (data.type === 'whole_family') title = 'ITETERO Family';
      if (data.type === 'subfamily') title = this.formatSubfamily(data.subfamilyId);
      if (data.type === 'committee') title = 'Committee';

      const participantsHtml = data.type === 'private'
        ? (data.participants || []).map(id => {
            const member = this.membersById.get(id);
            const name = data.participantNames?.[id] || member?.fullName || 'Member';
            const photo = data.participantPhotos?.[id] || member?.profilePicture || '';
            return `
              <li class="chat-info-person">
                <span class="chat-info-avatar">${photo
                  ? `<img src="${this.escapeHtml(photo)}" alt="">`
                  : this.escapeHtml(this.getInitials(name))}</span>
                <span>${this.escapeHtml(name)}${id === userData?.id ? ' (you)' : ''}</span>
              </li>
            `;
          }).join('')
        : '';

      window.App?.managers.modal?.open(`
        <div class="chat-info">
          <div class="chat-info-head">
            <h3>${this.escapeHtml(title)}</h3>
            <p>${this.escapeHtml(typeLabels[data.type] || 'Conversation')}</p>
          </div>
          ${participantsHtml ? `<ul class="chat-info-people">${participantsHtml}</ul>` : ''}
          <p class="form-hint">Messages can be edited or deleted by their author within 2 minutes of sending.</p>
        </div>
      `, { title: 'Conversation info' });
    } catch (error) {
      console.warn('Could not open chat info:', error);
    }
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

  cleanup() {
    if (this.mediaRecorder) {
      try { this.mediaRecorder.stop(); } catch { /* already stopped */ }
      this.mediaRecorder = null;
    }
    this.stopConversationListSync();
    this.stopTypingTracking();
    this.unsubscribes.forEach(unsub => unsub());
    this.unsubscribes = [];
    this.stopMessagesListener();
  }
}