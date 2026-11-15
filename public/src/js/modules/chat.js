/* ==========================================================================
   Chat Manager
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  increment
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { ref, uploadBytes, getDownloadURL, deleteObject } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';

export class ChatManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.currentConversation = null;
    this.messagesListener = null;
    this.conversationsListener = null;
    this.unsubscribes = [];
    this.messageCache = new Map();
  }

  async init() {
    // Initialize chat UI
    await this.loadConversations();
  }

  async getContent() {
    const userData = window.App?.userData;
    if (!userData) return '<div class="card"><div class="card-body"><p>Please sign in</p></div></div>';

    return `
      <div class="chat-container">
        <!-- Conversations Sidebar -->
        <aside class="chat-sidebar" id="chat-sidebar">
          <div class="sidebar-header">
            <h2 data-i18n="chats">Chats</h2>
            <button class="btn btn-icon" id="new-chat-btn" aria-label="New chat">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
            </button>
          </div>

          <div class="chat-search">
            <input type="search" id="chat-search" placeholder="Search conversations..." aria-label="Search conversations">
          </div>

          <div class="chat-tabs" role="tablist">
            <button class="chat-tab active" role="tab" data-tab="all" data-i18n="all">All</button>
            <button class="chat-tab" role="tab" data-tab="whole_family" data-i18n="whole_family_chat">Family</button>
            <button class="chat-tab" role="tab" data-tab="subfamily" data-i18n="${userData.subfamily}_chat">${this.formatSubfamily(userData.subfamily)}</button>
            ${userData.committeeMember ? '<button class="chat-tab" role="tab" data-tab="committee" data-i18n="committee_chat">Committee</button>' : ''}
            <button class="chat-tab" role="tab" data-tab="private" data-i18n="private_chat">Private</button>
          </div>

          <div class="conversations-list" id="conversations-list" role="tabpanel">
            <div class="loading-placeholder">Loading conversations...</div>
          </div>
        </aside>

        <!-- Chat Area -->
        <main class="chat-main" id="chat-main">
          <!-- Empty State -->
          <div class="chat-empty" id="chat-empty">
            <div class="empty-illustration">💬</div>
            <h3 data-i18n="select_conversation">Select a Conversation</h3>
            <p data-i18n="select_conversation_desc">Choose a chat from the list or start a new one</p>
            <button class="btn btn-primary" id="start-new-chat" data-i18n="new_message">New Message</button>
          </div>

          <!-- Active Conversation -->
          <div class="chat-active hidden" id="chat-active">
            <div class="chat-header" id="chat-header">
              <div class="chat-header-avatar">
                <div class="avatar-placeholder" id="chat-avatar">💬</div>
              </div>
              <div class="chat-header-info">
                <h3 id="chat-title">Conversation</h3>
                <p class="chat-subtitle" id="chat-subtitle"></p>
              </div>
              <div class="chat-header-actions">
                <button class="btn btn-icon" id="chat-info-btn" aria-label="Conversation info">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="16" x2="12" y2="12"></line>
                    <line x1="12" y1="8" x2="12.01" y2="8"></line>
                  </svg>
                </button>
                <button class="btn btn-icon" id="chat-call-btn" aria-label="Call">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                  </svg>
                </button>
              </div>
            </div>

            <div class="messages-container" id="messages-container">
              <div class="messages-list" id="messages-list">
                <!-- Messages rendered here -->
              </div>
              <div class="load-more-trigger" id="load-more-trigger">
                <button class="btn btn-link" id="load-more-btn" data-i18n="load_more">Load more messages</button>
              </div>
            </div>

            <div class="chat-input-area">
              <div class="input-tools">
                <button class="btn btn-icon" id="attach-btn" aria-label="Attach file">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.49"></path>
                  </svg>
                </button>
                <button class="btn btn-icon" id="voice-btn" aria-label="Voice message">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                    <line x1="12" y1="19" x2="12" y2="23"></line>
                  </svg>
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
              <button class="btn btn-primary" id="send-btn" aria-label="Send message">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="22" y1="2" x2="11" y2="13"></line>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
              </button>
            </div>
          </div>
        </main>
      </div>
    `;
  }

  async onPageLoad() {
    this.setupEventListeners();
    await this.loadConversations();
  }

  setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.chat-tab').forEach(tab => {
      tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
    });

    // Search
    const searchInput = document.getElementById('chat-search');
    if (searchInput) {
      let searchTimeout;
      searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => this.filterConversations(searchInput.value), 300);
      });
    }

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
      }
    });
  }

  async loadConversations() {
    const userData = window.App?.userData;
    if (!userData) return;

    const container = document.getElementById('conversations-list');
    if (!container) return;

    container.innerHTML = '<div class="loading-placeholder">Loading conversations...</div>';

    try {
      const conversations = await this.fetchUserConversations(userData);
      this.renderConversations(conversations, userData);
    } catch (error) {
      console.error('Error loading conversations:', error);
      container.innerHTML = '<p class="empty-state error">Failed to load conversations</p>';
    }
  }

  async fetchUserConversations(userData) {
    const conversations = [];

    // Whole family chat
    const wholeFamilyQ = query(
      collection(this.db, 'conversations'),
      where('type', '==', 'whole_family'),
      orderBy('updatedAt', 'desc'),
      limit(1)
    );
    const wholeFamilySnap = await getDocs(wholeFamilyQ);
    wholeFamilySnap.docs.forEach(doc => conversations.push({ id: doc.id, ...doc.data() }));

    // Subfamily chat
    const subfamilyQ = query(
      collection(this.db, 'conversations'),
      where('type', '==', 'subfamily'),
      where('subfamilyId', '==', userData.subfamily),
      orderBy('updatedAt', 'desc'),
      limit(1)
    );
    const subfamilySnap = await getDocs(subfamilyQ);
    subfamilySnap.docs.forEach(doc => conversations.push({ id: doc.id, ...doc.data() }));

    // Committee chat (if member)
    if (userData.committeeMember) {
      const committeeQ = query(
        collection(this.db, 'conversations'),
        where('type', '==', 'committee'),
        orderBy('updatedAt', 'desc'),
        limit(1)
      );
      const committeeSnap = await getDocs(committeeQ);
      committeeSnap.docs.forEach(doc => conversations.push({ id: doc.id, ...doc.data() }));
    }

    // Private conversations
    const privateQ = query(
      collection(this.db, 'conversations'),
      where('type', '==', 'private'),
      where('participants', 'array-contains', userData.id),
      orderBy('updatedAt', 'desc'),
      limit(20)
    );
    const privateSnap = await getDocs(privateQ);
    privateSnap.docs.forEach(doc => conversations.push({ id: doc.id, ...doc.data() }));

    // Sort by updatedAt
    return conversations.sort((a, b) => {
      const aTime = a.updatedAt?.toMillis?.() || a.updatedAt?.seconds * 1000 || 0;
      const bTime = b.updatedAt?.toMillis?.() || b.updatedAt?.seconds * 1000 || 0;
      return bTime - aTime;
    });
  }

  renderConversations(conversations, userData) {
    const container = document.getElementById('conversations-list');
    if (!container) return;

    if (conversations.length === 0) {
      container.innerHTML = '<p class="empty-state" data-i18n="no_chats">No chats yet</p>';
      return;
    }

    container.innerHTML = conversations.map(conv => this.renderConversationItem(conv, userData)).join('');
  }

  renderConversationItem(conv, userData) {
    const lastMessage = conv.lastMessage || {};
    const time = lastMessage.createdAt ? this.formatMessageTime(lastMessage.createdAt) : '';
    const unreadCount = this.calculateUnreadCount(conv, userData.id);
    const isActive = this.currentConversation?.id === conv.id;

    let title, avatar, subtitle;
    switch (conv.type) {
      case 'whole_family':
        title = 'ITETERO Family';
        avatar = '👨‍👩‍👧‍👦';
        subtitle = 'Whole family chat';
        break;
      case 'subfamily':
        title = this.formatSubfamily(conv.subfamilyId);
        avatar = this.getSubfamilyIcon(conv.subfamilyId);
        subtitle = `${conv.subfamilyId} subfamily chat`;
        break;
      case 'committee':
        title = 'Committee';
        avatar = '👥';
        subtitle = 'Committee members only';
        break;
      case 'private':
        // Get other participant name (would need to fetch)
        title = 'Private Chat';
        avatar = '👤';
        subtitle = 'Private conversation';
        break;
      default:
        title = conv.name || 'Chat';
        avatar = '💬';
        subtitle = '';
    }

    let messagePreview = '';
    if (lastMessage.content) {
      const senderName = lastMessage.senderId === userData.id ? 'You' : (lastMessage.senderName || 'Someone');
      messagePreview = `${senderName}: ${this.getMessagePreview(lastMessage)}`;
    }

    return `
      <article class="conversation-item ${isActive ? 'active' : ''}" data-conversation-id="${conv.id}" data-type="${conv.type}">
        <div class="conv-avatar">${avatar}</div>
        <div class="conv-content">
          <div class="conv-header">
            <h4>${title}</h4>
            <time>${time}</time>
          </div>
          <div class="conv-preview">
            <p>${messagePreview || 'No messages yet'}</p>
          </div>
        </div>
        ${unreadCount > 0 ? `<span class="unread-badge">${unreadCount > 99 ? '99+' : unreadCount}</span>` : ''}
      </article>
    `;
  }

  calculateUnreadCount(conv, userId) {
    // Simplified - would need proper read tracking
    return 0;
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
    this.currentConversation = { id: conversationId };

    // Update UI
    document.querySelectorAll('.conversation-item').forEach(item => {
      item.classList.toggle('active', item.dataset.conversationId === conversationId);
    });

    // Show chat area
    document.getElementById('chat-empty')?.classList.add('hidden');
    document.getElementById('chat-active')?.classList.remove('hidden');

    // Load conversation details
    await this.loadConversationDetails(conversationId);

    // Load messages
    await this.loadMessages(conversationId);

    // Start real-time listener
    this.startMessagesListener(conversationId);
  }

  async loadConversationDetails(conversationId) {
    try {
      const docSnap = await getDoc(doc(this.db, 'conversations', conversationId));
      if (!docSnap.exists()) return;

      const data = docSnap.data();
      const titleEl = document.getElementById('chat-title');
      const subtitleEl = document.getElementById('chat-subtitle');
      const avatarEl = document.getElementById('chat-avatar');

      if (titleEl) {
        let title = data.name || data.type;
        if (data.type === 'subfamily') title = this.formatSubfamily(data.subfamilyId);
        if (data.type === 'whole_family') title = 'ITETERO Family';
        if (data.type === 'committee') title = 'Committee';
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

      if (avatarEl) {
        if (data.type === 'subfamily') avatarEl.textContent = this.getSubfamilyIcon(data.subfamilyId);
        else if (data.type === 'whole_family') avatarEl.textContent = '👨‍👩‍👧‍👦';
        else if (data.type === 'committee') avatarEl.textContent = '👥';
        else avatarEl.textContent = '💬';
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

      if (lastMessageId) {
        const lastDoc = await getDoc(doc(this.db, 'conversations', conversationId, 'messages', lastMessageId));
        if (lastDoc.exists()) {
          q = query(
            collection(this.db, 'conversations', conversationId, 'messages'),
            orderBy('createdAt', 'desc'),
            limit(30),
            // cursor would go here
          );
        }
      }

      const snapshot = await getDocs(q);
      const messages = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).reverse();

      if (messages.length === 0) {
        container.innerHTML = '<div class="messages-empty"><p data-i18n="no_messages">No messages yet. Start the conversation!</p></div>';
        return;
      }

      container.innerHTML = messages.map(msg => this.renderMessage(msg)).join('');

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
              <svg viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
              <span class="voice-duration">${message.duration || ''}</span>
            </button>
          </div>
        `;
        break;
      case 'document':
        content = `
          <a href="${message.mediaUrl}" target="_blank" class="message-document" rel="noopener">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
            </svg>
            <span>${message.content || 'Document'}</span>
          </a>
        `;
        break;
      default:
        content = `<p class="message-text">${this.escapeHtml(message.content || '')}</p>`;
    }

    // Reply preview
    let replyHtml = '';
    if (replyTo) {
      replyHtml = `
        <div class="message-reply">
          <span class="reply-label">Replying to</span>
          <span class="reply-author">${replyTo.senderName || 'Someone'}</span>
          <span class="reply-content">${this.truncate(this.getMessagePreview(replyTo), 30)}</span>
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
          <button class="reaction-btn add-reaction" data-message-id="${message.id}" aria-label="Add reaction">+</button>
        </div>
      `;
    }

    return `
      <article class="message ${isOwn ? 'own' : ''}" data-message-id="${message.id}" data-sender-id="${message.senderId}">
        ${!isOwn ? `<div class="message-avatar">${message.senderName?.charAt(0) || '?'}</div>` : ''}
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
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="17 1 21 5 17 9"></polyline>
                <path d="M3 11V9a4 4 0 0 1 4-4h14"></path>
              </svg>
            </button>
            <button class="action-btn" data-message-action="react" aria-label="React">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
              </svg>
            </button>
            ${isOwn ? `
              <button class="action-btn" data-message-action="edit" aria-label="Edit">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                </svg>
              </button>
              <button class="action-btn" data-message-action="delete" aria-label="Delete">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
              </button>
            ` : ''}
          </div>
        </div>
        ${isOwn ? `<div class="message-status">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </div>` : ''}
      </article>
    `;
  }

  startMessagesListener(conversationId) {
    // Stop existing listener
    if (this.messagesListener) {
      this.messagesListener();
    }

    this.messagesListener = onSnapshot(
      query(
        collection(this.db, 'conversations', conversationId, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(50)
      ),
      (snapshot) => {
        snapshot.docChanges().forEach(change => {
          if (change.type === 'added') {
            const message = { id: change.doc.id, ...change.doc.data() };
            this.appendMessage(message);
          } else if (change.type === 'modified') {
            this.updateMessage(change.doc.id, change.doc.data());
          } else if (change.type === 'removed') {
            this.removeMessage(change.doc.id);
          }
        });
      },
      (error) => console.error('Messages listener error:', error)
    );

    this.unsubscribes.push(this.messagesListener);
  }

  appendMessage(message) {
    const container = document.getElementById('messages-list');
    if (!container) return;

    const emptyState = container.querySelector('.messages-empty');
    if (emptyState) emptyState.remove();

    const messageHtml = this.renderMessage(message);
    container.insertAdjacentHTML('beforeend', messageHtml);

    // Auto-scroll if near bottom
    const shouldScroll = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
    if (shouldScroll) {
      container.scrollTop = container.scrollHeight;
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
        reactionsEl.innerHTML = Object.entries(data.reactions).map(([emoji, users]) => `
          <button class="reaction-btn ${users.includes(window.App?.userData?.id) ? 'reacted' : ''}" data-reaction="${emoji}" data-message-id="${messageId}">
            ${emoji} <span>${users.length}</span>
          </button>
        `).join('') + '<button class="reaction-btn add-reaction" data-message-id="${messageId}">+</button>';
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

    try {
      const messageData = {
        senderId: userData.id,
        senderName: userData.fullName,
        conversationId: this.currentConversation.id,
        messageType: 'text',
        content: content,
        createdAt: serverTimestamp(),
        readBy: [userData.id],
        reactions: {}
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

      input.value = '';
      input.style.height = 'auto';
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

  async handleMessageAction(action, messageId, button) {
    const userData = window.App?.userData;
    if (!userData || !messageId) return;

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

    const messageData = {
      id: messageId,
      senderId: messageEl.dataset.senderId,
      senderName: messageEl.querySelector('.message-sender')?.textContent || 'Someone',
      content: messageEl.querySelector('.message-text')?.textContent || '',
      messageType: 'text'
    };

    // Store reply target
    this.replyTarget = messageData;

    // Show reply indicator
    const input = document.getElementById('message-input');
    if (input) {
      input.placeholder = `Replying to ${messageData.senderName}...`;
      input.focus();
    }
  }

  showReactionPicker(messageId, button) {
    // Simple emoji picker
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
    const newContent = prompt('Edit message:', currentContent);
    if (!newContent || newContent === currentContent) return;

    if (!this.currentConversation) return;

    try {
      await updateDoc(doc(this.db, 'conversations', this.currentConversation.id, 'messages', messageId), {
        content: newContent,
        edited: true,
        editedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error editing message:', error);
    }
  }

  switchTab(tab) {
    document.querySelectorAll('.chat-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    // Filter conversations based on tab
    this.filterConversationsByType(tab);
  }

  filterConversationsByType(type) {
    const items = document.querySelectorAll('.conversation-item');
    items.forEach(item => {
      const convType = item.dataset.type;
      let show = false;
      switch (type) {
        case 'all': show = true; break;
        case 'whole_family': show = convType === 'whole_family'; break;
        case 'subfamily': show = convType === 'subfamily'; break;
        case 'committee': show = convType === 'committee'; break;
        case 'private': show = convType === 'private'; break;
      }
      item.style.display = show ? 'flex' : 'none';
    });
  }

  filterConversations(searchTerm) {
    const items = document.querySelectorAll('.conversation-item');
    const term = searchTerm.toLowerCase();
    items.forEach(item => {
      const title = item.querySelector('h4')?.textContent?.toLowerCase() || '';
      const preview = item.querySelector('.conv-preview p')?.textContent?.toLowerCase() || '';
      item.style.display = (title.includes(term) || preview.includes(term)) ? 'flex' : 'none';
    });
  }

  openNewChatModal() {
    // Implementation would open a modal to select members for new private chat
    window.App?.managers.toast?.info('New chat feature coming soon');
  }

  openAttachModal() {
    // Implementation would open file picker
    window.App?.managers.toast?.info('Attach file feature coming soon');
  }

  startVoiceRecording() {
    // Implementation would start voice recording
    window.App?.managers.toast?.info('Voice message feature coming soon');
  }

  openChatInfo() {
    // Implementation would open conversation info modal
    window.App?.managers.toast?.info('Chat info feature coming soon');
  }

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE' };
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
    this.unsubscribes.forEach(unsub => unsub());
    this.unsubscribes = [];
    if (this.messagesListener) {
      this.messagesListener();
      this.messagesListener = null;
    }
  }
}