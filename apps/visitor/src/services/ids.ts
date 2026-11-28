import * as Crypto from 'expo-crypto';

/**
 * Generated once, when the visitor confirms the SOS, and stored with the request.
 * The id is the idempotency key; the secret is what lets this phone (and only this
 * phone) read the request status later.
 */
export function newRequestIds(): { clientRequestId: string; reportSecret: string } {
  const bytes = Crypto.getRandomBytes(32);
  return {
    clientRequestId: Crypto.randomUUID(),
    reportSecret: Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(''),
  };
}
