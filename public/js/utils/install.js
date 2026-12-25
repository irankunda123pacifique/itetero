/* ==========================================================================
   PWA install + update + offline-status helper
   - Android / desktop Chrome, Edge: native beforeinstallprompt flow
   - iOS Safari: Add to Home Screen guide
   - Detects standalone launches and shows "APP INSTALLED"
   ========================================================================== */

let deferredPrompt = null;
let initialized = false;
let updateRegistration = null;
let updateOffered = false;
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferredPrompt = event; if (initialized) updateInstallButtons(); });

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    navigator.standalone === true;
}

export function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isAndroid() {
  return /android/i.test(navigator.userAgent);
}

export function canPromptInstall() {
  return Boolean(deferredPrompt) && !isStandalone();
}

function toast(type, message) {
  const manager = window.App?.managers?.toast;
  if (manager?.[type]) manager[type](message);
}

/* Keep every install entry point in sync: same label, disabled once the app
   is already running from the home screen. */
export function updateInstallButtons() {
  const standalone = isStandalone();

  document.querySelectorAll('[data-install-app]').forEach(button => {
    button.classList.remove('hidden');
    const label = button.querySelector('[data-install-label]') || button;
    if (!button.dataset.defaultLabel) {
      button.dataset.defaultLabel = (label.textContent || '').trim() || 'INSTALL ITETERO APP';
    }
    const nextLabel = standalone ? 'APP INSTALLED' : button.dataset.defaultLabel;
    if (label.textContent !== nextLabel) label.textContent = nextLabel;
    button.classList.toggle('is-installed', standalone);
    button.setAttribute('aria-disabled', standalone ? 'true' : 'false');
  });

  document.querySelectorAll('[data-install-app-desc]').forEach(el => {
    if (!el.dataset.defaultDesc) el.dataset.defaultDesc = el.textContent;
    const nextDesc = standalone
      ? 'ITETERO is installed on this device. Open it any time from your home screen.'
      : el.dataset.defaultDesc;
    if (el.textContent !== nextDesc) el.textContent = nextDesc;
  });
}

function guideList(items) {
  return `<ol class="install-steps">${items.map(item => `<li>${item}</li>`).join('')}</ol>`;
}

export function showInstallGuide() {
  const modal = window.App?.managers?.modal;
  const sections = [];

  if (isStandalone()) {
    sections.push('<p>ITETERO is already installed on this device. Open it from your home screen whenever you need it.</p>');
  } else if (isIOS()) {
    sections.push(`
      <h4>iPhone / iPad (Safari)</h4>
      ${guideList([
        'Open <strong>itetero-ffc1d.web.app</strong> in <strong>Safari</strong>.',
        'Tap the <strong>Share</strong> icon (square with an arrow).',
        'Choose <strong>Add to Home Screen</strong>.',
        'Tap <strong>Add</strong>, then open ITETERO from the home screen.'
      ])}
      <p class="form-hint">On iPhone the install must be done in Safari; other browsers cannot add the app.</p>
    `);
  } else if (isAndroid()) {
    sections.push(`
      <h4>Android (Chrome)</h4>
      ${guideList([
        'Open ITETERO in <strong>Chrome</strong>.',
        'Tap the <strong>INSTALL ITETERO APP</strong> button, or Chrome menu ⋮ → <strong>Install app</strong>.',
        'Confirm <strong>Install</strong>.',
        'Open ITETERO from your home screen.'
      ])}
    `);
  } else {
    sections.push(`
      <h4>Computer (Chrome, Edge)</h4>
      ${guideList([
        'Click the <strong>INSTALL ITETERO APP</strong> button, or the install icon in the address bar.',
        'Confirm <strong>Install</strong>.',
        'ITETERO opens in its own window from your apps list.'
      ])}
    `);
  }

  if (!isIOS() || isStandalone()) {
    sections.push(`
      <h4>iPhone / iPad</h4>
      ${guideList([
        'Open <strong>itetero-ffc1d.web.app</strong> in <strong>Safari</strong>.',
        'Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.',
        'Tap <strong>Add</strong>.'
      ])}
    `);
  }

  const html = `<div class="install-guide">${sections.join('')}
    <p class="form-hint">Installed ITETERO opens full screen and keeps the latest version automatically.</p>
  </div>`;

  if (modal?.open) modal.open(html, { title: 'Install ITETERO' });
  else {
    const overlay=document.createElement('div');overlay.className='install-fallback-overlay';
    overlay.innerHTML=`<section role="dialog" aria-modal="true"><button type="button" class="install-fallback-close">×</button><h3>Install ITETERO</h3>${html}<button type="button" class="btn btn-accent install-fallback-done">Close</button></section>`;
    document.body.appendChild(overlay);const close=()=>overlay.remove();overlay.querySelectorAll('.install-fallback-close,.install-fallback-done').forEach(b=>b.addEventListener('click',close));overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  }
}

export async function promptInstall() {
  if (isStandalone()) {
    toast('info', 'ITETERO is already installed on this device.');
    return;
  }

  if (deferredPrompt) {
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
    deferredPrompt = null;
    updateInstallButtons();
    if (choice.outcome === 'accepted') {
      toast('success', 'Installing ITETERO...');
    }
    return;
  }

  showInstallGuide();
}

/* ---------------------------------------------------------------- updates */

