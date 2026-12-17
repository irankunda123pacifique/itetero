/* ==========================================================================
   Audience-aware announcement queries
   Firestore rules scope announcements by audience, so a collection-wide
   query is rejected. Query each allowed audience separately and merge.
   ========================================================================== */

import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  query,
  where
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export function allowedAnnouncementAudiences(userData) {
  const audiences = ['whole_family'];
  if (userData?.subfamily) audiences.push(userData.subfamily);
  if (userData?.committeeMember || ['super_admin', 'itetero_admin'].includes(userData?.role)) {
    audiences.push('committee');
  }
  return audiences;
}

function mergeAnnouncements(buckets, maxItems) {
  const seen = new Set();
  const announcements = [];
  buckets.forEach(bucket => {
    bucket.forEach((item, id) => {
      if (seen.has(id)) return;
      seen.add(id);
      announcements.push(item);
    });
  });

  return announcements
    .sort((a, b) => {
      const timeOf = item => item.createdAt?.toMillis?.() ?? 0;
      return timeOf(b) - timeOf(a);
    })
    .slice(0, maxItems);
}

export async function fetchVisibleAnnouncements(db, userData, maxItems = 16) {
  // Each announcement can carry inline images, so keep the per-audience read
  // tight; the newest items are all a reader needs on first paint.
  const perAudience = Math.max(8, Math.min(24, maxItems));
  const snapshots = await Promise.all(
    allowedAnnouncementAudiences(userData).map(audience => getDocs(query(
      collection(db, 'announcements'),
      where('audience', '==', audience),
      limit(perAudience)
    )))
  );

  const buckets = snapshots.map(snapshot => {
    const bucket = new Map();
    snapshot.docs.forEach(item => bucket.set(item.id, { id: item.id, ...item.data() }));
    return bucket;
  });

  return mergeAnnouncements(buckets, maxItems);
}

export function subscribeVisibleAnnouncements(db, userData, onChange, onError, maxItems = 16) {
  const perAudience = Math.max(8, Math.min(24, maxItems));
  const audiences = allowedAnnouncementAudiences(userData);
  const buckets = new Map();
  const ready = new Set();

  const emit = () => {
    if (ready.size < audiences.length) return;
    onChange(mergeAnnouncements(buckets, maxItems));
  };

  const unsubs = audiences.map((audience, index) => onSnapshot(
    query(
      collection(db, 'announcements'),
      where('audience', '==', audience),
      limit(perAudience)
    ),
    snapshot => {
      const bucket = new Map();
      snapshot.docs.forEach(item => bucket.set(item.id, { id: item.id, ...item.data() }));
      buckets.set(index, bucket);
      ready.add(index);
      emit();
    },
    error => {
      console.error(`Announcement listener failed for ${audience}:`, error);
      buckets.set(index, new Map());
      ready.add(index);
      emit();
      onError?.(error);
    }
  ));

  return () => unsubs.forEach(unsubscribe => unsubscribe());
}
