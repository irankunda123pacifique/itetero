/* ==========================================================================
   Events Manager - Premium Events Interface
   ========================================================================== */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  arrayUnion,
  arrayRemove
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { hasPermission } from '../utils/permissions.js?v=46';
import { sendIteteroPush } from '../utils/push-notifications.js?v=1';

export class EventsManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.events = [];
    this.unsubscribe = null;
  }

  async getContent() {
    const userData = window.App?.userData;
    const canManage = hasPermission(userData, 'canManageEvents');

    return `
      <div class="events-container">
        <div class="events-header">
          <div>
            <h2 data-i18n="events">Events</h2>
            <p class="events-subtitle" data-i18n="upcoming_events">Upcoming and past family activities</p>
          </div>
          ${canManage ? `
            <button class="btn btn-accent" id="create-event-btn" data-i18n="create_event">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="20" height="20"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span data-i18n="create_event">Create Event</span>
            </button>
          ` : ''}
        </div>

        <!-- Filters -->
        <div class="events-filters card card-elevated">
          <div class="filter-tabs" role="tablist">
            <button class="filter-tab active" role="tab" data-filter="upcoming" data-i18n="event_status_upcoming">Upcoming</button>
            <button class="filter-tab" role="tab" data-filter="ongoing" data-i18n="event_status_ongoing">Ongoing</button>
            <button class="filter-tab" role="tab" data-filter="completed" data-i18n="event_status_completed">Completed</button>
          </div>
          <div class="filter-group">
            <div class="select-wrapper">
              <select id="category-filter" aria-label="Category">
                <option value="all" data-i18n="all_categories">All Categories</option>
                <option value="meeting" data-i18n="meeting">Meeting</option>
                <option value="celebration" data-i18n="celebration">Celebration</option>
                <option value="workshop" data-i18n="workshop">Workshop</option>
                <option value="outing" data-i18n="outing">Outing</option>
                <option value="other" data-i18n="other">Other</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Events Grid -->
        <section class="events-section" aria-labelledby="events-list-title">
          <h3 id="events-list-title" class="sr-only" data-i18n="events">Events</h3>
          <div class="grid grid-auto-lg events-grid" id="events-grid">
            <div class="skeleton-card event-skeleton">
              <div class="skeleton" style="height: 160px; border-radius: var(--radius-lg) var(--radius-lg) 0 0;"></div>
              <div class="skeleton skeleton-title" style="margin-top: var(--space-4); width: 60%;"></div>
              <div class="skeleton skeleton-text" style="width: 80%;"></div>
              <div class="skeleton skeleton-text" style="width: 60%;"></div>
            </div>
            <div class="skeleton-card event-skeleton">
              <div class="skeleton" style="height: 160px; border-radius: var(--radius-lg) var(--radius-lg) 0 0;"></div>
              <div class="skeleton skeleton-title" style="margin-top: var(--space-4); width: 60%;"></div>
              <div class="skeleton skeleton-text" style="width: 80%;"></div>
              <div class="skeleton skeleton-text" style="width: 60%;"></div>
            </div>
            <div class="skeleton-card event-skeleton">
              <div class="skeleton" style="height: 160px; border-radius: var(--radius-lg) var(--radius-lg) 0 0;"></div>
              <div class="skeleton skeleton-title" style="margin-top: var(--space-4); width: 60%;"></div>
              <div class="skeleton skeleton-text" style="width: 80%;"></div>
              <div class="skeleton skeleton-text" style="width: 60%;"></div>
            </div>
          </div>
        </section>
      </div>

      <!-- Event Modal Template -->
      <template id="event-modal-template">
        <div class="modal-content event-modal">
          <div class="modal-header">
            <h3 id="event-modal-title" data-i18n="create_event">Create Event</h3>
            <button class="modal-close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
          </div>
          <form id="event-form" class="modal-body">
            <div class="form-group">
              <label for="event-title" data-i18n="event_title">Event Title *</label>
              <input type="text" id="event-title" name="title" required class="form-input">
            </div>
            <div class="form-group">
              <label for="event-description" data-i18n="event_description">Description</label>
              <textarea id="event-description" name="description" rows="4" class="form-input"></textarea>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="event-date" data-i18n="event_date_time">Date & Time *</label>
                <input type="datetime-local" id="event-date" name="date" required class="form-input">
              </div>
              <div class="form-group">
                <label for="event-end-date" data-i18n="end_date_time">End Date & Time</label>
                <input type="datetime-local" id="event-end-date" name="endDate" class="form-input">
              </div>
            </div>
            <div class="form-group">
              <label for="event-location" data-i18n="event_location">Location *</label>
              <input type="text" id="event-location" name="location" required placeholder="Venue, City, Country" class="form-input">
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="event-category" data-i18n="event_category">Category</label>
                <div class="select-wrapper">
                  <select id="event-category" name="category" class="form-input">
                    <option value="meeting" data-i18n="meeting">Meeting</option>
                    <option value="celebration" data-i18n="celebration">Celebration</option>
                    <option value="workshop" data-i18n="workshop">Workshop</option>
                    <option value="outing" data-i18n="outing">Outing</option>
                    <option value="other" data-i18n="other">Other</option>
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label for="event-subfamily" data-i18n="subfamily">Subfamily (optional)</label>
                <div class="select-wrapper">
                  <select id="event-subfamily" name="subfamily" class="form-input">
                    <option value="all" data-i18n="all_subfamilies">All Subfamilies</option>
                    <option value="intwari" data-i18n="intwari">INTWARI</option>
                    <option value="ingenzi" data-i18n="ingenzi">INGENZI</option>
                    <option value="isange" data-i18n="isange">ISANGE</option>
                  </select>
                </div>
              </div>
            </div>
            <div class="form-group">
              <label for="event-poster" data-i18n="event_poster">Event Poster</label>
              <div class="file-upload">
                <input type="file" id="event-poster" name="poster" accept="image/*" hidden>
                <button type="button" class="btn btn-outline" id="poster-upload-btn" data-i18n="choose_photo">Choose Image</button>
                <span class="file-name" data-i18n="no_file_chosen">No file chosen</span>
              </div>
            </div>
            <div class="form-group checkbox-group">
              <label class="checkbox-wrapper">
                <input type="checkbox" name="registrationRequired" id="registration-required">
                <span class="checkmark"></span>
                <span data-i18n="registration_required">Registration Required</span>
              </label>
            </div>
            <div class="form-group checkbox-group">
              <label class="checkbox-wrapper">
                <input type="checkbox" name="sendNotifications" id="send-notifications" checked>
                <span class="checkmark"></span>
                <span data-i18n="send_notifications">Send Notifications</span>
              </label>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-modal-close data-i18n="cancel">Cancel</button>
              <button type="submit" class="btn btn-accent" data-i18n="create_event">Create Event</button>
            </div>
          </form>
        </div>
      </template>

      <!-- Event Detail Modal Template -->
      <template id="event-detail-template">
        <div class="modal-content event-detail-modal">
          <div class="modal-header">
            <h3 id="event-detail-title"></h3>
            <button class="modal-close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
          </div>
          <div class="modal-body">
            <div class="event-detail-content" id="event-detail-content"></div>
            <div class="event-actions" id="event-actions"></div>
          </div>
        </div>
      </template>
    `;
  }

  async onPageLoad(params = {}) {
    this.setupEventListeners();
    this.loadEvents('upcoming');
    if (params.action === 'create' && hasPermission(window.App?.userData, 'canManageEvents')) {
      this.openEventModal();
    }
  }

  cleanup() {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  setupEventListeners() {
    // Filter tabs
    document.querySelectorAll('.filter-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.loadEvents(tab.dataset.filter);
      });
    });

    // Category filter
    document.getElementById('category-filter')?.addEventListener('change', () => {
      const activeTab = document.querySelector('.filter-tab.active');
      this.loadEvents(activeTab?.dataset.filter || 'upcoming');
    });

    // Create event
    document.getElementById('create-event-btn')?.addEventListener('click', () => this.openEventModal());

    // Event grid delegation
    document.getElementById('events-grid')?.addEventListener('click', (e) => {
      const eventCard = e.target.closest('.event-card');
      if (eventCard && !e.target.closest('.event-action')) {
        this.openEventDetail(eventCard.dataset.eventId);
      }

      const actionBtn = e.target.closest('.event-action');
      if (actionBtn) {
        e.stopPropagation();
        const eventId = actionBtn.closest('.event-card')?.dataset.eventId;
        const action = actionBtn.dataset.action;
        this.handleEventAction(action, eventId);
      }
    });
  }

  loadEvents(status) {
    const container = document.getElementById('events-grid');
    if (!container) return;

    this.unsubscribe?.();

    const q = query(
      collection(this.db, 'events'),
      where('status', '==', status),
      orderBy('date', status === 'upcoming' ? 'asc' : 'desc'),
      limit(50)
    );

    this.unsubscribe = onSnapshot(
      q,
      snapshot => {
        this.events = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
        this.renderEvents(status);
      },
      error => {
        console.error('Error loading events:', error);
        const grid = document.getElementById('events-grid');
        if (grid) grid.innerHTML = '<p class="empty-state error" style="grid-column: 1 / -1; padding: var(--space-6);">Failed to load events</p>';
      }
    );
  }

  renderEvents(status) {
    const container = document.getElementById('events-grid');
    if (!container) return;

    const categoryFilter = document.getElementById('category-filter')?.value;
    let events = this.events || [];

    // Client-side category filter
    if (categoryFilter !== 'all') {
      events = events.filter(e => e.category === categoryFilter);
    }

    if (events.length === 0) {
      const emptyMessages = {
        upcoming: 'no_events',
        ongoing: 'no_ongoing_events',
        completed: 'no_completed_events'
      };
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; padding: var(--space-16);">
          <div class="empty-state-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="32" height="32"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg></div>
          <h4 class="empty-state-title" data-i18n="${emptyMessages[status] || 'no_events'}">No ${status} events</h4>
          <p class="empty-state-description" data-i18n="events_appear_when">Events will appear here when scheduled</p>
          ${status === 'upcoming' && hasPermission(window.App?.userData, 'canManageEvents') ? '<button class="btn btn-accent empty-state-action" id="create-first-event" data-i18n="create_event">Create Event</button>' : ''}
        </div>
      `;
      document.getElementById('create-first-event')?.addEventListener('click', () => this.openEventModal());
      return;
    }

    container.innerHTML = events.map(event => this.renderEventCard(event)).join('');
  }

  renderEventCard(event) {
    const userData = window.App?.userData;
    const canManage = hasPermission(userData, 'canManageEvents');
    const isOrganizer = userData && event.organizerId === userData.id;
    const canEdit = canManage || isOrganizer;
    const isUpcoming = event.status === 'upcoming';
    const hasRegistered = userData && event.attendees?.includes(userData.id);

    const categoryColors = {
      meeting: 'var(--isange)',
      celebration: 'var(--accent-gold)',
      workshop: 'var(--ingenzi)',
      outing: 'var(--intwari)',
      other: 'var(--text-tertiary)'
    };

    return `
      <article class="event-card card card-elevated card-interactive ${this.escapeHtml(event.status)}" data-event-id="${this.escapeHtml(event.id)}">
        ${event.posterUrl ? `<img src="${this.escapeHtml(event.posterUrl)}" alt="${this.escapeHtml(event.title)}" class="event-poster" loading="lazy" decoding="async">` : `<div class="event-poster-placeholder" style="background: ${categoryColors[event.category] || 'var(--bg-tertiary)'};"></div>`}
        <div class="event-content">
          <div class="event-date-badge">
            <span class="event-day">${this.getDay(event.date)}</span>
            <span class="event-month">${this.getMonth(event.date)}</span>
          </div>
          <div class="event-info">
            <h4>${this.escapeHtml(event.title)}</h4>
            <p class="event-location">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
              ${this.escapeHtml(event.location)}
            </p>
            <div class="event-meta">
              <span class="badge" style="background: ${categoryColors[event.category] || 'var(--bg-tertiary)'}20; color: ${categoryColors[event.category] || 'var(--text-tertiary)'}; border-color: ${categoryColors[event.category] || 'var(--text-tertiary)'}40;">${this.escapeHtml(event.category || 'other')}</span>
              <span class="badge badge-status status-${this.escapeHtml(event.status)}">${this.escapeHtml(event.status)}</span>
              ${event.subfamily && event.subfamily !== 'all' ? `<span class="badge badge-subfamily ${this.escapeHtml(event.subfamily)}">${this.escapeHtml(this.formatSubfamily(event.subfamily))}</span>` : ''}
            </div>
            <p class="event-description">${this.escapeHtml(this.truncate(event.description || '', 120))}</p>
          </div>
          <div class="event-footer">
            ${isUpcoming ? `
              <button class="btn ${hasRegistered ? 'btn-secondary' : 'btn-accent'} event-action" data-action="${hasRegistered ? 'cancelAttendance' : 'confirmAttendance'}" ${!userData ? 'disabled' : ''}>
                ${hasRegistered ? 'Registered' : 'Register'}
              </button>
              <button class="btn btn-outline event-action" data-action="viewPhotos" data-i18n="view_event_photos">Photos</button>
            ` : `
              <button class="btn btn-outline event-action" data-action="viewPhotos" data-i18n="view_event_photos">View Photos</button>
            `}
            ${canEdit ? `
              <button class="btn btn-icon event-action" data-action="edit" aria-label="Edit event">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              </button>
              <button class="btn btn-icon event-action" data-action="delete" aria-label="Delete event">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              </button>
            ` : ''}
          </div>
        </div>
      </article>
    `;
  }

  openEventModal(event = null) {
    const template = document.getElementById('event-modal-template');
    if (!template) return;

    const content = template.content.cloneNode(true);
    const form = content.querySelector('#event-form');

    // The form lives in a <template>, so it only enters the document when the
    // modal opens. Bind its handlers here.
    form.addEventListener('submit', (e) => this.handleEventSubmit(e));

    const posterInput = content.querySelector('#event-poster');
    const posterBtn = content.querySelector('#poster-upload-btn');
    const posterName = content.querySelector('.file-name');
    if (posterBtn) posterBtn.addEventListener('click', () => posterInput?.click());
    if (posterInput) posterInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (posterName) posterName.textContent = file ? file.name : 'No file chosen';
    });

    if (event) {
      content.querySelector('#event-modal-title').textContent = 'Edit Event';
      form.querySelector('[name="title"]').value = event.title;
      form.querySelector('[name="description"]').value = event.description || '';
      form.querySelector('[name="date"]').value = this.formatDateForInput(event.date);
      form.querySelector('[name="endDate"]').value = event.endDate ? this.formatDateForInput(event.endDate) : '';
      form.querySelector('[name="location"]').value = event.location;
      form.querySelector('[name="category"]').value = event.category || 'meeting';
      form.querySelector('[name="subfamily"]').value = event.subfamily || 'all';
      form.querySelector('[name="registrationRequired"]').checked = event.registrationRequired || false;
      form.dataset.eventId = event.id;
    } else {
      // Set default date to tomorrow
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(10, 0, 0, 0);
      form.querySelector('[name="date"]').value = this.formatDateForInput(tomorrow);
    }

    window.App?.managers.modal?.open(content);
  }

  async handleEventSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const userData = window.App?.userData;
    if (!userData) return;

    const eventData = {
      title: formData.get('title'),
      description: formData.get('description'),
      date: formData.get('date'),
      endDate: formData.get('endDate') || null,
      location: formData.get('location'),
      category: formData.get('category'),
      subfamily: formData.get('subfamily'),
      posterUrl: '', // Would upload file
      registrationRequired: formData.get('registrationRequired') === 'on',
      organizerId: userData.id,
      organizerName: userData.fullName,
      status: 'upcoming',
      attendees: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    try {
      if (form.dataset.eventId) {
        await updateDoc(doc(this.db, 'events', form.dataset.eventId), {
          title: eventData.title,
          description: eventData.description,
          date: eventData.date,
          endDate: eventData.endDate,
          location: eventData.location,
          category: eventData.category,
          subfamily: eventData.subfamily,
          registrationRequired: eventData.registrationRequired,
          updatedAt: serverTimestamp()
        });
        window.App?.managers.toast?.success('Event updated');
      } else {
        const eventRef = await addDoc(collection(this.db, 'events'), eventData);
        window.App?.managers.toast?.success('Event created');
        sendIteteroPush({ type: 'event', eventId: eventRef.id }).catch(error => console.warn('Event push notification could not be sent:', error));
      }
      window.App?.managers.modal?.close();
    } catch (error) {
      console.error('Error saving event:', error);
      window.App?.managers.toast?.error('Failed to save event');
    }
  }

  async handleEventAction(action, eventId) {
    const userData = window.App?.userData;
    if (!userData) return;

    try {
      switch (action) {
        case 'confirmAttendance':
          await updateDoc(doc(this.db, 'events', eventId), {
            attendees: arrayUnion(userData.id)
          });
          window.App?.managers.toast?.success('Attendance confirmed');
          break;
        case 'cancelAttendance':
          await updateDoc(doc(this.db, 'events', eventId), {
            attendees: arrayRemove(userData.id)
          });
          window.App?.managers.toast?.success('Attendance cancelled');
          break;
        case 'viewPhotos':
          // Navigate to gallery with event filter
          window.App?.managers.navigation?.navigate('gallery', { eventId });
          break;
        case 'edit':
          const eventDoc = await getDoc(doc(this.db, 'events', eventId));
          if (eventDoc.exists()) this.openEventModal({ id: eventId, ...eventDoc.data() });
          break;
        case 'delete':
          if (await window.App?.managers.modal?.confirm('Delete this event?')) {
            await deleteDoc(doc(this.db, 'events', eventId));
            window.App?.managers.toast?.success('Event deleted');
          }
          break;
      }
    } catch (error) {
      console.error('Event action error:', error);
      window.App?.managers.toast?.error('Failed to perform action');
    }
  }

  openEventDetail(eventId) {
    const event = (this.events || []).find(e => e.id === eventId);
    if (!event) return;

    const userData = window.App?.userData;
    const isUpcoming = event.status === 'upcoming';
    const hasRegistered = Boolean(userData && event.attendees?.includes(userData.id));
    const attendeeCount = Array.isArray(event.attendees) ? event.attendees.length : 0;
    const startDate = event.date?.toDate ? event.date.toDate() : new Date(event.date);
    const formattedDate = Number.isNaN(startDate.getTime())
      ? ''
      : startDate.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

    const modal = window.App?.managers.modal;
    if (!modal) return;

    modal.open(`
      <div class="event-detail-content">
        ${event.posterUrl ? `<img src="${this.escapeHtml(event.posterUrl)}" alt="${this.escapeHtml(event.title)}" style="width:100%;max-height:260px;object-fit:cover;border-radius:var(--radius-lg);margin-bottom:var(--space-4);">` : ''}
        <div class="event-meta" style="margin-bottom: var(--space-3);">
          <span class="badge">${this.escapeHtml(event.category || 'other')}</span>
          <span class="badge badge-status status-${this.escapeHtml(event.status)}">${this.escapeHtml(event.status)}</span>
          ${event.subfamily && event.subfamily !== 'all' ? `<span class="badge badge-subfamily ${this.escapeHtml(event.subfamily)}">${this.escapeHtml(this.formatSubfamily(event.subfamily))}</span>` : ''}
        </div>
        ${formattedDate ? `<p><strong>When:</strong> ${this.escapeHtml(formattedDate)}</p>` : ''}
        ${event.location ? `<p><strong>Where:</strong> ${this.escapeHtml(event.location)}</p>` : ''}
        <p><strong>Attendees:</strong> ${attendeeCount}</p>
        ${event.description ? `<p style="margin-top: var(--space-3); white-space: pre-wrap;">${this.escapeHtml(event.description)}</p>` : ''}
      </div>
    `, {
      title: this.escapeHtml(event.title || 'Event'),
      footer: `
        <button type="button" class="btn btn-secondary" data-result="false">Close</button>
        ${isUpcoming && userData ? `<button type="button" class="btn ${hasRegistered ? 'btn-secondary' : 'btn-accent'}" id="detail-rsvp-btn">${hasRegistered ? 'Cancel Registration' : 'Register'}</button>` : ''}
      `
    });

    modal.currentModal?.querySelector('#detail-rsvp-btn')?.addEventListener('click', async () => {
      modal.close();
      await this.handleEventAction(hasRegistered ? 'cancelAttendance' : 'confirmAttendance', event.id);
    });
  }

  escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE', none: 'No subfamily' };
    return names[subfamily] || subfamily;
  }

  getDay(dateValue) {
    const date = dateValue?.toDate ? dateValue.toDate() : new Date(dateValue);
    return date.getDate();
  }

  getMonth(dateValue) {
    const date = dateValue?.toDate ? dateValue.toDate() : new Date(dateValue);
    return date.toLocaleDateString('en-US', { month: 'short' });
  }

  formatDateForInput(dateValue) {
    const date = dateValue?.toDate ? dateValue.toDate() : new Date(dateValue);
    return date.toISOString().slice(0, 16);
  }

  truncate(text, length) {
    if (!text) return '';
    return text.length > length ? text.substring(0, length) + '...' : text;
  }
}