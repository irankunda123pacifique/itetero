/* ==========================================================================
   Committee permissions model
   ========================================================================== */

export const COMMITTEE_PERMISSIONS = [
  { key: 'canSendOfficialMessages', labelKey: 'permission_canSendOfficialMessages' },
  { key: 'canModerateGroupChats', labelKey: 'permission_canModerateGroupChats' },
  { key: 'canDeleteGroupMessages', labelKey: 'permission_canDeleteGroupMessages' },
  { key: 'canPublishNews', labelKey: 'permission_canPublishNews' },
  { key: 'canManageNews', labelKey: 'permission_canManageNews' },
  { key: 'canManageEvents', labelKey: 'permission_canManageEvents' },
  { key: 'canUploadGallery', labelKey: 'permission_canUploadGallery' },
  { key: 'canManageGallery', labelKey: 'permission_canManageGallery' },
  { key: 'canModerateComments', labelKey: 'permission_canModerateComments' }
];

export function emptyPermissions() {
  return COMMITTEE_PERMISSIONS.reduce((map, permission) => {
    map[permission.key] = false;
    return map;
  }, {});
}

export function normalizePermissions(value) {
  const permissions = emptyPermissions();
  if (value && typeof value === 'object') {
    COMMITTEE_PERMISSIONS.forEach(({ key }) => {
      permissions[key] = value[key] === true;
    });
  }
  return permissions;
}

export function hasPermission(userData, key) {
  if (!userData) return false;
  if (['super_admin', 'itetero_admin'].includes(userData.role)) return true;
  if (userData.committeeMember !== true) return false;
  return userData.permissions?.[key] === true;
}
