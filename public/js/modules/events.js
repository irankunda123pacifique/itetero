/* ==========================================================================
   Events Manager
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
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export class EventsManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
  }

  async getContent() {
    const userData = window.App?.userData;
    const isAdmin = userData && ['super_admin', 'itetero_admin'].includes(userData.role);

    return `
      <div class="events-container">
        <div class="events-header">
          <div>
            <h2 data-i18n="events">Events</h2>
            <p class="events-subtitle" data-i18n="upcoming_events">Upcoming and past family activities</p>
          </div>
          ${isAdmin ? `
            <button class="btn btn-primary" id="create-event-btn" data-i18n="create_event">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Create Event
            </button>
          ` : ''}
        </div>

        <!-- Filters -->
        <div class="events-filters">
          <div class="filter-tabs" role="tablist">
            <button class="filter-tab active" role="tab" data-filter="upcoming" data-i18n="event_status_upcoming">Upcoming</button>
            <button class="filter-tab" role="tab" data-filter="ongoing" data-i18n="event_status_ongoing">Ongoing</button>
            <button class="filter-tab" role="tab" data-filter="completed" data-i18n="event_status_completed">Completed</button>
          </div>
          <div class="filter-group">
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

        <!-- Events Grid -->
        <section class="events-section" aria-labelledby="events-list-title">
          <h3 id="events-list-title" class="sr-only" data-i18n="events">Events</h3>
          <div class="events-grid" id="events-grid">
            <div class="loading-placeholder">Loading events...</div>
          </div>
        </section>
      </div>

      <!-- Event Modal Template -->
      <template id="event-modal-template">
        <div class="modal-content event-modal">
          <div class="modal-header">
            <h3 id="event-modal-title" data-i18n="create_event">Create Event</h3>
            <button class="modal-close" aria-label="Close">×</button>
          </div>
          <form id="event-form" class="modal-body">
            <div class="form-group">
              <label for="event-title" data-i18n="event_title">Event Title *</label>
              <input type="text" id="event-title" name="title" required>
            </div>
            <div class="form-group">
              <label for="event-description" data-i18n="event_description">Description</label>
              <textarea id="event-description" name="description" rows="4"></textarea>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="event-date" data-i18n="event_date_time">Date & Time *</label>
                <input type="datetime-local" id="event-date" name="date" required>
              </div>
              <div class="form-group">
                <label for="event-end-date" data-i18n="end_date_time">End Date & Time</label>
                <input type="datetime-local" id="event-end-date" name="endDate">
              </div>
            </div>
            <div class="form-group">
              <label for="event-location" data-i18n="event_location">Location *</label>
              <input type="text" id="event-location" name="location" required placeholder="Venue, City, Country">
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="event-category" data-i18n="event_category">Category</label>
                <select id="event-category" name="category">
                  <option value="meeting" data-i18n="meeting">Meeting</option>
                  <option value="celebration" data-i18n="celebration">Celebration</option>
                  <option value="workshop" data-i18n="workshop">Workshop</option>
                  <option value="outing" data-i18n="outing">Outing</option>
                  <option value="other" data-i18n="other">Other</option>
                </select>
              </div>
              <div class="form-group">
                <label for="event-subfamily" data-i18n="subfamily">Subfamily (optional)</label>
                <select id="event-subfamily" name="subfamily">
                  <option value="all" data-i18n="all_subfamilies">All Subfamilies</option>
                  <option value="intwari" data-i18n="intwari">INTWARI</option>
                  <option value="ingenzi" data-i18n="ingenzi">INGENZI</option>
                  <option value="isange" data-i18n="isange">ISANGE</option>
                </select>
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
              <button type="submit" class="btn btn-primary" data-i18n="create_event">Create Event</button>
            </div>
          </form>
        </div>
      </template>

      <!-- Event Detail Modal Template -->
      <template id="event-detail-template">
        <div class="modal-content event-detail-modal">
          <div class="modal-header">
            <h3 id="event-detail-title"></h3>
            <button class="modal-close" aria-label="Close">×</button>
          </div>
          <div class="modal-body">
            <div class="event-detail-content" id="event-detail-content"></div>
            <div class="event-actions" id="event-actions"></div>
          </div>
        </div>
      </template>
    `;
  }

  async onPageLoad() {
    this.setupEventListeners();
    await this.loadEvents('upcoming');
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

    // Event form
    document.getElementById('event-form')?.addEventListener('submit', (e) => this.handleEventSubmit(e));

    // Poster upload
    const posterInput = document.getElementById('event-poster');
    const posterBtn = document.getElementById('poster-upload-btn');
    const posterName = document.querySelector('#event-form .file-name');
    if (posterBtn) posterBtn.addEventListener('click', () => posterInput?.click());
    if (posterInput) posterInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (posterName) posterName.textContent = file ? file.name : 'No file chosen';
    });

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

  async loadEvents(status) {
    const container = document.getElementById('events-grid');
    if (!container) return;

    const categoryFilter = document.getElementById('category-filter')?.value;

    try {
      let q = query(
        collection(this.db, 'events'),
        where('status', '==', status),
        orderBy('date', status === 'upcoming' ? 'asc' : 'desc'),
        limit(50)
      );

      const snapshot = await getDocs(q);
      let events = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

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
        container.innerHTML = `<p class="empty-state" data-i18n="${emptyMessages[status] || 'no_events'}">No ${status} events</p>`;
        return;
      }

      container.innerHTML = events.map(event => this.renderEventCard(event)).join('');
    } catch (error) {
      console.error('Error loading events:', error);
      container.innerHTML = '<p class="empty-state error">Failed to load events</p>';
    }
  }

  renderEventCard(event) {
    const userData = window.App?.userData;
    const isAdmin = userData && ['super_admin', 'itetero_admin'].includes(userData.role);
    const isOrganizer = userData && event.organizerId === userData.id;
    const canEdit = isAdmin || isOrganizer;
    const isUpcoming = event.status === 'upcoming';
    const hasRegistered = userData && event.attendees?.includes(userData.id);

    return `
      <article class="event-card ${event.status}" data-event-id="${event.id}">
        ${event.posterUrl ? `<img src="${event.posterUrl}" alt="${event.title}" class="event-poster">` : ''}
        <div class="event-content">
          <div class="event-date-badge">
            <span class="event-day">${this.getDay(event.date)}</span>
            <span class="event-month">${this.getMonth(event.date)}</span>
          </div>
          <div class="event-info">
            <h4>${event.title}</h4>
            <p class="event-location">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
              ${event.location}
            </p>
            <div class="event-meta">
              <span class="event-category">${event.category}</span>
              <span class="event-status status-${event.status}">${event.status}</span>
              ${event.subfamily && event.subfamily !== 'all' ? `<span class="event-subfamily">${this.formatSubfamily(event.subfamily)}</span>` : ''}
            </div>
            <p class="event-description">${this.truncate(event.description || '', 100)}</p>
          </div>
          <div class="event-footer">
            ${isUpcoming ? `
              <button class="btn ${hasRegistered ? 'btn-secondary' : 'btn-primary'} event-action" data-action="${hasRegistered ? 'cancelAttendance' : 'confirmAttendance'}" ${!userData ? 'disabled' : ''}>
                ${hasRegistered ? 'Registered' : 'Register'}
              </button>
              <button class="btn btn-outline event-action" data-action="viewPhotos" data-i18n="view_event_photos">Photos</button>
            ` : `
              <button class="btn btn-outline event-action" data-action="viewPhotos" data-i18n="view_event_photos">View Photos</button>
            `}
            ${canEdit ? `
              <button class="btn btn-icon event-action" data-action="edit" aria-label="Edit event">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                </svg>
              </button>
              <button class="btn btn-icon event-action" data-action="delete" aria-label="Delete event">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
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
        await updateDoc(doc(this.db, 'events', form.dataset.eventId), eventData);
        window.App?.managers.toast?.success('Event updated');
      } else {
        await addDoc(collection(this.db, 'events'), eventData);
        window.App?.managers.toast?.success('Event created');
      }
      window.App?.managers.modal?.close();
      const activeTab = document.querySelector('.filter-tab.active');
      await this.loadEvents(activeTab?.dataset.filter || 'upcoming');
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
            const activeTab = document.querySelector('.filter-tab.active');
            await this.loadEvents(activeTab?.dataset.filter || 'upcoming');
          }
          break;
      }
    } catch (error) {
      console.error('Event action error:', error);
      window.App?.managers.toast?.error('Failed to perform action');
    }
  }

  openEventDetail(eventId) {
    // Implementation would open detailed event modal
    window.App?.managers.toast?.info('Event detail view coming soon');
  }

  formatSubfamily(subfamily) {
    const names = { intwari: 'INTWARI', ingenzi: 'INGENZI', isange: 'ISANGE' };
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