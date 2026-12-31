const PROJECT_ID = 'itetero-ffc1d';
const ALLOWED_ORIGINS = new Set([
  'https://itetero-ffc1d.web.app',
  'https://itetero-ffc1d.firebaseapp.com'
]);
const MAX_RECIPIENTS = 500;
const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore';

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin) ? origin : 'https://itetero-ffc1d.web.app',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Vary': 'Origin'
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors(origin), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
function b64url(bytes) {
  const input = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : new Uint8Array(bytes);
  let binary = '';
  input.forEach(byte => binary += String.fromCharCode(byte));
  return btoa(binary).replace(/=/g, '').replaceAll('+', '-').replaceAll('/', '_');
}
function pemBytes(pem) {
  const clean = pem.replace('-----BEGIN PRIVATE KEY-----', '').replace('-----END PRIVATE KEY-----', '').replace(/\s/g, '');
  const binary = atob(clean);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
async function serviceAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: FCM_SCOPE,
    aud: serviceAccount.token_uri || 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  }));
  const unsigned = header + '.' + claims;
  const key = await crypto.subtle.importKey(
    'pkcs8', pemBytes(serviceAccount.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const assertion = unsigned + '.' + b64url(signature);
  const response = await fetch(serviceAccount.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    })
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error('Could not authenticate notification sender with Google.');
  return data.access_token;
}
async function verifyUser(idToken, apiKey) {
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken })
  });
  const data = await response.json();
  if (!response.ok || !data.users?.[0]?.localId) throw new Error('Your ITETERO sign-in has expired. Sign in again.');
  return data.users[0].localId;
}
async function firestoreGet(path, accessToken) {
  const response = await fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/(default)/documents/' + path, {
    headers: { Authorization: 'Bearer ' + accessToken }
  });
  if (response.status === 404) return null;
  const data = await response.json();
  if (!response.ok) throw new Error('Could not read notification target data.');
  return data;
}
function fields(doc) {
  const out = {};
  for (const [key, value] of Object.entries(doc?.fields || {})) {
    if ('stringValue' in value) out[key] = value.stringValue;
    else if ('booleanValue' in value) out[key] = value.booleanValue;
    else if ('arrayValue' in value) out[key] = (value.arrayValue.values || []).map(v => v.stringValue).filter(Boolean);
    else if ('integerValue' in value) out[key] = Number(value.integerValue);
  }
  return out;
}
async function listUsers(accessToken) {
  const response = await fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/(default)/documents/users?pageSize=' + MAX_RECIPIENTS, {
    headers: { Authorization: 'Bearer ' + accessToken }
  });
  const data = await response.json();
  if (!response.ok) throw new Error('Could not load family notification recipients.');
  return (data.documents || []).map(doc => ({ id: doc.name.split('/').pop(), ...fields(doc) }));
}
async function getTokens(userId, accessToken) {
  const tokenDoc = await firestoreGet('fcmTokens/' + encodeURIComponent(userId), accessToken);
  return fields(tokenDoc).tokens || [];
}
async function sendToTokens(tokens, title, body, url, accessToken) {
  let sent = 0;
  let failed = 0;
  for (const token of [...new Set(tokens)].slice(0, MAX_RECIPIENTS)) {
    const response = await fetch('https://fcm.googleapis.com/v1/projects/' + PROJECT_ID + '/messages:send', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: {
          token,
          notification: { title: String(title).slice(0, 100), body: String(body).slice(0, 500) },
          data: { url, type: 'itetero_update' },
          webpush: { fcmOptions: { link: 'https://itetero-ffc1d.web.app' } },
          android: { priority: 'HIGH', notification: { channelId: 'itetero_updates', sound: 'default' } }
        }
      })
    });
    if (response.ok) sent++;
    else failed++;
  }
  return { sent, failed };
}
async function handle(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (request.method === 'OPTIONS') {
    if (!ALLOWED_ORIGINS.has(origin)) return new Response('Not allowed', { status: 403 });
    return new Response(null, { status: 204, headers: cors(origin) });
  }
  if (request.method !== 'POST' || !ALLOWED_ORIGINS.has(origin)) return json({ success: false, error: 'Not allowed' }, 403, origin);
  if (!env.FIREBASE_SERVICE_ACCOUNT || !env.FIREBASE_API_KEY) {
    return json({ success: false, error: 'Notification service is not configured.' }, 503, origin);
  }
  try {
    const authorization = request.headers.get('Authorization') || '';
    const idToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!idToken) return json({ success: false, error: 'Authentication required.' }, 401, origin);
    const input = await request.json();
    const uid = await verifyUser(idToken, env.FIREBASE_API_KEY);
    const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    if (serviceAccount.project_id !== PROJECT_ID) throw new Error('Notification service project mismatch.');
    const accessToken = await serviceAccessToken(serviceAccount);
    const senderDoc = await firestoreGet('users/' + uid, accessToken);
    const sender = fields(senderDoc);
    if (!senderDoc || sender.status === 'suspended' || sender.status === 'deactivated') {
      return json({ success: false, error: 'Active ITETERO membership required.' }, 403, origin);
    }

    let recipients = [];
    let title = String(input.title || 'ITETERO FAMILY');
    let body = String(input.body || 'There is a new family update.');
    let targetUrl = '/#dashboard';

    if (input.type === 'app_update') {
      if (!['super_admin', 'itetero_admin'].includes(sender.role)) {
        return json({ success: false, error: 'Only ITETERO administrators can send app update notices.' }, 403, origin);
      }
      const users = await listUsers(accessToken);
      recipients = users.filter(user =>
        user.id !== uid && user.status !== 'suspended' && user.status !== 'deactivated'
      ).map(user => user.id);
      title = String(input.title || 'ITETERO FAMILY update available');
      body = String(input.body || 'A new ITETERO version is available. Open the app to update.');
      targetUrl = '/#dashboard';
    } else if (input.type === 'message' && input.conversationId && input.messageId) {
      const conversation = await firestoreGet('conversations/' + encodeURIComponent(input.conversationId), accessToken);
      const message = await firestoreGet('conversations/' + encodeURIComponent(input.conversationId) + '/messages/' + encodeURIComponent(input.messageId), accessToken);
      const conversationData = fields(conversation);
      const messageData = fields(message);
      if (!conversation || !message || messageData.senderId !== uid || !Array.isArray(conversationData.participants) || !conversationData.participants.includes(uid)) {
        return json({ success: false, error: 'Message notification is not authorized.' }, 403, origin);
      }
      recipients = conversationData.participants.filter(id => id !== uid);
      title = String(input.title || messageData.senderName || 'New ITETERO message');
      body = String(input.body || messageData.content || 'You received a new message.');
      targetUrl = '/#chats';
    } else if (input.type === 'announcement' && input.announcementId) {
      const announcement = await firestoreGet('announcements/' + encodeURIComponent(input.announcementId), accessToken);
      const data = fields(announcement);
      if (!announcement || data.authorId !== uid) return json({ success: false, error: 'Announcement notification is not authorized.' }, 403, origin);
      const audience = data.audience;
      const isAdmin = ['super_admin', 'itetero_admin'].includes(sender.role);
      if (!['whole_family', 'intwari', 'ingenzi', 'isange', 'committee'].includes(audience)) {
        return json({ success: false, error: 'Invalid announcement audience.' }, 400, origin);
      }
      if (!isAdmin && audience !== 'whole_family' && audience !== 'committee' && audience !== sender.subfamily) {
        return json({ success: false, error: 'You cannot notify this audience.' }, 403, origin);
      }
      const users = await listUsers(accessToken);
      recipients = users.filter(user => user.id !== uid &&
        user.status !== 'suspended' && user.status !== 'deactivated' &&
        (audience === 'whole_family' ||
         (audience === 'committee' && (user.committeeMember === true || ['super_admin', 'itetero_admin'].includes(user.role))) ||
         (['intwari', 'ingenzi', 'isange'].includes(audience) && user.subfamily === audience))
      ).map(user => user.id);
      title = String(data.title || title);
      body = String(data.content || body);
      targetUrl = '/#announcements';
    } else if ((input.type === 'gallery' && input.galleryId) || (input.type === 'event' && input.eventId)) {
      const isGallery = input.type === 'gallery';
      const collectionName = isGallery ? 'gallery_media' : 'events';
      const documentId = isGallery ? input.galleryId : input.eventId;
      const item = await firestoreGet(collectionName + '/' + encodeURIComponent(documentId), accessToken);
      const data = fields(item);
      const ownerId = isGallery ? data.uploadedBy : data.organizerId;
      if (!item || ownerId !== uid) return json({ success: false, error: 'Update notification is not authorized.' }, 403, origin);
      const users = await listUsers(accessToken);
      const subfamily = ['intwari', 'ingenzi', 'isange'].includes(data.subfamily) ? data.subfamily : '';
      recipients = users.filter(user => user.id !== uid &&
        user.status !== 'suspended' && user.status !== 'deactivated' &&
        (!subfamily || user.subfamily === subfamily)
      ).map(user => user.id);
      title = isGallery ? 'New ITETERO gallery post' : String(data.title || 'New ITETERO event');
      body = isGallery ? String(data.caption || (data.type === 'video' ? 'A new family video was shared.' : 'A new family photo was shared.')) : String(data.description || 'A new family event has been added.');
      targetUrl = isGallery ? '/#gallery' : '/#events';
    } else {
      return json({ success: false, error: 'Unsupported notification request.' }, 400, origin);
    }

    recipients = [...new Set(recipients)].slice(0, MAX_RECIPIENTS);
    const tokenLists = await Promise.all(recipients.map(id => getTokens(id, accessToken)));
    const tokens = tokenLists.flat().filter(token => typeof token === 'string' && token.length > 20);
    if (!tokens.length) return json({ success: true, sent: 0, failed: 0, recipients: recipients.length, message: 'No registered devices for this audience yet.' }, 200, origin);
    const result = await sendToTokens(tokens, title, body, targetUrl, accessToken);
    return json({ success: true, ...result, recipients: recipients.length }, 200, origin);
  } catch (error) {
    return json({ success: false, error: error.message || 'Notification delivery failed.' }, 500, origin);
  }
}
export default { fetch: handle };
