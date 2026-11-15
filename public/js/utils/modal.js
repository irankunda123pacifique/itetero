/* ==========================================================================
   Modal Utility
   ========================================================================== */

export class Modal {
  constructor() {
    this.container = document.getElementById('modal-container');
    this.currentModal = null;
    this.onCloseCallbacks = [];
  }

  open(content, options = {}) {
    return new Promise((resolve) => {
      this.close(); // Close any existing modal

      const modal = document.createElement('div');
      modal.className = 'modal';
      modal.innerHTML = `
        <div class="modal-backdrop"></div>
        <div class="modal-content">
          ${options.title ? `<div class="modal-header"><h3>${options.title}</h3><button class="modal-close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button></div>` : ''}
          <div class="modal-body">${content}</div>
          ${options.footer ? `<div class="modal-footer">${options.footer}</div>` : ''}
        </div>
      `;

      this.container.appendChild(modal);
      this.currentModal = modal;

      // Focus management
      const focusableElements = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      const firstFocusable = focusableElements[0];
      const lastFocusable = focusableElements[focusableElements.length - 1];

      // Trap focus
      const handleTab = (e) => {
        if (e.key !== 'Tab') return;
        if (e.shiftKey) {
          if (document.activeElement === firstFocusable) {
            e.preventDefault();
            lastFocusable?.focus();
          }
        } else {
          if (document.activeElement === lastFocusable) {
            e.preventDefault();
            firstFocusable?.focus();
          }
        }
      };

      modal.addEventListener('keydown', handleTab);

      // Close handlers
      const close = (result) => {
        modal.removeEventListener('keydown', handleTab);
        modal.classList.add('removing');
        modal.addEventListener('animationend', () => {
          modal.remove();
          this.currentModal = null;
          this.onCloseCallbacks.forEach(cb => cb(result));
          this.onCloseCallbacks = [];
          resolve(result);
        }, { once: true });
      };

      // Backdrop click
      modal.querySelector('.modal-backdrop').addEventListener('click', () => close(false));

      // Close button
      modal.querySelector('.modal-close')?.addEventListener('click', () => close(false));

      // Escape key
      const handleEscape = (e) => {
        if (e.key === 'Escape') {
          close(false);
          document.removeEventListener('keydown', handleEscape);
        }
      };
      document.addEventListener('keydown', handleEscape);

      // Store close function for external use
      this.currentModal.close = close;

      // Focus first element
      setTimeout(() => firstFocusable?.focus(), 100);
    });
  }

  close(result) {
    if (this.currentModal && this.currentModal.close) {
      this.currentModal.close(result);
    }
  }

  confirm(message, options = {}) {
    return this.open(message, {
      title: options.title || 'Confirm',
      footer: `
        <button class="btn btn-secondary" data-result="false">${options.cancelText || 'Cancel'}</button>
        <button class="btn btn-${options.danger ? 'danger' : 'primary'}" data-result="true">${options.confirmText || 'Confirm'}</button>
      `
    }).then(result => {
      if (typeof result === 'string') {
        return result === 'true';
      }
      return result;
    });
  }

  alert(message, options = {}) {
    return this.open(message, {
      title: options.title || 'Alert',
      footer: `<button class="btn btn-primary" data-result="ok">${options.okText || 'OK'}</button>`
    });
  }

  prompt(message, options = {}) {
    return this.open(`
      <p>${message}</p>
      <input type="${options.type || 'text'}" class="form-input" id="modal-prompt-input" value="${options.defaultValue || ''}" placeholder="${options.placeholder || ''}" autofocus>
    `, {
      title: options.title || 'Input',
      footer: `
        <button class="btn btn-secondary" data-result="cancel">${options.cancelText || 'Cancel'}</button>
        <button class="btn btn-primary" data-result="ok">${options.confirmText || 'OK'}</button>
      `
    }).then(result => {
      if (result === 'ok') {
        const input = document.getElementById('modal-prompt-input');
        return input?.value || '';
      }
      return null;
    });
  }

  onClose(callback) {
    this.onCloseCallbacks.push(callback);
  }
}