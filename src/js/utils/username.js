/* ==========================================================================
   Username helpers
   Usernames are mapped to the account email with an AES-GCM ciphertext whose
   key is derived from the password, so the mapping document never contains a
   readable email address.
   ========================================================================== */

const ITERATIONS = 310000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const USERNAME_CHANGE_COOLDOWN_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export function normalizeUsername(raw) {
  return String(raw ?? '').trim().toLowerCase();
}

export function getUsernameCooldown(changedAt) {
  let date = null;
  if (changedAt?.toDate) date = changedAt.toDate();
  else if (typeof changedAt?.seconds === 'number') date = new Date(changedAt.seconds * 1000);
  else if (changedAt) date = new Date(changedAt);

  if (!date || Number.isNaN(date.getTime())) {
    return { locked: false, availableAt: null };
  }

  const availableAt = new Date(date.getTime() + USERNAME_CHANGE_COOLDOWN_DAYS * DAY_MS);
  return { locked: Date.now() < availableAt.getTime(), availableAt };
}

// Copies an existing mapping to a new username without needing the password:
// only the document name changes, the ciphertext stays valid because the AAD
// username is preserved in the record.
export function reuseUsernameMapping(record, username, uid) {
  return {
    v: record.v || 1,
    salt: record.salt,
    iv: record.iv,
    cipher: record.cipher,
    iterations: record.iterations || ITERATIONS,
    aadUsername: record.aadUsername || record.username,
    username,
    uid
  };
}

export function validateUsername(raw) {
  const username = normalizeUsername(raw);
  if (!username) return 'Please choose a username';
  if (username.length < 3) return 'Username must be at least 3 characters';
  if (username.length > 20) return 'Username must be 20 characters or fewer';
  if (/\s/.test(username)) return 'Username cannot contain spaces';
  if (!/^[a-z0-9._-]+$/.test(username)) {
    return 'Use only letters, numbers, dots, dashes or underscores';
  }
  if (/^[._-]/.test(username) || /[._-]$/.test(username)) {
    return 'Username cannot start or end with a dot, dash or underscore';
  }
  return '';
}

function aad(username) {
  return encoder.encode(`itetero:username:${username}`);
}

function toBase64(bytes) {
  let binary = '';
  const view = new Uint8Array(bytes);
  for (let i = 0; i < view.length; i++) binary += String.fromCharCode(view[i]);
  return btoa(binary);
}

function fromBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deriveKey(username, password, salt, iterations) {
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptEmailForUsername(username, password, email) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(username, password, salt, ITERATIONS);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad(username) },
    key,
    encoder.encode(String(email).trim().toLowerCase())
  );
  return {
    v: 1,
    salt: toBase64(salt),
    iv: toBase64(iv),
    cipher: toBase64(cipher),
    iterations: ITERATIONS,
    aadUsername: username
  };
}

export async function decryptEmailForUsername(username, password, record) {
  if (!record?.salt || !record?.iv || !record?.cipher) {
    throw new Error('Username mapping is incomplete');
  }
  const salt = fromBase64(record.salt);
  const iv = fromBase64(record.iv);
  const key = await deriveKey(username, password, salt, Number(record.iterations) || ITERATIONS);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: aad(record.aadUsername || username) },
    key,
    fromBase64(record.cipher)
  );
  return decoder.decode(plain);
}

export function usernamePromptHtml(userData) {
  if (!userData || userData.username) return '';
  const uid = userData.id || '';
  try {
    if (localStorage.getItem(`itetero:username-prompt-dismissed:${uid}`)) return '';
  } catch (error) {
    // Storage may be unavailable; show the prompt anyway.
  }

  return `
    <section class="username-prompt card" id="username-prompt" aria-label="Choose a username">
      <div class="username-prompt-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><circle cx="12" cy="8" r="4"></circle><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"></path></svg>
      </div>
      <div class="username-prompt-body">
        <h3>Choose your sign-in username</h3>
        <p>You can sign in with a username or your email. Add a username now to sign in faster.</p>
      </div>
      <a href="#" class="btn btn-accent btn-sm" data-page="profile">Set username</a>
      <button type="button" class="btn btn-icon username-prompt-dismiss" data-dismiss-username aria-label="Dismiss">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    </section>
  `;
}