function bannerElement() {
  let banner = document.getElementById('app-update-banner');
  if (banner) return banner;

  banner = document.createElement('div');
  banner.id = 'app-update-banner';
  banner.className = 'app-update-banner';
  banner.setAttribute('role', 'alert');
  banner.innerHTML = `
    <div class="app-update-text">
      <strong>ITETERO UPDATE READY</strong>
      <span>A new version is ready. Update now to get the latest improvements.</span>
    </div>
    <div class="app-update-actions">
      <button type="button" class="btn btn-accent btn-sm" data-update-now>Update now</button>
      <button type="button" class="btn btn-link btn-sm" data-update-later>Later</button>
    </div>
  `;
  document.body.appendChild(banner);
  return banner;
}

async function applyUpdate(worker) {
  const input = document.getElementById('message-input');
  const draft = input?.value?.trim();
  if (draft) {
    const confirmed = await window.App?.managers?.modal?.confirm(
      'You have an unsent message. It will be kept as a draft while the app updates. Continue?'
    );
    if (!confirmed) return;
    sessionStorage.setItem('itetero_chat_draft', input.value);
    sessionStorage.setItem('itetero_chat_draft_conv', window.App?.managers?.chat?.currentConversation?.id || '');
  }

  const banner = document.getElementById('app-update-banner');
  if (banner) banner.classList.add('is-updating');
  worker.postMessage({ type: 'SKIP_WAITING' });
}

function offerUpdate(worker) {
  if (updateOffered) return;
  updateOffered = true;

  const banner = bannerElement();
  requestAnimationFrame(() => banner.classList.add('visible'));
  if ('Notification' in window && Notification.permission === 'granted' && updateRegistration) {
    updateRegistration.showNotification('ITETERO update available', {
      body: 'A new ITETERO FAMILY version is ready. Open the app and tap Update now.',
      icon: '/icon-192.png',
      badge: '/icon-72.png',
      tag: 'itetero-app-update',
      data: { url: '/' }
    }).catch(() => {});
  }

  banner.querySelector('[data-update-now]')?.addEventListener('click', () => applyUpdate(worker));
  banner.querySelector('[data-update-later]')?.addEventListener('click', () => {
    banner.classList.remove('visible');
    updateOffered = false;
  });
}

export function initAppUpdates(registration) {
  if (!registration || updateRegistration) return;
  updateRegistration = registration;

  if (registration.waiting && navigator.serviceWorker.controller) {
    offerUpdate(registration.waiting);
  }

  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) {
        offerUpdate(worker);
      }
    });
  });

  // A fresh controller means the new build is live; keep the flag clear so
  // the next release can prompt again.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    updateOffered = false;
  });

  // Check for a new release without racing the registration's own install;
  // an immediate update() during install can leave a duplicate waiting worker.
  setTimeout(() => {
    if (!registration.installing && !registration.waiting) {
      registration.update().catch(() => {});
    }
  }, 2000);
  // Check periodically so members are notified soon after a new release.
  setInterval(() => registration.update().catch(() => {}), 5 * 60 * 1000);
}

/* ---------------------------------------------------------- offline status */

function offlineBar() {
  let bar = document.getElementById('offline-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'offline-bar';
    bar.className = 'offline-bar';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `
      <span class="offline-bar-dot"></span>
      <span>You are offline. Messages cannot be sent until the connection returns.</span>
    `;
    document.body.appendChild(bar);
  }
  return bar;
}

function syncOfflineBar() {
  const bar = offlineBar();
  const offline = !navigator.onLine;
  bar.classList.toggle('visible', offline);
  document.documentElement.classList.toggle('is-offline', offline);
}

export function initOfflineStatus() {
  window.addEventListener('online', syncOfflineBar);
  window.addEventListener('offline', syncOfflineBar);
  syncOfflineBar();
}

/* ---------------------------------------------------------------- wiring */

export function initInstallPrompt() {
  if (initialized) return;
  initialized = true;

  // Android installation is provided through the single APK download link.

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    updateInstallButtons();
    toast('success', 'ITETERO is now installed on this device.');
  });

  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', updateInstallButtons);

  document.addEventListener('click', event => {
    const guide = event.target.closest('[data-install-guide]');
    if (guide) {
      event.preventDefault();
      showInstallGuide();
      return;
    }

    const button = event.target.closest('[data-install-app]');
    if (!button) return;
    event.preventDefault();
    if (button.getAttribute('aria-disabled') === 'true') {
      toast('info', 'ITETERO is already installed on this device.');
      return;
    }
    promptInstall();
  });

  updateInstallButtons();

  // Pages render after app init, so keep newly inserted install buttons in
  // sync without scanning the DOM on unrelated chat/feed mutations.
  let pendingSync = false;
  const hasInstallTarget = (node) => {
    if (node?.nodeType !== 1) return false;
    return Boolean(
      node.matches?.('[data-install-app], [data-install-app-desc]') ||
      node.querySelector?.('[data-install-app], [data-install-app-desc]')
    );
  };
  const observer = new MutationObserver((mutations) => {
    if (pendingSync) return;
    const relevant = mutations.some(m => Array.from(m.addedNodes).some(hasInstallTarget));
    if (!relevant) return;
    pendingSync = true;
    requestAnimationFrame(() => {
      pendingSync = false;
      updateInstallButtons();
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });
}
