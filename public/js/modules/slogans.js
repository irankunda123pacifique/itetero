/* ==========================================================================
   Family Slogans
   Stored in Firestore so the super admin can edit them without a deploy and
   every signed-in member sees changes live.
   ========================================================================== */

import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const ROTATION_MS = 7000;

const FAMILY_VALUES = [
  {
    id: 'intwari',
    mark: 'I',
    name: 'INTWARI',
    quote: 'Turabahiga tukabahiga tukihesha agaciro'
  },
  {
    id: 'ingenzi',
    mark: 'II',
    name: 'INGENZI',
    quote: 'We are one, working together to bring our bright future'
  },
  {
    id: 'isange',
    mark: 'III',
    name: 'ISANGE',
    quote: 'Hand in hand together, we never give up'
  }
];

export function renderFamilyValuesCards() {
  return `
    <div class="family-values-grid" aria-label="ITETERO family slogans">
      ${FAMILY_VALUES.map(value => `
        <article class="family-value-card" style="--value-color: var(--${value.id}); --value-soft: var(--${value.id}-bg);">
          <span class="family-value-mark" aria-hidden="true">${value.mark}</span>
          <span class="family-value-kicker">${value.name.charAt(0) + value.name.slice(1).toLowerCase()}</span>
          <h3 class="family-value-name">${value.name}</h3>
          <p class="family-value-quote">${value.quote}</p>
        </article>
      `).join('')}
    </div>
  `;
}

export function renderSlogansSection(userData) {
  const isSuperAdmin = userData?.role === 'super_admin';

  return `
    <section class="slogans-section" id="slogans-section" aria-labelledby="slogans-title">
      <div class="slogans-header">
        <h2 id="slogans-title" class="slogans-title">FAMILY SLOGANS</h2>
        ${isSuperAdmin ? `
          <button type="button" class="btn btn-outline btn-sm" id="slogans-manage-btn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            Manage
          </button>
        ` : ''}
      </div>
      <div class="slogans-stage" id="slogans-stage" aria-live="polite">
        <div class="slogans-loading skeleton" style="height: 2.5rem; width: min(560px, 80%);"></div>
      </div>
      <div class="slogans-controls" id="slogans-controls" hidden>
        <button type="button" class="slogans-arrow" data-slogans-prev aria-label="Previous family slogan">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="15 18 9 12 15 6"></polyline></svg>
        </button>
        <div class="slogans-dots" id="slogans-dots"></div>
        <button type="button" class="slogans-arrow" data-slogans-next aria-label="Next family value">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="9 18 15 12 9 6"></polyline></svg>
        </button>
      </div>
      ${renderFamilyValuesCards()}
    </section>
  `;
}


// Subscribe the header ticker to the same admin-managed Firestore slogans.
// This runs for every signed-in member, independently of the Dashboard section.
export function mountHeaderSlogans(db) {
  const text = document.getElementById('header-slogan-text');
  const strip = document.querySelector('.header-family-slogan');
  if (!text || !strip) return () => {};

  let items = [];
  let index = 0;
  let timer = null;

  const stopTimer = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const showNext = () => {
    if (!items.length || !text.isConnected) return;
    strip.classList.add('is-changing');
    window.setTimeout(() => {
      if (!text.isConnected) return;
      text.textContent = items[index]?.text || '';
      strip.classList.remove('is-changing');
    }, 420);
  };

  const unsubscribe = onSnapshot(
    query(collection(db, 'slogans'), where('active', '==', true)),
    snapshot => {
      items = snapshot.docs
        .map(item => ({ id: item.id, ...item.data() }))
        .filter(item => typeof item.text === 'string' && item.text.trim())
        .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
      index = 0;
      stopTimer();

      if (!items.length) {
        text.textContent = 'No family slogans yet';
        return;
      }

      text.textContent = items[0].text.trim();
      if (items.length > 1) {
        timer = window.setInterval(() => {
          if (document.hidden || !text.isConnected) return;
          index = (index + 1) % items.length;
          showNext();
        }, ROTATION_MS);
      }
    },
    error => {
      console.error('Error loading header family slogans:', error);
      text.textContent = 'ITETERO FAMILY';
    }
  );

  return () => {
    stopTimer();
    unsubscribe();
  };
}

