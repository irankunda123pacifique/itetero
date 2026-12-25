/* ==========================================================================
   Member directory entry builder
   Builds the safe, searchable projection stored in member_directory.
   ========================================================================== */

import { serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

function normalizeTokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(/\s+/)
    .map(t => t.trim())
    .filter(t => t.length >= 2)
    .filter((t, i, arr) => arr.indexOf(t) === i);
}

export function buildDirectoryEntry(userData) {
  const privacy = userData?.privacySettings || {};
  const fullName = String(userData?.fullName || '').trim();
  const familyName = String(userData?.familyName || '').trim();
  const bioText = String(userData?.bio || '').trim();
  const joinedAt = userData?.joinedAt || null;
  const profileVisibility = privacy.profileVisibility || 'public';
  const isPrivate = profileVisibility === 'private';
  const isApproved = userData?.status === 'approved';
  // Directory visibility follows account approval and the member's privacy choice.
  // A pending committee-role request must not hide an otherwise approved member.
  const directoryVisible = !isPrivate && isApproved;

  const showBio = !isPrivate && privacy.showBio === true && bioText.length > 0;
  const showJoinedDate = !isPrivate && privacy.showJoinedDate === true && joinedAt;

  const committeeMember = userData?.committeeMember === true || userData?.isCommitteeMember === true;

  return {
    fullName,
    familyName,
    username: String(userData?.username || '').trim().toLowerCase(),
    school: String(userData?.school || '').trim(),
    subfamily: userData?.subfamily || '',
    subfamilyId: userData?.subfamily === 'none' || !userData?.subfamily ? null : userData.subfamily,
    roleInFamily: userData?.roleInFamily || '',
    familyRole: userData?.familyRole || '',
    roleStatus: userData?.roleStatus || '',
    committeeStatus: userData?.committeeStatus || '',
    isCommitteeMember: committeeMember,
    committeeMember,
    committeePosition: userData?.committeePosition || '',
    profilePicture: userData?.profilePicture || '',
    email: privacy.showEmail === true ? (userData?.email || '') : '',
    phone: privacy.showPhone === true ? (userData?.phone || '') : '',
    bio: showBio ? bioText : '',
    joinedAt: showJoinedDate ? joinedAt : null,
    profileVisibility,
    directoryVisible,
    status: userData?.status || '',
    searchName: fullName.toLowerCase(),
    searchTokens: normalizeTokens(`${fullName} ${familyName} ${userData?.username || ''} ${userData?.roleInFamily || '' ${userData?.school || ''} ${userData?.subfamily || ''}`),
    updatedAt: serverTimestamp()
  };
}
