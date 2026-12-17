/* ==========================================================================
   Full-screen image viewer with zoom, pan and touch gestures
   ========================================================================== */

const MIN_SCALE = 1;
const MAX_SCALE = 5;

export function openImageLightbox(src, alt = '') {
  if (!src) return;

  document.querySelector('.image-lightbox')?.remove();

  const overlay = document.createElement('div');
  overlay.className = 'image-lightbox';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', alt || 'Image preview');

  const toolbar = document.createElement('div');
  toolbar.className = 'image-lightbox-toolbar';
  toolbar.innerHTML = `
    <button type="button" class="image-lightbox-btn" data-lightbox-action="out" aria-label="Zoom out">−</button>
    <button type="button" class="image-lightbox-btn image-lightbox-reset" data-lightbox-action="reset" aria-label="Reset zoom">100%</button>
    <button type="button" class="image-lightbox-btn" data-lightbox-action="in" aria-label="Zoom in">+</button>
    <button type="button" class="image-lightbox-close" aria-label="Close">×</button>
  `;

  const stage = document.createElement('div');
  stage.className = 'image-lightbox-stage';

  const image = document.createElement('img');
  image.className = 'image-lightbox-img';
  image.src = src;
  image.alt = alt || 'Profile picture';
  image.draggable = false;

  stage.appendChild(image);

  let scale = 1;
  let tx = 0;
  let ty = 0;

  const reset = () => {
    scale = 1;
    tx = 0;
    ty = 0;
    apply();
  };

  const clampTranslation = () => {
    const maxX = Math.max(0, (image.offsetWidth * (scale - 1)) / 2);
    const maxY = Math.max(0, (image.offsetHeight * (scale - 1)) / 2);
    tx = Math.min(maxX, Math.max(-maxX, tx));
    ty = Math.min(maxY, Math.max(-maxY, ty));
  };

  const apply = () => {
    clampTranslation();
    image.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    stage.classList.toggle('zoomed', scale > 1.01);
    const resetBtn = toolbar.querySelector('[data-lightbox-action="reset"]');
    if (resetBtn) resetBtn.textContent = `${Math.round(scale * 100)}%`;
  };

  const setScale = (next, originX = 0, originY = 0) => {
    const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next));
    if (clamped === scale) return;
    const ratio = clamped / scale;
    tx = originX - (originX - tx) * ratio;
    ty = originY - (originY - ty) * ratio;
    scale = clamped;
    apply();
  };

  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  };

  const onKey = (event) => {
    if (event.key === 'Escape') close();
    else if (event.key === '+' || event.key === '=') { event.preventDefault(); setScale(scale + 0.5); }
    else if (event.key === '-') { event.preventDefault(); setScale(scale - 0.5); }
    else if (event.key === '0') { event.preventDefault(); reset(); }
    else if (event.key === 'ArrowLeft' && scale > 1) { tx += 40; apply(); }
    else if (event.key === 'ArrowRight' && scale > 1) { tx -= 40; apply(); }
    else if (event.key === 'ArrowUp' && scale > 1) { ty += 40; apply(); }
    else if (event.key === 'ArrowDown' && scale > 1) { ty -= 40; apply(); }
  };

  toolbar.addEventListener('click', (event) => {
    const action = event.target.closest('[data-lightbox-action]')?.dataset.lightboxAction;
    if (!action) return;
    if (action === 'in') setScale(scale + 0.5);
    else if (action === 'out') setScale(scale - 0.5);
    else if (action === 'reset') reset();
  });

  toolbar.querySelector('.image-lightbox-close').addEventListener('click', close);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target === stage) close();
  });
  image.addEventListener('click', (event) => event.stopPropagation());
  image.addEventListener('dblclick', (event) => {
    event.preventDefault();
    setScale(scale > 1.01 ? 1 : 2.5);
  });

  image.addEventListener('wheel', (event) => {
    event.preventDefault();
    const rect = stage.getBoundingClientRect();
    setScale(scale + (event.deltaY < 0 ? 0.25 : -0.25), event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
  }, { passive: false });

  const pointers = new Map();
  let dragStart = null;
  let pinchStart = null;
  let lastTap = 0;

  stage.addEventListener('pointerdown', (event) => {
    stage.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 1) {
      dragStart = { x: event.clientX, y: event.clientY, tx, ty };
      const now = Date.now();
      if (now - lastTap < 300) {
        setScale(scale > 1.01 ? 1 : 2.5);
        lastTap = 0;
      } else {
        lastTap = now;
      }
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        scale,
        tx,
        ty
      };
      dragStart = null;
    }
  });

  stage.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 2 && pinchStart) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, pinchStart.scale * (distance / (pinchStart.distance || 1))));
      apply();
      return;
    }

    if (pointers.size === 1 && dragStart && scale > 1.01) {
      tx = dragStart.tx + (event.clientX - dragStart.x);
      ty = dragStart.ty + (event.clientY - dragStart.y);
      apply();
    }
  });

  const endPointer = (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (pointers.size === 0) dragStart = null;
    else if (pointers.size === 1) {
      const [remaining] = [...pointers.values()];
      dragStart = { x: remaining.x, y: remaining.y, tx, ty };
    }
  };
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);

  document.addEventListener('keydown', onKey);

  overlay.append(stage, toolbar);
  document.body.appendChild(overlay);
  toolbar.querySelector('.image-lightbox-close').focus();
}
