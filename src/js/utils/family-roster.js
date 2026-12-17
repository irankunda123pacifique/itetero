/* ==========================================================================
   Family Roster
   Shared member list used on dashboards. Each row shows the member's name and
   a message button that starts (or opens) a private conversation with them.
   ========================================================================== */

import { collection, getDocs, limit, query, where } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { startChatWithMember } from './start-chat.js?v=46';
import { hasCommitteeAccess } from './roles.js?v=46';

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase();
}

function escape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function avatarMarkup(member) {
  const picture = member.profilePicture;
  if (picture && (picture.startsWith('http') || picture.startsWith('/') || picture.startsWith('data:'))) {
    return `<img class="family-roster-avatar" src="${escape(picture)}" alt="${escape(member.fullName)}" loading="lazy">`;
  }
  return `<span class="family-roster-avatar family-roster-initials" aria-hidden="true">${escape(initials(member.fullName))}</span>`;
}

function renderRow(member) {
  const subfamily = member.subfamily ? String(member.subfamily).toUpperCase() : '';
  const meta = subfamily || member.school || 'Family member';
  return `
    <div class="family-roster-item">
      ${avatarMarkup(member)}
      <div class="family-roster-info">
        <span class="family-roster-name">${escape(member.fullName || 'Member')}</span>
        <span class="family-roster-meta">${escape(meta)}</span>
      </div>
      <button type="button" class="btn btn-secondary btn-sm family-roster-message family-roster-chat"
        data-chat-uid="${escape(member.id)}"
        data-chat-name="${escape(member.fullName || 'Member')}"
        aria-label="Message ${escape(member.fullName || 'Member')}">
        Message
      </button>
    </div>
  `;
}

export async function loadFamilyRoster(containerId, db, { limit: max = 8 } = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const currentUid = window.App?.userData?.id || null;

  try {
    const visibilities = ['public'];
    if (hasCommitteeAccess(window.App?.userData)) visibilities.push('committee');

    const snapshots = await Promise.all(visibilities.map(visibility => getDocs(query(
      collection(db, 'member_directory'),
      where('profileVisibility', '==', visibility),
      where('directoryVisible', '==', true),
      limit(max * 3)
    ))));

    const seen = new Set();
    const members = [];
    snapshots.forEach(snapshot => {
      snapshot.docs.forEach(item => {
        if (seen.has(item.id)) return;
        seen.add(item.id);
        const member = { id: item.id, ...item.data() };
        if (member.id !== currentUid && member.fullName) members.push(member);
      });
    });

    members.sort((a, b) => String(a.fullName).localeCompare(String(b.fullName)));
    members.splice(max);

    if (!members.length) {
      container.innerHTML = `<p class="family-roster-empty">No family members to show yet.</p>`;
      return;
    }

    container.innerHTML = members.map(renderRow).join('');
  } catch (error) {
    console.warn('Could not load family roster:', error);
    container.innerHTML = `<p class="family-roster-empty">Could not load family members.</p>`;
    return;
  }

  if (container.dataset.chatBound === 'true') return;
  container.dataset.chatBound = 'true';
  container.addEventListener('click', async (event) => {
    const button = event.target.closest('.family-roster-chat');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    button.disabled = true;
    try {
      await startChatWithMember({ id: button.dataset.chatUid, fullName: button.dataset.chatName });
    } finally {
      button.disabled = false;
    }
  });
}
