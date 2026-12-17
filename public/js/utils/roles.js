/* ==========================================================================
   ITETERO family roles
   Nine roles are available at registration. Every role except "children"
   belongs to the committee; committee access only becomes active after an
   administrator approves the requested role.
   ========================================================================== */

export const FAMILY_ROLES = [
  {
    key: 'grandparent',
    label: 'Grandparent',
    icon: '👴',
    isCommittee: true,
    summary: 'Former or current coordinator who guides the family.',
    responsibilities: [
      'Belongs to the committee and sees every subfamily',
      'Takes part in committee activities and voting',
      'Proposes amendments to the family constitution',
      'May stay in a subfamily or choose no subfamily'
    ],
    defaultPermissions: { canSendOfficialMessages: true }
  },
  {
    key: 'subfamily_parent',
    label: 'Subfamily Parent',
    icon: '🏡',
    isCommittee: true,
    summary: 'Leads a subfamily and represents it in the committee.',
    responsibilities: [
      'Leads the subfamily and its activities',
      'Sees the subfamily members and progress',
      'Takes part in committee meetings and voting',
      'Reports subfamily matters to the committee'
    ],
    defaultPermissions: {
      canSendOfficialMessages: true,
      canManageEvents: true,
      canUploadGallery: true
    }
  },
  {
    key: 'treasurer',
    label: 'Countable / Treasurer',
    icon: '🧾',
    isCommittee: true,
    summary: 'Keeps the family finances and contribution records.',
    responsibilities: [
      'Records contributions and income',
      'Records expenditure and keeps receipts',
      'Prepares financial reports for the committee',
      'Keeps money records private to the committee'
    ],
    defaultPermissions: { canSendOfficialMessages: true, canPublishNews: true }
  },
  {
    key: 'children',
    label: 'Children',
    icon: '🧒',
    isCommittee: false,
    summary: 'Young family members who participate in family life.',
    responsibilities: [
      'Takes part in family activities and chats',
      'Does not hold a committee position',
      'Supported by parents, DoS and OS Morale'
    ],
    defaultPermissions: {}
  },
  {
    key: 'recruiter',
    label: 'Recruiter',
    icon: '🤝',
    isCommittee: true,
    summary: 'Brings new members in and welcomes them.',
    responsibilities: [
      'Recruits new family members',
      'Helps new members register',
      'Welcomes and follows up with new members',
      'Reports recruitment progress to the committee'
    ],
    defaultPermissions: { canSendOfficialMessages: true, canModerateComments: true }
  },
  {
    key: 'disciplinary',
    label: 'Disciplinary',
    icon: '⚖️',
    isCommittee: true,
    summary: 'Handles family discipline cases and reports.',
    responsibilities: [
      'Receives and records discipline cases',
      'Keeps case details confidential',
      'Reports to the committee without exposing private records',
      'Encourages fairness and reconciliation'
    ],
    defaultPermissions: {
      canSendOfficialMessages: true,
      canModerateGroupChats: true,
      canDeleteGroupMessages: true,
      canModerateComments: true
    }
  },
  {
    key: 'dos',
    label: 'DoS (Director of Studies)',
    icon: '📚',
    isCommittee: true,
    summary: 'Follows studies and academic support in the family.',
    responsibilities: [
      'Follows members’ studies and results',
      'Organises academic support and study activities',
      'Shares education news and opportunities',
      'Reports academic progress to the committee'
    ],
    defaultPermissions: {
      canSendOfficialMessages: true,
      canPublishNews: true,
      canManageEvents: true
    }
  },
  {
    key: 'morale',
    label: 'OS Morale',
    icon: '🎉',
    isCommittee: true,
    summary: 'Keeps entertainment, culture and family morale high.',
    responsibilities: [
      'Organises entertainment and cultural activities',
      'Keeps family morale positive',
      'Coordinates celebrations and outings',
      'Shares event media with the family'
    ],
    defaultPermissions: {
      canSendOfficialMessages: true,
      canManageEvents: true,
      canUploadGallery: true
    }
  },
  {
    key: 'secretary',
    label: 'Secretary',
    icon: '📝',
    isCommittee: true,
    summary: 'Keeps minutes, attendance and committee records.',
    responsibilities: [
      'Writes and keeps meeting minutes',
      'Records attendance',
      'Publishes committee announcements',
      'Maintains committee records and history'
    ],
    defaultPermissions: {
      canSendOfficialMessages: true,
      canPublishNews: true,
      canManageNews: true,
      canManageEvents: true,
      canUploadGallery: true,
      canModerateComments: true
    }
  }
];

export const FAMILY_ROLE_KEYS = FAMILY_ROLES.map(role => role.key);
export const COMMITTEE_ROLES = FAMILY_ROLES.filter(role => role.isCommittee);
export const COMMITTEE_ROLE_KEYS = COMMITTEE_ROLES.map(role => role.key);

export function getFamilyRole(key) {
  return FAMILY_ROLES.find(role => role.key === key) || null;
}

export function familyRoleLabel(key, fallback = 'Member') {
  return getFamilyRole(key)?.label || fallback;
}

export function isCommitteeRole(key) {
  return COMMITTEE_ROLE_KEYS.includes(key);
}

export function defaultPermissionsForRole(key) {
  return { ...(getFamilyRole(key)?.defaultPermissions || {}) };
}

export function initialRoleStatus(key) {
  return isCommitteeRole(key) ? 'pending' : 'approved';
}

export function initialCommitteeStatus(key) {
  return isCommitteeRole(key) ? 'pending' : 'not_applicable';
}

export function isAdminUser(userData) {
  return ['super_admin', 'itetero_admin'].includes(userData?.role);
}

export function hasCommitteeAccess(userData) {
  if (!userData) return false;
  if (isAdminUser(userData)) return true;
  return userData.committeeMember === true && userData.roleStatus !== 'rejected';
}

export function isCommitteePending(userData) {
  return Boolean(userData) &&
    !isAdminUser(userData) &&
    userData.committeeMember !== true &&
    ['pending', 'requested'].includes(userData.committeeStatus) &&
    isCommitteeRole(userData.familyRole);
}

const COMMITTEE_MODULE_ROLES = {
  finance: ['treasurer'],
  discipline: ['disciplinary'],
  minutes: ['secretary']
};

export function canAccessCommitteeModule(userData, moduleKey) {
  if (!userData) return false;
  if (isAdminUser(userData)) return true;
  if (userData.committeeMember !== true) return false;
  const requiredRoles = COMMITTEE_MODULE_ROLES[moduleKey];
  if (!requiredRoles) return true;
  return requiredRoles.includes(userData.familyRole);
}
