// The VAPID public key (base64url, from GET /notifications/config) as PushManager.subscribe's applicationServerKey.

/** base64url → bytes (padding optional, `-`/`_` alphabet). */
export const urlBase64ToUint8Array = (base64Url: string): Uint8Array<ArrayBuffer> => {
  const padded = base64Url.padEnd(base64Url.length + ((4 - (base64Url.length % 4)) % 4), "=");
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
};

/** A device's existing subscription was made with this key (else it must be replaced: the server signs with the new one). */
export const sameKey = (current: ArrayBuffer | null | undefined, key: Uint8Array): boolean => {
  if (!current || current.byteLength !== key.length) return false;
  const a = new Uint8Array(current);
  return a.every((b, i) => b === key[i]);
};
