/* ==========================================================================
   About Manager
   ========================================================================== */

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export class AboutManager {
  constructor(db, storage) {
    this.db = db;
    this.storage = storage;
    this.content = {};
  }

  async getContent() {
    await this.loadContent();

    return `
      <div class="about-container">
        <!-- Hero -->
        <section class="about-hero">
          <div class="about-hero-content">
            <h1 data-i18n="about_itetero">About ITETERO</h1>
            <p class="about-tagline" data-i18n="itetero_tagline">Connecting AERG Families</p>
          </div>
        </section>

        <!-- History -->
        <section class="about-section" aria-labelledby="history-title">
          <div class="section-header">
            <h2 id="history-title" data-i18n="history">Our History</h2>
            ${this.canEdit() ? `<button class="btn btn-outline btn-sm" id="edit-history" data-i18n="edit_content">Edit</button>` : ''}
          </div>
          <div class="about-content" id="history-content">
            ${this.content.history || '<p class="empty-state">History content will be added by administrators.</p>'}
          </div>
        </section>

        <!-- Relationship with AERG -->
        <section class="about-section" aria-labelledby="aerg-title">
          <div class="section-header">
            <h2 id="aerg-title" data-i18n="relationship_aerg">Relationship with AERG</h2>
            ${this.canEdit() ? `<button class="btn btn-outline btn-sm" id="edit-aerg" data-i18n="edit_content">Edit</button>` : ''}
          </div>
          <div class="about-content" id="aerg-content">
            ${this.content.relationshipAerg || '<p class="empty-state">Content will be added by administrators.</p>'}
          </div>
        </section>

        <!-- Mission Vision Values -->
        <section class="about-section mvv-section" aria-labelledby="mvv-title">
          <div class="section-header">
            <h2 id="mvv-title" data-i18n="mission_vision_values">Mission, Vision & Values</h2>
            ${this.canEdit() ? `<button class="btn btn-outline btn-sm" id="edit-mvv" data-i18n="edit_content">Edit</button>` : ''}
          </div>
          <div class="mvv-grid">
            <article class="mvv-card">
              <div class="mvv-icon">🎯</div>
              <h3 data-i18n="mission">Mission</h3>
              <div class="mvv-text" id="mission-text">${this.content.mission || '<p>To strengthen family bonds, preserve our heritage, and foster communication among all ITETERO members across generations.</p>'}</div>
            </article>
            <article class="mvv-card">
              <div class="mvv-icon">👁️</div>
              <h3 data-i18n="vision">Vision</h3>
              <div class="mvv-text" id="vision-text">${this.content.vision || '<p>A connected, informed, and united AERG family where every member feels valued, heard, and part of our shared legacy.</p>'}</div>
            </article>
            <article class="mvv-card">
              <div class="mvv-icon">💚</div>
              <h3 data-i18n="core_values">Core Values</h3>
              <div class="mvv-text" id="values-text">${this.content.coreValues || '<ul class="values-list"><li><strong>Unity:</strong> Together we are stronger</li><li><strong>Respect:</strong> Honoring each voice and perspective</li><li><strong>Heritage:</strong> Preserving our shared history</li><li><strong>Communication:</strong> Open and honest dialogue</li><li><strong>Support:</strong> Standing together in all seasons</li></ul>'}</div>
            </article>
          </div>
        </section>

        <!-- Objectives -->
        <section class="about-section" aria-labelledby="objectives-title">
          <div class="section-header">
            <h2 id="objectives-title" data-i18n="objectives">Objectives</h2>
            ${this.canEdit() ? `<button class="btn btn-outline btn-sm" id="edit-objectives" data-i18n="edit_content">Edit</button>` : ''}
          </div>
          <div class="about-content" id="objectives-content">
            ${this.content.objectives || '<p class="empty-state">Objectives will be added by administrators.</p>'}
          </div>
        </section>

        <!-- Subfamilies -->
        <section class="about-section" aria-labelledby="subfamilies-title">
          <h2 id="subfamilies-title" data-i18n="our_subfamilies">Our Subfamilies</h2>
          <div class="subfamilies-grid" id="about-subfamilies">
            <article class="subfamily-card-large intwari">
              <div class="subfamily-icon-large">⚔️</div>
              <h3 data-i18n="intwari">INTWARI</h3>
              <p class="subfamily-desc" data-i18n="intwari_desc">The Brave Ones</p>
              <p class="subfamily-description">${this.content.intwariDesc || 'INTWARI represents courage, strength, and leadership within our family.'}</p>
            </article>
            <article class="subfamily-card-large ingenzi">
              <div class="subfamily-icon-large">💎</div>
              <h3 data-i18n="ingenzi">INGENZI</h3>
              <p class="subfamily-desc" data-i18n="ingenzi_desc">The Excellent Ones</p>
              <p class="subfamily-description">${this.content.ingenziDesc || 'INGENZI embodies excellence, achievement, and the pursuit of greatness.'}</p>
            </article>
            <article class="subfamily-card-large isange">
              <div class="subfamily-icon-large">🕊️</div>
              <h3 data-i18n="isange">ISANGE</h3>
              <p class="subfamily-desc" data-i18n="isange_desc">The Peaceful Ones</p>
              <p class="subfamily-description">${this.content.isangeDesc || 'ISANGE stands for peace, harmony, and the bonds that unite us.'}</p>
            </article>
          </div>
        </section>

        <!-- Leadership -->
        <section class="about-section" aria-labelledby="leadership-title">
          <div class="section-header">
            <h2 id="leadership-title" data-i18n="leadership">Leadership & Committee</h2>
            ${this.canEdit() ? `<button class="btn btn-outline btn-sm" id="edit-leadership" data-i18n="edit_content">Edit</button>` : ''}
          </div>
          <div class="about-content" id="leadership-content">
            ${this.content.leadership || '<p class="empty-state">Leadership information will be added by administrators.</p>'}
          </div>
        </section>

        <!-- Activities & Achievements -->
        <section class="about-section" aria-labelledby="achievements-title">
          <div class="section-header">
            <h2 id="achievements-title" data-i18n="activities_achievements">Activities & Achievements</h2>
            ${this.canEdit() ? `<button class="btn btn-outline btn-sm" id="edit-achievements" data-i18n="edit_content">Edit</button>` : ''}
          </div>
          <div class="about-content" id="achievements-content">
            ${this.content.achievements || '<p class="empty-state">Achievements will be added by administrators.</p>'}
          </div>
        </section>

        <!-- Edit Modal Template -->
        <template id="about-edit-template">
          <div class="modal-content about-edit-modal">
            <div class="modal-header">
              <h3 id="edit-modal-title">Edit Section</h3>
              <button class="modal-close" aria-label="Close">×</button>
            </div>
            <form id="about-edit-form" class="modal-body">
              <input type="hidden" name="section" id="edit-section">
              <div class="form-group">
                <label for="edit-content" class="sr-only">Content</label>
                <textarea id="edit-content" name="content" rows="10" required></textarea>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-modal-close data-i18n="cancel">Cancel</button>
                <button type="submit" class="btn btn-primary" data-i18n="save_changes">Save Changes</button>
              </div>
            </form>
          </div>
        </template>
    `;
  }

  async onPageLoad() {
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Edit buttons
    const editButtons = {
      'edit-history': 'history',
      'edit-aerg': 'relationshipAerg',
      'edit-mvv': 'mission', // Special handling for MVV
      'edit-objectives': 'objectives',
      'edit-leadership': 'leadership',
      'edit-achievements': 'achievements'
    };

    Object.entries(editButtons).forEach(([btnId, section]) => {
      const btn = document.getElementById(btnId);
      if (btn) {
        btn.addEventListener('click', () => this.openEditModal(section));
      }
    });

    // MVV individual edits
    ['mission', 'vision', 'coreValues'].forEach(field => {
      const el = document.getElementById(`${field}-text`);
      if (el) {
        el.addEventListener('dblclick', () => this.openEditModal(field));
      }
    });
  }

  async loadContent() {
    try {
      const docSnap = await getDoc(doc(this.db, 'settings', 'about'));
      if (docSnap.exists()) {
        this.content = docSnap.data();
      }
    } catch (error) {
      console.error('Error loading about content:', error);
    }
  }

  canEdit() {
    const userData = window.App?.userData;
    return userData && ['super_admin', 'itetero_admin'].includes(userData.role);
  }

  openEditModal(section) {
    if (!this.canEdit()) return;

    const template = document.getElementById('about-edit-template');
    if (!template) return;

    const content = template.content.cloneNode(true);
    const form = content.querySelector('#about-edit-form');
    const textarea = content.querySelector('#edit-content');
    const title = content.querySelector('#edit-modal-title');

    const sectionTitles = {
      history: 'History',
      relationshipAerg: 'Relationship with AERG',
      mission: 'Mission',
      vision: 'Vision',
      coreValues: 'Core Values',
      objectives: 'Objectives',
      leadership: 'Leadership & Committee',
      achievements: 'Activities & Achievements'
    };

    title.textContent = `Edit ${sectionTitles[section] || section}`;
    form.querySelector('[name="section"]').value = section;
    textarea.value = this.content[section] || '';

    // The form lives in a <template>, so it only enters the document when the
    // modal opens. Bind its submit handler here.
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleEditSubmit(section, textarea.value);
      window.App?.managers.modal?.close();
    });

    window.App?.managers.modal?.open(content);
  }

  async handleEditSubmit(section, content) {
    try {
      const updates = { [section]: content, updatedAt: serverTimestamp() };
      await updateDoc(doc(this.db, 'settings', 'about'), updates);
      this.content[section] = content;
      window.App?.managers.toast?.success('Content updated');

      // Update UI
      const targetId = section === 'relationshipAerg' ? 'aerg-content' :
                       section === 'coreValues' ? 'values-text' :
                       `${section}-content`;
      const el = document.getElementById(targetId);
      if (el) el.innerHTML = content;
    } catch (error) {
      console.error('Error updating about content:', error);
      window.App?.managers.toast?.error('Failed to update content');
    }
  }
}