export class SlogansManager {
  constructor(db) {
    this.db = db;
    this.slogans = [];
    this.index = 0;
    this.timer = null;
    this.unsubscribe = null;
    this.managerRender = null;
    this.isSuperAdmin = false;
  }

  mount(userData) {
    this.cleanup();

    const section = document.getElementById('slogans-section');
    if (!section) return;

    this.isSuperAdmin = userData?.role === 'super_admin';

    section.querySelector('[data-slogans-prev]')?.addEventListener('click', () => this.step(-1));
    section.querySelector('[data-slogans-next]')?.addEventListener('click', () => this.step(1));
    section.querySelector('.slogans-dots')?.addEventListener('click', (event) => {
      const dot = event.target.closest('[data-slogan-index]');
      if (!dot) return;
      this.show(Number(dot.dataset.sloganIndex));
    });
    section.querySelector('#slogans-manage-btn')?.addEventListener('click', () => this.openManager());

    const ref = collection(this.db, 'slogans');
    const source = this.isSuperAdmin
      ? query(ref)
      : query(ref, where('active', '==', true));

    this.unsubscribe = onSnapshot(source, snapshot => {
      this.slogans = snapshot.docs
        .map(item => ({ id: item.id, ...item.data() }))
        .filter(item => this.isSuperAdmin || item.active !== false)
        .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
      this.render();
      this.managerRender?.();
    }, error => {
      console.error('Error loading family slogans:', error);
      const stage = document.getElementById('slogans-stage');
      if (stage) stage.innerHTML = '<p class="slogans-empty">Family slogans are unavailable right now.</p>';
    });
  }

  render() {
    const stage = document.getElementById('slogans-stage');
    const controls = document.getElementById('slogans-controls');
    const dots = document.getElementById('slogans-dots');
    if (!stage) return;

    this.stopRotation();

    if (this.slogans.length === 0) {
      stage.innerHTML = `<p class="slogans-empty">${this.isSuperAdmin
        ? 'No family slogans yet. Use Manage to add the first one.'
        : 'Family slogans will appear here soon.'}</p>`;
      if (controls) controls.hidden = true;
      if (dots) dots.innerHTML = '';
      return;
    }

    if (this.index >= this.slogans.length) this.index = 0;

    stage.innerHTML = this.slogans.map((slogan, value) => `
      <p class="slogan-slide ${value === this.index ? 'active' : ''}" data-slogan-slide="${value}">
        ${this.escapeHtml(slogan.text)}
      </p>
    `).join('');

    if (dots) {
      dots.innerHTML = this.slogans.map((slogan, value) => `
        <button type="button" class="slogans-dot ${value === this.index ? 'active' : ''}" data-slogan-index="${value}"
          aria-label="Show family slogan ${value + 1}" aria-current="${value === this.index}"></button>
      `).join('');
    }
    if (controls) controls.hidden = this.slogans.length < 2;

    if (this.slogans.length > 1) this.startRotation();
  }

  show(nextIndex) {
    if (this.slogans.length === 0) return;
    const total = this.slogans.length;
    this.index = ((nextIndex % total) + total) % total;

    document.querySelectorAll('[data-slogan-slide]').forEach(slide => {
      slide.classList.toggle('active', Number(slide.dataset.sloganSlide) === this.index);
    });
    document.querySelectorAll('.slogans-dot').forEach(dot => {
      const active = Number(dot.dataset.sloganIndex) === this.index;
      dot.classList.toggle('active', active);
      dot.setAttribute('aria-current', String(active));
    });

    if (this.slogans.length > 1) this.startRotation();
  }

  step(delta) {
    this.show(this.index + delta);
  }

  startRotation() {
    this.stopRotation();
    this.timer = setInterval(() => this.show(this.index + 1), ROTATION_MS);
  }

