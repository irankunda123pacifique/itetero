import { auth } from '../firebase-config.js';

const PUSH_ENDPOINT = 'https://itetero-notifications.paccy322.workers.dev/';

export async function sendIteteroPush(payload) {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in is required to send push notifications.');

  const idToken = await user.getIdToken();
  const response = await fetch(PUSH_ENDPOINT, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) {
    throw new Error(result.error || 'Push notification delivery failed.');
  }
  return result;
}
