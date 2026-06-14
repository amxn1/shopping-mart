import { cookies } from 'next/headers';

const SESSION_COOKIE_NAME = 'shopping_mart_session';
const SESSION_SECRET = process.env.SESSION_SECRET || 'shopping_mart_fallback_secret_key_12345';

/**
 * Import/derive a symmetric signing key using HMAC SHA-256.
 */
async function getSigningKey() {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(SESSION_SECRET);
  return await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

/**
 * Sign and encrypt a payload into a cookie token string.
 * @param {object} payload - Session payload
 * @returns {Promise<string>}
 */
export async function encrypt(payload) {
  const encoder = new TextEncoder();
  const serialized = JSON.stringify(payload);
  const data = encoder.encode(serialized);
  
  const key = await getSigningKey();
  const signature = await crypto.subtle.sign('HMAC', key, data);
  
  // Convert signature to a Base64 string
  const signatureBytes = new Uint8Array(signature);
  let signatureString = '';
  for (let i = 0; i < signatureBytes.length; i++) {
    signatureString += String.fromCharCode(signatureBytes[i]);
  }
  
  const b64Data = btoa(serialized);
  const b64Sig = btoa(signatureString);
  
  // Return format: data.signature
  return `${b64Data}.${b64Sig}`;
}

/**
 * Verify signature and decrypt cookie token string back to payload.
 * @param {string} token - Session token string
 * @returns {Promise<object|null>}
 */
export async function decrypt(token) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  
  const [b64Data, b64Sig] = parts;
  try {
    const serialized = atob(b64Data);
    const payload = JSON.parse(serialized);
    
    // Check if session has expired (24 hours)
    const sessionAge = Date.now() - (payload.createdAt || 0);
    const maxAge = 24 * 60 * 60 * 1000;
    if (sessionAge > maxAge) {
      return null;
    }
    
    const encoder = new TextEncoder();
    const data = encoder.encode(serialized);
    
    // Convert signature from Base64 back to Uint8Array
    const sigString = atob(b64Sig);
    const sigBytes = new Uint8Array(sigString.length);
    for (let i = 0; i < sigString.length; i++) {
      sigBytes[i] = sigString.charCodeAt(i);
    }
    
    const key = await getSigningKey();
    const isValid = await crypto.subtle.verify('HMAC', key, sigBytes, data);
    
    return isValid ? payload : null;
  } catch (err) {
    console.error('Session decryption error:', err.message);
    return null;
  }
}

/**
 * Retrieve the current session data from request cookies.
 * @returns {Promise<object|null>}
 */
export async function getSession() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return await decrypt(token);
  } catch (err) {
    return null;
  }
}

/**
 * Set a session cookie with the given payload.
 * @param {object} payload - Session payload (user details)
 */
export async function setSession(payload) {
  const sessionData = {
    ...payload,
    createdAt: Date.now(),
  };
  const token = await encrypt(sessionData);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24, // 24 hours
  });
}

/**
 * Clear the session cookie.
 */
export async function destroySession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
