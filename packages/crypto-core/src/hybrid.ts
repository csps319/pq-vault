import { ml_kem768_x25519 } from "@noble/post-quantum/hybrid.js";
import { encrypt, decrypt } from "./aead";

const WRAP_INFO = new TextEncoder().encode("pq-vault hybrid key wrap v1");

export interface HybridKeyPair {
  publicKey: Uint8Array<ArrayBuffer>;
  secretKey: Uint8Array<ArrayBuffer>;
}

export interface HybridWrappedKey {
  kemCiphertext: Uint8Array<ArrayBuffer>;
  nonce: Uint8Array<ArrayBuffer>;
  ciphertext: Uint8Array<ArrayBuffer>;
}

export function generateHybridKeyPair(): HybridKeyPair {
  const { publicKey, secretKey } = ml_kem768_x25519.keygen();
  return { publicKey: new Uint8Array(publicKey), secretKey: new Uint8Array(secretKey) };
}

async function deriveWrappingKey(sharedSecret: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", sharedSecret, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: WRAP_INFO },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function hybridWrap(
  recipientPublicKey: Uint8Array<ArrayBuffer>,
  keyBytes: Uint8Array<ArrayBuffer>,
): Promise<HybridWrappedKey> {
  const { cipherText, sharedSecret } = ml_kem768_x25519.encapsulate(recipientPublicKey);
  const secret = new Uint8Array(sharedSecret);
  try {
    const wrappingKey = await deriveWrappingKey(secret);
    const { nonce, ciphertext } = await encrypt(wrappingKey, keyBytes);
    return { kemCiphertext: new Uint8Array(cipherText), nonce, ciphertext };
  } finally {
    secret.fill(0);
    sharedSecret.fill(0);
  }
}

export async function hybridUnwrap(
  recipientSecretKey: Uint8Array<ArrayBuffer>,
  wrapped: HybridWrappedKey,
): Promise<Uint8Array<ArrayBuffer>> {
  let secret: Uint8Array<ArrayBuffer>;
  try {
    secret = new Uint8Array(ml_kem768_x25519.decapsulate(wrapped.kemCiphertext, recipientSecretKey));
  } catch {
    throw new Error("Cannot unwrap key");
  }
  try {
    const wrappingKey = await deriveWrappingKey(secret);
    return await decrypt(wrappingKey, wrapped.nonce, wrapped.ciphertext);
  } catch {
    throw new Error("Cannot unwrap key");
  } finally {
    secret.fill(0);
  }
}