  stopRotation() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  openManager() {
    if (!this.isSuperAdmin) return;
    const modal = window.App?.managers.modal;
    if (!modal) return;

    modal.open(`
      <div class="slogan-manager">
        <p class="slogan-manager-hint">Only the super admin can manage family slogans. Changes appear for everyone instantly.</p>
        <form id="slogan-add-form" class="slogan-add-form">
          <input type="text" name="text" class="form-input" placeholder="Add a family slogan" maxlength="160" required>
          <input type="number" name="order" class="form-input slogan-order-input" placeholder="Order" min="0" step="1" value="${this.slogans.length}">
          <button type="submit" class="btn btn-accent">Add</button>
        </form>
        <div class="slogan-manager-list" id="slogan-manager-list"></div>
      </div>
    `, { title: 'Manage Family Slogans' });

    const root = modal.currentModal;
    if (!root) return;

    root.querySelector('#slogan-add-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.target;
      const data = new FormData(form);
      const text = String(data.get('text') || '').trim();
      if (!text) return;
      const order = Number(data.get('order'));
      try {
        await addDoc(collection(this.db, 'slogans'), {
          text,
          order: Number.isFinite(order) ? order : this.slogans.length,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: window.App?.userData?.id || null
        });
        form.reset();
        form.querySelector('[name="order"]').value = this.slogans.length;
        window.App?.managers.toast?.success('Family slogan added');
      } catch (error) {
        console.error('Error adding family value:', error);
        window.App?.managers.toast?.error('Failed to add family slogan');
      }
    });

    const renderList = () => {
      if (!root.isConnected) {
        this.managerRender = null;
        return;
      }
      const list = root.querySelector('#slogan-manager-list');
      if (!list) return;
      if (this.slogans.length === 0) {
        list.innerHTML = '<p class="slogan-manager-empty">No family slogans yet.</p>';
        return;
      }
      list.innerHTML = this.slogans.map(slogan => `
        <div class="slogan-manager-row" data-slogan-id="${this.escapeAttr(slogan.id)}">
          <input type="text" class="form-input slogan-text-input" value="${this.escapeAttr(slogan.text || '')}" maxlength="160" aria-label="Family slogan text">
          <input type="number" class="form-input slogan-order-input" value="${Number(slogan.order) || 0}" min="0" step="1" aria-label="Display order">
          <label class="slogan-active-toggle">
            <input type="checkbox" class="slogan-active-input" ${slogan.active !== false ? 'checked' : ''}>
            <span>Active</span>
          </label>
          <button type="button" class="btn btn-secondary btn-sm" data-slogan-save>Save</button>
          <button type="button" class="btn btn-icon danger" data-slogan-delete aria-label="Delete family value">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      `).join('');
    };

    renderList();
    this.managerRender = renderList;

    root.querySelector('#slogan-manager-list')?.addEventListener('click', async (event) => {
      const row = event.target.closest('[data-slogan-id]');
      if (!row) return;
      const id = row.dataset.sloganId;

      if (event.target.closest('[data-slogan-save]')) {
        const text = row.querySelector('.slogan-text-input')?.value.trim();
        if (!text) return;
        const order = Number(row.querySelector('.slogan-order-input')?.value);
        const active = row.querySelector('.slogan-active-input')?.checked ?? true;
        try {
          await updateDoc(doc(this.db, 'slogans', id), {
            text,
            order: Number.isFinite(order) ? order : 0,
            active,
            updatedAt: serverTimestamp()
          });
          window.App?.managers.toast?.success('Family slogan updated');
        } catch (error) {
          console.error('Error updating family value:', error);
          window.App?.managers.toast?.error('Failed to update family slogan');
        }
        return;
      }

      if (event.target.closest('[data-slogan-delete]')) {
        if (!window.confirm('Delete this family slogan?')) return;
        try {
          await deleteDoc(doc(this.db, 'slogans', id));
          window.App?.managers.toast?.success('Family slogan deleted');
        } catch (error) {
          console.error('Error deleting family value:', error);
          window.App?.managers.toast?.error('Failed to delete family slogan');
        }
      }
    });
  }

  cleanup() {
    this.stopRotation();
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    this.managerRender = null;
    this.index = 0;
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

  escapeAttr(value) {
    return this.escapeHtml(value);
  }
}
